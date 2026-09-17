import { HttpClient, HttpResponse } from '@angular/common/http';
import { computed, effect, ErrorHandler, inject, Injectable, Injector, Resource, resourceFromSnapshots, ResourceSnapshot, Signal } from '@angular/core';
import { SignalMap, SignalSet } from 'ngxtension/collections';
import { injectLocalStorage } from 'ngxtension/inject-local-storage';
import { firstValueFrom, map, tap } from 'rxjs';
import { z } from 'zod';
import { LazyResource, lazyResource } from '../signals/resource';

export type FormationPoolId = string;
export type FigureId = string;

export const POOL_SYSTEM = 'SYSTEM';
export const SYSTEM_FIGURE_SPACER = 'spacer';

// Synthetic pool shown in the figure picker when swapping a card with alternatives.
// It is not a real pool, so it can never be part of the enabled-pools set;
// the picker template carves it out of the visibility gate explicitly.
export const ALTS_POOL_ID = 'alts';

const KEY_ENABLED_POOLS = 'pools.enabled';

const FormationPoolDto = z.object({
  id: z.coerce.string(),
  name: z.string(),
  baseUrl: z.string().optional(),
  styles: z.object({
    card: z.string().optional(),
    sequence: z.string().optional(),
  }).optional(),
  badges: z.boolean().default(false),
  get pools() { return z.array(FormationPoolGroupDto).optional(); },
  get figures() { return z.array(FigureDescriptorDto) },
});

const FormationPoolGroupDto = z.object({
  id: z.coerce.string(),
  name: z.string().optional(),
  figures: z.array(z.coerce.string()),
});

const FigureDescriptorDto = z.object({
  id: z.coerce.string(),
  name: z.string().optional(),
  badge: z.union([z.boolean(), z.coerce.string()]).optional(),
  src: singleOrArray(z.string()),
  compress: singleOrArray(z.number()).optional(),
  alt: singleOrArray(z.coerce.string()).optional(),
});

function singleOrArray<T extends z.ZodType>(t: T) {
  return z.union([z.array(t), t])
    .transform((x): z.infer<T>[] => Array.isArray(x) ? x : [x]);
}

type FormationPoolDto = z.infer<typeof FormationPoolDto>;
type FormationPoolGroupDto = z.infer<typeof FormationPoolGroupDto>;
type FigureDescriptorDto = z.infer<typeof FigureDescriptorDto>;

export interface FigureDescriptor {
  id: FigureId;
  name?: string;
  badge?: string;
  src: string[];
  compress: number[];
  alt: string[];
  styles?: {
    card?: string;
    sequence?: string;
  };
}

export interface FormationPool {
  id: FormationPoolId;
  name: string;
  pools: FormationPoolGroup[];
  figures: Map<FigureId, FigureDescriptor>;
}

export interface FormationPoolGroup {
  id: string;
  name?: string;
  figures: FigureDescriptor[];
}

export interface PoolMetadata {
  url: string;
  id?: string;
}

export type FormationPoolResource = LazyResource<FormationPool, PoolMetadata>;
export type FormationPools = ReadonlyMap<FormationPoolId, FormationPoolResource>;

const EnabledPools = z.array(z.string());
type EnabledPools = z.infer<typeof EnabledPools>;

@Injectable({
  providedIn: 'root',
})
export class FormationProviderService {
  #client = inject(HttpClient);
  #injector = inject(Injector);

  #formationPools = new SignalMap<FormationPoolId, FormationPoolResource>();
  #enabledPools: SignalSet<string>;

  #handledLoads = new Set<string>();

  get enabledPools(): Set<string> {
    return this.#enabledPools;
  }

  constructor() {
    this.#enabledPools = this.#initEnabledPools(['fs4', 'fs8']);
  }

  #initEnabledPools(defaultValue: string[]) {
    const storage = injectLocalStorage<string[]>(KEY_ENABLED_POOLS);

    const parseResult = EnabledPools.safeDecode(storage()!);
    if (!parseResult.success)
      console.warn('Invalid value in local storage %s:', KEY_ENABLED_POOLS, storage());

    const result = new SignalSet(parseResult.success ? parseResult.data : defaultValue);
    effect(() => storage.set(Array.from(result)));

