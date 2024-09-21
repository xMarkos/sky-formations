import * as rxjs from 'rxjs';
import { Component, HostListener, NgZone, OnInit, TemplateRef, ViewChild } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { CardComponent } from './card/card.component';
import { SequenceComponent } from "./sequence/sequence.component";
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { FormsModule } from '@angular/forms';
import { SequenceDecoder, FigureDescriptor } from './sequence-decoder';
import { FigureId, FormationProviderService } from './formation-provider.service';
import { AsyncPipe } from '@angular/common';
import { FigurePickerComponent } from "./figure-picker/figure-picker.component";
import { MatBottomSheet } from '@angular/material/bottom-sheet';
import { CdkDragDrop, CdkDropList, moveItemInArray } from '@angular/cdk/drag-drop';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

interface Sequence {
  name?: string;
  pool: string;
  figures: string[];
}

@Component({
  selector: 'sky-root',
  standalone: true,
  imports: [RouterOutlet, CardComponent, SequenceComponent, MatSlideToggleModule, FormsModule, AsyncPipe, FigurePickerComponent, CdkDropList, MatProgressSpinnerModule],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss'
})
export class AppComponent implements OnInit {
  title = 'Sky Formations';

  minimalView: boolean = false;
  editing: boolean = false;

  populatedSequences?: Sequence[];
  sequenceString?: string;

  appInitializer$: rxjs.Observable<any>;

  constructor(formationProvider: FormationProviderService, private decoder: SequenceDecoder, private bottomSheet: MatBottomSheet, private zone: NgZone) {
    this.appInitializer$ = rxjs.from(formationProvider.load('definitions/fs4.yaml'));
  }

  @HostListener('window:hashchange', ['$event'])
  hashChanged(e: HashChangeEvent) {
    this.populateFromHash(e.newURL);
  }

  populateFromHash(hash: string) {
    const match = hash.match(/#(.*)$/);
    this.populatedSequences = [];

    if (match) {
      for (const sequence of this.decoder.decode(match[1])) {
        this.populatedSequences.push({
          name: `Round ${this.populatedSequences.length + 1}`,
          pool: sequence.length && sequence[0].poolId || null!,
          figures: sequence.map(x => x.figureId),
        });
      }
    }

    this.sequenceString = this.encodeSequenceString(this.populatedSequences);
  }

  encodeSequenceString(sequences?: Sequence[]): string | undefined {
    if (!sequences)
      return;

    return this.decoder.encode(
      sequences.map(seq => {
        return seq.figures.map(fig => <FigureDescriptor>{
          poolId: seq.pool,
          figureId: fig,
        })
      })
    );
  }

  ngOnInit(): void {
    if (window.location.hash) {
      this.populateFromHash(window.location.hash);
    } else {

      let idx = 1;
      this.populatedSequences = [
        {
          name: `Round ${idx++}`,
          pool: 'fs4',
          figures: 'ABCD'.split(''),
        },
        {
          name: `Round ${idx++}`,
          pool: 'fs4',
          figures: 'EFGH'.split(''),
        },
        {
          name: `Round ${idx++}`,
          pool: 'fs4',
          figures: 'JKLM'.split(''),
        },
        {
          name: `Round ${idx++}`,
          pool: 'fs4',
          figures: 'NOPQ'.split(''),
        },
        {
          name: `Round ${idx++}`,
          pool: 'fs4',
          figures: '1,2,3,4'.split(','),
        },
        {
          name: `Round ${idx++}`,
          pool: 'fs4',
          figures: '5,6,7,8'.split(','),
        },
        {
          name: `Round ${idx++}`,
          pool: 'fs4',
          figures: '9,10,11,12'.split(','),
        },
        {
          name: `Round ${idx++}`,
          pool: 'fs4',
          figures: '13,14,15,16'.split(','),
        },
        {
          name: `Round ${idx++}`,
          pool: 'fs4',
          figures: '17,18,19,20'.split(','),
        },
        {
          name: `Round ${idx++}`,
          pool: 'fs4',
          figures: '21,22'.split(','),
        },
      ];
    }
  }

  // card picking
  @ViewChild('picker')
  pickerRef!: TemplateRef<any>;

  editingIdx: number = -1;

  openPicker(idx: number = -1) {
    if (!this.editing)
      return;

    this.editingIdx = idx;
    this.bottomSheet.open(this.pickerRef, { data: idx });
  }

  cardPickerCardClicked({ poolId, figureId }: { poolId: string, figureId: string }) {
    this.bottomSheet.dismiss();

    const sequence = this.populatedSequences![this.editingIdx >= 0 ? this.editingIdx : this.populatedSequences!.length - 1];
    sequence.figures = [...sequence.figures, figureId];

    this.sequenceString = this.encodeSequenceString(this.populatedSequences);
    history.replaceState({}, '', '#' + (this.sequenceString ?? ''));
  }

  // Dragging
  cardMoving(sequenceIdx: number, event: CdkDragDrop<FigureId[], FigureId[], FigureId>) {
    const { container, previousContainer, currentIndex, previousIndex } = event;
    const containerChanged = container !== previousContainer;

    const sequence = this.populatedSequences![sequenceIdx];

    moveItemInArray(sequence.figures, previousIndex, currentIndex);
    sequence.figures = [...sequence.figures];

    this.sequenceString = this.encodeSequenceString(this.populatedSequences);
    history.replaceState({}, '', '#' + (this.sequenceString ?? ''));
  }

  cardRemoving(event: number[]) {

  }
}
