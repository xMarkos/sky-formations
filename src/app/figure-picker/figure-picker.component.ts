import { Component, EventEmitter, Inject, Output } from '@angular/core';
import { MatTabsModule } from '@angular/material/tabs';
import { FormationProviderService } from '../formation-provider.service';
import { CardComponent } from "../card/card.component";
import { SequenceComponent } from "../sequence/sequence.component";
import { PluckPipe } from "../pipes/pluck.pipe";
import { MAT_BOTTOM_SHEET_DATA } from '@angular/material/bottom-sheet';
import { Figure } from '../app-state.service';

interface SwipeInfo {
  start: [number, number];
  direction: 'left' | 'right' | 'up' | 'down' | null;
  distance: number;
}

@Component({
  selector: 'sky-figure-picker',
  standalone: true,
  imports: [MatTabsModule, CardComponent, SequenceComponent, PluckPipe],
  templateUrl: './figure-picker.component.html',
  styleUrl: './figure-picker.component.scss'
})
export class FigurePickerComponent {

  poolGroups: {
    id: string,
    name?: string,
    figures: Figure[],
  }[];

  selectedTabIndex: number;
  private swipeInfo: SwipeInfo | null;

  @Output()
  cardClick = new EventEmitter<{ figure: Figure, context: any }>();

  constructor(formationProvider: FormationProviderService, @Inject(MAT_BOTTOM_SHEET_DATA) private context: any) {
    const pool = 'fs4';

    this.poolGroups = formationProvider.getPoolGroups(pool)
      .map(poolGroup => ({
        id: poolGroup.id,
        name: poolGroup.name,
        figures: poolGroup.figures.map(descriptor => <Figure>{
          pool,
          figure: descriptor.id,
        })
      }));

    this.selectedTabIndex = 0;
    this.swipeInfo = null;
  }

  handleCardClick({ figure }: { figure: Figure, index: number }) {
    this.cardClick.emit({
      figure,
      context: this.context,
    });
  }

  handleSwipeEvent(direction: 'left' | 'right' | 'up' | 'down') {
    switch (direction) {
      case 'right':
        this.selectedTabIndex = Math.max(0, this.selectedTabIndex - 1);
        break;
      case 'left':
        this.selectedTabIndex = Math.min(this.poolGroups.length - 1, this.selectedTabIndex + 1);
        break;
      case 'up':
        break;
      case 'down':
        // TODO if we are scrolled to the top, close the drawer
        break;
    }
  }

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
        } else if (distance > 60) {
          this.swipeInfo = null;
          this.handleSwipeEvent(direction);
        }
      }
    }
  }
}
