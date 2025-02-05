import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { map, Observable, share } from 'rxjs';

export type FormationPoolId = string;
export type FigureId = string;

export const POOL_SYSTEM = 'SYSTEM';
export const SYSTEM_FIGURE_SPACER = 'spacer';

interface FigureDescriptorDto {
  id: FigureId;
  name?: string;
  badge?: boolean | string;
  src: string | string[];
  compress?: number | number[];
  alt?: string | string[];
};

interface FormationPoolDto {
  id: FormationPoolId;
  name: string;
  baseUrl?: string;
  styles?: { card?: string; sequence?: string };
  badges?: boolean,
  pools?: FormationPoolGroupDto[];
  figures: FigureDescriptorDto[];
}

interface FormationPoolGroupDto {
  id: string | number;
  name?: string;
  figures: string[];
}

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

export interface FormationPools extends ReadonlyMap<FormationPoolId, FormationPool> {
}

export interface FormationPoolGroup {
  id: string;
  name?: string;
  figures: FigureDescriptor[];
}

@Injectable({
  providedIn: 'root',
  deps: [],
})
export class FormationProviderService {

  private _formationPools = new Map<FormationPoolId, FormationPool>();

  constructor(private client: HttpClient) { }

  getPools(): FormationPools {
    return this._formationPools;
  }

  getPool(pool: FormationPoolId): FormationPool | null {
    return this._formationPools.get(pool) ?? null;
  }

  getPoolGroups(pool: FormationPoolId): FormationPoolGroup[] | null {
    return this.getPool(pool)?.pools ?? null;
  }

  getFigure(pool: FormationPoolId, shape: FigureId): FigureDescriptor {
    const selectedPool = this.getPool(pool);
    if (!selectedPool)
      throw Error(`Pool '${pool}' does not exist.`);

    const selectedShape = selectedPool.figures.get(shape);
    if (!selectedShape)
      throw Error(`Shape '${shape}' does not exist in pool '${pool}'.`);

    return selectedShape;
  }

  load(url: string, mapAs?: string): Observable<FormationPool | null> {
    const request$ = this.client.get<FormationPoolDto>(url, { observe: 'response', responseType: 'json' })
      .pipe(
        map(response => response.body),
        map(poolDto => {
          if (!poolDto)
            return null;

          const result: Map<FigureId, FigureDescriptor> = new Map();

          for (const item of poolDto.figures) {
            const id = `${item.id}`;
            result.set(id, {
              id: id,
              name: item.name,
              badge: (() => {
                let result: string | undefined = undefined;

                // Setting from root of the file is taken first. It can be overwritten on individual figure level.
                // By default, the Id is taken, but 'badge' can also be string which could override this.
                if (poolDto.badges)
                  result = id;

                if (item.badge !== undefined) {
                  if (item.badge === null || item.badge === false) {
                    result = undefined;
                  }
                  else if (item.badge === true) {
                    result = id;
                  }
                  else {
                    result = item.badge;
                  }
                }

                return result;
              })(),
              src: (() => {
                if (item.src == null) {
                  console.error('Pool definition contains null url; pool: %s, figure: %s', url, item.id);
                  return null!;
                }

                const result =
                  Array.isArray(item.src)
                    ? item.src
                    : [item.src];

                if (!poolDto.baseUrl)
                  return result;

                return result.map(x => poolDto.baseUrl + x);
              })(),
              compress: (() => {
                if (item.compress == null)
                  return [];

                if (!Array.isArray(item.compress))
                  item.compress = [item.compress];

                let result: number[] = [];

                let hasError = false;
                for (const id of item.compress) {
                  if (typeof id !== 'number' || id < 0 || id >= item.src.length) {
                    hasError = true;
                    continue;
                  }

                  result.push(id);
                }

                if (hasError)
                  console.warn('Pool definition contains invalid compress reference; pool: %s, figure: %s, compress: %O', url, item.id, item.compress);

                return result;
              })(),
              alt: (() => {
                if (item.alt == null)
                  return [];

                let result = item.alt;
                if (!Array.isArray(result))
                  result = [result];

                if (result.length) {
                  if (result.some(x => x == null))
                    console.warn('Pool definition contains invalid alt reference; pool: %s, figure: %s, alt: %O', url, item.id, item.alt);

                  const containsSelf = result.some(x => x == item.id);

                  // Add self to the list of alts (only if other alts exist).
                  // Self will only ever be contained with other alts. If only self was specified, alts are removed.
                  if (result.length === 1 && containsSelf) {
                    result = [];
                  } else if (!containsSelf) {
                    result.push(item.id);
                  }
                }

                return result;
              })(),
              styles: poolDto.styles,
            });
          }

          let groups: FormationPoolGroupDto[];
          if (poolDto.pools && poolDto.pools.length) {
            groups = poolDto.pools;
          }
          else {
            groups = [{
              id: '0',
              name: 'All figures',
              figures: poolDto.figures.map(x => x.id),
            }];
          }

          mapAs ??= poolDto.id;

          return <FormationPool>{
            id: mapAs,
            name: poolDto.name,
            pools: groups.map(group => (<FormationPoolGroup>{
              id: String(group.id),
              name: group.name,
              figures: group.figures.map(figureId => result.get(String(figureId))),
            })),
            figures: result,
          };
        }),
        share(),
      );

    request$.subscribe(async pool => {
      if (!pool)
        return;

      this._formationPools.set(pool.id, pool);

      console.log('Loaded pool', mapAs, pool);
    });

    return request$;
  }
}
