import { Component, EventEmitter, HostBinding, Input, OnChanges, Output, SimpleChanges } from '@angular/core';
import { FormationPoolId, FormationProviderService, FigureId } from '../formation-provider.service';
import { CardComponent } from "../card/card.component";
import { NgIf, NgTemplateOutlet } from '@angular/common';
import { CdkDrag, CdkDragDrop, CdkDragHandle, CdkDropList, moveItemInArray } from '@angular/cdk/drag-drop';
import { MatIconModule } from '@angular/material/icon';

interface Card {
  id: string;
  name: string;
  url?: string;
  badge?: string;
}

type Cards = Card[];

@Component({
  selector: 'sky-sequence',
  standalone: true,
  imports: [CardComponent, NgTemplateOutlet, NgIf, CdkDrag, CdkDropList, CdkDragHandle, MatIconModule],
  templateUrl: './sequence.component.html',
  styleUrl: './sequence.component.scss'
})
export class SequenceComponent implements OnChanges {
  @Input()
  headline?: string;

  @Input()
  pool: FormationPoolId = 'fs4';

  @Input({ required: true })
  figures!: FigureId[];

  @Input()
  minimal: boolean = false;

  @Input()
  editing: boolean = false;

  @Output()
  cardClick = new EventEmitter<string>();

  @Output()
  cardAdding = new EventEmitter<never>();

  cards?: Cards[];

  constructor(private formationProvider: FormationProviderService) { }

  handleCardClick(event: MouseEvent, id: string) {
    if (this.cardClick.observed)
      event.stopPropagation();

    this.cardClick.emit(id);
  }

  ngOnChanges(changes: SimpleChanges): void {
    const cards: Cards[] = [];
    this.cards = cards;

    let idx = 1;
    for (const item of this.figures) {
      const info = this.formationProvider.getFigure(this.pool, item);

      if (this.minimal) {
        cards.push([
          {
            id: info.id,
            name: info.name ?? info.id,
          }]);
      } else {
        let subId = 'a'.charCodeAt(0);
        function getBadge() {
          let result = `${idx}`;
          if (info.src.length > 1)
            result += `${String.fromCharCode(subId++)}`;

          return result;
        }

        if (info.src.length === 1) {
          cards.push([{
            id: info.id,
            name: info.name ?? info.id,
            url: info.src[0],
            badge: getBadge(),
          }]);
        } else {
          cards.push((<string[]>info.src).map((url, i) => ({
            id: info.id,
            name: info.name ?? info.id,
            url,
            badge: getBadge(),
          })));
        }
      }

      idx++;
    }
  }

  drop(event: CdkDragDrop<number[]>) {
    // moveItemInArray(this.movies, event.previousIndex, event.currentIndex);
  }
}
