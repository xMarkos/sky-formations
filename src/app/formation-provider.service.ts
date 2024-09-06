import { Injectable } from '@angular/core';

export type FormationPoolId = string;
export type FigureId = string;

export interface Figure {
  id: FigureId;
  name?: string;
  src: string | string[];
};

interface FormationPool {
  id: FormationPoolId;
  name: string;
  baseUrl?: string;
  figures: Figure[];
}

function makeFormation(id: string, name: string): Figure {
  return {
    id,
    name,
    src: null!,
  };
}

@Injectable({
  providedIn: 'root'
})
export class FormationProviderService {

  private _formations: {
    [key: FormationPoolId]: {
      [key: FigureId]: Figure,
    },
  } = {};

  getFormation(pool: FormationPoolId, shape: FigureId): Figure {
    // pool = pool.toUpperCase();
    // shape = shape.toUpperCase();

    const selectedPool = this._formations[pool];
    if (!selectedPool)
      throw Error(`Pool '${pool}' does not exist.`);

    const selectedShape = selectedPool[shape];
    if (!selectedShape)
      throw Error(`Shape '${shape}' does not exist in pool '${pool}'.`);

    return selectedShape;
  }

  async load(url: string, mapAs?: string): Promise<FormationPool | null> {
    const response = await fetch(url);

    if (!response.ok) {
      console.error(`Could not fetch pool at URL ${url}`);
      return null;
    }

    const pool = <FormationPool>await response.json();

    const poolLookup: {
      [key: FigureId]: Figure,
    } = {};

    for (const item of pool.figures) {
      poolLookup[item.id] = {
        id: item.id,
        name: item.name,
        src: (() => {
          const result =
            Array.isArray(item.src)
              ? item.src
              : [item.src];

          if (!pool.baseUrl)
            return result;

          return result.map(x => pool.baseUrl + x);
        })(),
      };
    }

    mapAs ??= pool.id;
    this._formations[mapAs] = poolLookup;

    console.log('Loaded pool', mapAs, poolLookup);

    return pool;
  }
}
