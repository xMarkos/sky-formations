import { AfterViewInit, Directive, ElementRef, inject, OnDestroy } from '@angular/core';
import { MatTabGroup } from '@angular/material/tabs';
import { Subscription } from 'rxjs';

/** Width of the overlay chevron buttons; doubles as the scroll-into-view inset. */
const ARROW_WIDTH = 20;

/** Header side padding applied while the corresponding arrow is visible. */
const PADDING = 20;

const TRANSITION_TIME = '1s';

/**
 * Free (native drag) scrolling for a `mat-tab-group` header strip, with
 * non-touch arrow buttons and automatic scroll-into-view on selection.
 * Single-attribute usage:
 *
 * ```html
 * <mat-tab-group freeScrollHeader disablePagination>...</mat-tab-group>
 * ```
 *
 * Everything is owned by the directive, so it works in any encapsulation
 * (incl. ShadowDom) with no consumer CSS or template wiring:
 * - forces `disablePagination` (keeps Material's synthetic transform scrolling
 *   from fighting native scroll) and hides Material's paginators,
 * - makes the label container natively scrollable via inline styles,
 * - creates overlay chevron buttons (hidden at bounds) driving 1/3-page steps,
 * - auto-scrolls the strip on every selection change (user, keyboard or
 *   programmatic), mirroring Material's only-if-outside-view behavior.
 *
 * Chevron appearance can be themed via the `free-scroll-paginator`,
 * `before` and `after` classes; structure and placement are inline.
 */
@Directive({
  selector: '[freeScrollHeader]',
  standalone: true,
})
export class FreeScrollHeaderDirective implements AfterViewInit, OnDestroy {
  readonly #group = inject(MatTabGroup);
  readonly #host = inject(ElementRef<HTMLElement>);

  #header: HTMLElement | null = null;
  #container: HTMLElement | null = null;
  #beforeButton: HTMLButtonElement | null = null;
  #afterButton: HTMLButtonElement | null = null;
  #resizeObserver: ResizeObserver | null = null;
  #mutationObserver: MutationObserver | null = null;
  #selectionSubscription: Subscription | null = null;
  #raf = 0;

  readonly #recalc = () => this.#updateArrows();

  ngAfterViewInit(): void {
    // Own the contract even if the template forgets it: native scrolling and
    // Material's synthetic transform scrolling must never combine.
    this.#group.disablePagination = true;

    const host = this.#host.nativeElement;
    const header = host.querySelector('.mat-mdc-tab-header');
    if (header instanceof HTMLElement) {
      header.style.position = 'relative';
      header.style.transition = `padding-left ${TRANSITION_TIME} ease, padding-right ${TRANSITION_TIME} ease`;
      this.#header = header;
    }

    this.#container = host.querySelector('.mat-mdc-tab-label-container');

    // Retire Material's paginators explicitly: global CSS may not penetrate shadow trees.
    host.querySelectorAll('.mat-mdc-tab-header-pagination-before, .mat-mdc-tab-header-pagination-after')
      .forEach((paginator: Element) => {
        if (paginator instanceof HTMLElement)
          paginator.style.display = 'none';
      });

    const container = this.#container;
    if (container) {
      container.style.overflowX = 'auto';
      container.style.scrollbarWidth = 'none';
      container.addEventListener('scroll', this.#recalc, { passive: true });

      // Label additions/removals (pools loading, alts appearing) change
      // scrollability without resizing the container itself.
      const labels = container.querySelector('.mat-mdc-tab-labels');
      if (labels && typeof MutationObserver !== 'undefined') {
        this.#mutationObserver = new MutationObserver(this.#recalc);
        this.#mutationObserver.observe(labels, { childList: true });
      }

      if (typeof ResizeObserver !== 'undefined') {
        this.#resizeObserver = new ResizeObserver(this.#recalc);
        this.#resizeObserver.observe(container);
      }
    }

    window.addEventListener('resize', this.#recalc);

    this.#beforeButton = this.#createPaginator(header, 'before', '‹', 'Scroll tabs left', -1);
    this.#afterButton = this.#createPaginator(header, 'after', '›', 'Scroll tabs right', 1);

    this.#selectionSubscription =
      this.#group.selectedTabChange.subscribe(event => this.#scrollToIndex(event.index));

    this.#raf = requestAnimationFrame(() => {
      this.#updateArrows();
      this.#scrollToIndex(this.#group.selectedIndex ?? 0);
    });
  }

