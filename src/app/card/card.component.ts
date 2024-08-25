import { Component, Input, OnChanges, SimpleChanges } from '@angular/core';
import { FormationPool, FormationShape, Formation, FormationProviderService } from '../formation-provider.service';

@Component({
  selector: 'sky-card',
  standalone: true,
  imports: [],
  templateUrl: './card.component.html',
  styleUrl: './card.component.scss'
})
export class CardComponent implements OnChanges {
  private _formationProvider: FormationProviderService;

  formation!: Formation;

  @Input({ required: true })
  shape!: string;

  @Input()
  pool: FormationPool = 'FS4';

  @Input()
  minimal: boolean = false;

  constructor(formationProvider: FormationProviderService) {
    this._formationProvider = formationProvider;
  }

  ngOnChanges(changes: SimpleChanges): void {
    this.formation = this._formationProvider.getFormation(this.pool, this.shape);
  }
}
