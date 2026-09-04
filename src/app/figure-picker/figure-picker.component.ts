import { AsyncPipe } from '@angular/common';
import { ChangeDetectorRef, Component, ElementRef, EventEmitter, Input, OnChanges, OnInit, Output, SimpleChanges, ViewEncapsulation } from '@angular/core';
import { MatIcon } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { MatTabsModule } from '@angular/material/tabs';
import { BehaviorSubject, forkJoin, map, Observable, of, switchMap } from 'rxjs';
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
  imports: [MatTabsModule, SequenceComponent, MatIcon, MatListModule, AsyncPipe, MatProgressSpinner],
  templateUrl: './figure-picker.component.html',
  styleUrl: './figure-picker.component.scss'
})
export class FigurePickerComponent implements OnChanges, OnInit {

  #pools = new BehaviorSubject<Pool[]>(null!);
  pools$ = this.#pools.asObservable();

  #selectedTabIndexes = new BehaviorSubject([0, 0]);
  selectedTabIndexes$ = this.#selectedTabIndexes.asObservable();

  #selectedTabIndexesMemento?: number[];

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

  ngOnInit() {
    const swipeHelper = new SwipeHelper({
      condition: (ev: TouchEvent) => {
        const el = this.findActiveTabScrollableContainer()!;
        const touchingEl = ev.composedPath().indexOf(el) >= 0;
        return touchingEl && isScrolledToSide(el).includes(true);
      },
    });

    swipeHelper.register(this.elementRef.nativeElement);
    swipeHelper.onSwiped = direction => {
      const el = this.findActiveTabScrollableContainer()!;
      const [isLeft, isRight] = isScrolledToSide(el);

      if (direction === 'right' && isLeft) {
        this.#selectedTabIndexes.value[1] = Math.max(0, this.#selectedTabIndexes.value[1] - 1);
      }
      else if (direction === 'left' && isRight) {
        const currentPool = this.#pools.value[this.#selectedTabIndexes.value[0]];
        this.#selectedTabIndexes.value[1] = Math.min(currentPool.groups.length - 1, this.#selectedTabIndexes.value[1] + 1);
      }
    };
  }

  initPools(showAltsOf?: Figure): void {
    // Restore tab state from backup (needed when previous call contained alts).
    if (this.#selectedTabIndexesMemento) {
      this.#selectedTabIndexes.next([...this.#selectedTabIndexesMemento]);
      this.#selectedTabIndexesMemento = undefined;
    }

    const pools$: Observable<Pool | null>[] = [];

    for (const [_, pool$] of this.formationProvider.getPools()) {
      pools$.push(
        pool$.pipe(
          map(pool => {
            return <Pool>{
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
            };
          }),
        ));
    }

    if (showAltsOf) {
      let { pool: poolId, figure: shapeId } = showAltsOf;
      let contextFigure$ = this.formationProvider.getFigure(poolId, shapeId);

      pools$.unshift(
        contextFigure$
          .pipe(
            switchMap(contextFigure => {
              if (contextFigure.alt.length) {
                this.#selectedTabIndexesMemento = [...this.#selectedTabIndexes.value];

                // There is a bug in mat-tab-group where if we were on index 0 and we insert another tab to index 0,
                //  mat-tab-group will keep rendering the old tab, despite indexes are set correctly. This trick forces
                //  it to realize there is a new tab at index 0 and switch to it.
                // Additionally, this hack causes that the last tab gets selected in certain situation instead of the 1st one.
                //  This is circumvented by inserting Alts tab _after_ there are other tabs already.
                //  -> do not move init of Alts to the beginning of this function.
                this.#selectedTabIndexes.next([1, 0]);
                this.changeDetector.detectChanges();
                setTimeout(() => this.#selectedTabIndexes.next([0, 0]));

                return forkJoin(
                  contextFigure.alt.map(x => this.formationProvider.getFigure(poolId, x))
                ).pipe(
                  map(figures => {
                    return <Pool>{
                      id: 'alts',
                      name: 'Alternatives',
                      groups: [
                        <PoolGroup>{
                          id: 'alts',
                          name: `Alts of ${contextFigure.badge ?? contextFigure.name} (${contextFigure.name})`,
                          figures: figures.map(x => (<Figure>{
                            pool: poolId,
                            figure: x.id,
                          })),
                        }
                      ],
                    };
                  }),
                );
              }

              return of(null);
            }),
          )
      );
    }

    forkJoin(pools$)
      .pipe(
        map(y => y.filter(x => x != null)),
      )
      .subscribe(pools => {
        this.#pools.next(pools);
      });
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
    const result = [...this.#selectedTabIndexes.value];

    result[level] = index;

    // Reset deeper level selected indexes
    for (let i = level + 1, l = result.length; i < l; i++) {
      result[i] = 0;
    }

    this.#selectedTabIndexes.next(result);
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
