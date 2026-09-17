import { assertInInjectionContext, computed, effect, inject, Injector, linkedSignal, Resource, resourceFromSnapshots, ResourceSnapshot, signal, Signal, untracked } from '@angular/core';

export interface LazyResourceOptions<T, R, M> {
    /** Reactive request function whose signal dependencies trigger auto-fetching */
    request: () => R;

    /** Async loader returning data. Receives the evaluated request and AbortSignal */
    loader: (request: R, abortSignal: AbortSignal) => Promise<T>;

    /** Metadata available synchronously at creation time */
    metadata: M;

    /** Optional initial data value */
    initialValue?: T;

    /** 
     * If true, delays the initial fetch until the resource is either 
     * read for the first time or manually reloaded.
     * @default false
     */
    lazy?: boolean;

    /** Optional custom Injector if called outside an Injection Context */
    injector?: Injector;
}

type LazyResourceStatus = 'idle' | 'loading' | 'success' | 'error';

export interface LazyResource<T, M> {
    (): T | undefined;
    value: Signal<T | undefined>;
    status: Signal<LazyResourceStatus>;
    isLoading: Signal<boolean>;
    error: Signal<unknown>;
    metadata: M;
    reload: () => void;
}

export function lazyResource<T, R, M>(
    options: LazyResourceOptions<T, R, M>
): LazyResource<T, M> {
    if (!options.injector)
        assertInInjectionContext(lazyResource);

    const injector = options.injector ?? inject(Injector);

    return untracked(() => {
        // Internal State
        const isLazy = options.lazy ?? false;
        const started = signal<boolean>(!isLazy);

        const value = signal<T | undefined>(options.initialValue);
        const status = signal<LazyResourceStatus>('idle');
        const error = signal<unknown>(null);
        const reloadTrigger = signal<number>(0);

        const metadata = options.metadata;
        let activeAbortController: AbortController | null = null;

        // Safely activates the resource when read during template evaluation or computed execution
        const ensureStarted = () => {
            if (!started()) {
                queueMicrotask(() => {
                    if (!started()) {
                        started.set(true);
                    }
                });
            }
        };

        // Reactivity Pipeline
        effect(onCleanup => {
            if (!started())
                return;

            const req = options.request();
            reloadTrigger(); // Subscribe to manual reloads

            if (activeAbortController)
                activeAbortController.abort();

            const controller = new AbortController();
            activeAbortController = controller;

            onCleanup(() => controller.abort());

            status.set('loading');

            options.loader(req, controller.signal)
                .then((data) => {
                    if (!controller.signal.aborted) {
                        value.set(data);
                        status.set('success');
                        error.set(null);
                    }
                })
                .catch((err) => {
                    if (!controller.signal.aborted) {
                        status.set('error');
                        error.set(err);
                    }
                });
        }, { injector });

        const reload = () => {
            if (!started()) {
                started.set(true);
            } else {
                reloadTrigger.update(n => n + 1);
            }
        };

        const isLoading = computed(() => status() === 'loading');

        const valueWithTrigger = computed(() => {
            ensureStarted();
            return value();
        });

        return Object.assign(
            () => valueWithTrigger(),
            {
                value: valueWithTrigger,
                status: status.asReadonly(),
                isLoading,
                error: error.asReadonly(),
                metadata,
                reload,
            });
    });
}

export function withPreviousValue<T>(input: Resource<T>): Resource<T> {
    return resourceFromSnapshots(
        linkedSignal<ResourceSnapshot<T>, ResourceSnapshot<T>>({
            source: input.snapshot,
            computation: (snap, previous) => {
                if (snap.status === 'loading' && previous && previous.value.status !== 'error')
                    return { status: <const>'loading', value: previous.value.value };

                return snap;
            },
        })
    );
}
