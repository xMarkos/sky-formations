import { ChangeDetectorRef, Component, computed, effect, ElementRef, inject, input, OnInit, output, ViewEncapsulation } from '@angular/core';
import { MatIcon } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { MatTab, MatTabChangeEvent, MatTabGroup, MatTabsModule } from '@angular/material/tabs';
import { NotifyActiveTabOnInitDirective } from '../../components/mat-tab-extensions';
import { FreeScrollHeaderDirective } from '../../touch/free-scroll-header.directive';
import { isScrolledToSide, SwipeHelper } from '../../touch/SwipeHelper';
import { Loadable } from '../../typing';
import { Figure } from '../app-state.service';
import { ALTS_POOL_ID, FormationProviderService } from '../formation-provider.service';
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

type PoolOrLoading = Loadable<Pool, { id: string, name?: never }>

@Component({
  selector: 'sky-figure-picker',
  encapsulation: ViewEncapsulation.ShadowDom,
  imports: [MatTabsModule, SequenceComponent, MatIcon, MatListModule, MatProgressSpinner, NotifyActiveTabOnInitDirective, FreeScrollHeaderDirective],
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

  // Exposed for the template: templates cannot reference module-level constants.
  readonly ALTS_POOL_ID = ALTS_POOL_ID;

  readonly cardClick = output<{ figure: Figure, context: any }>();

  readonly pools = computed<PoolOrLoading[]>(() => this.#computePools());
  readonly altPools = computed<PoolOrLoading[]>(() => this.#computeAltsPool());
  readonly allPools = computed<PoolOrLoading[]>(() => [...this.altPools(), ...this.pools()]);

  constructor() {
    effect(() => {
      const showAltsOf = this.showAltsOf();

      // Establish dependency to trigger the effect on change.
      this.allPools();

      const rootIndex = this.#tabIndexes.get(this.#rootTabMarker);
      if (!showAltsOf) {
        if (this.#rootTabIndexMemento !== undefined && rootIndex) {
          rootIndex.group.selectedIndex = this.#rootTabIndexMemento;
          this.#rootTabIndexMemento = undefined;
        }
      } else {
        if (rootIndex) {
          if (this.#rootTabIndexMemento === undefined)
            this.#rootTabIndexMemento = rootIndex.index;

          // The tab is technically not inserted yet at this point -> queue it.
          queueMicrotask(() => rootIndex.group.selectedIndex = 0);
        }
      }
    });
  }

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
      if (tabIndexes.length < 2)
        return;

      const group = tabIndexes[1].group;
      const current = group.selectedIndex ?? 0;

      // MatTabGroup prevents setting <0 or >max, so we don't need to do manual checks.
      if (direction === 'right' && isLeft) {
        group.selectedIndex = current - 1;
      }
      else if (direction === 'left' && isRight) {
        group.selectedIndex = current + 1;
      }
      else {
        return;
      }

      // Zoneless -> must check manually.
      this.#changeDetector.markForCheck();
    };
  }

  #computePools(): PoolOrLoading[] {
    const result: PoolOrLoading[] = [];

    for (const [, poolResource] of this.#formationProvider.getPools()) {
      if (poolResource.status() !== 'success') {
        // triggers load from state 'initial'
        poolResource.value();

        result.push({
          status: <'error' | 'loading'>poolResource.status(),
          id: poolResource.metadata.id!,
        });

        continue;
      }

      const pool = poolResource()!;

      result.push({
        status: 'ok',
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

    return result;
  }

  #computeAltsPool(): PoolOrLoading[] {
    const showAltsOf = this.showAltsOf();
    if (!showAltsOf)
      return [];

    const { pool: poolId, figure: shapeId } = showAltsOf;

    const loadingItem = {
      status: <const>'loading',
      id: poolId,
    };

    const errorItem = {
      status: <const>'error',
      id: poolId,
    };

    const contextFigureResource = this.#formationProvider.getFigure(poolId, shapeId);
    if (contextFigureResource.status() === 'loading')
      return [loadingItem];
    if (contextFigureResource.status() === 'error')
      return [errorItem];

    const contextFigure = contextFigureResource.value();
    if (!contextFigure.alt.length)
      return [];

    const figures: Figure[] = [];
    for (const altId of contextFigure.alt) {
      const altResource = this.#formationProvider.getFigure(poolId, altId);
      if (altResource.status() === 'loading')
        return [loadingItem];
      if (altResource.status() === 'error')
        return [errorItem];

      figures.push(<Figure>{
        pool: poolId,
        figure: altResource.value().id,
      });
    }

    return [{
      status: 'ok',
      id: ALTS_POOL_ID,
      name: 'Alternatives',
      groups: [
        {
          id: 'alts',
          name: `Alts of ${contextFigure.badge ?? contextFigure.name} (${contextFigure.name})`,
          figures,
        }
      ],
    }];
  }

  #findActiveTabScrollableContainer(): HTMLElement | null {
    return (<HTMLElement>this.#elementRef.nativeElement).shadowRoot?.querySelector('.mat-mdc-tab-group .mat-mdc-tab-group mat-tab-body[aria-hidden="false"] [cdkscrollable]') ?? null;
  }

  handleCardClick({ figure }: CardClickEvent) {
    this.cardClick.emit({
      figure,
      context: this.callbackContext(),
    });
  }

  #getTabIndexChain() {
    // Returns direct references, so we can modify them in place.
    const tabIndexes = this.#tabIndexes;
    const result: Parameters<typeof tabIndexes.set>[1][] = [];

    let key = this.#rootTabMarker;
    while (key) {
      const info = tabIndexes.get(key);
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
