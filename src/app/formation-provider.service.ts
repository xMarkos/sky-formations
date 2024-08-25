import { Injectable } from '@angular/core';

export type FormationPool = string;
export type FormationShape = string;
export type Formation = {
  id: string,
  name?: string,
  url: string,
};

const fs4Pool = [
  makeFormation('A', 'Unipod'),
  makeFormation('B', 'Stairstep diamond'),
  makeFormation('C', 'Murphy flake'),
  makeFormation('D', 'Yuan'),
  makeFormation('E', 'Meeker'),
  makeFormation('F', 'Open accordian'),
  makeFormation('G', 'Cataccord'),
  makeFormation('H', 'Bow'),
  makeFormation('J', 'Donut'),
  makeFormation('K', 'Hook'),
  makeFormation('L', 'Adder'),
  makeFormation('M', 'Star'),
  makeFormation('N', 'Crank'),
  makeFormation('O', 'Satellite'),
  makeFormation('P', 'Sidebody'),
  makeFormation('Q', 'Phalanx'),
]

function makeFormation(id: string, name: string): Formation {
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
      [key: FormationShape]: Formation,
    },
  };

  constructor() {
    this._formations = {
      'FS4': (function () {
        const result: { [key: FormationShape]: Formation } = {};

        for (const item of fs4Pool) {
          result[item.id] = {
            id: item.id,
            name: item.name,
            url: `img/fs4/${item.id}.png`,
          };
        }

        for (let i = 1; i <= 22; i++) {
          result[i] = {
            id: i.toString(),
            name: i.toString(),
            url: `img/fs4/${i}.png`,
          };
        }

        return result;
      })(),
    };
  }

  getFormation(pool: FormationPool, shape: FormationShape): Formation {
    pool = pool.toUpperCase();
    shape = shape.toUpperCase();

    const selectedPool = this._formations[pool];
    if (!selectedPool)
      throw Error(`Pool '${pool}' does not exist.`);

    const selectedShape = selectedPool[shape];
    if (!selectedShape)
      throw Error(`Shape '${shape}' does not exist in pool '${pool}'.`);

    return selectedShape;
  }
}
