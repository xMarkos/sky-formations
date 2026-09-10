import { AfterViewInit, Directive, inject } from '@angular/core';
import { MatTabGroup } from '@angular/material/tabs';

@Directive({
  selector: '[notifyTabOnInit]',
  standalone: true,
})
export class NotifyActiveTabOnInitDirective implements AfterViewInit {
  readonly #matTabGroup = inject(MatTabGroup);

  ngAfterViewInit(): void {
    const tabGroup = this.#matTabGroup;

    const index = tabGroup.selectedIndex;
    if (index != null) {
      tabGroup.selectedIndexChange.emit(index);

      const tab = tabGroup._tabs.get(index);
      if (tab)
        tabGroup.selectedTabChange.emit({ index: index, tab: tab });
    }
  }
}
