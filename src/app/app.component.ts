import { CdkDragDrop } from '@angular/cdk/drag-drop';
import { AsyncPipe } from '@angular/common';
import { Component, OnDestroy, OnInit, TemplateRef, ViewChild, ViewEncapsulation } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatBottomSheet } from '@angular/material/bottom-sheet';
import { MatDialog } from '@angular/material/dialog';
import { MatIcon } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { RouterOutlet } from '@angular/router';
import * as rxjs from 'rxjs';
import { SwipeHelper } from '../touch/SwipeHelper';
import { AppStateService, Figure } from './app-state.service';
import { FigurePickerComponent, FigurePickerContext } from "./figure-picker/figure-picker.component";
import { FormationProviderService } from './formation-provider.service';
import { CardClickEvent, CardSwappingEvent, SequenceComponent } from "./sequence/sequence.component";

@Component({
  selector: 'sky-root',
  encapsulation: ViewEncapsulation.ShadowDom,
  imports: [RouterOutlet, SequenceComponent, MatSlideToggleModule,
    FormsModule, AsyncPipe, FigurePickerComponent, MatProgressSpinnerModule, MatIcon],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss'
})
export class AppComponent implements OnInit, OnDestroy {
  minimal: boolean = false;
  compress: boolean = false;
  editing: boolean = false;
  fullScreenAvailable = document.fullscreenEnabled;

  private _fullScreen!: boolean;
  get fullScreen() {
    return this._fullScreen;
  };

  initializing$: rxjs.Observable<boolean>;

  constructor(public state: AppStateService, private bottomSheet: MatBottomSheet, private lightbox: MatDialog, private formationProvider: FormationProviderService) {
    this.initializing$ = state.initializing$;
    this.handleFullScreenChange = this.handleFullScreenChange.bind(this);
  }

  ngOnInit(): void {
    document.addEventListener('fullscreenchange', this.handleFullScreenChange);
    this.handleFullScreenChange();
  }

  ngOnDestroy(): void {
    document.removeEventListener('fullscreenchange', this.handleFullScreenChange);
  }

  // card picking
  @ViewChild('picker')
  pickerRef!: TemplateRef<any>;

  openPicker(sequenceIdx: number, cardIdx: number = -1, showAltsOf: Figure | undefined = undefined) {
    if (!this.editing)
      return;

    const bottomSheet =
      this.bottomSheet.open<any, FigurePickerContext>(this.pickerRef, {
        data: {
          callbackContext: {
            sequenceIdx,
            cardIdx,
          },
          showAltsOf,
        },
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
      elBottomSheetContainer.removeEventListener('touchstart', touchEventCallback);
      elBottomSheetContainer.removeEventListener('touchmove', touchEventCallback);
    });
  }

  cardPickerCardClicked({ figure, context }: { figure: Figure, context: { sequenceIdx: number, cardIdx: number } }) {
    this.bottomSheet.dismiss();
    this.state.addFigures([figure], context.sequenceIdx, context.cardIdx);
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
    this.openPicker(sequenceIdx, event.index, event.figure);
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

  private handleFullScreenChange(ev: Event | null = null) {
    this._fullScreen = document.fullscreenElement != null;
  }

  async handleFullScreenRequest(enabled: boolean) {
    if (enabled) {
      this.editing = false;

      await document.documentElement.requestFullscreen({
        navigationUI: 'hide',
      });
    } else if (this.fullScreen) {
      await document.exitFullscreen();
    }
  }
}
