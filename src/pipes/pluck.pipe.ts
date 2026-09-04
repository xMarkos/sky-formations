import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
  name: 'pluck',
  standalone: true
})
export class PluckPipe implements PipeTransform {
  transform<T>(input: Record<string, T>[], key: string): T[] {
    return input.map(x => x[key]);
  }
}