    return result;
  }

  isPoolEnabled(id: FormationPoolId) {
    return this.#enabledPools.has(id);
  }

  enablePool(id: FormationPoolId) {
    this.#enabledPools.add(id);
  }

  disablePool(id: FormationPoolId) {
    this.#enabledPools.delete(id);
  }

  getPools(): FormationPools {
    return this.#formationPools;
  }

  getPoolResource(id: FormationPoolId): FormationPoolResource | undefined {
    return this.#formationPools.get(id);
  }

  getPool(id: FormationPoolId): Signal<FormationPool | null> {
    return computed(() => {
      const resource = this.#formationPools.get(id);
      return resource ? (resource() ?? null) : null;
    });
  }

  setPool(id: FormationPoolId, pool?: FormationPoolResource) {
    if (pool) {
      this.#formationPools.set(id, pool);
    } else {
      this.#formationPools.delete(id);
    }
  }

  getPoolGroups(id: FormationPoolId): Signal<FormationPoolGroup[] | null> {
    return computed(() => {
      const pool = this.getPool(id)();
      return pool?.pools ?? null;
    });
  }

  getFigure(id: FormationPoolId, shape: FigureId): Resource<FigureDescriptor> {
    function makeSnapshot(status: string) {
      return <any>{
        status
      };
    }

    return resourceFromSnapshots(
      computed((): ResourceSnapshot<FigureDescriptor> => {
        const pool = this.#formationPools.get(id);
        if (!pool)
          return makeSnapshot('error');

        const status = pool.status();
        if (status === 'idle')
          pool.value();

        if (status === 'loading' || status === 'idle')
          return makeSnapshot('loading');

        if (status === 'error')
          return makeSnapshot('error');

        const figure = pool()!.figures.get(shape);
        if (!figure)
          return makeSnapshot('error');

        return {
          status: 'resolved',
          value: figure,
        };
      })
    );
  }

  #fetchPool(url: string, mapAs?: string, abortSignal?: AbortSignal): Promise<FormationPool> {
    const request$ = this.#client
      .get<FormationPoolDto>(url, {
        observe: 'response',
        responseType: 'json',
        ...(abortSignal ? { signal: abortSignal } : {}),
      })
      .pipe(
        map((response: HttpResponse<FormationPoolDto>) => {
          if (response.body && response.responseType !== 'error')
            return response.body;

          throw new Error(`Error fetching pool=${mapAs} url=${url}`);
        }),
        map(poolDto => convert(poolDto, { url, mapAs })),
        tap(pool => console.log('Loaded pool', pool.id, pool)),
      );

    return firstValueFrom(request$);
  }

  load(url: string, options: { mapAs: FormationPoolId; lazy: true }): Promise<void>;
  load(url: string, options?: { mapAs?: FormationPoolId }): Promise<void>;
  load(urls: (string | { url: string; mapAs: string })[], options?: { lazy?: boolean }): Promise<void>;
  async load(
    urlOrUrls: string | (string | { url: string; mapAs: string })[],
    options?: { mapAs?: FormationPoolId; lazy?: boolean }
  ): Promise<void> {
    if (Array.isArray(urlOrUrls)) {
      if (!urlOrUrls.length)
        return;

      const lazy = options?.lazy === true;

      await Promise.all(
        urlOrUrls.map(urlOrUrlObject => {
          let url: string;
          let mapAs: string | undefined;

          if (typeof urlOrUrlObject === 'string') {
            url = urlOrUrlObject;
            mapAs = undefined;
          } else {
            url = urlOrUrlObject.url;
            mapAs = urlOrUrlObject.mapAs;
          }

          if (lazy && !mapAs)
            throw new Error(`mapAs is not specified for lazy load: ${url}`);

          return this.load(url, <any>{ mapAs, lazy });
        })
      );

      return;
    }

    const url = urlOrUrls;
    const isLazy = options?.lazy === true;
    const mapAs = options?.mapAs;
    const alreadyHandled = this.#handledLoads.size === this.#handledLoads.add(`${mapAs}:${url}`).size;

    const tcs = Promise.withResolvers<void>();
    if (isLazy || alreadyHandled)
      tcs.resolve();

    if (!alreadyHandled) {
      const resource = lazyResource<FormationPool, undefined, PoolMetadata>({
        request: () => undefined,
        lazy: isLazy,
        injector: this.#injector,
        metadata: { url, id: mapAs },
        loader: async (_, abortSignal) => {
          try {
            const pool = await this.#fetchPool(url, mapAs, abortSignal);
            if (!mapAs)
              this.setPool(pool.id, resource);

            return pool;
          } catch (e) {
            this.#injector.get(ErrorHandler).handleError(e);
            throw e;
          } finally {
            tcs.resolve();
          }
        },
      });

      if (mapAs)
        this.setPool(mapAs, resource);
    }

    await tcs.promise;
  }
}

