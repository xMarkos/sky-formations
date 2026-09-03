import { Injectable } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class WakelockService {

  // Wakelock set to 45 minutes (i.e. 15 minute session ×2 + extra for delays)
  private readonly WakelockDuration = 15 * 3 * 60 * 1000;

  private _wakelockSentinel: WakeLockSentinel | null = null;
  private _wakelockTimer: number = 0;

  public get wakelockRequested() {
    return !!(this._wakelockSentinel && !this._wakelockSentinel.released);
  }

  constructor() { }

  public async requestWakeLock() {
    if (this.wakelockRequested)
      return;

    navigator.permissions.query({ name: 'screen-wake-lock' }).then((permissionStatus) => {
      console.log(`Wake lock permission state: ${permissionStatus.state}`);

      permissionStatus.onchange = () => {
        console.log(`Permission changed to: ${permissionStatus.state}`);
      };
    });

    try {
      this._wakelockSentinel = await navigator.wakeLock.request('screen');
    } catch (e) {
      // It can fail for various reasons like low battery or stubborn browsers not allowing it at all (like Opera on Android)
      console.error('Could not acquire wakelock', e);
      return;
    }

    this._wakelockSentinel.addEventListener('release', () => this.handleWakeLockReleased());

    // Disable wakelock in specified time
    if (this._wakelockTimer)
      clearTimeout(this._wakelockTimer);

    this._wakelockTimer = setTimeout(() => {
      this._wakelockTimer = 0;

      if (this._wakelockSentinel)
        this._wakelockSentinel.release();
    }, this.WakelockDuration);

    console.log('Wake lock requested');
  }

  public async releaseWakelock() {
    if (this._wakelockSentinel)
      await this._wakelockSentinel.release();
  }

  private handleWakeLockReleased() {
    if (this._wakelockSentinel != null && this._wakelockSentinel.released) {
      this._wakelockSentinel = null;
      console.log('Wake lock released');
    }

    if (this._wakelockTimer) {
      clearTimeout(this._wakelockTimer);
      this._wakelockTimer = 0;
    }
  }
}
