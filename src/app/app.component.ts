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

// Wakelock set to 45 minutes (i.e. 15 minute session ×2 + extra for delays)
const WakelockDuration = 2700000;
// const WakelockDuration = 20000;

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

    // Clear timer and wakelock; Note that handleWakeLockReleased() is called on release and clears both.
    if (this._wakelockSentinel)
      this._wakelockSentinel.release();
  }

  // Card picking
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

    const elBottomSheetContainer: Element = (<any>bottomSheet.containerInstance)._elementRef.nativeElement;

    const swipeHelper = new SwipeHelper({
      condition(ev: TouchEvent) {
        return elBottomSheetContainer.scrollTop === 0;
      }
    });
    swipeHelper.register(elBottomSheetContainer);
    swipeHelper.onSwiped = direction => {
      if (direction === 'down')
        bottomSheet.dismiss();
    };

    bottomSheet.afterOpened().subscribe(() => {
      document.documentElement.style.overscrollBehavior = 'none';
    });

    bottomSheet.afterDismissed().subscribe(() => {
      document.documentElement.style.overscrollBehavior = '';
      swipeHelper.unregister(elBottomSheetContainer);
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

  // Fullscreen and wakelock
  private async handleFullScreenChange(ev: Event | null = null) {
    this._fullScreen = document.fullscreenElement != null;

    if (this._fullScreen) {
      // Note: wakelock cannot be automatically requested here as it must come from user action.
    } else if (this._wakelockSentinel) {
      await this._wakelockSentinel.release();
    }
  }

  private _wakelockSentinel: WakeLockSentinel | null = null;
  private _wakelockTimer: number = 0;

  get wakelockRequested() {
    return !!(this._wakelockSentinel && !this._wakelockSentinel.released);
  }

  async handleFullScreenRequest(enabled: boolean) {
    if (enabled) {
      this.editing = false;

      await this.requestWakeLock();

      await document.documentElement.requestFullscreen({
        navigationUI: 'hide',
      });
    } else if (this.fullScreen) {
      await document.exitFullscreen();
    }
  }

  private async requestWakeLock() {
    if (this._wakelockSentinel != null && !this._wakelockSentinel.released)
      return;

    navigator.permissions.query({ name: 'screen-wake-lock' }).then((permissionStatus) => {
      console.log(`Wake lock permission state: ${permissionStatus.state}`);

      permissionStatus.onchange = () => {
        console.log(`Permission changed to: ${permissionStatus.state}`);
      };
    });

    try {
      this._wakelockSentinel = await navigator.wakeLock.request('screen');
    } catch (e) {
      // It can fail for various reasons like low battery or stubborn browsers not allowing it at all (like Opera on Android)
      console.error('Could not acquire wakelock', e);
      return;
    }

    this._wakelockSentinel.addEventListener('release', () => this.handleWakeLockReleased());

    // Disable wakelock in specified time
    if (this._wakelockTimer)
      clearTimeout(this._wakelockTimer);

    this._wakelockTimer = setTimeout(() => {
      this._wakelockTimer = 0;

      if (this._wakelockSentinel)
        this._wakelockSentinel.release();
    }, WakelockDuration);

    console.log('Wake lock requested');
  }

  private handleWakeLockReleased() {
    if (this._wakelockSentinel != null && this._wakelockSentinel.released) {
      this._wakelockSentinel = null;
      console.log('Wake lock released');
    }

    if (this._wakelockTimer) {
      clearTimeout(this._wakelockTimer);
      this._wakelockTimer = 0;
    }
  }
}
