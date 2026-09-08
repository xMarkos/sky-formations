export type LoadableStatus = 'initial' | 'loading' | 'loaded' | 'error';

export function mapLoadable<T, M extends {}, V, M2 extends {} = never>(loadable: Loadable<T, M>, selector: ((content: T) => V), metadata?: M2, loadNow = true) {
    if (loadable.loaded)
        return new SettledLoadable(selector(loadable.content), metadata);

    return new Loadable(
        async () => {
            await loadable.load();
            return selector(loadable.content);
        },
        { loadNow, metadata });
}

export class Loadable<T, M extends {} = never> {
    #activeLoader?: Promise<[T?, unknown?]>;
    #factory: (() => Promise<T> | T);
    #status: LoadableStatus = 'initial';
    #content?: T;
    #error?: unknown;

    readonly metadata!: M;

    get status() {
        return this.#status;
    }

    get loaded() {
        return this.#status === 'loaded';
    }

    get failed() {
        return this.#status === 'error';
    }

    get content(): T {
        switch (this.#status) {
            case 'error':
                throw this.#error;
            case 'loaded':
                return this.#content!;
            default:
                throw Error(`status=${this.#status}`);
        }
    }

    get error() {
        return this.#error;
    }

    constructor(factory: (() => Promise<T> | T), options?: { metadata?: M, loadNow?: boolean }) {
        this.#factory = factory;

        if (options && options.metadata)
            this.metadata = options.metadata;

        if (options?.loadNow)
            this.load();
    }

    async getContent(): Promise<T> {
        // Automatically triggers load

        if (this.#status === 'loaded')
            return this.#content!;
        if (this.#status === 'error')
            throw this.#error;

        const [content, error] = await this.load();
        if (error)
            throw error;

        return content!;
    }

    async load(): Promise<[T?, unknown?]> {
        if (this.#activeLoader)
            return this.#activeLoader;

        if (this.#status === "error" || this.#status === 'loaded')
            return [this.#content, this.#error];

        let factoryResult = undefined;
        let capturedError = undefined;
        try {
            factoryResult = this.#factory();
        } catch (error) {
            capturedError = error;
        }

        if (!(factoryResult instanceof Promise)) {
            this.#status = 'loaded';
            this.#content = factoryResult;
            this.#error = capturedError;
            return [this.#content, this.#error];
        }

        this.#activeLoader = (async () => {
            this.#status = 'loading';
            this.#content = undefined;
            this.#error = undefined;

            try {
                this.#content = await factoryResult;
                this.#status = "loaded";
            } catch (error) {
                console.error(error);
                this.#status = 'error';
                this.#error = error;
            } finally {
                this.#activeLoader = undefined;
            }

            return [this.#content, this.#error];
        })();

        return this.#activeLoader;
    }
}

export class SettledLoadable<T, M extends {} = never> extends Loadable<T, M> {
    constructor(content: T, metadata?: M) {
        super(() => content, {
            metadata: metadata,
            loadNow: true,
        });
    }
}
