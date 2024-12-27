import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges } from '@angular/core';
import { FormationProviderService, POOL_SYSTEM, SYSTEM_FIGURE_SPACER } from '../formation-provider.service';
import { CardComponent } from "../card/card.component";
import { NgClass } from '@angular/common';
import { CdkDrag, CdkDragDrop, CdkDragHandle, CdkDropList } from '@angular/cdk/drag-drop';
import { MatIconModule } from '@angular/material/icon';
import { Figure } from '../app-state.service';

const subIdPool = 'abcdefghijklmnopqrstuvwxyz';

interface Card {
  id: string;
  name: string;
  url?: string;
  badge?: string;
  style?: string;
}

type Cards = Card[];

export type CardClickEvent = {
  figure: Figure;
  index: number;
  subIndex: number;
};

@Component({
  selector: 'sky-sequence',
  standalone: true,
  imports: [CardComponent, NgClass, CdkDrag, CdkDropList, CdkDragHandle, MatIconModule],
  templateUrl: './sequence.component.html',
  styleUrl: './sequence.component.scss'
})
export class SequenceComponent implements OnChanges {
  @Input()
  headline?: string;

  @Input({ required: true })
  figures!: Figure[];

  @Input()
  minimal: boolean = false;

  @Input()
  editing: boolean = false;

  @Output()
  cardClick = new EventEmitter<CardClickEvent>();

  @Output()
  cardAdding = new EventEmitter<never>();

  @Output()
  cardRemoving = new EventEmitter<number[]>();

  @Output()
  cardMoving = new EventEmitter<CdkDragDrop<Figure[], Figure[], Figure>>();

  cards?: Cards[];
  style?: string;

  constructor(private formationProvider: FormationProviderService) { }

  handleCardClick(event: MouseEvent, index: number, figure: Figure, subIndex: number) {
    if (this.cardClick.observed)
      event.stopPropagation();

    this.cardClick.emit({ figure, index, subIndex });
  }

  handleCardDrop(event: CdkDragDrop<Figure[], Figure[], Figure>) {
    this.cardMoving.emit(event);
  }

  ngOnChanges(changes: SimpleChanges): void {
    this.transformCards();
  }

  private transformCards() {
    const cards: Cards[] = [];
    this.cards = cards;

    let idx = 1;
    for (const item of this.figures) {
      if (item.pool === POOL_SYSTEM) {
        if (item.figure === SYSTEM_FIGURE_SPACER)
          cards.push([]);

        continue;
      }

      const info = this.formationProvider.getFigure(item.pool, item.figure);

      this.style = info.styles?.sequence;

      function getBadge(subId: string) {
        let result = `${idx}`;
        if (info.src.length > 1)
          result += subId;

        return result;
      }

      cards.push(info.src.map((url, i) => ({
        id: info.id,
        name: info.name ?? info.id,
        url,
        badge: getBadge(subIdPool[i]),
        style: info.styles?.card,
      })));

      idx++;
    }
  }
}
