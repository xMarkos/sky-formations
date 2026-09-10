import { Directive, OnInit, AfterViewInit, inject } from '@angular/core';
import { MatTabGroup } from '@angular/material/tabs';

@Directive({
  selector: '[notifyTabOnInit]',
  standalone: true,
})
export class NotifyActiveTabOnInitDirective implements OnInit, AfterViewInit {
  #matTabGroup = inject(MatTabGroup);

  ngOnInit() {
  }

  ngAfterViewInit(): void {
    const tabGroup = this.#matTabGroup;

    // tabGroup._tabHeader._scrollToLabel();

    const index = tabGroup.selectedIndex;
    if (index != null) {
      tabGroup.selectedIndexChange.emit(index);

      const tab = tabGroup._tabs.get(index);
      if (tab)
        tabGroup.selectedTabChange.emit({ index: index, tab: tab });
    }
  }
}