interface PoolConversionContext {
  readonly url: string;
  readonly mapAs?: string;
}

interface FigureConversionContext {
  readonly pool: FormationPoolDto;
  readonly figure: FigureDescriptorDto;
  readonly figureId: string;
  readonly url: string;
}

function convert(poolDto: FormationPoolDto, context: PoolConversionContext) {
  poolDto = FormationPoolDto.decode(poolDto);

  const result: Map<FigureId, FigureDescriptor> = new Map();

  for (const item of poolDto.figures) {
    const itemContext = <FigureConversionContext>{
      pool: poolDto,
      figure: item,
      url: context.url,
      figureId: item.id,
    };

    result.set(item.id, {
      id: item.id,
      name: item.name,
      badge: convertBadge(itemContext),
      src: convertSrc(itemContext),
      compress: convertCompress(itemContext),
      alt: convertAlt(itemContext),
      styles: poolDto.styles,
    });
  }

  let groups: FormationPoolGroup[];
  if (poolDto.pools && poolDto.pools.length) {
    groups = poolDto.pools.map(group => (<FormationPoolGroup>{
      id: String(group.id),
      name: group.name,
      figures: group.figures.map(figureId => result.get(String(figureId))),
    }));

    // Sanity check of the data
    const allFigures = new Set(result.values());
    for (const group of groups) {
      for (const figure of group.figures) {
        allFigures.delete(figure);
      }
    }

    if (allFigures.size) {
      console.warn(
        'Pool definition contains unreferenced figures; pool: %s, figures: [%s]',
        context.url,
        [...allFigures].map(x => x.id)
      );
    }
  } else {
    groups = [<FormationPoolGroup>{
      id: '0',
      name: 'All figures',
      figures: poolDto.figures.map(x => result.get(String(x.id))),
    }];
  }

  return <FormationPool>{
    id: context.mapAs ?? poolDto.id,
    name: poolDto.name,
    pools: groups,
    figures: result,
  };
}

function convertAlt({ figure, url, pool }: FigureConversionContext) {
  if (figure.alt == null || !figure.alt.length)
    return [];

  let result = figure.alt;

  if (result.some(x => x == null || !pool.figures.some(y => y.id === x))) {
    console.warn(
      'Pool definition contains invalid alt reference; pool: %s, figure: %s, alt: %O',
      url,
      figure.id,
      figure.alt
    );
  }

  const containsSelf = result.some(x => x == figure.id);

  // Add self to the list of alts (only if other alts exist).
  // Self will only ever be contained with other alts. If only self was specified, alts are removed.
  if (result.length === 1 && containsSelf) {
    result = [];
  } else if (!containsSelf) {
    result.push(figure.id);
  }

  return result;
}

function convertBadge({ pool, figure, figureId }: FigureConversionContext): string | undefined {
  let result: string | undefined = undefined;

  // Setting from root of the file is taken first. It can be overwritten on individual figure level.
  // By default, the Id is taken, but 'badge' can also be string which could override this.
  if (pool.badges)
    result = figureId;

  if (figure.badge !== undefined) {
    if (figure.badge === null || figure.badge === false) {
      result = undefined;
    } else if (figure.badge === true) {
      result = figureId;
    } else {
      result = figure.badge;
    }
  }

  return result;
}

function convertCompress({ figure, url }: FigureConversionContext) {
  if (figure.compress == null)
    return [];

  const result: number[] = [];

  let hasError = false;
  for (const id of figure.compress) {
    if (typeof id !== 'number' || id < 0 || id >= figure.src.length) {
      hasError = true;
      continue;
    }

    result.push(id);
  }

  if (hasError) {
    console.warn(
      'Pool definition contains invalid compress reference; pool: %s, figure: %s, compress: %O',
      url,
      figure.id,
      figure.compress
    );
  }

  return result;
}

function convertSrc({ pool, figure, url }: FigureConversionContext) {
  if (figure.src == null) {
    console.error('Pool definition contains null url; pool: %s, figure: %s', url, figure.id);
    return null!;
  }

  if (!pool.baseUrl)
    return figure.src;

  return figure.src.map(x => pool.baseUrl + x);
}
