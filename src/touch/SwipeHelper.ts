export type OrtogonalDirection = 'left' | 'right' | 'up' | 'down';

interface _SwipeInfo {
    start: [number, number];
    direction: OrtogonalDirection | null;
    distance: number;
}

export type SwipeInfo = Readonly<_SwipeInfo> & {
    readonly direction: OrtogonalDirection;
};

export interface SwipeHelperOptions {
    condition?(ev: TouchEvent): boolean;
}

export class SwipeHelper {
    readonly #handlerObject: EventListenerObject;
    readonly #condition: (ev: TouchEvent) => boolean = () => true;

    #gestureInfo: _SwipeInfo | null = null;

    swipeDistanceTreshold = 60;
    onSwiped?: (info: SwipeInfo, ev: TouchEvent) => void;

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
                this.#gestureInfo = {
                    start: [x, y],
                    direction: null,
                    distance: 0,
                };
            }
        }
        else if (type === 'touchend' || type === 'touchcancel') {
            this.#gestureInfo = null;
        }
        else if (type === 'touchmove' && this.#gestureInfo) {
            const [x0, y0] = this.#gestureInfo.start;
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

            if (distance < this.#gestureInfo.distance) {
                // distance is smaller
                this.#gestureInfo = null;
            } else {
                this.#gestureInfo.distance = distance;

                if (this.#gestureInfo.direction === null) {
                    // initial movement
                    this.#gestureInfo.direction = direction;
                } else if (this.#gestureInfo.direction !== direction) {
                    // direction changed
                    this.#gestureInfo = null;
                } else if (distance > this.swipeDistanceTreshold) {
                    // direction will be set here -> the types are 100% compatible
                    this.onSwiped?.call(this, <SwipeInfo>this.#gestureInfo, ev);
                    this.#gestureInfo = null;
                }
            }
        }
    }
}

export function isScrolledToLeft(el: HTMLElement) {
    return el.scrollLeft === 0;
}

export function isScrolledToRight(el: HTMLElement) {
    // >= is needed because el.scrollLeft is float and could be higher than the calculated width (which is rounded to integer).
    return el.scrollLeft >= (el.scrollWidth - el.offsetWidth);
}

export function isScrolledToTop(el: HTMLElement) {
    return el.scrollTop === 0;
}

export function isScrolledToBottom(el: HTMLElement) {
    return el.scrollTop >= (el.scrollHeight - el.offsetHeight);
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
