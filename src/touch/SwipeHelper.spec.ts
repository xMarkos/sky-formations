/// <reference types="jasmine" />

import { SwipeHelper, isScrolledToLeft, isScrolledToRight, isScrolledToTop, isScrolledToBottom, isScrolledToSide, isScrolledToEdge } from './SwipeHelper';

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

describe('SwipeHelper', () => {
    let helper: SwipeHelper;
    let element: HTMLDivElement;
    let onSwipedSpy: jasmine.Spy;

    beforeEach(() => {
        onSwipedSpy = jasmine.createSpy('onSwiped');
        helper = new SwipeHelper();
        helper.swipeDistanceTreshold = 60;
        helper.onSwiped = onSwipedSpy;
        element = document.createElement('div');
        helper.register(element);
    });

    afterEach(() => {
        helper.unregister(element);
    });

    describe('direction detection', () => {
        it('detects right swipe', () => {
            dispatchTouch(element, 'touchstart', [{ clientX: 100, clientY: 100 }]);
            dispatchTouch(element, 'touchmove', [{ clientX: 150, clientY: 100 }]);
            dispatchTouch(element, 'touchmove', [{ clientX: 200, clientY: 100 }]);
            dispatchTouch(element, 'touchend', [], [{ clientX: 200, clientY: 100 }]);

            expect(onSwipedSpy).toHaveBeenCalled();
            const info = onSwipedSpy.calls.mostRecent().args[0];
            expect(info.direction).toBe('right');
        });

        it('detects left swipe', () => {
            dispatchTouch(element, 'touchstart', [{ clientX: 200, clientY: 100 }]);
            dispatchTouch(element, 'touchmove', [{ clientX: 150, clientY: 100 }]);
            dispatchTouch(element, 'touchmove', [{ clientX: 100, clientY: 100 }]);
            dispatchTouch(element, 'touchend', [], [{ clientX: 100, clientY: 100 }]);

            expect(onSwipedSpy).toHaveBeenCalled();
            const info = onSwipedSpy.calls.mostRecent().args[0];
            expect(info.direction).toBe('left');
        });

        it('detects up swipe', () => {
            dispatchTouch(element, 'touchstart', [{ clientX: 100, clientY: 200 }]);
            dispatchTouch(element, 'touchmove', [{ clientX: 100, clientY: 150 }]);
            dispatchTouch(element, 'touchmove', [{ clientX: 100, clientY: 100 }]);
            dispatchTouch(element, 'touchend', [], [{ clientX: 100, clientY: 100 }]);

            expect(onSwipedSpy).toHaveBeenCalled();
            const info = onSwipedSpy.calls.mostRecent().args[0];
            expect(info.direction).toBe('up');
        });

        it('detects down swipe', () => {
            dispatchTouch(element, 'touchstart', [{ clientX: 100, clientY: 100 }]);
            dispatchTouch(element, 'touchmove', [{ clientX: 100, clientY: 150 }]);
            dispatchTouch(element, 'touchmove', [{ clientX: 100, clientY: 200 }]);
            dispatchTouch(element, 'touchend', [], [{ clientX: 100, clientY: 200 }]);

            expect(onSwipedSpy).toHaveBeenCalled();
            const info = onSwipedSpy.calls.mostRecent().args[0];
            expect(info.direction).toBe('down');
        });
    });

    describe('swipeDistanceTreshold gating', () => {
        it('does not fire onSwiped below threshold', () => {
            dispatchTouch(element, 'touchstart', [{ clientX: 100, clientY: 100 }]);
            dispatchTouch(element, 'touchmove', [{ clientX: 130, clientY: 100 }]);
            dispatchTouch(element, 'touchend', [], [{ clientX: 130, clientY: 100 }]);

            expect(onSwipedSpy).not.toHaveBeenCalled();
        });

        it('fires onSwiped above threshold', () => {
            dispatchTouch(element, 'touchstart', [{ clientX: 100, clientY: 100 }]);
            dispatchTouch(element, 'touchmove', [{ clientX: 150, clientY: 100 }]);
            dispatchTouch(element, 'touchmove', [{ clientX: 200, clientY: 100 }]);
            dispatchTouch(element, 'touchend', [], [{ clientX: 200, clientY: 100 }]);

            expect(onSwipedSpy).toHaveBeenCalled();
        });
    });

    describe('direction-change cancels gesture', () => {
        it('cancels when direction changes from right to left', () => {
            dispatchTouch(element, 'touchstart', [{ clientX: 100, clientY: 100 }]);
            dispatchTouch(element, 'touchmove', [{ clientX: 200, clientY: 100 }]);
            dispatchTouch(element, 'touchmove', [{ clientX: 50, clientY: 100 }]);
            dispatchTouch(element, 'touchend', [], [{ clientX: 50, clientY: 100 }]);

            expect(onSwipedSpy).not.toHaveBeenCalled();
        });

        it('cancels when direction changes from up to down', () => {
            dispatchTouch(element, 'touchstart', [{ clientX: 100, clientY: 200 }]);
            dispatchTouch(element, 'touchmove', [{ clientX: 100, clientY: 100 }]);
            dispatchTouch(element, 'touchmove', [{ clientX: 100, clientY: 300 }]);
            dispatchTouch(element, 'touchend', [], [{ clientX: 100, clientY: 300 }]);

            expect(onSwipedSpy).not.toHaveBeenCalled();
        });
    });

    describe('distance-decrease cancels gesture', () => {
        it('cancels when distance decreases after moving right', () => {
            dispatchTouch(element, 'touchstart', [{ clientX: 100, clientY: 100 }]);
            dispatchTouch(element, 'touchmove', [{ clientX: 200, clientY: 100 }]);
            dispatchTouch(element, 'touchmove', [{ clientX: 150, clientY: 100 }]);
            dispatchTouch(element, 'touchend', [], [{ clientX: 150, clientY: 100 }]);

            expect(onSwipedSpy).not.toHaveBeenCalled();
        });

        it('cancels when distance decreases after moving up', () => {
            dispatchTouch(element, 'touchstart', [{ clientX: 100, clientY: 200 }]);
            dispatchTouch(element, 'touchmove', [{ clientX: 100, clientY: 100 }]);
            dispatchTouch(element, 'touchmove', [{ clientX: 100, clientY: 150 }]);
            dispatchTouch(element, 'touchend', [], [{ clientX: 100, clientY: 150 }]);

            expect(onSwipedSpy).not.toHaveBeenCalled();
        });
    });

    describe('touchend/touchcancel resets state', () => {
        it('resets state on touchend', () => {
            dispatchTouch(element, 'touchstart', [{ clientX: 100, clientY: 100 }]);
            dispatchTouch(element, 'touchmove', [{ clientX: 150, clientY: 100 }]);
            dispatchTouch(element, 'touchmove', [{ clientX: 200, clientY: 100 }]);
            dispatchTouch(element, 'touchend', [], [{ clientX: 200, clientY: 100 }]);

            expect(onSwipedSpy).toHaveBeenCalled();

            onSwipedSpy.calls.reset();
            dispatchTouch(element, 'touchmove', [{ clientX: 300, clientY: 100 }]);
            dispatchTouch(element, 'touchend', [], [{ clientX: 300, clientY: 100 }]);

            expect(onSwipedSpy).not.toHaveBeenCalled();
        });

        it('resets state on touchcancel', () => {
            dispatchTouch(element, 'touchstart', [{ clientX: 100, clientY: 100 }]);
            dispatchTouch(element, 'touchmove', [{ clientX: 200, clientY: 100 }]);
            dispatchTouch(element, 'touchcancel', [], [{ clientX: 200, clientY: 100 }]);

            expect(onSwipedSpy).not.toHaveBeenCalled();

            onSwipedSpy.calls.reset();
            dispatchTouch(element, 'touchmove', [{ clientX: 300, clientY: 100 }]);
            dispatchTouch(element, 'touchend', [], [{ clientX: 300, clientY: 100 }]);

            expect(onSwipedSpy).not.toHaveBeenCalled();
        });
    });

    describe('condition option blocks gesture start', () => {
        it('does not start gesture when condition returns false', () => {
            const conditionSpy = jasmine.createSpy('condition').and.returnValue(false);
            const conditionalHelper = new SwipeHelper({ condition: conditionSpy });
            conditionalHelper.swipeDistanceTreshold = 60;
            conditionalHelper.onSwiped = onSwipedSpy;
            const condElement = document.createElement('div');
            conditionalHelper.register(condElement);

            dispatchTouch(condElement, 'touchstart', [{ clientX: 100, clientY: 100 }]);
            dispatchTouch(condElement, 'touchmove', [{ clientX: 200, clientY: 100 }]);
            dispatchTouch(condElement, 'touchend', [], [{ clientX: 200, clientY: 100 }]);

            expect(conditionSpy).toHaveBeenCalled();
            expect(onSwipedSpy).not.toHaveBeenCalled();

            conditionalHelper.unregister(condElement);
        });

        it('starts gesture when condition returns true', () => {
            const conditionSpy = jasmine.createSpy('condition').and.returnValue(true);
            const conditionalHelper = new SwipeHelper({ condition: conditionSpy });
            conditionalHelper.swipeDistanceTreshold = 60;
            conditionalHelper.onSwiped = onSwipedSpy;
            const condElement = document.createElement('div');
            conditionalHelper.register(condElement);

            dispatchTouch(condElement, 'touchstart', [{ clientX: 100, clientY: 100 }]);
            dispatchTouch(condElement, 'touchmove', [{ clientX: 150, clientY: 100 }]);
            dispatchTouch(condElement, 'touchmove', [{ clientX: 200, clientY: 100 }]);
            dispatchTouch(condElement, 'touchend', [], [{ clientX: 200, clientY: 100 }]);

            expect(conditionSpy).toHaveBeenCalled();
            expect(onSwipedSpy).toHaveBeenCalled();

            conditionalHelper.unregister(condElement);
        });
    });

    describe('register/unregister add/remove listeners', () => {
        it('register adds touch event listeners', () => {
            const newHelper = new SwipeHelper();
            newHelper.onSwiped = onSwipedSpy;
            const newElement = document.createElement('div');
            newHelper.register(newElement);

            dispatchTouch(newElement, 'touchstart', [{ clientX: 100, clientY: 100 }]);
            dispatchTouch(newElement, 'touchmove', [{ clientX: 150, clientY: 100 }]);
            dispatchTouch(newElement, 'touchmove', [{ clientX: 200, clientY: 100 }]);
            dispatchTouch(newElement, 'touchend', [], [{ clientX: 200, clientY: 100 }]);

            expect(onSwipedSpy).toHaveBeenCalled();

            newHelper.unregister(newElement);
        });

        it('unregister removes touch event listeners', () => {
            const newHelper = new SwipeHelper();
            newHelper.onSwiped = onSwipedSpy;
            const newElement = document.createElement('div');
            newHelper.register(newElement);
            newHelper.unregister(newElement);

            dispatchTouch(newElement, 'touchstart', [{ clientX: 100, clientY: 100 }]);
            dispatchTouch(newElement, 'touchmove', [{ clientX: 200, clientY: 100 }]);
            dispatchTouch(newElement, 'touchend', [], [{ clientX: 200, clientY: 100 }]);

            expect(onSwipedSpy).not.toHaveBeenCalled();
        });
    });
});

