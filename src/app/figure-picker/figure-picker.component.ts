import { Component, EventEmitter, Output } from '@angular/core';
import { MatTabsModule } from '@angular/material/tabs';
import { FormationPoolGroup, FormationProviderService } from '../formation-provider.service';
import { CardComponent } from "../card/card.component";
import { SequenceComponent } from "../sequence/sequence.component";
import { PluckPipe } from "../pipes/pluck.pipe";

@Component({
  selector: 'sky-figure-picker',
  standalone: true,
  imports: [MatTabsModule, CardComponent, SequenceComponent, PluckPipe],
  templateUrl: './figure-picker.component.html',
  styleUrl: './figure-picker.component.scss'
})
export class FigurePickerComponent {

  poolId: string = 'fs4';
  poolGroups: FormationPoolGroup[];

  @Output()
  cardClick = new EventEmitter<{ poolId: string, figureId: string }>();

  constructor(formationProvider: FormationProviderService) {
    this.poolGroups = formationProvider.getPoolGroups(this.poolId);
  }

  handleCardClick(id: string) {
    console.log('card clicked:', id);
    this.cardClick.emit({
      poolId: this.poolId,
      figureId: id,
    });
  }
}
