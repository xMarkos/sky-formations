/// <reference types="jasmine" />
import { TestBed } from '@angular/core/testing';

import { FullscreenService } from './fullscreen.service';

describe('FullscreenService', () => {
  let service: FullscreenService;
  let requestFullscreenSpy: jasmine.Spy;
  let exitFullscreenSpy: jasmine.Spy;

  function defineDocProp(name: string, value: unknown): void {
    Object.defineProperty(document, name, {
      configurable: true,
      get: () => value,
    });
  }

  beforeEach(() => {
    requestFullscreenSpy = jasmine.createSpy('requestFullscreen').and.resolveTo();
    exitFullscreenSpy = jasmine.createSpy('exitFullscreen').and.resolveTo();
    defineDocProp('fullscreenEnabled', true);
    defineDocProp('fullscreenElement', null);
    spyOn(document.documentElement, 'requestFullscreen').and.callFake(requestFullscreenSpy);
    spyOn(document, 'exitFullscreen').and.callFake(exitFullscreenSpy);

    TestBed.configureTestingModule({});
    service = TestBed.inject(FullscreenService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should expose availability from document.fullscreenEnabled', () => {
    defineDocProp('fullscreenEnabled', true);
    expect(service.available).toBeTrue();

    defineDocProp('fullscreenEnabled', false);
    expect(service.available).toBeFalse();
  });

  it('should be inactive when there is no fullscreen element', () => {
    defineDocProp('fullscreenElement', null);
    document.dispatchEvent(new Event('fullscreenchange'));
    expect(service.active()).toBeFalse();
  });

  it('should become active when fullscreen element is set', () => {
    defineDocProp('fullscreenElement', document.documentElement);
    document.dispatchEvent(new Event('fullscreenchange'));
    expect(service.active()).toBeTrue();
  });

  it('should enter fullscreen on the document element by default', async () => {
    await service.enter();
    expect(requestFullscreenSpy).toHaveBeenCalledOnceWith({ navigationUI: 'hide' });
  });

  it('should enter fullscreen on a given element', async () => {
    const element = document.createElement('div');
    const elementSpy = spyOn(element, 'requestFullscreen').and.resolveTo();
    await service.enter(element);
    expect(elementSpy).toHaveBeenCalledOnceWith({ navigationUI: 'hide' });
    expect(requestFullscreenSpy).not.toHaveBeenCalled();
  });

  it('should exit fullscreen when active', async () => {
    defineDocProp('fullscreenElement', document.documentElement);
    document.dispatchEvent(new Event('fullscreenchange'));
    expect(service.active()).toBeTrue();

    await service.exit();
    expect(exitFullscreenSpy).toHaveBeenCalledTimes(1);
  });

  it('should not exit fullscreen when inactive', async () => {
    defineDocProp('fullscreenElement', null);
    document.dispatchEvent(new Event('fullscreenchange'));
    expect(service.active()).toBeFalse();

    await service.exit();
    expect(exitFullscreenSpy).not.toHaveBeenCalled();
  });
});
