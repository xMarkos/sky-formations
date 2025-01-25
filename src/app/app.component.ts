import * as rxjs from 'rxjs';
import { Component, OnInit, TemplateRef, ViewChild } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { CardClickEvent, SequenceComponent } from "./sequence/sequence.component";
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { FormsModule } from '@angular/forms';
import { AsyncPipe } from '@angular/common';
import { FigurePickerComponent } from "./figure-picker/figure-picker.component";
import { MatBottomSheet } from '@angular/material/bottom-sheet';
import { CdkDragDrop, CdkDropList, moveItemInArray } from '@angular/cdk/drag-drop';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { AppStateService, Figure } from './app-state.service';
import { MatDialog } from '@angular/material/dialog';
import { FormationProviderService } from './formation-provider.service';
import { SwipeHelper } from '../touch/SwipeHelper';

@Component({
  selector: 'sky-root',
  standalone: true,
  imports: [RouterOutlet, SequenceComponent, MatSlideToggleModule,
    FormsModule, AsyncPipe, FigurePickerComponent, MatProgressSpinnerModule],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss'
})
export class AppComponent implements OnInit {
  title = 'Sky Formations';

  minimalView: boolean = false;
  editing: boolean = false;

  initializing$: rxjs.Observable<boolean>;

  constructor(public state: AppStateService, private bottomSheet: MatBottomSheet, private lightbox: MatDialog, private formationProvider: FormationProviderService) {
    this.initializing$ = state.initializing$;
  }

  ngOnInit(): void { }

  // card picking
  @ViewChild('picker')
  pickerRef!: TemplateRef<any>;

  openPicker(idx: number = -1) {
    if (!this.editing)
      return;

    const bottomSheet =
      this.bottomSheet.open(this.pickerRef, {
        data: { sequenceIdx: idx },
        closeOnNavigation: true,
        hasBackdrop: true,
      });

    const swipeHelper = new SwipeHelper();
    swipeHelper.onSwiped = direction => {
      if (direction === 'down')
        bottomSheet.dismiss();
    };

    const elBottomSheetContainer: Element = (<any>bottomSheet.containerInstance)._elementRef.nativeElement;

    elBottomSheetContainer.addEventListener('touchstart', touchEventCallback);
    elBottomSheetContainer.addEventListener('touchmove', touchEventCallback);

    function touchEventCallback(ev: Event) {

      if (elBottomSheetContainer.scrollTop === 0)
        swipeHelper.handleTouchEvent(<TouchEvent>ev);
    }

    bottomSheet.afterOpened().subscribe(() => {
      document.documentElement.style.overscrollBehavior = 'none';
    });

    bottomSheet.afterDismissed().subscribe(() => {
      document.documentElement.style.overscrollBehavior = '';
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

  // Lightbox
  @ViewChild('lightbox')
  lightboxRef!: TemplateRef<any>;

  openLightbox({ figure, subIndex }: CardClickEvent) {
    if (this.editing)
      return;

    this.lightbox.open(this.lightboxRef, {
      width: '90vmin',
      height: '90vmin',
      maxWidth: '90vw',
      maxHeight: '90vh',
      data: this.formationProvider.getFigure(figure.pool, figure.figure).src[subIndex],
    });
  }
}
