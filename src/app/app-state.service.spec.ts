/// <reference types="jasmine" />
import { fakeAsync, TestBed, tick } from '@angular/core/testing';

import { AppStateService } from './app-state.service';
import { FormationProviderService } from './formation-provider.service';
import { SequenceDecoder } from './sequence-decoder';

describe('AppStateService', () => {
  let service: AppStateService;
  let formationLoadSpy: jasmine.Spy;
  let replaceStateSpy: jasmine.Spy;
  let decoder: SequenceDecoder;

  function flushInit(): void {
    tick();
    tick();
  }

  beforeEach(fakeAsync(() => {
    formationLoadSpy = jasmine.createSpy('load').and.resolveTo();
    replaceStateSpy = jasmine.createSpy('replaceState');
    spyOn(history, 'replaceState').and.callFake(replaceStateSpy);
    spyOn(console, 'log');
    history.replaceState({}, '', '#');
    window.location.hash = '';

    TestBed.configureTestingModule({
      providers: [
        SequenceDecoder,
        {
          provide: FormationProviderService,
          useValue: { load: formationLoadSpy },
        },
      ],
    });
    decoder = TestBed.inject(SequenceDecoder);
    spyOn(decoder, 'decode').and.callThrough();
    service = TestBed.inject(AppStateService);
    flushInit();
  }));

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should load built-in definitions and finish initializing', () => {
    expect(formationLoadSpy).toHaveBeenCalledWith(
      [
        { url: 'definitions/fs4.yaml', mapAs: 'fs4' },
        { url: 'definitions/fs8.yaml', mapAs: 'fs8' },
        { url: 'definitions/fs2.yaml', mapAs: 'fs2' },
        { url: 'definitions/fs3.yaml', mapAs: 'fs3' },
      ],
      { lazy: true },
    );
    expect(service.initializing()).toBe(0);
  });

  it('should decode the initial hash into sequences', fakeAsync(() => {
    history.replaceState({}, '', '#!fs4:A,B');
    window.location.hash = '#!fs4:A,B';
    window.dispatchEvent(new HashChangeEvent('hashchange', { newURL: `${location.origin}/#!fs4:A,B` }));
    tick();
    expect(service.sequences().length).toBe(2);
    expect(service.sequences()[0].figures).toEqual([{ pool: 'fs4', figure: 'A' }]);
  }));

  it('should add figures at the end by default and update the url', fakeAsync(() => {
    history.replaceState({}, '', '#!fs4:A');
    window.dispatchEvent(new HashChangeEvent('hashchange', { newURL: `${location.origin}/#!fs4:A` }));
    tick();
    replaceStateSpy.calls.reset();

    service.addFigures([{ pool: 'fs4', figure: 'B' }], 0);
    tick();

    expect(service.sequences()[0].figures).toEqual([
      { pool: 'fs4', figure: 'A' },
      { pool: 'fs4', figure: 'B' },
    ]);
    expect(replaceStateSpy).toHaveBeenCalled();
  }));

  it('should add figures at an index with and without replace', fakeAsync(() => {
    history.replaceState({}, '', '#!fs4:AB');
    window.dispatchEvent(new HashChangeEvent('hashchange', { newURL: `${location.origin}/#!fs4:AB` }));
    tick();

    service.addFigures([{ pool: 'fs4', figure: 'C' }], 0, 0);
    tick();
    expect(service.sequences()[0].figures[0]).toEqual({ pool: 'fs4', figure: 'C' });

    service.addFigures([{ pool: 'fs4', figure: 'D' }], 0, 0, false);
    tick();
    expect(service.sequences()[0].figures[0]).toEqual({ pool: 'fs4', figure: 'D' });
    expect(service.sequences()[0].figures[1]).toEqual({ pool: 'fs4', figure: 'C' });
  }));

  it('should delete figures and drop empty sequences', fakeAsync(() => {
    history.replaceState({}, '', '#!fs4:AB,C');
    window.dispatchEvent(new HashChangeEvent('hashchange', { newURL: `${location.origin}/#!fs4:AB,C` }));
    tick();

    service.deleteFigures(0, [0, 0, 5]);
    tick();
    expect(service.sequences()[0].figures).toEqual([{ pool: 'fs4', figure: 'B' }]);

    service.deleteFigures(0, [0, 1]);
    tick();
    expect(service.sequences().length).toBe(1);
    expect(service.sequences()[0].figures).toEqual([{ pool: 'fs4', figure: 'C' }]);
  }));

  it('should move figures within a sequence', fakeAsync(() => {
    history.replaceState({}, '', '#!fs4:ABC');
    window.dispatchEvent(new HashChangeEvent('hashchange', { newURL: `${location.origin}/#!fs4:ABC` }));
    tick();

    service.moveFigure(0, 0, 2);
    tick();
    expect(service.sequences()[0].figures.map((x) => x.figure)).toEqual(['B', 'C', 'A']);
  }));

  it('should move sequences and ignore no-ops', fakeAsync(() => {
    history.replaceState({}, '', '#!fs4:A,B,C');
    window.dispatchEvent(new HashChangeEvent('hashchange', { newURL: `${location.origin}/#!fs4:A,B,C` }));
    tick();
    replaceStateSpy.calls.reset();

    service.moveSequence(0, 0);
    tick();
    expect(replaceStateSpy).not.toHaveBeenCalled();

    service.moveSequence(0, -1);
    tick();
    expect(replaceStateSpy).not.toHaveBeenCalled();

    service.moveSequence(0, 1);
    tick();
    expect(service.sequences().map((s) => s.figures[0].figure)).toEqual(['B', 'A', 'C']);
  }));

  it('should collapse duplicate empty sequences', fakeAsync(() => {
    history.replaceState({}, '', '#!fs4:A');
    window.dispatchEvent(new HashChangeEvent('hashchange', { newURL: `${location.origin}/#!fs4:A` }));
    tick();

    service.deleteFigures(0, [0]);
    tick();
    expect(service.sequences()).toEqual([]);
  }));
});
