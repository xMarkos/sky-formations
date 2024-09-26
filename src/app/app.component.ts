import * as rxjs from 'rxjs';
import { Component, OnInit, TemplateRef, ViewChild } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { CardComponent } from './card/card.component';
import { SequenceComponent } from "./sequence/sequence.component";
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { FormsModule } from '@angular/forms';
import { AsyncPipe } from '@angular/common';
import { FigurePickerComponent } from "./figure-picker/figure-picker.component";
import { MatBottomSheet } from '@angular/material/bottom-sheet';
import { CdkDragDrop, CdkDropList, moveItemInArray } from '@angular/cdk/drag-drop';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { AppStateService, Figure } from './app-state.service';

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

  initializing$: rxjs.Observable<boolean>;

  constructor(public state: AppStateService, private bottomSheet: MatBottomSheet) {
    this.initializing$ = state.initializing$;
  }

  ngOnInit(): void { }

  // card picking
  @ViewChild('picker')
  pickerRef!: TemplateRef<any>;

  openPicker(idx: number = -1) {
    if (!this.editing)
      return;

    this.bottomSheet.open(this.pickerRef, {
      data: { sequenceIdx: idx },
      closeOnNavigation: true,
      hasBackdrop: true,
    });
  }

  cardPickerCardClicked({ figure, context }: { figure: Figure, context: { sequenceIdx: number } }) {
    this.bottomSheet.dismiss();
    this.state.addFigures(context.sequenceIdx, [figure]);
  }

  // Dragging
  cardMoving(sequenceIdx: number, event: CdkDragDrop<Figure[], Figure[], Figure>) {
    // const containerChanged = container !== previousContainer;
    this.state.moveFigure(sequenceIdx, event.previousIndex, event.currentIndex);
  }

  cardRemoving(sequenceIdx: number, event: number[]) {
    this.state.deleteFigures(sequenceIdx, event);
  }
}
