import { AfterViewInit, Directive, ElementRef, inject, OnDestroy } from '@angular/core';
import { MatTabGroup } from '@angular/material/tabs';
import { Subscription } from 'rxjs';

/** Alignment inset reserving the chevron zone for scrollIntoView landings. */
const EDGE_INSET = 20;

/**
 * Free (native drag) scrolling for a `mat-tab-group` header strip, with
 * non-touch arrow buttons and automatic scroll-into-view on selection.
 * Single-attribute usage:
 *
 * ```html
 * <mat-tab-group freeScrollHeader>...</mat-tab-group>
 * ```
 *
 * Everything is owned by the directive, so it works in any encapsulation
 * (incl. ShadowDom) with no consumer CSS or template wiring:
 * - forces `disablePagination` (keeps Material's synthetic transform scrolling
 *   from fighting native scroll) and hides Material's paginators,
 * - makes the label container natively scrollable via inline styles,
 * - creates overlay chevron buttons (hidden at bounds) driving 1/3-page steps,
 * - follows selection changes (user, keyboard or programmatic) by scrolling
 *   the new tab into view, plus a one-shot initial scroll (late data,
 *   first mounts) that retires once it runs with real geometry; remounts
 *   (tab switch-back, sheet reopen) re-arm it via an IntersectionObserver
 *   visibility edge, which cannot fire spuriously from layout churn -
 *   deliberate scroll positions are never touched, so free drags always win.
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

  #container: HTMLElement | null = null;
  #beforeButton: HTMLButtonElement | null = null;
  #afterButton: HTMLButtonElement | null = null;
  #resizeObserver: ResizeObserver | null = null;
  #mutationObserver: MutationObserver | null = null;
  #visibilityObserver: IntersectionObserver | null = null;
  #wasVisible = false;
  #selectionSubscription: Subscription | null = null;
  #raf = 0;

  // One-shot latch: true until the first attempt runs with real geometry.
  // It retires auto-scroll after first convergence so later label arrivals
  // (pools loading progressively) can't yank a strip the user has since
  // dragged away; selection changes always scroll regardless of this flag.
  #initialScrollPending = true;

  ngAfterViewInit(): void {
    // Own the contract even if the template forgets it: native scrolling and
    // Material's synthetic transform scrolling must never combine.
    this.#group.disablePagination = true;

    const host = this.#host.nativeElement;
    const header = host.querySelector('.mat-mdc-tab-header');
    if (header instanceof HTMLElement)
      header.style.position = 'relative';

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
      container.addEventListener('scroll', this.#relayout, { passive: true });

      // Label additions/removals (pools loading, alts appearing) change
      // scrollability without resizing the container itself.
      const labels = container.querySelector('.mat-mdc-tab-labels');
      if (labels && typeof MutationObserver !== 'undefined') {
        this.#mutationObserver = new MutationObserver(() => this.#ensureVisible());
        this.#mutationObserver.observe(labels, { childList: true });
      }

      if (typeof ResizeObserver !== 'undefined') {
        this.#resizeObserver = new ResizeObserver(() => this.#ensureVisible());
        this.#resizeObserver.observe(container);
      }

      if (typeof IntersectionObserver !== 'undefined') {
        this.#visibilityObserver = new IntersectionObserver(entries => this.#handleVisibility(entries));
        this.#visibilityObserver.observe(container);
      }
    }

    window.addEventListener('resize', this.#relayout);

    this.#beforeButton = this.#createPaginator(header, 'before', '‹', 'Scroll tabs left', -1);
    this.#afterButton = this.#createPaginator(header, 'after', '›', 'Scroll tabs right', 1);

    this.#selectionSubscription =
      this.#group.selectedTabChange.subscribe(event => this.#scrollToIndex(event.index));

    this.#raf = requestAnimationFrame(() => this.#ensureVisible());
  }

  ngOnDestroy(): void {
    if (this.#raf)
      cancelAnimationFrame(this.#raf);

    window.removeEventListener('resize', this.#relayout);
    this.#container?.removeEventListener('scroll', this.#relayout);
    this.#resizeObserver?.disconnect();
    this.#mutationObserver?.disconnect();
    this.#visibilityObserver?.disconnect();
    this.#visibilityObserver = null;
    this.#selectionSubscription?.unsubscribe();
    this.#beforeButton?.remove();
    this.#afterButton?.remove();
    this.#container = null;
  }

  // Funnel for viewport-movement signals (scroll, resize, observers): arrows
  // and padding only, never scrolling.
  readonly #relayout = () => this.#updateArrows();

  // One-shot initial scroll (late data, re-created strip): runs at most once
  // per lifecycle, and only once the strip has real geometry (laid-out width
  // and labels present) - earlier attempts simply leave the flag set for a
  // later trigger. Afterwards no trigger scrolls except genuine selection
  // changes, so deliberate user positions are never touched.
  #ensureVisible(): void {
    this.#relayout();

    if (!this.#initialScrollPending)
      return;

    const container = this.#container;
    if (!container || !container.clientWidth || !container.querySelector('.mdc-tab'))
      return; // not laid out yet; a later trigger retries

    this.#initialScrollPending = false;
    this.#scrollToIndex(this.#group.selectedIndex ?? 0);
  }

  // Remount signal: threshold-0 entries fire only on unrendered<->rendered
  // transitions (plus the initial state) - never on resizes, padding
  // animation, scrolls or drags. A false->true edge means this strip was
  // remounted (tab switch-back, sheet reopen): re-arm the one-shot scroll
  // so the remount behaves exactly like a fresh mount.
  #handleVisibility(entries: IntersectionObserverEntry[]): void {
    for (const entry of entries) {
      if (entry.target !== this.#container)
        continue;

      const visible = entry.isIntersecting;
      if (visible && !this.#wasVisible) {
        this.#initialScrollPending = true;
        this.#ensureVisible();
      }

      this.#wasVisible = visible;
    }
  }

  #createPaginator(header: Element | null, kind: 'before' | 'after', glyph: string, label: string, direction: -1 | 1): HTMLButtonElement | null {
    if (!(header instanceof HTMLElement))
      return null;

    // free-scroll-paginator class can be used to style the buttons
    const button = header.ownerDocument.createElement('button');
    button.type = 'button';
    button.className = `free-scroll-paginator ${kind} hidden`;
    button.setAttribute('aria-label', label);
    button.textContent = glyph;

    const styles = button.style;
    styles.position = 'absolute';
    styles.top = '0';
    styles.bottom = '0';
    styles[kind === 'before' ? 'left' : 'right'] = '0';
    styles.paddingBottom = '6px';
    styles.zIndex = '2';
    styles.fontSize = '24px';
    styles.lineHeight = '1';
    styles.border = 'none';
    styles.cursor = 'pointer';
    styles.visibility = 'hidden';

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
    // scroll-padding (synced in updateArrows) reserves the chevron zone, so
    // the browser lands the label clear of visible arrows atomically - no
    // manual inset math that could go stale mid-animation.
    requestAnimationFrame(() => {
      if (!container.isConnected)
        return;

      const strip = container.getBoundingClientRect();
      const rect = label.getBoundingClientRect();
      const before = rect.left - strip.left;
      const after = rect.left + rect.width - strip.left - strip.width;

      if (before < 0) {
        label.scrollIntoView({ block: 'nearest', inline: 'start', behavior: 'smooth' });
      }
      else if (after > 0) {
        label.scrollIntoView({ block: 'nearest', inline: 'end', behavior: 'smooth' });
      }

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

    // Alignment insets for scrollIntoView landings. Unlike the removed header
    // padding, scroll-padding is layout-inert, so syncing it here can never
    // race an animation; change-guarded to avoid redundant style writes.
    this.#setScrollPad(container, 'Left', canScrollBefore);
    this.#setScrollPad(container, 'Right', canScrollAfter);
  }

  #setScrollPad(container: HTMLElement, side: 'Left' | 'Right', active: boolean): void {
    const key = <const>`scrollPadding${side}`;
    const value = active ? `${EDGE_INSET}px` : '0px';
    if (container.style[key] !== value)
      container.style[key] = value;
  }

  #scrollability(container: HTMLElement): { canScrollBefore: boolean, canScrollAfter: boolean } {
    return {
      canScrollBefore: container.scrollLeft > 0,
      canScrollAfter: container.scrollLeft + container.clientWidth < container.scrollWidth - 1,
    };
  }

  #setArrow(button: HTMLButtonElement | null, visible: boolean): void {
    if (button)
      if (visible) {
        button.style.visibility = 'visible';
        button.classList.remove('hidden');
      } else {
        button.style.visibility = 'hidden';
        button.classList.add('hidden');
      }
  }
}
