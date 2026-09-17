/// <reference types="jasmine" />
import { HttpResponse } from '@angular/common/http';
import { HttpClient } from '@angular/common/http';
import { ErrorHandler } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';

import { FormationProviderService } from './formation-provider.service';

const poolDto = {
  id: 'fs4',
  name: 'FS 4-way',
  figures: [
    { id: 'A', name: 'Open', src: 'a.png', alt: ['B'] },
    { id: 'B', name: 'Closed', src: ['b.png'], alt: ['A'] },
  ],
};

function httpOk(dto: unknown): HttpResponse<unknown> {
  return new HttpResponse({ body: dto, status: 200 });
}

describe('FormationProviderService', () => {
  let service: FormationProviderService;
  let httpGetSpy: jasmine.Spy;
  let errorHandlerSpy: jasmine.Spy;

  beforeEach(() => {
    localStorage.clear();
    httpGetSpy = jasmine.createSpy('get').and.returnValue(of(httpOk(poolDto)));
    errorHandlerSpy = jasmine.createSpy('handleError');
    spyOn(console, 'log');
    spyOn(console, 'warn');

    TestBed.configureTestingModule({
      providers: [
        { provide: HttpClient, useValue: { get: httpGetSpy } },
        { provide: ErrorHandler, useValue: { handleError: errorHandlerSpy } },
      ],
    });
    service = TestBed.inject(FormationProviderService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should default to fs4 and fs8 enabled', () => {
    expect(service.isPoolEnabled('fs4')).toBeTrue();
    expect(service.isPoolEnabled('fs8')).toBeTrue();
    expect(service.isPoolEnabled('fs2')).toBeFalse();
  });

  it('should enable and disable pools', () => {
    service.enablePool('fs2');
    expect(service.isPoolEnabled('fs2')).toBeTrue();
    expect(service.enabledPools.has('fs2')).toBeTrue();

    service.disablePool('fs2');
    expect(service.isPoolEnabled('fs2')).toBeFalse();
  });

  it('should fall back to defaults for invalid stored pools', () => {
    localStorage.setItem('pools.enabled', 'not-an-array');
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        { provide: HttpClient, useValue: { get: httpGetSpy } },
        { provide: ErrorHandler, useValue: { handleError: errorHandlerSpy } },
      ],
    });
    const fresh = TestBed.inject(FormationProviderService);
    expect(fresh.isPoolEnabled('fs4')).toBeTrue();
    expect(console.warn).toHaveBeenCalled();
  });

  it('should set, get and remove pool resources', () => {
    expect(service.getPoolResource('fs4')).toBeUndefined();
    expect(service.getPool('fs4')()).toBeNull();
    expect(service.getPoolGroups('fs4')()).toBeNull();

    service.setPool('custom', undefined);
    expect(service.getPools().has('custom')).toBeFalse();
  });

  it('should load a single pool and expose it', async () => {
    await service.load('definitions/fs4.yaml', { mapAs: 'fs4' });

    expect(httpGetSpy).toHaveBeenCalledTimes(1);
    const pools = service.getPools();
    expect(pools.has('fs4')).toBeTrue();
    expect(service.getPoolResource('fs4')).toBeDefined();
  });

  it('should resolve lazy loads without fetching until read', async () => {
    await service.load('definitions/fs4.yaml', { mapAs: 'fs4', lazy: true });

    expect(httpGetSpy).not.toHaveBeenCalled();
    expect(service.getPoolResource('fs4')).toBeDefined();
  });

  it('should load multiple urls at once and ignore empty arrays', async () => {
    await service.load([]);
    expect(httpGetSpy).not.toHaveBeenCalled();

    await service.load([
      { url: 'definitions/fs4.yaml', mapAs: 'fs4' },
      'definitions/other.yaml',
    ]);
    expect(httpGetSpy).toHaveBeenCalledTimes(2);
  });

  it('should throw when lazy array load misses mapAs', async () => {
    await expectAsync(service.load(['definitions/x.yaml'], { lazy: true })).toBeRejectedWithError(
      'mapAs is not specified for lazy load: definitions/x.yaml',
    );
  });

  it('should fetch only once for duplicate loads', async () => {
    await service.load('definitions/fs4.yaml', { mapAs: 'fs4' });
    await service.load('definitions/fs4.yaml', { mapAs: 'fs4' });
    expect(httpGetSpy).toHaveBeenCalledTimes(1);
  });

  it('should report load errors to the ErrorHandler', async () => {
    httpGetSpy.and.returnValue(throwError(() => new Error('network down')));
    await service.load('definitions/broken.yaml', { mapAs: 'broken' });
    expect(errorHandlerSpy).toHaveBeenCalled();
  });

  it('should resolve figures from a loaded pool', async () => {
    await service.load('definitions/fs4.yaml', { mapAs: 'fs4' });

    const figure = service.getFigure('fs4', 'A');
    expect(figure.status()).toBe('resolved');
    expect(figure.value()?.id).toBe('A');
    expect(figure.value()?.src).toEqual(['a.png']);
  });

  it('should error figures for unknown pools or shapes', () => {
    expect(service.getFigure('missing', 'A').status()).toBe('error');
  });

  it('should expose pool groups once loaded', async () => {
    const grouped = {
      id: 'fs4',
      name: 'FS 4-way',
      pools: [{ id: 'g1', name: 'Group', figures: ['A'] }],
      figures: [{ id: 'A', src: 'a.png' }],
    };
    httpGetSpy.and.returnValue(of(httpOk(grouped)));
    await service.load('definitions/fs4.yaml', { mapAs: 'fs4' });

    const groups = service.getPoolGroups('fs4')();
    expect(groups?.length).toBe(1);
    expect(groups?.[0].figures[0].id).toBe('A');
  });
});
