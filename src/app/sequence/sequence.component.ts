import { Component, Input, OnChanges, SimpleChanges } from '@angular/core';
import { FormationPool, FormationProviderService, FormationShape } from '../formation-provider.service';
import { CardComponent } from "../card/card.component";
import { NgIf, NgTemplateOutlet } from '@angular/common';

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
  imports: [CardComponent, NgTemplateOutlet, NgIf],
  templateUrl: './sequence.component.html',
  styleUrl: './sequence.component.scss'
})
export class SequenceComponent implements OnChanges {
  @Input()
  headline?: string;

  @Input()
  pool: FormationPool = 'FS4';

  @Input({ required: true })
  figures!: FormationShape[];

  @Input()
  minimal: boolean = false;

  cards?: Cards[];

  constructor(private formationProvider: FormationProviderService) { }

  ngOnChanges(changes: SimpleChanges): void {
    const cards: Cards[] = [];
    this.cards = cards;

    let idx = 1;
    for (const item of this.figures) {
      const info = this.formationProvider.getFormation(this.pool, item);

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
          if (info.url.length > 1)
            result += `${String.fromCharCode(subId++)}`;

          return result;
        }

        if (info.url.length === 1) {
          cards.push([{
            id: info.id,
            name: info.name ?? info.id,
            url: info.url[0],
            badge: getBadge(),
          }]);
        } else {
          cards.push(info.url.map((url, i) => ({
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
}
