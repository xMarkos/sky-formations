import { Component, EventEmitter, Inject, Output } from '@angular/core';
import { MatTabsModule } from '@angular/material/tabs';
import { FormationPoolGroup, FormationProviderService } from '../formation-provider.service';
import { CardComponent } from "../card/card.component";
import { SequenceComponent } from "../sequence/sequence.component";
import { PluckPipe } from "../pipes/pluck.pipe";
import { MAT_BOTTOM_SHEET_DATA } from '@angular/material/bottom-sheet';
import { Figure } from '../app-state.service';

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
  }

  handleCardClick(figure: Figure) {
    console.log('card clicked:', figure.figure);
    this.cardClick.emit({
      figure,
      context: this.context,
    });
  }
}