describe('isScrolledToLeft', () => {
    it('returns true when scrollLeft is 0', () => {
        const el = document.createElement('div');
        Object.defineProperty(el, 'scrollLeft', { value: 0, configurable: true });
        Object.defineProperty(el, 'scrollWidth', { value: 100, configurable: true });
        Object.defineProperty(el, 'offsetWidth', { value: 100, configurable: true });

        expect(isScrolledToLeft(el)).toBeTrue();
    });

    it('returns false when scrollLeft > 0', () => {
        const el = document.createElement('div');
        Object.defineProperty(el, 'scrollLeft', { value: 10, configurable: true });
        Object.defineProperty(el, 'scrollWidth', { value: 100, configurable: true });
        Object.defineProperty(el, 'offsetWidth', { value: 100, configurable: true });

        expect(isScrolledToLeft(el)).toBeFalse();
    });
});

describe('isScrolledToRight', () => {
    it('returns true when scrollLeft >= scrollWidth - offsetWidth', () => {
        const el = document.createElement('div');
        Object.defineProperty(el, 'scrollLeft', { value: 50, configurable: true });
        Object.defineProperty(el, 'scrollWidth', { value: 150, configurable: true });
        Object.defineProperty(el, 'offsetWidth', { value: 100, configurable: true });

        expect(isScrolledToRight(el)).toBeTrue();
    });

    it('returns true when scrollLeft > scrollWidth - offsetWidth', () => {
        const el = document.createElement('div');
        Object.defineProperty(el, 'scrollLeft', { value: 60, configurable: true });
        Object.defineProperty(el, 'scrollWidth', { value: 150, configurable: true });
        Object.defineProperty(el, 'offsetWidth', { value: 100, configurable: true });

        expect(isScrolledToRight(el)).toBeTrue();
    });

    it('returns false when scrollLeft < scrollWidth - offsetWidth', () => {
        const el = document.createElement('div');
        Object.defineProperty(el, 'scrollLeft', { value: 40, configurable: true });
        Object.defineProperty(el, 'scrollWidth', { value: 150, configurable: true });
        Object.defineProperty(el, 'offsetWidth', { value: 100, configurable: true });

        expect(isScrolledToRight(el)).toBeFalse();
    });
});

