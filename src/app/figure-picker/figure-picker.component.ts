import { Component, ElementRef, EventEmitter, Inject, Input, OnDestroy, Output, ViewEncapsulation } from '@angular/core';
import { MAT_BOTTOM_SHEET_DATA } from '@angular/material/bottom-sheet';
import { MatTabsModule } from '@angular/material/tabs';
import { Subscription } from 'rxjs';
import { SwipeHelper } from '../../touch/SwipeHelper';
import { AppStateService, Figure } from '../app-state.service';
import { FormationProviderService } from '../formation-provider.service';
import { CardClickEvent, SequenceComponent } from "../sequence/sequence.component";

interface Pool {
  id: string,
  name?: string,
  groups: PoolGroup[],
}

interface PoolGroup {
  id: string,
  name?: string,
  figures: Figure[],
}

@Component({
  selector: 'sky-figure-picker',
  standalone: true,
  encapsulation: ViewEncapsulation.ShadowDom,
  imports: [MatTabsModule, SequenceComponent],
  templateUrl: './figure-picker.component.html',
  styleUrl: './figure-picker.component.scss'
})
export class FigurePickerComponent implements OnDestroy {

  pools: Pool[];
  selectedTabIndexes!: number[];

  private readonly subscriptions: Subscription[] = [];

  @Input()
  compress: boolean = false;

  @Output()
  cardClick = new EventEmitter<{ figure: Figure, context: any }>();

  constructor(private appState: AppStateService, formationProvider: FormationProviderService, @Inject(MAT_BOTTOM_SHEET_DATA) private context: any, elementRef: ElementRef) {
    this.pools = [];

    for (const [_, pool] of formationProvider.getPools()) {
      this.pools.push(<Pool>{
        id: pool.id,
        name: pool.name,
        groups: pool.pools.map(poolGroup => (<PoolGroup>{
          id: poolGroup.id,
          name: poolGroup.name,
          figures: poolGroup.figures.map(descriptor => (<Figure>{
            pool: pool.id,
            figure: descriptor.id,
          })),
        })),
      });
    }

    this.subscriptions.push(appState.cardPickerSelectedIndex$.subscribe(x => this.selectedTabIndexes = x));

    const swipeHelper = new SwipeHelper();
    swipeHelper.onSwiped = direction => {
      switch (direction) {
        case 'right':
          this.appState.selectCardPickerTab(1, Math.max(0, this.selectedTabIndexes[1] - 1));
          break;
        case 'left':
          const currentPool = this.pools[this.selectedTabIndexes[0]];
          this.appState.selectCardPickerTab(1, Math.min(currentPool.groups.length - 1, this.selectedTabIndexes[1] + 1));
          break;
        default:
          break;
      }
    };

    const elSwipeTarget: Element = elementRef.nativeElement;
    elSwipeTarget.addEventListener('touchstart', touchEventCallback);
    elSwipeTarget.addEventListener('touchmove', touchEventCallback);

    function touchEventCallback(ev: Event) {
      swipeHelper.handleTouchEvent(<TouchEvent>ev);
    }
  }

  ngOnDestroy(): void {
    this.subscriptions.forEach(x => x.unsubscribe());
    this.subscriptions.splice(0, this.subscriptions.length);
  }

  handleCardClick({ figure }: CardClickEvent) {
    this.cardClick.emit({
      figure,
      context: this.context,
    });
  }

  handleTabIndexChange(index: number, level: number) {
    this.appState.selectCardPickerTab(index, level);
  }
}
