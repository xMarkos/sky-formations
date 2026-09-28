/// <reference types="jasmine" />

import { PinchHelper } from './PinchHelper';

function makeTouchEvent(type: string, touches: { clientX: number; clientY: number }[], changedTouches?: { clientX: number; clientY: number }[], target?: EventTarget): TouchEvent {
    const touchTarget = target || document.createElement('div');
    const touchList = (type === 'touchend' || type === 'touchcancel' ? [] : touches);
    const changedTouchList = changedTouches ?? touches;

    const touchObjects = touchList.map((t, i) =>
        new Touch({ identifier: i, target: touchTarget, clientX: t.clientX, clientY: t.clientY })
    );
    const changedTouchObjects = changedTouchList.map((t, i) =>
        new Touch({ identifier: i + 100, target: touchTarget, clientX: t.clientX, clientY: t.clientY })
    );

    return new TouchEvent(type, {
        touches: touchObjects,
        changedTouches: changedTouchObjects,
        bubbles: true,
        cancelable: true,
    });
}

function dispatchTouch(element: Element, type: string, touches: { clientX: number; clientY: number }[], changedTouches?: { clientX: number; clientY: number }[]): void {
    element.dispatchEvent(makeTouchEvent(type, touches, changedTouches, element));
}

function distance(t1: { clientX: number; clientY: number }, t2: { clientX: number; clientY: number }): number {
    const dx = t1.clientX - t2.clientX;
    const dy = t1.clientY - t2.clientY;
    return Math.hypot(dx, dy);
}

