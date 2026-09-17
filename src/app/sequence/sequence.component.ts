import { CdkDrag, CdkDragDrop, CdkDragHandle, CdkDropList } from '@angular/cdk/drag-drop';
import { NgClass } from '@angular/common';
import { Component, computed, EventEmitter, HostBinding, inject, input, Input, Output, ViewEncapsulation } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Figure } from '../app-state.service';
import { CardComponent } from "../card/card.component";
import { FigureDescriptor, FormationProviderService, POOL_SYSTEM, SYSTEM_FIGURE_SPACER } from '../formation-provider.service';
import { Loadable } from '../../typing';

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

type CardGroupOrLoading = Loadable<CardGroup>;

@Component({
  selector: 'sky-sequence',
  encapsulation: ViewEncapsulation.ShadowDom,
  imports: [CardComponent, NgClass, CdkDrag, CdkDropList, CdkDragHandle, MatIconModule, MatProgressSpinnerModule],
  templateUrl: './sequence.component.html',
  styleUrl: './sequence.component.scss'
})
export class SequenceComponent {
  #formationProvider = inject(FormationProviderService);

  readonly figures = input.required<Figure[]>();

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

  readonly cards = computed<CardGroupOrLoading[]>(() => this.#transformCards(this.figures()));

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

  #transformCards(figures: Figure[]): CardGroupOrLoading[] {
    const result: CardGroupOrLoading[] = [];

    let idx = 1;
    for (const item of figures) {
      if (item.pool === POOL_SYSTEM) {
        if (item.figure === SYSTEM_FIGURE_SPACER)
          result.push(this.#makeSpacer());

        continue;
      }

      const info = this.#formationProvider.getFigure(item.pool, item.figure);
      switch (info.status()) {
        case 'error':
          result.push({ status: 'error' });
          break;
        case 'loading':
          result.push({ status: 'loading' });
          break;
        case 'resolved':
          result.push(this.#makeCard(info.value(), idx++));
          break;
      }
    }

    return result;
  }

  #makeSpacer() {
    return <CardGroupOrLoading>{
      status: 'ok',
      id: '~',
      name: 'spacer',
      nameBadge: undefined,
      hasAlts: false,
      cards: [],
    };
  }

  #makeCard(info: FigureDescriptor, idx: number) {
    function getBadge(i: number) {
      const subId = subIdPool[i];
      let result = `${idx}`;
      if (info.src.length > 1)
        result += subId;

      return result;
    }

    return <CardGroupOrLoading>{
      status: 'ok',
      id: info.id,
      name: info.name,
      nameBadge: info.badge,
      hasAlts: info.alt.length > 0,
      style: info.styles?.sequence,
      cards: info.src.map((url, i) => (<Card>{
        url,
        badge: getBadge(i),
        style: info.styles?.card,
        compress: info.compress.includes(i),
      })),
    }
  }

  refineCardGroup(group: CardGroup) {
    let result = group.cards;
    if (this.compress)
      result = result.filter(x => !x.compress);

    return result;
  }
}
