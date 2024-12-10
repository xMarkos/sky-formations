import { Component, EventEmitter, Inject, Output } from '@angular/core';
import { MatTabsModule } from '@angular/material/tabs';
import { FormationProviderService } from '../formation-provider.service';
import { CardComponent } from "../card/card.component";
import { SequenceComponent } from "../sequence/sequence.component";
import { PluckPipe } from "../pipes/pluck.pipe";
import { MAT_BOTTOM_SHEET_DATA } from '@angular/material/bottom-sheet';
import { Figure } from '../app-state.service';
import { OrtogonalDirection, SwipeHelper } from '../../touch/SwipeHelper';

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
  private swipeHelper: SwipeHelper = new SwipeHelper();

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

    this.swipeHelper = new SwipeHelper();
    this.swipeHelper.onSwiped = direction => this.handleSwipeEvent(direction);
  }

  handleCardClick({ figure }: { figure: Figure, index: number }) {
    this.cardClick.emit({
      figure,
      context: this.context,
    });
  }

  handleSwipeEvent(direction: OrtogonalDirection) {
    switch (direction) {
      case 'right':
        this.selectedTabIndex = Math.max(0, this.selectedTabIndex - 1);
        break;
      case 'left':
        this.selectedTabIndex = Math.min(this.poolGroups.length - 1, this.selectedTabIndex + 1);
        break;
      default:
        break;
    }
  }

  handleTouchEvent(ev: TouchEvent) {
    this.swipeHelper.handleTouchEvent(ev);
  }
}
