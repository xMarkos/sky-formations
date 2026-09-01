import { ChangeDetectorRef, Component, ElementRef, EventEmitter, Input, OnChanges, Output, SimpleChanges, ViewEncapsulation } from '@angular/core';
import { MatIcon } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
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

@Component({
  selector: 'sky-figure-picker',
  encapsulation: ViewEncapsulation.ShadowDom,
  imports: [MatTabsModule, SequenceComponent, MatIcon, MatListModule],
  templateUrl: './figure-picker.component.html',
  styleUrl: './figure-picker.component.scss'
})
export class FigurePickerComponent implements OnChanges {

  pools: Pool[] = [];
  selectedTabIndexes = [0, 0];
  private _selectedTabIndexesMemento?: typeof this.selectedTabIndexes;

  @Input()
  callbackContext?: any;

  @Input()
  showAltsOf?: Figure;

  @Input()
  compress: boolean = false;

  @Output()
  cardClick = new EventEmitter<{ figure: Figure, context: any }>();

  ngOnChanges(_: SimpleChanges): void {
    this.initPools(this.showAltsOf);
  }

  constructor(private formationProvider: FormationProviderService, private elementRef: ElementRef, private changeDetector: ChangeDetectorRef) { }

  initPools(showAltsOf?: Figure): void {
    this.pools = [];

    // Restore tab state from backup (needed when previous call contained alts).
    if (this._selectedTabIndexesMemento) {
      this.selectedTabIndexes.splice(0, 2, ...this._selectedTabIndexesMemento);
      this._selectedTabIndexesMemento = undefined;
    }

    for (const [_, pool] of this.formationProvider.getPools()) {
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

    if (showAltsOf) {
      let { pool: poolId, figure: shapeId } = showAltsOf;
      let contextFigure = this.formationProvider.getFigure(poolId, shapeId);

      if (contextFigure.alt.length) {
        this._selectedTabIndexesMemento = [...this.selectedTabIndexes];

        // There is a bug in mat-tab-group where if we were on index 0 and we insert another tab to index 0,
        //  mat-tab-group will keep rendering the old tab, despite indexes are set correctly. This trick forces
        //  it to realize there is a new tab at index 0 and switch to it.
        // Additionally, this hack causes that the last tab gets selected in certain situation instead of the 1st one.
        //  This is circumvented by inserting Alts tab _after_ there are other tabs already.
        //  -> do not move init of Alts to the beginning of this function.
        this.selectedTabIndexes.splice(0, 2, 1, 0);
        this.changeDetector.detectChanges();
        setTimeout(() => this.selectedTabIndexes[0] = 0);

        this.pools.unshift(<Pool>{
          id: 'alts',
          name: 'Alternatives',
          groups: [
            <PoolGroup>{
              id: 'alts',
              name: `Alts of ${contextFigure.badge ?? contextFigure.name} (${contextFigure.name})`,
              figures: contextFigure.alt.map(x => (<Figure>{
                pool: poolId,
                figure: this.formationProvider.getFigure(poolId, x).id,
              })),
            }
          ],
        });
      }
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

    swipeHelper.register(this.elementRef.nativeElement);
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
      context: this.callbackContext,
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