describe('isScrolledToTop', () => {
    it('returns true when scrollTop is 0', () => {
        const el = document.createElement('div');
        Object.defineProperty(el, 'scrollTop', { value: 0, configurable: true });
        Object.defineProperty(el, 'scrollHeight', { value: 100, configurable: true });
        Object.defineProperty(el, 'offsetHeight', { value: 100, configurable: true });

        expect(isScrolledToTop(el)).toBeTrue();
    });

    it('returns false when scrollTop > 0', () => {
        const el = document.createElement('div');
        Object.defineProperty(el, 'scrollTop', { value: 10, configurable: true });
        Object.defineProperty(el, 'scrollHeight', { value: 100, configurable: true });
        Object.defineProperty(el, 'offsetHeight', { value: 100, configurable: true });

        expect(isScrolledToTop(el)).toBeFalse();
    });
});

describe('isScrolledToBottom', () => {
    it('returns true when scrollTop >= scrollHeight - offsetHeight', () => {
        const el = document.createElement('div');
        Object.defineProperty(el, 'scrollTop', { value: 50, configurable: true });
        Object.defineProperty(el, 'scrollHeight', { value: 150, configurable: true });
        Object.defineProperty(el, 'offsetHeight', { value: 100, configurable: true });

        expect(isScrolledToBottom(el)).toBeTrue();
    });

    it('returns true when scrollTop > scrollHeight - offsetHeight', () => {
        const el = document.createElement('div');
        Object.defineProperty(el, 'scrollTop', { value: 60, configurable: true });
        Object.defineProperty(el, 'scrollHeight', { value: 150, configurable: true });
        Object.defineProperty(el, 'offsetHeight', { value: 100, configurable: true });

        expect(isScrolledToBottom(el)).toBeTrue();
    });

    it('returns false when scrollTop < scrollHeight - offsetHeight', () => {
        const el = document.createElement('div');
        Object.defineProperty(el, 'scrollTop', { value: 40, configurable: true });
        Object.defineProperty(el, 'scrollHeight', { value: 150, configurable: true });
        Object.defineProperty(el, 'offsetHeight', { value: 100, configurable: true });

        expect(isScrolledToBottom(el)).toBeFalse();
    });
});

