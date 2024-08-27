import { Injectable } from '@angular/core';
import def_fs4 from './definition_fs4.json';

export type FormationPool = string;
export type FormationShape = string;
export type FormationInfo = {
  id: string,
  name?: string,
  url: string[],
};

function makeFormation(id: string, name: string): FormationInfo {
  return {
    id,
    name,
    url: null!,
  };
}

@Injectable({
  providedIn: 'root'
})
export class FormationProviderService {

  private _formations: {
    [key: FormationPool]: {
      [key: FormationShape]: FormationInfo,
    },
  };

  constructor() {
    this._formations = {};

    this._formations[def_fs4.id] = (function () {
      const result: { [key: FormationShape]: FormationInfo } = {};

      for (const item of def_fs4.figures) {
        result[item.id] = {
          id: item.id,
          name: item.name,
          url: (() => {
            const result =
              Array.isArray(item.src)
                ? item.src
                : [item.src];

            return result.map(x => 'img/fs4/' + x);
          })(),
        };
      }

      return result;
    })();
  }

  getFormation(pool: FormationPool, shape: FormationShape): FormationInfo {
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
}
