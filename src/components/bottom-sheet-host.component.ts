import { Component, ViewContainerRef, ViewRef, inject } from '@angular/core';
import { MAT_BOTTOM_SHEET_DATA, MatBottomSheetRef } from '@angular/material/bottom-sheet';

@Component({ template: '' })
export class BottomSheetHostComponent {
  constructor() {
    const view = inject<ViewRef>(MAT_BOTTOM_SHEET_DATA);
    const container = inject(ViewContainerRef);
    const sheet = inject(MatBottomSheetRef)

    container.insert(view);

    const dismiss = sheet.dismiss;
    sheet.dismiss = (result) => {
      if (container.length)
        container.detach(0);

      dismiss.call(sheet, result);
    };
  }
}
