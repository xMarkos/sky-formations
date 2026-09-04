import { moveItemInArray } from '@angular/cdk/drag-drop';
import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { FormationProviderService } from './formation-provider.service';
import { SequenceDecoder } from './sequence-decoder';

export interface Figure {
  pool: string;
  figure: string;
}

export interface Sequence {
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

  constructor(formationProvider: FormationProviderService, private decoder: SequenceDecoder) {
    formationProvider.load([
      { url: 'definitions/fs4.yaml', mapAs: 'fs4' },
      { url: 'definitions/fs8.yaml', mapAs: 'fs8' },
      { url: 'definitions/fs2.yaml', mapAs: 'fs2' },
      { url: 'definitions/fs3.yaml', mapAs: 'fs3' },
    ], { lazy: true })
      .subscribe({
        complete: () => {
          this.initializing.next(false);
        },
      });

    addEventListener('hashchange', ev => this.handleHashChange(ev.newURL));
    this.handleHashChange(window.location.hash);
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
        figures: sequence.figures,
      });
    }

    this.sequences.next(result);
  }

  public moveSequence(sequenceIdx: number, newIndex: number): void {
    this.updateSequences(sequences => {
      if (newIndex < 0 || sequenceIdx === newIndex)
        return false;

      if (sequenceIdx === sequences.length - 1 && newIndex > sequenceIdx) {
        // Special case: moving last item beyond the end -> insert an empty row
        sequences.splice(sequenceIdx, 0, { figures: [] });
      }
      else {
        const sequence = sequenceIdx < sequences.length
          ? sequences.splice(sequenceIdx, 1)[0]
          : { figures: [] };

        sequences.splice(newIndex, 0, sequence);
      }

      return sequences;
    });
  }

  public deleteFigures(sequenceIdx: number, figureIndexes: number[]): void {
    this.updateSequence(sequenceIdx, sequence => {
      const figures = [...sequence.figures];

      for (const idx of [...new Set(figureIndexes)].sort((a, b) => b - a)) {
        figures.splice(idx, 1);
      }

      return { ...sequence, figures };
    });
  }

  public addFigures(figures: Figure[], sequenceIdx: number, cardIdx: number = -1, replace = true): void {
    this.updateSequence(sequenceIdx, sequence => {
      let result = [...sequence.figures];
      if (cardIdx === -1)
        cardIdx = result.length;

      result.splice(cardIdx, replace ? 1 : 0, ...figures);

      return {
        ...sequence,
        figures: result,
      };
    });
  }

  public moveFigure(sequenceIdx: number, oldIndex: number, newIndex: number): void {
    this.updateSequence(sequenceIdx, sequence => {
      const figures = [...sequence.figures];
      moveItemInArray(figures, oldIndex, newIndex);
      return { ...sequence, figures };
    });
  }

  private updateSequence(sequenceIdx: number, action: (arg0: Sequence) => Sequence) {
    this.updateSequences(sequences => {
      let sequence: Sequence = sequenceIdx === sequences.length
        ? { figures: [] }
        : sequences[sequenceIdx];

      sequence = action(sequence);

      if (sequence?.figures.length) {
        sequences[sequenceIdx] = sequence;
      } else {
        sequences.splice(sequenceIdx, 1);
      }

      return sequences;
    });
  }

  private updateSequences(action: (arg0: Sequence[]) => Sequence[] | false) {
    const sequences = action([...this.sequences.value]);
    if (sequences === false)
      return;

    // Not allowing 2 empty sequences in a row, not allowing empty sequence at the end
    for (let i = 0; i < sequences.length; i++) {
      if (!sequences[i].figures.length && (i + 1 == sequences.length || !sequences[i + 1].figures.length))
        sequences.splice(i--, 1);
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