describe('PinchHelper', () => {
    let helper: PinchHelper;
    let element: HTMLDivElement;
    let onPinchedSpy: jasmine.Spy;

    beforeEach(() => {
        onPinchedSpy = jasmine.createSpy('onPinched');
        helper = new PinchHelper();
        helper.onPinched = onPinchedSpy;
        element = document.createElement('div');
        helper.register(element);
    });

    afterEach(() => {
        helper.unregister(element);
    });

    describe('starting phase event on two-finger touchstart', () => {
        it('fires starting phase with correct initial values', () => {
            const touch1 = { clientX: 100, clientY: 100 };
            const touch2 = { clientX: 200, clientY: 100 };
            const expectedDistance = distance(touch1, touch2);

            dispatchTouch(element, 'touchstart', [touch1, touch2]);

            expect(onPinchedSpy).toHaveBeenCalled();
            const info = onPinchedSpy.calls.mostRecent().args[0];
            expect(info.phase).toBe('starting');
            expect(info.startingDistance).toBeCloseTo(expectedDistance);
            expect(info.currentDistance).toBeCloseTo(expectedDistance);
            expect(info.distanceDifference).toBe(0);
            expect(info.distanceRatio).toBe(1);
        });

        it('passes the original event as second argument', () => {
            const touch1 = { clientX: 100, clientY: 100 };
            const touch2 = { clientX: 200, clientY: 100 };
            const ev = makeTouchEvent('touchstart', [touch1, touch2], undefined, element);

            element.dispatchEvent(ev);

            expect(onPinchedSpy.calls.mostRecent().args[1]).toBe(ev);
        });
    });

    describe('pinching phase with correct distanceDifference/distanceRatio math', () => {
        it('calculates distanceDifference and distanceRatio correctly when fingers move apart', () => {
            const touch1Start = { clientX: 100, clientY: 100 };
            const touch2Start = { clientX: 200, clientY: 100 };
            const startDistance = distance(touch1Start, touch2Start);

            dispatchTouch(element, 'touchstart', [touch1Start, touch2Start]);
            onPinchedSpy.calls.reset();

            const touch1Move = { clientX: 50, clientY: 100 };
            const touch2Move = { clientX: 250, clientY: 100 };
            const moveDistance = distance(touch1Move, touch2Move);

            dispatchTouch(element, 'touchmove', [touch1Move, touch2Move]);

            expect(onPinchedSpy).toHaveBeenCalled();
            const info = onPinchedSpy.calls.mostRecent().args[0];
            expect(info.phase).toBe('pinching');
            expect(info.startingDistance).toBeCloseTo(startDistance);
            expect(info.currentDistance).toBeCloseTo(moveDistance);
            expect(info.distanceDifference).toBeCloseTo(moveDistance - startDistance);
            expect(info.distanceRatio).toBeCloseTo(moveDistance / startDistance);
        });

        it('calculates distanceDifference and distanceRatio correctly when fingers move closer', () => {
            const touch1Start = { clientX: 50, clientY: 100 };
            const touch2Start = { clientX: 250, clientY: 100 };
            const startDistance = distance(touch1Start, touch2Start);

            dispatchTouch(element, 'touchstart', [touch1Start, touch2Start]);
            onPinchedSpy.calls.reset();

            const touch1Move = { clientX: 100, clientY: 100 };
            const touch2Move = { clientX: 200, clientY: 100 };
            const moveDistance = distance(touch1Move, touch2Move);

            dispatchTouch(element, 'touchmove', [touch1Move, touch2Move]);

            expect(onPinchedSpy).toHaveBeenCalled();
            const info = onPinchedSpy.calls.mostRecent().args[0];
            expect(info.phase).toBe('pinching');
            expect(info.startingDistance).toBeCloseTo(startDistance);
            expect(info.currentDistance).toBeCloseTo(moveDistance);
            expect(info.distanceDifference).toBeCloseTo(moveDistance - startDistance);
            expect(info.distanceRatio).toBeCloseTo(moveDistance / startDistance);
        });

        it('calculates correctly with vertical movement', () => {
            const touch1Start = { clientX: 150, clientY: 50 };
            const touch2Start = { clientX: 150, clientY: 150 };
            const startDistance = distance(touch1Start, touch2Start);

            dispatchTouch(element, 'touchstart', [touch1Start, touch2Start]);
            onPinchedSpy.calls.reset();

            const touch1Move = { clientX: 150, clientY: 0 };
            const touch2Move = { clientX: 150, clientY: 200 };
            const moveDistance = distance(touch1Move, touch2Move);

            dispatchTouch(element, 'touchmove', [touch1Move, touch2Move]);

            expect(onPinchedSpy).toHaveBeenCalled();
            const info = onPinchedSpy.calls.mostRecent().args[0];
            expect(info.distanceDifference).toBeCloseTo(moveDistance - startDistance);
            expect(info.distanceRatio).toBeCloseTo(moveDistance / startDistance);
        });

        it('calls preventDefault on touchmove', () => {
            const touch1 = { clientX: 100, clientY: 100 };
            const touch2 = { clientX: 200, clientY: 100 };

            dispatchTouch(element, 'touchstart', [touch1, touch2]);
            onPinchedSpy.calls.reset();

            const ev = makeTouchEvent('touchmove', [{ clientX: 50, clientY: 100 }, { clientX: 250, clientY: 100 }], undefined, element);
            const preventDefaultSpy = spyOn(ev, 'preventDefault');
            element.dispatchEvent(ev);

            expect(preventDefaultSpy).toHaveBeenCalled();
        });
    });

    describe('ended phase on touchend', () => {
        it('fires ended phase on touchend with two fingers lifted', () => {
            const touch1 = { clientX: 100, clientY: 100 };
            const touch2 = { clientX: 200, clientY: 100 };

            dispatchTouch(element, 'touchstart', [touch1, touch2]);
            onPinchedSpy.calls.reset();

            dispatchTouch(element, 'touchend', [], [touch1, touch2]);

            expect(onPinchedSpy).toHaveBeenCalled();
            const info = onPinchedSpy.calls.mostRecent().args[0];
            expect(info.phase).toBe('ended');
        });

        it('fires ended phase on touchcancel with two fingers lifted', () => {
            const touch1 = { clientX: 100, clientY: 100 };
            const touch2 = { clientX: 200, clientY: 100 };

            dispatchTouch(element, 'touchstart', [touch1, touch2]);
            onPinchedSpy.calls.reset();

            dispatchTouch(element, 'touchcancel', [], [touch1, touch2]);

            expect(onPinchedSpy).toHaveBeenCalled();
            const info = onPinchedSpy.calls.mostRecent().args[0];
            expect(info.phase).toBe('ended');
        });

        it('resets gesture state after ended', () => {
            const touch1 = { clientX: 100, clientY: 100 };
            const touch2 = { clientX: 200, clientY: 100 };

            dispatchTouch(element, 'touchstart', [touch1, touch2]);
            dispatchTouch(element, 'touchend', [], [touch1, touch2]);
            onPinchedSpy.calls.reset();

            dispatchTouch(element, 'touchmove', [{ clientX: 50, clientY: 100 }, { clientX: 250, clientY: 100 }]);

            expect(onPinchedSpy).not.toHaveBeenCalled();
        });
    });

    describe('ignoring non-two-finger starts', () => {
        it('ignores touchstart with one finger', () => {
            dispatchTouch(element, 'touchstart', [{ clientX: 100, clientY: 100 }]);

            expect(onPinchedSpy).not.toHaveBeenCalled();
        });

        it('ignores touchstart with three fingers', () => {
            dispatchTouch(element, 'touchstart', [
                { clientX: 100, clientY: 100 },
                { clientX: 200, clientY: 100 },
                { clientX: 300, clientY: 100 },
            ]);

            expect(onPinchedSpy).not.toHaveBeenCalled();
        });

        it('ignores touchstart with zero fingers', () => {
            dispatchTouch(element, 'touchstart', []);

            expect(onPinchedSpy).not.toHaveBeenCalled();
        });

        it('ignores touchmove when not in a pinch gesture', () => {
            dispatchTouch(element, 'touchmove', [{ clientX: 100, clientY: 100 }, { clientX: 200, clientY: 100 }]);

            expect(onPinchedSpy).not.toHaveBeenCalled();
        });

        it('ignores touchmove when touches.length !== 2 during gesture', () => {
            const touch1 = { clientX: 100, clientY: 100 };
            const touch2 = { clientX: 200, clientY: 100 };

            dispatchTouch(element, 'touchstart', [touch1, touch2]);
            onPinchedSpy.calls.reset();

            dispatchTouch(element, 'touchmove', [touch1]);

            expect(onPinchedSpy).not.toHaveBeenCalled();
        });

        it('ignores touchend when touch count does not match', () => {
            const touch1 = { clientX: 100, clientY: 100 };
            const touch2 = { clientX: 200, clientY: 100 };

            dispatchTouch(element, 'touchstart', [touch1, touch2]);
            onPinchedSpy.calls.reset();

            dispatchTouch(element, 'touchend', [touch1], [touch2]);

            expect(onPinchedSpy).not.toHaveBeenCalled();
        });
    });

    describe('register/unregister listeners', () => {
        it('register adds touch event listeners', () => {
            const newHelper = new PinchHelper();
            newHelper.onPinched = onPinchedSpy;
            const newElement = document.createElement('div');
            newHelper.register(newElement);

            dispatchTouch(newElement, 'touchstart', [{ clientX: 100, clientY: 100 }, { clientX: 200, clientY: 100 }]);

            expect(onPinchedSpy).toHaveBeenCalled();

            newHelper.unregister(newElement);
        });

        it('unregister removes touch event listeners', () => {
            const newHelper = new PinchHelper();
            newHelper.onPinched = onPinchedSpy;
            const newElement = document.createElement('div');
            newHelper.register(newElement);
            newHelper.unregister(newElement);

            dispatchTouch(newElement, 'touchstart', [{ clientX: 100, clientY: 100 }, { clientX: 200, clientY: 100 }]);

            expect(onPinchedSpy).not.toHaveBeenCalled();
        });
    });
});