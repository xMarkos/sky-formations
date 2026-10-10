import { Component, computed, input, ViewEncapsulation } from '@angular/core';

@Component({
  selector: 'sky-card',
  // It looks like drag'n'drop preview does not work with shadow DOM (the "copied" template element is empty) -> must use emulated mode.
  // The proper was is to define both cdkDragPreview and cdkDragPlaceholder templates, but these would just duplicate the markup and make it messy
  // without a real benefit -> emulated mode is the lesser evil.
  encapsulation: ViewEncapsulation.Emulated,
  imports: [],
  templateUrl: './card.component.html',
  styleUrl: './card.component.scss'
})
export class CardComponent {
  readonly id = input.required<string>();
  readonly name = input<string>();
  readonly src = input<string>();
  readonly badge = input<string>();

  readonly cssUrl = computed(() => {
    const src = this.src();
    return src ? `url(${CSS.escape(src)})` : undefined
  });
}
