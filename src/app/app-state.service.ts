import { moveItemInArray } from '@angular/cdk/drag-drop';
import { effect, inject, Injectable, signal } from '@angular/core';
import { FormationProviderService } from './formation-provider.service';
import { ExternalDefinition, Figure, Sequence, SequenceDecoder } from './sequence-decoder';

// Forward the types so that they don't have to import sequence-decoder
export type { Figure, Sequence };

@Injectable({
  providedIn: 'root'
})
export class AppStateService {
  readonly #decoder = inject(SequenceDecoder);

  readonly #initializing = signal(1);
  readonly initializing = this.#initializing.asReadonly();

  readonly #urlFragment = signal('');
  readonly #externalDefinitions = signal<ExternalDefinition[]>([]);

  readonly #sequences = signal<Sequence[]>([]);
  readonly sequences = this.#sequences.asReadonly();

  constructor() {
    const formationProvider = inject(FormationProviderService);

    formationProvider.load([
      { url: 'definitions/fs4.yaml', mapAs: 'fs4' },
      { url: 'definitions/fs8.yaml', mapAs: 'fs8' },
      { url: 'definitions/fs2.yaml', mapAs: 'fs2' },
      { url: 'definitions/fs3.yaml', mapAs: 'fs3' },
      { url: 'definitions/fs10.yaml', mapAs: 'fs10' },
    ], { lazy: true })
      .then(() => this.#initializing.update(x => x - 1));

    effect(() => {
      for (const definition of this.#externalDefinitions()) {
        const lazy = definition.mapAs != null;
        const mapAs = definition.mapAs;
        const uri = definition.uri;

        this.#initializing.update(x => x + 1);

        formationProvider.load(uri, <any>{ mapAs, lazy })
          .then(() => this.#initializing.update(x => x - 1));
      }
    });

    addEventListener('hashchange', ev => this.#handleHashChange(ev.newURL));
    this.#handleHashChange(window.location.hash);
  }

  #handleHashChange(url: string) {
    const match = url.match(/#(.*)$/);
    const hash = decodeURIComponent(match ? match[1] : '');

    // Some browsers are eager to encode the fragment, so we just de-encode it back immediately.
    // Must be done in timeout otherwise our set change will not make it to the address bar.
    setTimeout(() => {
      const hash = this.#urlFragment();
      if (hash !== '' && window.location.hash !== `#${hash}`) {
        console.log('De-uglified fragment %s <- %s', hash, window.location.hash);
        this.#setBrowserUrlFragment(hash);
      }
    });

    this.#urlFragment.set(hash);
    this.#populateSequencesFromHash(hash);
  }

  #populateSequencesFromHash(hash: string) {
    const data = this.#decoder.decode(hash);
    this.#externalDefinitions.set(data.definitions);
    this.#sequences.set(data.sequences);
  }

  moveSequence(sequenceIdx: number, newIndex: number): void {
    this.#updateSequences(sequences => {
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

  deleteFigures(sequenceIdx: number, figureIndexes: number[]): void {
    this.#updateSequence(sequenceIdx, sequence => {
      const figures = [...sequence.figures];

      for (const idx of [...new Set(figureIndexes)].sort((a, b) => b - a)) {
        figures.splice(idx, 1);
      }

      return { ...sequence, figures };
    });
  }

  addFigures(figures: Figure[], sequenceIdx: number, cardIdx: number = -1, replace = true): void {
    this.#updateSequence(sequenceIdx, sequence => {
      const result = [...sequence.figures];
      if (cardIdx === -1)
        cardIdx = result.length;

      result.splice(cardIdx, replace ? 1 : 0, ...figures);

      return {
        ...sequence,
        figures: result,
      };
    });
  }

  moveFigure(sequenceIdx: number, oldIndex: number, newIndex: number): void {
    this.#updateSequence(sequenceIdx, sequence => {
      const figures = [...sequence.figures];
      moveItemInArray(figures, oldIndex, newIndex);
      return { ...sequence, figures };
    });
  }

  #updateSequence(sequenceIdx: number, action: (arg0: Sequence) => Sequence) {
    this.#updateSequences(sequences => {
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

  #updateSequences(action: (arg0: Sequence[]) => Sequence[] | false) {
    const sequences = action([...this.#sequences()]);
    if (sequences === false)
      return;

    // Not allowing 2 empty sequences in a row, not allowing empty sequence at the end.
    for (let i = 0; i < sequences.length; i++) {
      if (!sequences[i].figures.length && (i + 1 == sequences.length || !sequences[i + 1].figures.length))
        sequences.splice(i--, 1);
    }

    this.#sequences.set(sequences);

    const sequenceString = this.#encodeSequenceString(sequences);
    this.#setBrowserUrlFragment(sequenceString);
  }

  // Sets the actual URL in the browser.
  // Note: It does not trigger event hashchange.
  #setBrowserUrlFragment(fragment?: string | null) {
    history.replaceState({}, '', '#' + (fragment ?? ''));
  }

  #encodeSequenceString(sequences?: Sequence[]): string | undefined {
    if (!sequences)
      return;

    return this.#decoder.encode({
      sequences,
      definitions: this.#externalDefinitions(),
    });
  }
}
