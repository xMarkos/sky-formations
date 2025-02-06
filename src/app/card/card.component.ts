import { Component, Input, OnChanges, SimpleChanges, ViewEncapsulation } from '@angular/core';

@Component({
  selector: 'sky-card',
  // It looks like drag'n'drop preview does not work with shadow DOM (the "copied" template element is empty) -> must use emulated mode.
  encapsulation: ViewEncapsulation.Emulated,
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

  cssUrl?: string;

  ngOnChanges(changes: SimpleChanges): void {
    if ('src' in changes) {
      this.cssUrl = this.src ? `url(${CSS.escape(this.src)})` : undefined;
    }
  }
}
