import { moveItemInArray } from '@angular/cdk/drag-drop';
import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, forkJoin, map, tap } from 'rxjs';
import { FormationProviderService } from './formation-provider.service';
import { SequenceDecoder } from './sequence-decoder';
import { ActivatedRoute, Router } from '@angular/router';

export interface Figure {
  pool: string;
  figure: string;
}

export interface Sequence {
  name?: string;
  figures: Figure[];
}

@Injectable({
  providedIn: 'root'
})
export class AppStateService {

  private readonly initializing = new BehaviorSubject<boolean>(true);
  public readonly initializing$ = this.initializing.asObservable();

  private readonly urlFragment = new BehaviorSubject<string>('');
  public readonly urlFragment$ = this.urlFragment.asObservable();

  private readonly sequences = new BehaviorSubject<Sequence[]>([]);
  public readonly sequences$: Observable<Sequence[]> = this.sequences.asObservable();

  constructor(formationProvider: FormationProviderService, private decoder: SequenceDecoder, router: Router) {
    forkJoin([
      formationProvider.load('definitions/fs4.yaml'),
      formationProvider.load('definitions/fs8.yaml'),
    ]).subscribe(_ => {
      this.initializing.next(false);
    });

    addEventListener('hashchange', ev => this.handleHashChange(ev.newURL));
    this.handleHashChange(window.location.hash);

    router.events.subscribe(event => {
      console.log('router.events fired', event);
    });

    // route.fragment.subscribe(value => {
    //   console.log('route.fragment changed:', value);
    // });

    // route.paramMap
    //   .pipe(
    //     map(params => params.get(':id')),
    //   )
    //   .subscribe(id => {
    //     console.log('route.params.id changed:', id);
    //   });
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

  setSequences(figures: Figure[][]) {
    const sequences: Sequence[] = [];

    for (const figures1 of figures) {
      sequences.push({
        name: `Round ${sequences.length + 1}`,
        figures: figures1,
      });
    }

    this.sequences.next(sequences);
    this.updateUrl(sequences);
  }

  setSequence(figures: Figure[], sequenceIdx: number) {
    this.addFigures(figures, sequenceIdx, 0, Infinity);
  }

  addFigures(figures: Figure[], sequenceIdx: number, cardIdx: number = -1, replaceCount = 1): void {
    this.updateSequence(sequenceIdx, sequence => {
      let result = [...sequence.figures];
      if (cardIdx === -1)
        cardIdx = result.length;

      result.splice(cardIdx, replaceCount, ...figures);

      return {
        ...sequence,
        figures: result,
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
    this.updateUrl(sequences);
  }

  private updateUrl(sequences: Sequence[]) {
    const sequenceString = this.encodeSequenceString(sequences);
    history.replaceState({}, '', '#' + (sequenceString ?? ''));
  }

  private encodeSequenceString(sequences?: Sequence[]): string | undefined {
    if (!sequences)
      return;

    return this.decoder.encode(sequences);
  }
}
