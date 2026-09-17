/// <reference types="jasmine" />
import { TestBed } from '@angular/core/testing';

import { FullscreenService } from './fullscreen.service';
import { WakelockService } from './wakelock.service';

describe('WakelockService', () => {
  let service: WakelockService;
  // Fresh state object per test: earlier service instances keep their own
  // reference, so their document listeners stay inert in later tests.
  let screen: { active: boolean };
  let fullscreenStub: { active: () => boolean };
  let permissionStatus: { state: PermissionState; name: string; onchange: ((this: PermissionStatus) => void) | null };
  let sentinelStub: {
    released: boolean;
    release: jasmine.Spy;
    addEventListener: jasmine.Spy;
  };
  let wakeLockRequestSpy: jasmine.Spy;

  function defineVisibility(value: string): void {
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => value,
    });
  }

  beforeEach(() => {
    screen = { active: false };
    fullscreenStub = { active: () => screen.active };

    permissionStatus = {
      state: 'granted',
      name: 'screen-wake-lock',
      onchange: null,
    };
    spyOn(navigator.permissions, 'query').and.resolveTo(<PermissionStatus><unknown>permissionStatus);

    sentinelStub = {
      released: false,
      release: jasmine.createSpy('release').and.callFake(() => {
        sentinelStub.released = true;
        return Promise.resolve();
      }),
      addEventListener: jasmine.createSpy('addEventListener'),
    };
    wakeLockRequestSpy = jasmine.createSpy('wakeLockRequest').and.resolveTo(sentinelStub);
    Object.defineProperty(navigator, 'wakeLock', {
      configurable: true,
      value: { request: wakeLockRequestSpy },
    });
    defineVisibility('visible');
    spyOn(console, 'log');
    spyOn(console, 'warn');
    spyOn(console, 'error');

    TestBed.configureTestingModule({
      providers: [{ provide: FullscreenService, useValue: fullscreenStub }],
    });
    service = TestBed.inject(WakelockService);
  });

  afterEach(() => {
    jasmine.clock().uninstall();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should mark available once permission resolves to granted', async () => {
    await Promise.resolve();
    await Promise.resolve();
    expect(service.available()).toBeTrue();
  });

  it('should update availability when permission changes', async () => {
    await Promise.resolve();
    permissionStatus.state = 'denied';
    permissionStatus.onchange?.call(<PermissionStatus><unknown>permissionStatus);
    expect(service.available()).toBeFalse();

    permissionStatus.state = 'granted';
    permissionStatus.onchange?.call(<PermissionStatus><unknown>permissionStatus);
    expect(service.available()).toBeTrue();
  });

  it('should acquire a sentinel on request and become active', async () => {
    await service.request();
    expect(wakeLockRequestSpy).toHaveBeenCalledOnceWith('screen');
    expect(service.active()).toBeTrue();
    expect(sentinelStub.addEventListener).toHaveBeenCalledWith('release', jasmine.any(Function));
  });

  it('should ignore a second request while active', async () => {
    await service.request();
    await service.request();
    expect(wakeLockRequestSpy).toHaveBeenCalledTimes(1);
  });

  it('should stay inactive when wake lock request throws', async () => {
    wakeLockRequestSpy.and.rejectWith(new Error('low battery'));
    await service.request();
    expect(service.active()).toBeFalse();
    expect(console.error).toHaveBeenCalled();
  });

  it('should release the sentinel on release', async () => {
    await service.request();
    await service.release();
    expect(sentinelStub.release).toHaveBeenCalledTimes(1);
  });

  it('should resolve release without a sentinel', async () => {
    await expectAsync(service.release()).toBeResolved();
    expect(sentinelStub.release).not.toHaveBeenCalled();
  });

  it('should clear active state once the sentinel reports released', async () => {
    await service.request();
    const onRelease = <() => void>sentinelStub.addEventListener.calls.argsFor(0)[1];
    sentinelStub.released = true;
    onRelease();
    expect(service.active()).toBeFalse();
  });

  it('should re-acquire the lock when tab becomes visible again', async () => {
    screen.active = true;
    await service.request();
    expect(wakeLockRequestSpy).toHaveBeenCalledTimes(1);

    const onRelease = <() => void>sentinelStub.addEventListener.calls.argsFor(0)[1];
    sentinelStub.released = true;
    onRelease();
    expect(service.active()).toBeFalse();

    sentinelStub.released = false;
    defineVisibility('visible');
    document.dispatchEvent(new Event('visibilitychange'));
    await Promise.resolve();
    expect(service.active()).toBeTrue();
    expect(wakeLockRequestSpy).toHaveBeenCalled();
  });

  it('should not re-acquire when fullscreen is inactive', async () => {
    screen.active = false;
    await service.request();

    const onRelease = <() => void>sentinelStub.addEventListener.calls.argsFor(0)[1];
    sentinelStub.released = true;
    onRelease();
    wakeLockRequestSpy.calls.reset();

    defineVisibility('visible');
    document.dispatchEvent(new Event('visibilitychange'));
    await Promise.resolve();
    expect(wakeLockRequestSpy).not.toHaveBeenCalled();
  });
});
