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
    private readonly _handlerObject: EventListenerObject;
    private readonly _condition: (ev: TouchEvent) => boolean = () => true;

    private _swipeInfo: SwipeInfo | null = null;

    swipeDistanceTreshold = 60;
    onSwiped?: (direction: OrtogonalDirection) => void;

    constructor(options: SwipeHelperOptions | null = null) {
        this._handlerObject = {
            handleEvent: (object: Event) => {
                this.handleTouchEvent(<TouchEvent>object);
            },
        };

        if (options) {
            if (options.condition)
                this._condition = options.condition;
        }
    }

    register(element: Element) {
        element.addEventListener('touchstart', this._handlerObject, { passive: true });
        element.addEventListener('touchmove', this._handlerObject, { passive: true });
        element.addEventListener('touchend', this._handlerObject, { passive: true });
        element.addEventListener('touchcancel', this._handlerObject, { passive: true });
    }

    unregister(element: Element) {
        element.removeEventListener('touchstart', this._handlerObject);
        element.removeEventListener('touchmove', this._handlerObject);
        element.removeEventListener('touchend', this._handlerObject);
        element.removeEventListener('touchcancel', this._handlerObject);
    }

    handleTouchEvent(ev: TouchEvent) {
        const { type, changedTouches } = ev;
        const { clientX: x, clientY: y } = changedTouches[0];

        if (type === 'touchstart') {
            if (this._condition(ev)) {
                this._swipeInfo = {
                    start: [x, y],
                    direction: null,
                    distance: 0,
                };
            }
        }
        else if (type === 'touchend' || type === 'touchcancel') {
            this._swipeInfo = null;
        }
        else if (type === 'touchmove' && this._swipeInfo) {
            const [x0, y0] = this._swipeInfo.start;
            const delta_x = x - x0;
            const delta_y = y0 - y;

            let direction;
            let distance;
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

            if (distance < this._swipeInfo.distance) {
                // distance is smaller
                this._swipeInfo = null;
            } else {
                this._swipeInfo.distance = distance;

                if (this._swipeInfo.direction === null) {
                    // initial movement
                    this._swipeInfo.direction = <any>direction;
                } else if (this._swipeInfo.direction !== direction) {
                    // direction changed
                    this._swipeInfo = null;
                } else if (distance > this.swipeDistanceTreshold) {
                    this._swipeInfo = null;
                    this.onSwiped?.call(this, direction);
                }
            }
        }
    }
}

export function isScrolledToSide(el: HTMLElement): [boolean, boolean] {
    const isLeft = el.scrollLeft === 0;
    const isRight = el.scrollLeft === (el.scrollWidth - el.offsetWidth);
    return [isLeft, isRight];
}
