type PinchPhase = 'starting' | 'pinching' | 'ended';

interface _PinchInfo {
    startingDistance: number;
}

export type PinchInfo = Readonly<_PinchInfo> & {
    readonly phase: PinchPhase;
    readonly currentDistance: number;
    readonly distanceDifference: number;
    readonly distanceRatio: number;
};

export class PinchHelper {
    readonly #handlerObject: EventListenerObject;

    #gestureInfo: _PinchInfo | null = null;

    onPinched?: (info: PinchInfo, ev: TouchEvent) => void;

    constructor() {
        this.#handlerObject = {
            handleEvent: (object: Event) => {
                this.#handleTouchEvent(<TouchEvent>object);
            },
        };
    }

    register(element: Element) {
        element.addEventListener('touchstart', this.#handlerObject, { passive: true });
        element.addEventListener('touchmove', this.#handlerObject, { passive: false });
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
        const { type, touches } = ev;

        if (type === 'touchstart') {
            if (touches.length !== 2)
                return;

            this.#gestureInfo = {
                startingDistance: calculateTouchDistance([touches[0], touches[1]]),
            };

            this.onPinched?.call(this,
                {
                    phase: "starting",
                    startingDistance: this.#gestureInfo.startingDistance,
                    currentDistance: this.#gestureInfo.startingDistance,
                    distanceDifference: 0,
                    distanceRatio: 1,
                },
                ev);
        }
        else if ((type === 'touchend' || type === 'touchcancel') && this.#gestureInfo) {
            if (touches.length + ev.changedTouches.length !== 2)
                return;

            this.onPinched?.call(this, {
                ...this.#makeEvent([ev.touches, ev.changedTouches]),
                phase: "ended",
            }, ev);

            this.#gestureInfo = null;

            console.log('===END', ev.touches, ev.changedTouches);
        }
        else if (type === 'touchmove' && this.#gestureInfo) {
            // Note that it behaves weird when touch started with 2 fingers and user added 3rd.
            // But I don't want to handle this, it's not important and touchend will also trigger on 2.
            if (touches.length !== 2)
                return;

            // Block native zoom; note that it still sometimes zooms for some reason
            ev.preventDefault();

            this.onPinched?.call(this, this.#makeEvent([ev.touches]), ev);
        }
    }

    #makeEvent(touches: TouchList[]) {
        const currentDistance = calculateTouchDistance(touches.flatMap(x => Array.from(x)));
        const startingDistance = this.#gestureInfo!.startingDistance;
        const distanceDifference = currentDistance - startingDistance;
        const distanceRatio = currentDistance / startingDistance;

        return {
            phase: <PinchPhase>"pinching",
            startingDistance,
            currentDistance,
            distanceDifference,
            distanceRatio,
        };
    }
}

function calculateTouchDistance(touches: Touch[]) {
    const dx = touches[0].clientX - touches[1].clientX;
    const dy = touches[0].clientY - touches[1].clientY;
    return Math.hypot(dx, dy);
}