describe('isScrolledToSide', () => {
    it('returns [true, false] when scrolled to left only', () => {
        const el = document.createElement('div');
        Object.defineProperty(el, 'scrollLeft', { value: 0, configurable: true });
        Object.defineProperty(el, 'scrollWidth', { value: 150, configurable: true });
        Object.defineProperty(el, 'offsetWidth', { value: 100, configurable: true });

        expect(isScrolledToSide(el)).toEqual([true, false]);
    });

    it('returns [false, true] when scrolled to right only', () => {
        const el = document.createElement('div');
        Object.defineProperty(el, 'scrollLeft', { value: 50, configurable: true });
        Object.defineProperty(el, 'scrollWidth', { value: 150, configurable: true });
        Object.defineProperty(el, 'offsetWidth', { value: 100, configurable: true });

        expect(isScrolledToSide(el)).toEqual([false, true]);
    });

    it('returns [true, true] when content fits in viewport', () => {
        const el = document.createElement('div');
        Object.defineProperty(el, 'scrollLeft', { value: 0, configurable: true });
        Object.defineProperty(el, 'scrollWidth', { value: 100, configurable: true });
        Object.defineProperty(el, 'offsetWidth', { value: 100, configurable: true });

        expect(isScrolledToSide(el)).toEqual([true, true]);
    });
});

describe('isScrolledToEdge', () => {
    it('returns all edges when content fits in viewport', () => {
        const el = document.createElement('div');
        Object.defineProperty(el, 'scrollLeft', { value: 0, configurable: true });
        Object.defineProperty(el, 'scrollTop', { value: 0, configurable: true });
        Object.defineProperty(el, 'scrollWidth', { value: 100, configurable: true });
        Object.defineProperty(el, 'scrollHeight', { value: 100, configurable: true });
        Object.defineProperty(el, 'offsetWidth', { value: 100, configurable: true });
        Object.defineProperty(el, 'offsetHeight', { value: 100, configurable: true });

        expect(isScrolledToEdge(el)).toEqual({ left: true, right: true, top: true, bottom: true });
    });

    it('returns correct edges when scrolled', () => {
        const el = document.createElement('div');
        Object.defineProperty(el, 'scrollLeft', { value: 50, configurable: true });
        Object.defineProperty(el, 'scrollTop', { value: 30, configurable: true });
        Object.defineProperty(el, 'scrollWidth', { value: 200, configurable: true });
        Object.defineProperty(el, 'scrollHeight', { value: 200, configurable: true });
        Object.defineProperty(el, 'offsetWidth', { value: 100, configurable: true });
        Object.defineProperty(el, 'offsetHeight', { value: 100, configurable: true });

        expect(isScrolledToEdge(el)).toEqual({ left: false, right: false, top: false, bottom: false });
    });
});