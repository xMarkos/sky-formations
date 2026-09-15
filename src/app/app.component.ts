import { CdkDragDrop } from '@angular/cdk/drag-drop';
import { AfterViewInit, Component, computed, effect, ElementRef, EmbeddedViewRef, inject, OnDestroy, Signal, TemplateRef, untracked, ViewChild, ViewContainerRef, ViewEncapsulation } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatBottomSheet } from '@angular/material/bottom-sheet';
import { MatDialog } from '@angular/material/dialog';
import { MatIcon } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { RouterOutlet } from '@angular/router';
import { BottomSheetHostComponent } from '../components/bottom-sheet-host.component';
import { FullscreenService } from '../services/fullscreen.service';
import { WakelockService } from '../services/wakelock.service';
import { MatTabSwipeBehaviorDirective } from '../touch/mat-tab-swipe-behavior.directive';
import { PinchHelper } from '../touch/PinchHelper';
import { SwipeHelper } from '../touch/SwipeHelper';
import { AppStateService, Figure } from './app-state.service';
import { FigurePickerComponent } from "./figure-picker/figure-picker.component";
import { FormationProviderService } from './formation-provider.service';
import { CardClickEvent, CardSwappingEvent, SequenceComponent, SequenceMovingEvent } from "./sequence/sequence.component";

@Component({
  selector: 'sky-root',
  encapsulation: ViewEncapsulation.ShadowDom,
  imports: [RouterOutlet, SequenceComponent, MatSlideToggleModule,
    FormsModule, FigurePickerComponent, MatProgressSpinnerModule, MatIcon],
  hostDirectives: [MatTabSwipeBehaviorDirective],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss'
})
export class AppComponent implements AfterViewInit, OnDestroy {
  readonly #wakelock = inject(WakelockService);
  readonly #fullScreen = inject(FullscreenService);
  readonly #bottomSheet = inject(MatBottomSheet);
  readonly #lightbox = inject(MatDialog);
  readonly #formationProvider = inject(FormationProviderService);
  readonly #container = inject(ViewContainerRef);
  readonly #element = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly state = inject(AppStateService);

  minimal: boolean = false;
  compress: boolean = false;
  editing: boolean = false;

  get wakelockRequested() {
    return this.#wakelock.active();
  }

  constructor() {
    inject(MatTabSwipeBehaviorDirective).targetElement = document;

    // Releases the wakelock whenever fullscreen is exited. Done as an effect
    // on the service signal because a native global listener cannot trigger
    // zoneless change detection on its own.
    // Note: wakelock cannot be automatically requested here as it must come from user action.
    // Note: release() reads wakelock signals synchronously, so it must run
    // untracked - otherwise the effect would also subscribe to them and
    // release the freshly acquired sentinel before fullscreen activates.
    effect(() => {
      if (!this.#fullScreen.active())
        void untracked(() => this.#wakelock.release());
    });
  }

  ngAfterViewInit() {
    this.#pickerView = this.pickerTemplate.createEmbeddedView({});

    const propName = '--sequence-min-item-size';
    const minAllowedMinSize = 50;
    const maxAllowedMinSize = 300;
    const sensitivity = 0.5;
    let currentMinSize = 150;   // That's not the reality as it's really configured in SkySequence, but this is good enough.
    let valueAtPinchStart = 0;

    const element = this.#element.nativeElement;
    const pinchHelper = new PinchHelper();
    pinchHelper.register(element);
    pinchHelper.onPinched = ({ phase, distanceRatio }) => {
      if (phase === 'starting') {
        valueAtPinchStart = currentMinSize;
        return;
      }

      const scaledRatio = Math.pow(distanceRatio, sensitivity);   // exponential scaling
      currentMinSize = valueAtPinchStart * scaledRatio;
      currentMinSize = Math.min(maxAllowedMinSize, Math.max(minAllowedMinSize, currentMinSize));
      element.style.setProperty(propName, `${currentMinSize}px`);
    };
  }

  ngOnDestroy(): void {
    this.#wakelock.release();
  }

  // Card picking
  @ViewChild('pickerTemplate', { read: TemplateRef })
  pickerTemplate!: TemplateRef<{ $implicit?: { showAltsOf?: Figure, callbackContext?: any } }>;

  // The manually instantiated long-living picker component
  #pickerView!: EmbeddedViewRef<{ $implicit?: { showAltsOf?: Figure, callbackContext?: any } }>;

  openPicker(sequenceIdx: number, cardIdx: number = -1, showAltsOf?: Figure) {
    if (!this.editing)
      return;

    const templateCtx = this.#pickerView.context;
    templateCtx.$implicit = {
      showAltsOf,
      callbackContext: {
        sequenceIdx,
        cardIdx,
      },
    };

    const bottomSheet =
      this.#bottomSheet.open(BottomSheetHostComponent, {
        data: this.#pickerView,
        closeOnNavigation: true,
        hasBackdrop: true,
      });

    const elBottomSheetContainer: Element = (<any>bottomSheet.containerInstance)._elementRef.nativeElement;

    const swipeHelper = new SwipeHelper({
      condition() {
        return elBottomSheetContainer.scrollTop === 0;
      }
    });
    swipeHelper.register(elBottomSheetContainer);
    swipeHelper.onSwiped = ({ direction }) => {
      if (direction === 'down')
        bottomSheet.dismiss();
    };

    bottomSheet.afterOpened().subscribe(() => {
      document.documentElement.style.overscrollBehavior = 'none';
    });

    bottomSheet.afterDismissed().subscribe(() => {
      document.documentElement.style.overscrollBehavior = '';
      swipeHelper.unregister(elBottomSheetContainer);

      const idx = this.#container.indexOf(this.#pickerView);
      if (idx >= 0)
        this.#container.detach(idx);
    });
  }