  ngOnDestroy(): void {
    this.#container?.removeEventListener('scroll', this.#recalc);
    window.removeEventListener('resize', this.#recalc);
    this.#resizeObserver?.disconnect();
    this.#mutationObserver?.disconnect();
    this.#selectionSubscription?.unsubscribe();
    if (this.#raf)
      cancelAnimationFrame(this.#raf);
    this.#beforeButton?.remove();
    this.#afterButton?.remove();
    this.#container = null;
  }

  #createPaginator(header: Element | null, kind: 'before' | 'after', glyph: string, label: string, direction: -1 | 1): HTMLButtonElement | null {
    if (!(header instanceof HTMLElement))
      return null;

    const button = header.ownerDocument.createElement('button');
    button.type = 'button';
    button.className = `free-scroll-paginator ${kind}`;
    button.setAttribute('aria-label', label);
    button.textContent = glyph;
    button.style.position = 'absolute';
    button.style.top = '0';
    button.style.bottom = '0';
    button.style[kind === 'before' ? 'left' : 'right'] = '0';
    button.style.zIndex = '2';
    // Transparent by design: endpoints are cleared by header padding instead.
    // Override via the free-scroll-paginator class to theme.
    button.style.fontSize = '24px';
    button.style.lineHeight = '1';
    button.style.border = 'none';
    button.style.cursor = 'pointer';
    button.style.visibility = 'hidden';
    button.addEventListener('click', () => this.#scrollByPage(direction));
    header.appendChild(button);
    return button;
  }

  #scrollByPage(direction: -1 | 1): void {
    const container = this.#container;
    container?.scrollBy({ left: direction * container.clientWidth / 3, behavior: 'smooth' });
  }

  #scrollToIndex(index: number): void {
    const container = this.#container;
    if (!container)
      return;

    const label = container.querySelectorAll('.mdc-tab')[index];
    if (!(label instanceof HTMLElement))
      return;

    // Geometry must be read post-layout; guard against teardown races.
    requestAnimationFrame(() => {
      if (!container.isConnected)
        return;

      // Inset the measured window by visible arrows: a label parked behind
      // an arrow still counts as out of view.
      const { canScrollBefore, canScrollAfter } = this.#scrollability(container);
      const strip = container.getBoundingClientRect();
      const rect = label.getBoundingClientRect();
      const leftEdge = canScrollBefore ? ARROW_WIDTH : 0;
      const rightEdge = strip.width - (canScrollAfter ? ARROW_WIDTH : 0);
      const before = rect.left - strip.left - leftEdge;
      const after = rect.left + rect.width - strip.left - rightEdge;

      if (before < 0)
        container.scrollTo({ left: container.scrollLeft + before, behavior: 'smooth' });
      else if (after > 0)
        container.scrollTo({ left: container.scrollLeft + after, behavior: 'smooth' });

      this.#updateArrows();
    });
  }

  #updateArrows(): void {
    const container = this.#container;
    if (!container)
      return;

    const { canScrollBefore, canScrollAfter } = this.#scrollability(container);
    this.#setArrow(this.#beforeButton, canScrollBefore);
    this.#setArrow(this.#afterButton, canScrollAfter);

    // Inset the header while arrows are shown so endpoints clear them.
    // Absolute buttons position from the padding box, hence the matching
    // negative offsets keeping them glued to the strip edge.
    const header = this.#header;
    if (header) {
      this.#setSide(header, 'Left', canScrollBefore);
      this.#setSide(header, 'Right', canScrollAfter);
    }
  }

  #setSide(header: HTMLElement, side: 'Left' | 'Right', active: boolean): void {
    // Buttons anchor to the border edge (left/right 0 set at creation) no
    // matter the padding; only the header padding toggles here.
    header.style[`padding${side}`] = active ? `${PADDING}px` : '0';
  }

  #scrollability(container: HTMLElement): { canScrollBefore: boolean, canScrollAfter: boolean } {
    return {
      canScrollBefore: container.scrollLeft > 0,
      canScrollAfter: container.scrollLeft + container.clientWidth < container.scrollWidth - 1,
    };
  }

  #setArrow(button: HTMLButtonElement | null, visible: boolean): void {
    if (button)
      button.style.visibility = visible ? 'visible' : 'hidden';
  }
}
