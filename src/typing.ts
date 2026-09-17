/**
 * Async state for `TData` with an optional `ok` discriminator.
 *
 * - Success is `TData` itself (`status` may be omitted or `'ok'`), so
 *   existing objects need no migration.
 * - Each `TNonOk` status becomes a *separate* union member via distributive
 *   conditional type, so `if (x.status === '...') / @else` narrows correctly
 *   (including Angular templates).
 *
 * @example
 * type PoolOrLoading = WithStatus<Pool, 'loading' | 'error', { id: string }>;
 * // = (Pool & { status?: 'ok' })
 * // | ({ status: 'loading' } & { id: string })
 * // | ({ status: 'error' } & { id: string })
 *
 * if (pool.status === 'loading') { ... }
 * else if (pool.status === 'error') { ... }
 * else {  }
 */
export type WithStatus<TData, TNonOk extends string, TMeta = {}> =
    | (TData & { status?: 'ok' })
    | (TNonOk extends any ? { status: TNonOk } & TMeta : never);

/**
 * Same as {@link Loadable}, but each non-`ok` status gets its own payload
 * from map `M`. Use when e.g. `error` carries extra fields.
 *
 * @example
 * type PoolOrLoading = WithStatusMap<Pool, {
 *   loading: { id: string };
 *   error: { id: string; cause?: unknown };
 * }>;
 * // = (Pool & { status?: 'ok' })
 * // | ({ status: 'loading' } & { id: string })
 * // | ({ status: 'error' } & { id: string; cause?: unknown })
 */
export type WithStatusMap<TData, M extends Record<string, object>> =
    | (TData & { status?: 'ok' })
    | { [K in keyof M]: { status: K } & M[K] }[keyof M];

export type Loadable<T, TMeta = {}> = WithStatus<T, 'loading' | 'error', TMeta>;