  cardPickerCardClicked({ figure, context }: { figure: Figure, context: { sequenceIdx: number, cardIdx: number } }) {
    this.#bottomSheet.dismiss();
    this.state.addFigures([figure], context.sequenceIdx, context.cardIdx);
  }

  // Dragging
  cardMoving(sequenceIdx: number, event: CdkDragDrop<Figure[], Figure[], Figure>) {
    // const containerChanged = container !== previousContainer;
    this.state.moveFigure(sequenceIdx, event.previousIndex, event.currentIndex);
  }

  sequenceMoving(sequenceIdx: number, { direction }: SequenceMovingEvent) {
    this.state.moveSequence(sequenceIdx, sequenceIdx + (direction == 'next' ? 1 : -1));
  }

  cardRemoving(sequenceIdx: number, event: number[]) {
    this.state.deleteFigures(sequenceIdx, event);
  }

  cardSwapping(sequenceIdx: number, event: CardSwappingEvent) {
    this.openPicker(sequenceIdx, event.index, event.figure);
  }

  // Lightbox
  @ViewChild('lightbox')
  lightboxRef!: TemplateRef<{ $implicit: Signal<{ src: string, alt: string } | null> }>;

  openLightbox({ figure, subIndex }: CardClickEvent) {
    if (this.editing)
      return;

    this.#lightbox.open(this.lightboxRef, {
      width: '90vmin',
      height: '90vmin',
      maxWidth: '90vw',
      maxHeight: '90vh',
      data: computed(() => {
        const info = this.#formationProvider.getFigure(figure.pool, figure.figure)();
        if (!info)
          return null;

        return {
          src: info.src[subIndex],
          alt: `${info.name ?? info.id} [${subIndex}]`,
        };
      }),
    });
  }

  // Fullscreen and wakelock
  get fullScreenAvailable() {
    return this.#fullScreen.available;
  }

  get fullScreenActive() {
    return this.#fullScreen.active();
  }

  async handleFullScreenRequest(enabled: boolean) {
    if (enabled) {
      this.editing = false;

      // Note: wakelock request must come 1st in this method as it requires to come from user action and that involves before any awaits.
      await this.#wakelock.request();

      await this.#fullScreen.enter(document.documentElement);
    } else {
      await this.#fullScreen.exit();
    }
  }
}
