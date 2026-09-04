import { CdkDrag, CdkDragDrop, CdkDragHandle, CdkDropList } from '@angular/cdk/drag-drop';
import { AsyncPipe, NgClass } from '@angular/common';
import { Component, EventEmitter, HostBinding, inject, Input, OnChanges, Output, ViewEncapsulation } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { forkJoin, map, Observable, of } from 'rxjs';
import { Figure } from '../app-state.service';
import { CardComponent } from "../card/card.component";
import { FormationProviderService, POOL_SYSTEM, SYSTEM_FIGURE_SPACER } from '../formation-provider.service';

const subIdPool = 'abcdefghijklmnopqrstuvwxyz';

interface Card {
  url?: string;
  badge?: string;
  style?: string;
  compress: boolean;
}

interface CardGroup {
  id: string;
  name: string;
  nameBadge?: string;
  cards: Card[];
  style?: string;
  hasAlts: boolean;
}

export interface CardClickEvent {
  figure: Figure;
  index: number;
  subIndex: number;
}

export interface CardSwappingEvent {
  figure: Figure;
  index: number;
}

export interface SequenceMovingEvent {
  direction: 'prev' | 'next';
}

@Component({
  selector: 'sky-sequence',
  encapsulation: ViewEncapsulation.ShadowDom,
  imports: [CardComponent, NgClass, CdkDrag, CdkDropList, CdkDragHandle, MatIconModule, AsyncPipe],
  templateUrl: './sequence.component.html',
  styleUrl: './sequence.component.scss'
})
export class SequenceComponent implements OnChanges {
  #formationProvider = inject(FormationProviderService);

  @Input({ required: true })
  figures!: Figure[];

  @Input()
  @HostBinding('class.minimal')
  minimal: boolean = false;

  @Input()
  editing: boolean = false;

  @Input()
  compress: boolean = false;

  @Input()
  showSequenceBadges: boolean = false;

  @Input()
  showMoveUp: boolean = false;

  @Input()
  showMoveDown: boolean = false;

  @Output()
  cardClick = new EventEmitter<CardClickEvent>();

  @Output()
  cardAdding = new EventEmitter<never>();

  @Output()
  cardRemoving = new EventEmitter<number[]>();

  @Output()
  cardMoving = new EventEmitter<CdkDragDrop<Figure[], Figure[], Figure>>();

  @Output()
  cardSwapping = new EventEmitter<CardSwappingEvent>();

  @Output()
  sequenceMoving = new EventEmitter<SequenceMovingEvent>();

  cards$!: Observable<CardGroup[]>;

  handleCardDelete(index: number) {
    this.cardRemoving.emit([index]);
  }

  handleCardSwap(index: number, figure: Figure) {
    this.cardSwapping.emit({ figure, index });
  }

  handleCardClick(event: MouseEvent, index: number, figure: Figure, subIndex: number) {
    if (this.cardClick.observed)
      event.stopPropagation();

    this.cardClick.emit({ figure, index, subIndex });
  }

  handleCardDrop(event: CdkDragDrop<Figure[], Figure[], Figure>) {
    this.cardMoving.emit(event);
  }

  ngOnChanges(): void {
    this.#transformCards();
  }

  #transformCards() {
    const cards$: Observable<CardGroup>[] = [];

    let idx0 = 1;
    for (const item of this.figures) {
      if (item.pool === POOL_SYSTEM) {
        if (item.figure === SYSTEM_FIGURE_SPACER) {
          cards$.push(of(<CardGroup>{
            id: '~',
            name: 'spacer',
            nameBadge: undefined,
            hasAlts: false,
            cards: [],
          }));
        }

        continue;
      }

      // idx must be captured here to a new variable.
      const idx = idx0++;

      cards$.push(
        this.#formationProvider.getFigure(item.pool, item.figure).pipe(
          map(info => {
            function getBadge(subId: string) {
              let result = `${idx}`;
              if (info.src.length > 1)
                result += subId;

              return result;
            }

            return <CardGroup>{
              id: info.id,
              name: info.name,
              nameBadge: info.badge,
              hasAlts: info.alt.length > 0,
              style: info.styles?.sequence,
              cards: info.src.map((url, i) => (<Card>{
                url,
                badge: getBadge(subIdPool[i]),
                style: info.styles?.card,
                compress: info.compress.includes(i),
              })),
            }
          }),
        ));
    }

    this.cards$ = forkJoin(cards$);
  }

  refineCardGroup(group: CardGroup) {
    let result = group.cards;
    if (this.compress)
      result = result.filter(x => !x.compress);

    return result;
  }
}
