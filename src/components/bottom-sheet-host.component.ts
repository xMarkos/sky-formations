import { Component, Inject, ViewContainerRef, ViewRef } from '@angular/core';
import { MAT_BOTTOM_SHEET_DATA, MatBottomSheetRef } from '@angular/material/bottom-sheet';

@Component({ template: '' })
export class BottomSheetHostComponent {
  constructor(@Inject(MAT_BOTTOM_SHEET_DATA) view: ViewRef, container: ViewContainerRef, sheet: MatBottomSheetRef) {
    container.insert(view);

    const dismiss = sheet.dismiss;
    sheet.dismiss = (result) => {
      container.detach(0);
      dismiss.call(sheet, result);
    };
  }
}
