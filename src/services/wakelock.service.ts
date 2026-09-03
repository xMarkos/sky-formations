import { Injectable } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class WakelockService {

  // Wakelock set to 45 minutes (i.e. 15 minute session ×2 + extra for delays)
  private readonly WakelockDuration = 15 * 3 * 60 * 1000;

  private _sentinel: WakeLockSentinel | null = null;
  private _timer: number = 0;

  private _permission: PermissionState = 'denied';

  public get available() {
    return this._permission === 'granted';
  }

  public get active() {
    return !!(this._sentinel && !this._sentinel.released);
  }

  constructor() {
    const handle = (permission: PermissionStatus) => {
      (permission.state === 'granted' ? console.log : console.warn)(`Permission: ${permission.name}, state: ${permission.state}`);
      this._permission = permission.state;
    }

    navigator.permissions.query({ name: 'screen-wake-lock' }).then((permissionStatus) => {
      handle(permissionStatus);
      permissionStatus.onchange = function () {
        handle(this);
      };
    });
  }

  public async request() {
    if (this.active)
      return;

    try {
      this._sentinel = await navigator.wakeLock.request('screen');
    } catch (e) {
      // It can fail for various reasons like low battery or stubborn browsers not allowing it at all (like Opera on Android)
      console.error('Could not acquire wakelock', e);
      return;
    }

    this._sentinel.addEventListener('release', () => this.onReleased());

    // Disable wakelock in specified time
    if (this._timer)
      clearTimeout(this._timer);

    this._timer = setTimeout(() => {
      this._timer = 0;

      if (this._sentinel)
        this._sentinel.release();
    }, this.WakelockDuration);

    console.log('Wake lock requested');
  }

  public async release() {
    if (this._sentinel)
      await this._sentinel.release();
  }

  private onReleased() {
    if (this._sentinel != null && this._sentinel.released) {
      this._sentinel = null;
      console.log('Wake lock released');
    }

    if (this._timer) {
      clearTimeout(this._timer);
      this._timer = 0;
    }
  }
}
