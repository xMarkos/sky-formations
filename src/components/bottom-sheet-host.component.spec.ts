/// <reference types="jasmine" />
import { Component, inject, Injector, TemplateRef, ViewChild, ViewContainerRef } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_BOTTOM_SHEET_DATA, MatBottomSheetRef } from '@angular/material/bottom-sheet';

import { BottomSheetHostComponent } from './bottom-sheet-host.component';

@Component({
  standalone: true,
  template: `<ng-template #tpl><div>sheet content</div></ng-template>`,
})
class HostComponent {
  readonly viewContainerRef = inject(ViewContainerRef);

  @ViewChild('tpl', { read: TemplateRef })
  tpl!: TemplateRef<unknown>;
}

describe('BottomSheetHostComponent', () => {
  let hostFixture: ComponentFixture<HostComponent>;
  let dismissSpy: jasmine.Spy;
  let sheetStub: { dismiss: jasmine.Spy };

  beforeEach(async () => {
    dismissSpy = jasmine.createSpy('dismiss');
    sheetStub = { dismiss: dismissSpy };

    await TestBed.configureTestingModule({
      imports: [HostComponent, BottomSheetHostComponent],
    }).compileComponents();

    hostFixture = TestBed.createComponent(HostComponent);
    hostFixture.detectChanges();
  });

  // Returns the container injected into the SUT itself: the component
  // inserts the passed view into its own container and detaches it there.
  function createSut(): ViewContainerRef {
    const host = hostFixture.componentInstance;
    const injector = Injector.create({
      providers: [
        { provide: MAT_BOTTOM_SHEET_DATA, useValue: host.tpl.createEmbeddedView({}) },
        { provide: MatBottomSheetRef, useValue: sheetStub },
      ],
      parent: TestBed.inject(Injector),
    });
    const ref = host.viewContainerRef.createComponent(BottomSheetHostComponent, { injector });
    hostFixture.detectChanges();
    return ref.injector.get(ViewContainerRef);
  }

  it('should create and insert the passed view', () => {
    expect(createSut().length).toBe(1);
  });

  it('should detach the view before delegating dismiss', () => {
    const container = createSut();
    sheetStub.dismiss('result');
    expect(container.length).toBe(0);
    expect(dismissSpy).toHaveBeenCalledOnceWith('result');
  });

  it('should skip detach when the container is empty', () => {
    const container = createSut();
    const detachSpy = spyOn(container, 'detach').and.callThrough();
    container.detach(0);
    expect(detachSpy).toHaveBeenCalledTimes(1);

    sheetStub.dismiss('x');
    expect(detachSpy).toHaveBeenCalledTimes(1);
    expect(container.length).toBe(0);
    expect(dismissSpy).toHaveBeenCalledOnceWith('x');
  });
});
