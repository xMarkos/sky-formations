import { CdkDragDrop } from '@angular/cdk/drag-drop';
import { AsyncPipe } from '@angular/common';
import { HttpClient, HttpEventType } from '@angular/common/http';
import { Component, OnDestroy, OnInit, TemplateRef, ViewChild, ViewEncapsulation } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatBottomSheet } from '@angular/material/bottom-sheet';
import { MatMiniFabButton } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIcon } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTooltip } from '@angular/material/tooltip';
import { RouterOutlet } from '@angular/router';
import * as rxjs from 'rxjs';
import { JumpPlan } from '../../api/src/models';
import { SwipeHelper } from '../touch/SwipeHelper';
import { AppStateService, Figure } from './app-state.service';
import { FigurePickerComponent, FigurePickerContext } from "./figure-picker/figure-picker.component";
import { FormationProviderService } from './formation-provider.service';
import { CardClickEvent, CardSwappingEvent, SequenceComponent } from "./sequence/sequence.component";

@Component({
  selector: 'sky-root',
  encapsulation: ViewEncapsulation.ShadowDom,
  imports: [RouterOutlet, SequenceComponent, MatSlideToggleModule, FormsModule, AsyncPipe,
    FigurePickerComponent, MatProgressSpinnerModule, MatIcon, MatMiniFabButton, MatTooltip],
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

  constructor(
    public state: AppStateService,
    private bottomSheet: MatBottomSheet,
    private lightbox: MatDialog,
    private formationProvider: FormationProviderService,
    private http: HttpClient) {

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

  planIsInCloud: boolean = false;
  planIsReadonly: boolean = false;
  planUploadCount: number = 0;
  planUploadFinishedIcon: string | null = null;

  handleUploadClick(createNew: boolean) {
    if (this.planUploadCount > 0)
      return;

    this.http.request<JumpPlan>('POST', 'api/plans', {
      body: {},
      observe: 'events',
    })
      .pipe(
        rxjs.tap({
          next: event => {
            if (event.type === HttpEventType.Sent) {
              this.planUploadCount++;
              this.planUploadFinishedIcon = 'working';
            }
            else if (event.type === HttpEventType.Response) {
              this.planUploadFinishedIcon = 'sync-done';
              setTimeout(() => this.planUploadFinishedIcon = null, 2000);

              if (event.body) {
                const plan: JumpPlan = event.body;

              }
            }
          },
          error: event => {
            this.planUploadFinishedIcon = 'sync-error';
            setTimeout(() => this.planUploadFinishedIcon = null, 2000);
          },
          complete() { },
        }),
        rxjs.finalize(() => this.planUploadCount--),
      )
      .subscribe();
  }
}
