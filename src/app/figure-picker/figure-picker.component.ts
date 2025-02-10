import { Component, ElementRef, EventEmitter, Inject, Input, Output, ViewEncapsulation } from '@angular/core';
import { MAT_BOTTOM_SHEET_DATA } from '@angular/material/bottom-sheet';
import { MatTabsModule } from '@angular/material/tabs';
import { SwipeHelper } from '../../touch/SwipeHelper';
import { Figure } from '../app-state.service';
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

export interface FigurePickerContext {
  callbackContext: any;
  showAltsOf?: Figure;
}

@Component({
  selector: 'sky-figure-picker',
  encapsulation: ViewEncapsulation.ShadowDom,
  imports: [MatTabsModule, SequenceComponent],
  templateUrl: './figure-picker.component.html',
  styleUrl: './figure-picker.component.scss'
})
export class FigurePickerComponent {

  pools: Pool[];

  // Used as a temporary workaround for remembering tab indexes between component instances
  static s_selectedTabIndexes: number[] = [0, 0];
  selectedTabIndexes = FigurePickerComponent.s_selectedTabIndexes;

  @Input()
  compress: boolean = false;

  @Output()
  cardClick = new EventEmitter<{ figure: Figure, context: any }>();

  constructor(formationProvider: FormationProviderService, @Inject(MAT_BOTTOM_SHEET_DATA) private context: FigurePickerContext, elementRef: ElementRef) {
    this.pools = [];

    if (context.showAltsOf) {
      let { pool: poolId, figure: shapeId } = context.showAltsOf;
      let contextFigure = formationProvider.getFigure(poolId, shapeId);

      if (contextFigure.alt.length) {
        this.selectedTabIndexes.splice(0, 2, 0, 0);

        this.pools.push(<Pool>{
          id: 'alts',
          name: 'Alternatives',
          groups: [
            <PoolGroup>{
              id: 'alts',
              name: `Alts of ${contextFigure.badge ?? contextFigure.name} (${contextFigure.name})`,
              figures: contextFigure.alt.map(x => (<Figure>{
                pool: poolId,
                figure: formationProvider.getFigure(poolId, x).id,
              })),
            }
          ],
        });
      }
    }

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

    const swipeHelper = new SwipeHelper();
    swipeHelper.onSwiped = direction => {
      switch (direction) {
        case 'right':
          this.selectedTabIndexes[1] = Math.max(0, this.selectedTabIndexes[1] - 1);
          break;
        case 'left':
          const currentPool = this.pools[this.selectedTabIndexes[0]];
          this.selectedTabIndexes[1] = Math.min(currentPool.groups.length - 1, this.selectedTabIndexes[1] + 1);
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

  handleCardClick({ figure }: CardClickEvent) {
    this.cardClick.emit({
      figure,
      context: this.context.callbackContext,
    });
  }

  handleTabIndexChange(index: number, level: number) {
    this.selectedTabIndexes[level] = index;

    // Reset deeper level selected indexes
    for (let i = level + 1, l = this.selectedTabIndexes.length; i < l; i++) {
      this.selectedTabIndexes[i] = 0;
    }
  }
}
