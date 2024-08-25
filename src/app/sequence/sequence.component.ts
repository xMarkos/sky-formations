import { Component, Input } from '@angular/core';
import { FormationPool, FormationShape } from '../formation-provider.service';
import { CardComponent } from "../card/card.component";

@Component({
  selector: 'sky-sequence',
  standalone: true,
  imports: [CardComponent],
  templateUrl: './sequence.component.html',
  styleUrl: './sequence.component.scss'
})
export class SequenceComponent {

  @Input()
  headline?: string;

  @Input()
  pool: FormationPool = 'FS4';

  @Input({ required: true })
  figures!: FormationShape[];

  @Input()
  minimal: boolean = false;
}
