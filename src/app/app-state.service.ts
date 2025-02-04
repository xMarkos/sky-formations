import { moveItemInArray } from '@angular/cdk/drag-drop';
import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, forkJoin } from 'rxjs';
import { FormationProviderService } from './formation-provider.service';
import { SequenceDecoder } from './sequence-decoder';

export interface Figure {
  pool: string;
  figure: string;
}

export interface Sequence {
  name?: string;
  figures: Figure[];
}

interface SelectedIndex {
  selected: number;
  substates: SelectedIndex[];
}

export interface AppState {
  initializing$: Observable<boolean>;
  urlFragment$: Observable<string>;
  sequences$: Observable<Sequence[]>;
  cardPickerSelectedIndex$: Observable<number[]>;

  deleteFigures(sequenceIdx: number, figureIndexes: number[]): void;
  addFigures(sequenceIdx: number, figures: Figure[]): void;
  moveFigure(sequenceIdx: number, oldIndex: number, newIndex: number): void;

  selectCardPickerTab(index: number, level: number): void;
}

@Injectable({
  providedIn: 'root'
})
export class AppStateService implements AppState {

  private readonly initializing = new BehaviorSubject<boolean>(true);
  public readonly initializing$ = this.initializing.asObservable();

  private readonly urlFragment = new BehaviorSubject<string>('');
  public readonly urlFragment$ = this.urlFragment.asObservable();

  private readonly sequences = new BehaviorSubject<Sequence[]>([]);
  public readonly sequences$: Observable<Sequence[]> = this.sequences.asObservable();

  private readonly cardPickerIndexes: SelectedIndex;
  private readonly cardPickerSelectedIndex: BehaviorSubject<number[]>;
  public readonly cardPickerSelectedIndex$: Observable<number[]>;

  constructor(formationProvider: FormationProviderService, private decoder: SequenceDecoder) {
    forkJoin([
      formationProvider.load('definitions/fs4.yaml'),
      formationProvider.load('definitions/fs8.yaml'),
    ]).subscribe(_ => {
      this.initializing.next(false);
    });

    addEventListener('hashchange', ev => this.handleHashChange(ev.newURL));
    this.handleHashChange(window.location.hash);

    this.cardPickerIndexes = {
      selected: 0,
      substates: [
        {
          selected: 0,
          substates: [],
        }
      ],
    };

    this.cardPickerSelectedIndex = new BehaviorSubject<number[]>(this.getCardPickerIndexes());
    this.cardPickerSelectedIndex$ = this.cardPickerSelectedIndex.asObservable();
  }

  selectCardPickerTab(index: number, level: number): void {
    let cur = this.cardPickerIndexes;

    for (let curLevel = 0; level > curLevel; curLevel++) {
      this.ensureCardPickerIndex(cur);
      cur = cur.substates[cur.selected];
    }

    cur.selected = index;

    this.cardPickerSelectedIndex.next(this.getCardPickerIndexes());
  }

  private getCardPickerIndexes(): number[] {
    const result: number[] = [];

    let cur = this.cardPickerIndexes;
    while (cur) {
      result.push(cur.selected);
      cur = cur.substates[cur.selected];
    }

    return result;
  }

  private ensureCardPickerIndex(cur: SelectedIndex) {
    while (cur.selected >= cur.substates.length) {
      cur.substates.push({ selected: 0, substates: [] });
    }
  }

  private handleHashChange(url: string) {
    const match = url.match(/#(.*)$/);
    const hash = match ? match[1] : '';

    this.urlFragment.next(hash);
    this.populateSequencesFromHash(hash);
  }

  private populateSequencesFromHash(hash: string) {
    const result: Sequence[] = [];

    for (const sequence of this.decoder.decode(hash)) {
      result.push({
        name: sequence.name ?? `Round ${result.length + 1}`,
        figures: sequence.figures,
      });
    }

    this.sequences.next(result);
  }

  deleteFigures(sequenceIdx: number, figureIndexes: number[]): void {
    this.updateSequence(sequenceIdx, sequence => {
      const figures = [...sequence.figures];

      for (const idx of [...new Set(figureIndexes)].sort((a, b) => b - a)) {
        figures.splice(idx, 1);
      }

      return { ...sequence, figures };
    });
  }

  addFigures(sequenceIdx: number, figures: Figure[]): void {
    this.updateSequence(sequenceIdx, sequence => {
      return {
        ...sequence,
        figures: [...sequence.figures, ...figures],
      };
    });
  }

  moveFigure(sequenceIdx: number, oldIndex: number, newIndex: number): void {
    this.updateSequence(sequenceIdx, sequence => {
      const figures = [...sequence.figures];
      moveItemInArray(figures, oldIndex, newIndex);
      return { ...sequence, figures };
    });
  }

  private updateSequence(sequenceIdx: number, action: (arg0: Sequence) => Sequence) {
    const sequences = [...this.sequences.value];

    let sequence: Sequence = sequenceIdx === sequences.length
      ? <Sequence>{
        name: `Round ${sequences.length + 1}`,
        figures: [],
      }
      : sequences[sequenceIdx];

    sequence = action(sequence);

    if (sequence?.figures.length) {
      sequences[sequenceIdx] = sequence;
    } else {
      sequences.splice(sequenceIdx, 1);
    }

    this.sequences.next(sequences);

    const sequenceString = this.encodeSequenceString(sequences);
    history.replaceState({}, '', '#' + (sequenceString ?? ''));
  }

  private encodeSequenceString(sequences?: Sequence[]): string | undefined {
    if (!sequences)
      return;

    return this.decoder.encode(sequences);
  }
}
