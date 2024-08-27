import { Component, Input } from '@angular/core';

@Component({
  selector: 'sky-card',
  standalone: true,
  imports: [],
  templateUrl: './card.component.html',
  styleUrl: './card.component.scss'
})
export class CardComponent {
  @Input({ required: true })
  id!: string;

  @Input({ required: true })
  name!: string;

  @Input({ required: true })
  src!: string;

  @Input()
  badge?: string;

  @Input()
  minimal: boolean = false;
}
