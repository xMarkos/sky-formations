export type OrtogonalDirection = 'left' | 'right' | 'up' | 'down';

export interface SwipeInfo {
    start: [number, number];
    direction: OrtogonalDirection | null;
    distance: number;
}

export interface SwipeHelperOptions {
    condition?(ev: TouchEvent): boolean;
}

export class SwipeHelper {
    readonly #handlerObject: EventListenerObject;
    readonly #condition: (ev: TouchEvent) => boolean = () => true;

    #swipeInfo: SwipeInfo | null = null;

    swipeDistanceTreshold = 60;
    onSwiped?: (direction: OrtogonalDirection) => void;

    constructor(options: SwipeHelperOptions | null = null) {
        this.#handlerObject = {
            handleEvent: (object: Event) => {
                this.#handleTouchEvent(<TouchEvent>object);
            },
        };

        if (options) {
            if (options.condition)
                this.#condition = options.condition;
        }
    }

    register(element: Element) {
        element.addEventListener('touchstart', this.#handlerObject, { passive: true });
        element.addEventListener('touchmove', this.#handlerObject, { passive: true });
        element.addEventListener('touchend', this.#handlerObject, { passive: true });
        element.addEventListener('touchcancel', this.#handlerObject, { passive: true });
    }

    unregister(element: Element) {
        element.removeEventListener('touchstart', this.#handlerObject);
        element.removeEventListener('touchmove', this.#handlerObject);
        element.removeEventListener('touchend', this.#handlerObject);
        element.removeEventListener('touchcancel', this.#handlerObject);
    }

    #handleTouchEvent(ev: TouchEvent) {
        const { type, changedTouches } = ev;
        const { clientX: x, clientY: y } = changedTouches[0];

        if (type === 'touchstart') {
            if (this.#condition(ev)) {
                this.#swipeInfo = {
                    start: [x, y],
                    direction: null,
                    distance: 0,
                };
            }
        }
        else if (type === 'touchend' || type === 'touchcancel') {
            this.#swipeInfo = null;
        }
        else if (type === 'touchmove' && this.#swipeInfo) {
            const [x0, y0] = this.#swipeInfo.start;
            const delta_x = x - x0;
            const delta_y = y0 - y;

            let direction: OrtogonalDirection;
            let distance: number;
            if (Math.abs(delta_x) > Math.abs(delta_y)) {
                if (delta_x > 0) {
                    direction = 'right';
                    distance = delta_x;
                } else {
                    direction = 'left';
                    distance = -delta_x;
                }
            } else {
                if (delta_y > 0) {
                    direction = 'up';
                    distance = delta_y;
                } else {
                    direction = 'down';
                    distance = -delta_y;
                }
            }

            if (distance < this.#swipeInfo.distance) {
                // distance is smaller
                this.#swipeInfo = null;
            } else {
                this.#swipeInfo.distance = distance;

                if (this.#swipeInfo.direction === null) {
                    // initial movement
                    this.#swipeInfo.direction = direction;
                } else if (this.#swipeInfo.direction !== direction) {
                    // direction changed
                    this.#swipeInfo = null;
                } else if (distance > this.swipeDistanceTreshold) {
                    this.#swipeInfo = null;
                    this.onSwiped?.call(this, direction);
                }
            }
        }
    }
}

export function isScrolledToLeft(el: HTMLElement) {
    return el.scrollLeft === 0;
}

export function isScrolledToRight(el: HTMLElement) {
    return el.scrollLeft === (el.scrollWidth - el.offsetWidth);
}

export function isScrolledToTop(el: HTMLElement) {
    return el.scrollTop === 0;
}

export function isScrolledToBottom(el: HTMLElement) {
    return el.scrollTop === (el.scrollHeight - el.offsetHeight);
}

export function isScrolledToSide(el: HTMLElement): [boolean, boolean] {
    return [isScrolledToLeft(el), isScrolledToRight(el)];
}

export function isScrolledToEdge(el: HTMLElement): { left: boolean; right: boolean; top: boolean; bottom: boolean; } {
    return {
        left: isScrolledToLeft(el),
        right: isScrolledToRight(el),
        top: isScrolledToTop(el),
        bottom: isScrolledToBottom(el),
    };
}
