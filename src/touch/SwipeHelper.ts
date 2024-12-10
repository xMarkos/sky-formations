export type OrtogonalDirection = 'left' | 'right' | 'up' | 'down';

export interface SwipeInfo {
    start: [number, number];
    direction: OrtogonalDirection | null;
    distance: number;
}

export class SwipeHelper {
    swipeDistanceTreshold = 60;
    swipeInfo: SwipeInfo | null = null;
    onSwiped?: (direction: OrtogonalDirection) => void;

    handleTouchEvent(ev: TouchEvent) {
        const { type, changedTouches } = ev;
        const { clientX: x, clientY: y } = changedTouches[0];

        if (type === 'touchstart') {
            this.swipeInfo = {
                start: [x, y],
                direction: null,
                distance: 0,
            };
        }
        else if (type === 'touchmove' && this.swipeInfo) {
            const [x0, y0] = this.swipeInfo.start;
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

            if (distance < this.swipeInfo.distance) {
                // distance is smaller
                this.swipeInfo = null;
            } else {
                this.swipeInfo.distance = distance;

                if (this.swipeInfo.direction === null) {
                    // initial movement
                    this.swipeInfo.direction = <any>direction;
                } else if (this.swipeInfo.direction !== direction) {
                    // direction changed
                    this.swipeInfo = null;
                } else if (distance > this.swipeDistanceTreshold) {
                    this.swipeInfo = null;
                    this.onSwiped?.call(this, direction);
                }
            }
        }
    }
}
