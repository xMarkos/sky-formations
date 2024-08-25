import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { CardComponent } from './card/card.component';
import { SequenceComponent } from "./sequence/sequence.component";

@Component({
  selector: 'sky-root',
  standalone: true,
  imports: [RouterOutlet, CardComponent, SequenceComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss'
})
export class AppComponent {
  title = 'sky formations';
}
