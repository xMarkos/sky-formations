import { Component, Input, OnChanges, SimpleChanges, ViewEncapsulation } from '@angular/core';

@Component({
  selector: 'sky-card',
  standalone: true,
  encapsulation: ViewEncapsulation.ShadowDom,
  imports: [],
  templateUrl: './card.component.html',
  styleUrl: './card.component.scss'
})
export class CardComponent implements OnChanges {
  @Input({ required: true })
  id!: string;

  @Input()
  name?: string;

  @Input()
  src?: string;

  @Input()
  badge?: string;

  @Input()
  minimal: boolean = false;

  cssUrl?: string;

  ngOnChanges(changes: SimpleChanges): void {
    if ('src' in changes) {
      this.cssUrl = this.src ? `url(${CSS.escape(this.src)})` : undefined;
    }
  }
}
