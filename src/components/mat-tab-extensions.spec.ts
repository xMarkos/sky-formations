/// <reference types="jasmine" />
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatTab, MatTabGroup } from '@angular/material/tabs';

import { NotifyActiveTabOnInitDirective } from './mat-tab-extensions';

@Component({
  standalone: true,
  imports: [NotifyActiveTabOnInitDirective],
  template: `<div notifyTabOnInit></div>`,
})
class HostComponent {}

describe('NotifyActiveTabOnInitDirective', () => {
  let fixture: ComponentFixture<HostComponent>;
  let tabGroupStub: {
    selectedIndex: number | null;
    selectedIndexChange: { emit: jasmine.Spy };
    selectedTabChange: { emit: jasmine.Spy };
    _tabs: { get: jasmine.Spy };
  };

  function configure(selectedIndex: number | null, tab: unknown): void {
    tabGroupStub = {
      selectedIndex,
      selectedIndexChange: { emit: jasmine.createSpy('emitIndex') },
      selectedTabChange: { emit: jasmine.createSpy('emitTab') },
      _tabs: { get: jasmine.createSpy('get').and.returnValue(tab) },
    };

    TestBed.configureTestingModule({
      imports: [HostComponent],
      providers: [{ provide: MatTabGroup, useValue: tabGroupStub }],
    });
    fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
  }

  it('should create', () => {
    configure(0, <MatTab><unknown>{ label: 'tab' });
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should re-emit the selected index and tab on init', () => {
    const tab = <MatTab><unknown>{ label: 'first' };
    configure(1, tab);
    expect(tabGroupStub.selectedIndexChange.emit).toHaveBeenCalledOnceWith(1);
    expect(tabGroupStub.selectedTabChange.emit).toHaveBeenCalledOnceWith({ index: 1, tab });
  });

  it('should emit the index even when the tab is missing', () => {
    configure(2, undefined);
    expect(tabGroupStub.selectedIndexChange.emit).toHaveBeenCalledOnceWith(2);
    expect(tabGroupStub.selectedTabChange.emit).not.toHaveBeenCalled();
  });

  it('should stay silent when no tab is selected', () => {
    configure(null, undefined);
    expect(tabGroupStub.selectedIndexChange.emit).not.toHaveBeenCalled();
    expect(tabGroupStub.selectedTabChange.emit).not.toHaveBeenCalled();
  });
});
