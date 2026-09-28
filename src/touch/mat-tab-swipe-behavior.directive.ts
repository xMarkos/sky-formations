import { Directive, ElementRef, inject, input, Input, OnDestroy, OnInit } from '@angular/core';

@Directive({
  selector: '[matTabSwipeBehavior]',
  standalone: true,
})
export class MatTabSwipeBehaviorDirective implements OnInit, OnDestroy {
  #elementRef = inject<ElementRef<HTMLElement>>(ElementRef);

  #touchStartX = 0;
  #activeTabGroup: HTMLElement | null = null;

  readonly swipeThreshold = 30;

  readonly targetElement = input<HTMLElement | Document | ''>(undefined, { alias: 'matTabSwipeBehavior' });

  ngOnInit(): void {
    const target = <HTMLElement>this.targetElement() ?? this.#elementRef.nativeElement;
    target.addEventListener('touchstart', this.#onTouchStart, { passive: true });
    target.addEventListener('touchend', this.#onTouchEnd);
  }

  ngOnDestroy(): void {
    const target = <HTMLElement>this.targetElement() ?? this.#elementRef.nativeElement;
    target.removeEventListener('touchstart', this.#onTouchStart);
    target.removeEventListener('touchend', this.#onTouchEnd);
  }

  #onTouchStart = (ev: TouchEvent): void => {
    this.#activeTabGroup = null;
    this.#touchStartX = 0;

    const path = ev.composedPath();
    let isInsideHeader = false;
    let targetTabGroup: HTMLElement | null = null;

    for (const node of path) {
      if (node instanceof HTMLElement) {
        if (node.classList.contains('mat-mdc-tab-header') || node.classList.contains('mat-tab-header'))
          isInsideHeader = true;

        if (node.tagName.toLowerCase() === 'mat-tab-group') {
          targetTabGroup = node;
          break;
        }
      }
    }

    if (isInsideHeader && targetTabGroup) {
      this.#activeTabGroup = targetTabGroup;
      this.#touchStartX = ev.changedTouches[0].screenX;
    }
  };

  #onTouchEnd = (event: TouchEvent): void => {
    if (!this.#activeTabGroup || !this.#touchStartX)
      return;

    const deltaX = event.changedTouches[0].screenX - this.#touchStartX;

    if (Math.abs(deltaX) > this.swipeThreshold) {
      if (deltaX > 0) {
        this.#triggerPaginationClick(this.#activeTabGroup, 'before');
      } else {
        this.#triggerPaginationClick(this.#activeTabGroup, 'after');
      }
    }

    this.#activeTabGroup = null;
    this.#touchStartX = 0;
  };

  #triggerPaginationClick(tabGroup: HTMLElement, direction: 'before' | 'after'): void {
    const button = tabGroup.querySelector<HTMLElement>(
      `.mat-mdc-tab-header-pagination-${direction}, .mat-tab-header-pagination-${direction}`);

    if (button
      && !button.classList.contains('mat-mdc-tab-header-pagination-disabled')
      && !button.classList.contains('mat-tab-header-pagination-disabled')
    ) {
      button.click();
    }
  }
}
