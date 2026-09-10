import { ChangeDetectorRef, Component, ElementRef, forwardRef, inject, input, linkedSignal, OnInit, output, resource, ViewEncapsulation } from '@angular/core';
import { MatIcon } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { MatTab, MatTabChangeEvent, MatTabGroup, MatTabsModule } from '@angular/material/tabs';
import { firstValueFrom, map } from 'rxjs';
import { NotifyActiveTabOnInitDirective } from '../../components/mat-tab-extensions';
import { isScrolledToSide, SwipeHelper } from '../../touch/SwipeHelper';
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
  imports: [MatTabsModule, SequenceComponent, MatIcon, MatListModule, MatProgressSpinner, forwardRef(() => NotifyActiveTabOnInitDirective)],
  templateUrl: './figure-picker.component.html',
  styleUrl: './figure-picker.component.scss'
})
export class FigurePickerComponent implements OnInit {
  readonly #formationProvider = inject(FormationProviderService);
  readonly #elementRef = inject(ElementRef);
  readonly #changeDetector = inject(ChangeDetectorRef);

  readonly #rootTabMarker = new Object();
  readonly #tabIndexes = new WeakMap<object, { key: object, index: number, tab: MatTab, group: MatTabGroup }>();
  #rootTabIndexMemento?: number;

  readonly callbackContext = input<any>();
  readonly showAltsOf = input<Figure>();
  readonly compress = input(false);

  readonly cardClick = output<{ figure: Figure, context: any }>();

  readonly pools0 = resource({
    request: () => ({ showAltsOf: this.showAltsOf() }),
    loader: async ({ request }) => this.#initPools(request.showAltsOf),
  });

  // This is needed because resource signal wipes the data when loading is active.
  // With linked signal we keep the data until it is replaced.
  readonly pools = linkedSignal<Pool[] | undefined, Pool[] | undefined>({
    source: () => this.pools0.value(),
    computation: (cur, prev) => cur ?? prev?.value
  });

  ngOnInit() {
    const swipeHelper = new SwipeHelper({
      condition: (ev: TouchEvent) => {
        const el = this.#findActiveTabScrollableContainer()!;
        return ev.composedPath().indexOf(el) >= 0 && isScrolledToSide(el).includes(true);
      },
    });

    swipeHelper.register(this.#elementRef.nativeElement);
    swipeHelper.onSwiped = ({ direction }) => {
      const el = this.#findActiveTabScrollableContainer()!;
      const [isLeft, isRight] = isScrolledToSide(el);

      const tabIndexes = this.#getTabIndexChain();

      if (direction === 'right' && isLeft) {
        tabIndexes[1].index = Math.max(0, tabIndexes[1].index - 1);
      }
      else if (direction === 'left' && isRight) {
        const group = <MatTabGroup>tabIndexes[1].tab._closestTabGroup;
        const len = group._tabs.length;
        tabIndexes[1].index = Math.min(len - 1, tabIndexes[1].index + 1);
      }
    };
  }

  async #initPools(showAltsOf?: Figure) {
    const result: Pool[] = [];

    for (const [, pool$] of this.#formationProvider.getPools()) {
      const pool = await firstValueFrom(pool$);
      result.push(<Pool>{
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

    // Note: this will be null on 1st iteration so need to check it.
    const rootIndex = this.#tabIndexes.get(this.#rootTabMarker);

    if (!showAltsOf) {
      // Restore memento.
      if (this.#rootTabIndexMemento && rootIndex) {
        rootIndex.group.selectedIndex = this.#rootTabIndexMemento;
        this.#rootTabIndexMemento = undefined;
      }
    } else {
      if (rootIndex) {
        // Save memento, but don't overwrite it (could happen if we opened alts twice in a row).
        if (!this.#rootTabIndexMemento)
          this.#rootTabIndexMemento = rootIndex.index;

        rootIndex.group.selectedIndex = 0;
      }

      const { pool: poolId, figure: shapeId } = showAltsOf;

      const contextFigure = await firstValueFrom(this.#formationProvider.getFigure(poolId, shapeId));
      if (contextFigure.alt.length) {
        result.unshift({
          id: 'alts',
          name: 'Alternatives',
          groups: [
            {
              id: 'alts',
              name: `Alts of ${contextFigure.badge ?? contextFigure.name} (${contextFigure.name})`,
              figures: await Promise.all(contextFigure.alt.map(x => firstValueFrom(
                this.#formationProvider.getFigure(poolId, x).pipe(
                  map(x => (<Figure>{
                    pool: poolId,
                    figure: x.id,
                  }))
                )))),
            }
          ],
        });
      }
    }

    return result;
  }

  #findActiveTabScrollableContainer(): HTMLElement | null {
    return (<HTMLElement>this.#elementRef.nativeElement).shadowRoot?.querySelector('.mat-mdc-tab-group .mat-mdc-tab-group mat-tab-body[aria-hidden="false"] [cdkscrollable]') ?? null;
  }

  handleCardClick({ figure }: CardClickEvent) {
    this.cardClick.emit({
      figure,
      context: this.callbackContext,
    });
  }

  #getTabIndexChain() {
    // Returns direct references, so we can modify them in place.
    const map = this.#tabIndexes;
    const result: Parameters<typeof map.set>[1][] = [];

    let key = this.#rootTabMarker;
    while (key) {
      const info = this.#tabIndexes.get(key);
      if (!info)
        break;

      result.push(info);
      key = info.tab;
    }

    return result;
  }

  bindTabIndex(key: object | null): number {
    const entry = this.#tabIndexes.get(key ?? this.#rootTabMarker);
    return !entry ? 0 : entry.index;
  }

  handleTabChange(key: object | null, ev: MatTabChangeEvent, group: MatTabGroup) {
    key = key ?? this.#rootTabMarker;
    let value = this.#tabIndexes.get(key);
    if (!value) {
      value = <any>{};
      this.#tabIndexes.set(key, <any>value);
    }

    Object.assign(value!, { key, ...ev, group });
  }

  isPoolEnabled(id: string) {
    return this.#formationProvider.isPoolEnabled(id);
  }

  handleSelectedPoolsSettingChange(id: string, value: boolean) {
    if (value) {
      this.#formationProvider.enablePool(id);
    } else {
      this.#formationProvider.disablePool(id);
    }
  }
}
