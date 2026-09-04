import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { EMPTY, forkJoin, ignoreElements, map, Observable, of, shareReplay, tap } from 'rxjs';
import { z } from 'zod';

export type FormationPoolId = string;
export type FigureId = string;

export const POOL_SYSTEM = 'SYSTEM';
export const SYSTEM_FIGURE_SPACER = 'spacer';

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
};

export interface FormationPool {
  id: FormationPoolId;
  name: string;
  pools: FormationPoolGroup[];
  figures: Map<FigureId, FigureDescriptor>;
}

export type FormationPools = ReadonlyMap<FormationPoolId, Observable<FormationPool>>;

export interface FormationPoolGroup {
  id: string;
  name?: string;
  figures: FigureDescriptor[];
}

const EnabledPools = z.codec(
  z.array(z.string()),
  z.set(z.string()),
  {
    decode: (arr) => new Set(arr),
    encode: (set) => Array.from(set),
  }
);

type EnabledPools = z.infer<typeof EnabledPools>;

@Injectable({
  providedIn: 'root',
})
export class FormationProviderService {
  #client = inject(HttpClient);

  #formationPools = new Map<FormationPoolId, Observable<FormationPool>>();
  #enabledPools: EnabledPools;

  get enabledPools(): ReadonlySet<string> {
    return this.#enabledPools;
  }

  constructor() {
    this.#enabledPools = this.#initEnabledPools(['fs4', 'fs8']);
  }

  #initEnabledPools(defaultValue: string[]) {
    const result = EnabledPools.safeParse(JSON.parse(localStorage.getItem(KEY_ENABLED_POOLS)!));
    if (result.success) {
      return result.data;
    }
    else {
      console.warn('Parse KEY_ENABLED_POOLS failed', result.error);
      return new Set(defaultValue);
    }
  }

  #persistEnabledPools() {
    const json = JSON.stringify(EnabledPools.encode(this.#enabledPools));
    localStorage.setItem(KEY_ENABLED_POOLS, json);
  }

  isPoolEnabled(id: FormationPoolId) {
    return this.#enabledPools.has(id);
  }

  enablePool(id: FormationPoolId) {
    this.#enabledPools.add(id);
    this.#persistEnabledPools();
  }

  disablePool(id: FormationPoolId) {
    this.#enabledPools.delete(id);
    this.#persistEnabledPools();
  }

  getPools(): FormationPools {
    return this.#formationPools;
  }

  getPool(id: FormationPoolId): Observable<FormationPool | null> {
    const result = this.#formationPools.get(id);
    return result ? result : of(null);
  }

  setPool(id: FormationPoolId, pool?: Observable<FormationPool>) {
    if (pool) {
      this.#formationPools.set(id, pool);
    }
    else {
      this.#formationPools.delete(id);
    }
  }

  getPoolGroups(id: FormationPoolId): Observable<FormationPoolGroup[] | null> {
    return this.getPool(id)
      .pipe(
        map(x => x?.pools ?? null));
  }

  getFigure(id: FormationPoolId, shape: FigureId): Observable<FigureDescriptor> {
    return this.getPool(id)
      .pipe(
        map(selectedPool => {
          if (!selectedPool)
            throw Error(`Pool '${id}' does not exist.`);

          const selectedShape = selectedPool.figures.get(shape);
          if (!selectedShape)
            throw Error(`Shape '${shape}' does not exist in pool '${id}'.`);

          return selectedShape;
        })
      );
  }

  #fetch(url: string, mapAs?: string) {
    return this.#client.get<FormationPoolDto>(url, { observe: 'response', responseType: 'json' })
      .pipe(
        map(response => {
          if (response.body)
            return response.body;

          throw new Error(`Error fetching pool=${mapAs} url=${url}`);
        }),
        map(poolDto => convert(poolDto, { url, mapAs })),
        tap(pool => console.log('Loaded pool', pool.id, pool)),
        shareReplay(1),
      );
  }

  load(url: string, options: { mapAs: FormationPoolId, lazy: true }): Observable<void>;
  load(url: string, options?: { mapAs?: FormationPoolId }): Observable<void>;
  load(urls: (string | { url: string, mapAs: string })[], options?: { lazy?: boolean }): Observable<void>;
  load(
    urlOrUrls: string | (string | { url: string, mapAs: string })[],
    options?: { mapAs?: FormationPoolId | (FormationPoolId | null)[], lazy?: true }
  ): Observable<void> {

    if (Array.isArray(urlOrUrls)) {
      if (!urlOrUrls.length)
        return EMPTY;

      const lazy = options?.lazy === true;

      return forkJoin(
        urlOrUrls.map(
          urlOrUrlObject => {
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
              throw Error(`mapAs is not specified for lazy load : ${url}`);

            return this.load(url, <object>{ mapAs, lazy });
          }))
        .pipe(
          ignoreElements(),
        );
    }

    const url = urlOrUrls;

    if (options && options.lazy) {
      const mapAs = <string>options.mapAs;

      const pool$ = this.#fetch(url, mapAs);
      this.setPool(mapAs, pool$);

      return EMPTY;
    }
    else {
      const mapAs = <string | undefined>options?.mapAs;

      const pool$ = this.#fetch(url, mapAs)
        .pipe(
          tap(pool => this.setPool(pool.id, of(pool))),
          ignoreElements(),
        );

      // Fetch it immediately
      pool$.subscribe();

      return pool$;
    }
  }
}

interface PoolConversionContext {
  readonly url: string,
  readonly mapAs?: string,
}

interface FigureConversionContext {
  readonly pool: FormationPoolDto,
  readonly figure: FigureDescriptorDto,
  readonly figureId: string,
  readonly url: string,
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

    if (allFigures.size)
      console.warn('Pool definition contains unreferenced figures; pool: %s, figures: [%s]', context.url, [...allFigures].map(x => x.id));
  }
  else {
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

  if (result.some(x => x == null || !pool.figures.some(y => y.id === x)))
    console.warn('Pool definition contains invalid alt reference; pool: %s, figure: %s, alt: %O', url, figure.id, figure.alt);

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
    }
    else if (figure.badge === true) {
      result = figureId;
    }
    else {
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

  if (hasError)
    console.warn('Pool definition contains invalid compress reference; pool: %s, figure: %s, compress: %O', url, figure.id, figure.compress);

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
