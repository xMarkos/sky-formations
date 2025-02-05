import { CdkDragDrop } from '@angular/cdk/drag-drop';
import { AsyncPipe } from '@angular/common';
import { Component, OnInit, TemplateRef, ViewChild, ViewEncapsulation } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatBottomSheet } from '@angular/material/bottom-sheet';
import { MatDialog } from '@angular/material/dialog';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSlideToggleChange, MatSlideToggleModule } from '@angular/material/slide-toggle';
import { RouterOutlet } from '@angular/router';
import * as rxjs from 'rxjs';
import { SwipeHelper } from '../touch/SwipeHelper';
import { AppStateService, Figure } from './app-state.service';
import { FigurePickerComponent } from "./figure-picker/figure-picker.component";
import { FormationProviderService } from './formation-provider.service';
import { CardClickEvent, CardSwappingEvent, SequenceComponent } from "./sequence/sequence.component";

@Component({
  selector: 'sky-root',
  standalone: true,
  encapsulation: ViewEncapsulation.ShadowDom,
  imports: [RouterOutlet, SequenceComponent, MatSlideToggleModule,
    FormsModule, AsyncPipe, FigurePickerComponent, MatProgressSpinnerModule],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss'
})
export class AppComponent implements OnInit {
  minimalView: boolean = false;
  compress: boolean = false;
  editing: boolean = false;
  fullScreenAvailable = document.fullscreenEnabled;

  get fullScreen() {
    return document.fullscreenElement != null;
  };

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

  cardSwapping(sequenceIdx: number, event: CardSwappingEvent) {
    // TODO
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

  async handleFullScreenChange({ checked }: MatSlideToggleChange) {
    if (checked) {
      this.editing = false;

      await document.body.requestFullscreen({
        navigationUI: 'hide',
      });
    } else {
      await document.exitFullscreen();
    }
  }
}
