import { Component, ElementRef, EventEmitter, Inject, Input, Output, ViewEncapsulation } from '@angular/core';
import { MAT_BOTTOM_SHEET_DATA } from '@angular/material/bottom-sheet';
import { MatIcon } from '@angular/material/icon';
import { MatListModule, MatSelectionListChange } from '@angular/material/list';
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
  imports: [MatTabsModule, SequenceComponent, MatIcon, MatListModule],
  templateUrl: './figure-picker.component.html',
  styleUrl: './figure-picker.component.scss'
})
export class FigurePickerComponent {

  pools: Pool[];

  // Used as a temporary workaround for remembering tab indexes between component instances
  // TODO: if the state is passed from an object from input, it could be persisted in the parent component
  static s_selectedTabIndexes: number[] = [0, 0];
  selectedTabIndexes = FigurePickerComponent.s_selectedTabIndexes;

  @Input()
  compress: boolean = false;

  @Output()
  cardClick = new EventEmitter<{ figure: Figure, context: any }>();

  constructor(private formationProvider: FormationProviderService, @Inject(MAT_BOTTOM_SHEET_DATA) private context: FigurePickerContext, private elementRef: ElementRef) {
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

    function isScrolledToSide(el: HTMLElement): [boolean, boolean] {
      const isLeft = el.scrollLeft === 0;
      const isRight = el.scrollLeft === (el.scrollWidth - el.offsetWidth);
      return [isLeft, isRight];
    }

    const swipeHelper = new SwipeHelper({
      condition: (ev: TouchEvent) => {
        const el = this.findActiveTabScrollableContainer()!;
        return isScrolledToSide(el).includes(true);
      },
    });

    swipeHelper.register(elementRef.nativeElement);
    swipeHelper.onSwiped = direction => {
      const el = this.findActiveTabScrollableContainer()!;
      const [isLeft, isRight] = isScrolledToSide(el);

      if (direction === 'right' && isLeft) {
        this.selectedTabIndexes[1] = Math.max(0, this.selectedTabIndexes[1] - 1);
      }
      else if (direction === 'left' && isRight) {
        const currentPool = this.pools[this.selectedTabIndexes[0]];
        this.selectedTabIndexes[1] = Math.min(currentPool.groups.length - 1, this.selectedTabIndexes[1] + 1);
      }
    };
  }

  private findActiveTabScrollableContainer(): HTMLElement | null {
    return (<HTMLElement>this.elementRef.nativeElement).shadowRoot?.querySelector('.mat-mdc-tab-group .mat-mdc-tab-group mat-tab-body[aria-hidden="false"] [cdkscrollable]') ?? null;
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

  isPoolEnabled(id: string) {
    return this.formationProvider.isPoolEnabled(id);
  }

  handleSelectedPoolsSettingChange(id: string, value: boolean) {
    if (value) {
      this.formationProvider.enablePool(id);
    } else {
      this.formationProvider.disablePool(id);
    }
  }
}
