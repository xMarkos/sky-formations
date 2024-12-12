import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges } from '@angular/core';
import { FormationProviderService, POOL_SYSTEM, SYSTEM_FIGURE_SPACER } from '../formation-provider.service';
import { CardComponent } from "../card/card.component";
import { NgIf, NgTemplateOutlet } from '@angular/common';
import { CdkDrag, CdkDragDrop, CdkDragHandle, CdkDropList } from '@angular/cdk/drag-drop';
import { MatIconModule } from '@angular/material/icon';
import { Figure } from '../app-state.service';

const subIdPool = 'abcdefghijklmnopqrstuvwxyz';

/* Empty image technique is used to represent spacer, because there were layout problems when the img element is removed (the grid generates extra blank space under each row).
 * Exactly the same problem happens when the emtpy image is small, therefore a 300px empty image is used.
*/
// const EMPTY_IMAGE = 'data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==';
const EMPTY_IMAGE = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAASwAAAEsCAQAAADTdEb+AAACHElEQVR42u3SMQ0AAAzDsJU/6aGo+tgQouSgIBJgLIyFscBYGAtjgbEwFsYCY2EsjAXGwlgYC4yFsTAWGAtjYSwwFsbCWGAsjIWxwFgYC2OBsTAWxgJjYSyMBcbCWBgLjIWxMBYYC2NhLDAWxsJYYCyMhbHAWBgLY4GxMBbGAmNhLIwFxsJYGAuMhbEwFhgLY2EsMBbGwlhgLIyFscBYGAtjgbEwFsYCY2EsjAXGwlgYC2OBsTAWxgJjYSyMBcbCWBgLjIWxMBYYC2NhLDAWxsJYYCyMhbHAWBgLY4GxMBbGAmNhLIwFxsJYGAuMhbEwFhgLY2EsMBbGwlhgLIyFscBYGAtjgbEwFsYCY2EsjAXGwlgYC4yFsTAWGAtjYSwwFsbCWGAsjIWxwFgYC2OBsTAWxgJjYSyMBcbCWBgLjIWxMBbGAmNhLIwFxsJYGAuMhbEwFhgLY2EsMBbGwlhgLIyFscBYGAtjgbEwFsYCY2EsjAXGwlgYC4yFsTAWGAtjYSwwFsbCWGAsjIWxwFgYC2OBsTAWxgJjYSyMBcbCWBgLjIWxMBYYC2NhLDAWxsJYYCyMhbHAWBgLY4GxMBbGAmNhLIwFxsJYGAuMhbEwFhgLY2EsjCUBxsJYGAuMhbEwFhgLY2EsMBbGwlhgLIyFscBYGAtjgbEwFsYCY2EsjAXGwlgYC4yFsTAWGAtjYSwwFsbCWGAsjIWxwFjsPeVaAS0/Qs6MAAAAAElFTkSuQmCC';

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

  @Input({ required: true })
  figures!: Figure[];

  @Input()
  minimal: boolean = false;

  @Input()
  editing: boolean = false;

  @Output()
  cardClick = new EventEmitter<{ figure: Figure, index: number, subIndex: number }>();

  @Output()
  cardAdding = new EventEmitter<never>();

  @Output()
  cardRemoving = new EventEmitter<number[]>();

  @Output()
  cardMoving = new EventEmitter<CdkDragDrop<Figure[], Figure[], Figure>>();

  cards?: Cards[];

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
          cards.push([{ id: item.figure, name: null!, url: EMPTY_IMAGE }]);

        continue;
      }

      const info = this.formationProvider.getFigure(item.pool, item.figure);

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
      })));

      idx++;
    }
  }
}
