/// <reference types="jasmine" />
import { ErrorHandler, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatBottomSheet } from '@angular/material/bottom-sheet';
import { MatDialog } from '@angular/material/dialog';
import { MatIconRegistry } from '@angular/material/icon';
import { provideRouter } from '@angular/router';
import { lastValueFrom, of } from 'rxjs';

import { AppStateService } from './app-state.service';
import { AppComponent } from './app.component';
import { FormationProviderService } from './formation-provider.service';
import { FullscreenService } from '../services/fullscreen.service';
import { WakelockService } from '../services/wakelock.service';
import { provideTestIcons } from '../icons/icon-testing';

describe('AppComponent', () => {
  let component: AppComponent;
  let fixture: ComponentFixture<AppComponent>;
  let wakelockStub: {
    active: ReturnType<typeof signal<boolean>>;
    request: jasmine.Spy;
    release: jasmine.Spy;
  };
  let fullscreenStub: {
    active: ReturnType<typeof signal<boolean>>;
    available: boolean;
    enter: jasmine.Spy;
    exit: jasmine.Spy;
  };
  let bottomSheetStub: { open: jasmine.Spy; dismiss: jasmine.Spy };
  let dialogStub: { open: jasmine.Spy };
  let stateStub: {
    addFigures: jasmine.Spy;
    moveFigure: jasmine.Spy;
    moveSequence: jasmine.Spy;
    deleteFigures: jasmine.Spy;
    sequences: ReturnType<typeof signal<never[]>>;
    initializing: ReturnType<typeof signal<number>>;
  };
  let formationStub: { getFigure: jasmine.Spy };
  const unexpectedErrors: unknown[] = [];

  beforeEach(async () => {
    wakelockStub = {
      active: signal(false),
      request: jasmine.createSpy('wakelockRequest').and.resolveTo(),
      release: jasmine.createSpy('wakelockRelease').and.resolveTo(),
    };
    fullscreenStub = {
      active: signal(false),
      available: true,
      enter: jasmine.createSpy('fullscreenEnter').and.resolveTo(),
      exit: jasmine.createSpy('fullscreenExit').and.resolveTo(),
    };
    bottomSheetStub = {
      open: jasmine.createSpy('bottomSheetOpen'),
      dismiss: jasmine.createSpy('bottomSheetDismiss'),
    };
    dialogStub = { open: jasmine.createSpy('dialogOpen') };
    stateStub = {
      addFigures: jasmine.createSpy('addFigures'),
      moveFigure: jasmine.createSpy('moveFigure'),
      moveSequence: jasmine.createSpy('moveSequence'),
      deleteFigures: jasmine.createSpy('deleteFigures'),
      sequences: signal([]),
      initializing: signal(0),
    };
    formationStub = {
      getFigure: jasmine.createSpy('getFigure').and.returnValue({ value: () => null }),
    };

    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [
        provideTestIcons(),
        provideRouter([]),
        { provide: WakelockService, useValue: wakelockStub },
        { provide: FullscreenService, useValue: fullscreenStub },
        { provide: MatBottomSheet, useValue: bottomSheetStub },
        { provide: MatDialog, useValue: dialogStub },
        { provide: FormationProviderService, useValue: formationStub },
        { provide: AppStateService, useValue: stateStub },
        { provide: ErrorHandler, useValue: { handleError: (err: unknown) => unexpectedErrors.push(err) } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AppComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    expect(unexpectedErrors).toEqual([]);
    unexpectedErrors.length = 0;
  });

  it('should create the app', () => {
    expect(component).toBeTruthy();
  });

  it('should resolve every icon used by its template', async () => {
    const registry = TestBed.inject(MatIconRegistry);
    for (const name of ['fullscreen-exit', 'fullscreen-enter']) {
      const svg = await lastValueFrom(registry.getNamedSvgIcon(name, ''));
      expect(svg instanceof SVGElement).toBeTrue();
    }
  });

  it('should expose wakelock and fullscreen state', () => {
    expect(component.wakelockRequested).toBeFalse();
    wakelockStub.active.set(true);
    expect(component.wakelockRequested).toBeTrue();

    expect(component.fullScreenAvailable).toBeTrue();
    expect(component.fullScreenActive).toBeFalse();
    fullscreenStub.active.set(true);
    expect(component.fullScreenActive).toBeTrue();
  });

  it('should release the wakelock on destroy', () => {
    // The constructor effect already released once while fullscreen is inactive.
    const callsBefore = wakelockStub.release.calls.count();
    fixture.destroy();
    expect(wakelockStub.release.calls.count()).toBe(callsBefore + 1);
  });

  it('should forward card dragging to state', () => {
    const event = <never>{ previousIndex: 0, currentIndex: 2 };
    component.cardMoving(1, <never>event);
    expect(stateStub.moveFigure).toHaveBeenCalledOnceWith(1, 0, 2);
  });

  it('should move sequences in the requested direction', () => {
    component.sequenceMoving(0, { direction: 'next' });
    expect(stateStub.moveSequence).toHaveBeenCalledWith(0, 1);

    component.sequenceMoving(2, { direction: 'prev' });
    expect(stateStub.moveSequence).toHaveBeenCalledWith(2, 1);
  });

  it('should forward removals to state', () => {
    component.cardRemoving(0, [1, 2]);
    expect(stateStub.deleteFigures).toHaveBeenCalledOnceWith(0, [1, 2]);
  });

  it('should dismiss the picker and add figures on selection', () => {
    const figure = { pool: 'fs4', figure: 'A' };
    component.cardPickerCardClicked({ figure, context: { sequenceIdx: 0, cardIdx: 1 } });
    expect(bottomSheetStub.dismiss).toHaveBeenCalledTimes(1);
    expect(stateStub.addFigures).toHaveBeenCalledOnceWith([figure], 0, 1);
  });

  it('should ignore lightbox requests while editing', () => {
    component.editing = true;
    component.openLightbox({ figure: { pool: 'fs4', figure: 'A' }, index: 0, subIndex: 0 });
    expect(dialogStub.open).not.toHaveBeenCalled();
  });

  it('should open the lightbox with figure details', () => {
    component.editing = false;
    formationStub.getFigure.and.returnValue({
      value: () => ({ src: ['a.png'], name: 'Open', id: 'A' }),
    });
    component.openLightbox({ figure: { pool: 'fs4', figure: 'A' }, index: 0, subIndex: 0 });
    expect(dialogStub.open).toHaveBeenCalledTimes(1);
    const dataFn = <() => unknown>dialogStub.open.calls.argsFor(0)[1].data;
    expect(dataFn()).toEqual({ src: 'a.png', alt: 'Open [0]' });
  });

  it('should open the lightbox with null data for unknown figures', () => {
    component.editing = false;
    formationStub.getFigure.and.returnValue({ value: () => null });
    component.openLightbox({ figure: { pool: 'fs4', figure: 'X' }, index: 0, subIndex: 0 });
    const dataFn = <() => unknown>dialogStub.open.calls.argsFor(0)[1].data;
    expect(dataFn()).toBeNull();
  });

  it('should request wakelock then fullscreen when enabling', async () => {
    component.editing = true;
    await component.handleFullScreenRequest(true);
    expect(component.editing).toBeFalse();
    expect(wakelockStub.request).toHaveBeenCalledTimes(1);
    expect(fullscreenStub.enter).toHaveBeenCalledTimes(1);
  });

  it('should exit fullscreen when disabling', async () => {
    await component.handleFullScreenRequest(false);
    expect(fullscreenStub.exit).toHaveBeenCalledTimes(1);
    expect(wakelockStub.request).not.toHaveBeenCalled();
  });

  it('should not open the picker when not editing', () => {
    component.editing = false;
    component.openPicker(0);
    expect(bottomSheetStub.open).not.toHaveBeenCalled();
  });

  it('should open the picker and wire swipe-to-dismiss', () => {
    component.editing = true;
    const afterOpenedCallbacks: (() => void)[] = [];
    const afterDismissedCallbacks: (() => void)[] = [];
    const sheetRef = {
      containerInstance: { _elementRef: { nativeElement: document.createElement('div') } },
      dismiss: jasmine.createSpy('dismiss'),
      afterOpened: () => ({ subscribe: (cb: () => void) => afterOpenedCallbacks.push(cb) }),
      afterDismissed: () => ({ subscribe: (cb: () => void) => afterDismissedCallbacks.push(cb) }),
    };
    bottomSheetStub.open.and.returnValue(sheetRef);

    component.openPicker(0, 1);
    expect(bottomSheetStub.open).toHaveBeenCalledTimes(1);

    for (const cb of afterOpenedCallbacks)
      cb();
    expect(document.documentElement.style.overscrollBehavior).toBe('none');

    for (const cb of afterDismissedCallbacks)
      cb();
    expect(document.documentElement.style.overscrollBehavior).toBe('');
    expect(of(true)).toBeTruthy();
  });

  it('should route card swapping through the picker', () => {
    component.editing = true;
    bottomSheetStub.open.and.returnValue({
      containerInstance: { _elementRef: { nativeElement: document.createElement('div') } },
      dismiss: jasmine.createSpy('dismiss'),
      afterOpened: () => ({ subscribe: () => undefined }),
      afterDismissed: () => ({ subscribe: () => undefined }),
    });
    const figure = { pool: 'fs4', figure: 'A' };
    component.cardSwapping(2, { figure, index: 3 });
    expect(bottomSheetStub.open).toHaveBeenCalledTimes(1);
  });
});
