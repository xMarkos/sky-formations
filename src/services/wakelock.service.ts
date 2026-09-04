import { Injectable } from '@angular/core';

// Wakelock set to 45 minutes (i.e. 15 minute session ×2 + extra for delays)
const WakelockDuration = 15 * 3 * 60 * 1000;

@Injectable({
  providedIn: 'root'
})
export class WakelockService {
  #sentinel: WakeLockSentinel | null = null;
  #timer: number = 0;

  #permission: PermissionState = 'denied';

  get available() {
    return this.#permission === 'granted';
  }

  get active() {
    return !!(this.#sentinel && !this.#sentinel.released);
  }

  constructor() {
    const handle = (permission: PermissionStatus) => {
      (permission.state === 'granted' ? console.log : console.warn)(`Permission: ${permission.name}, state: ${permission.state}`);
      this.#permission = permission.state;
    }

    navigator.permissions.query({ name: 'screen-wake-lock' }).then((permissionStatus) => {
      handle(permissionStatus);
      permissionStatus.onchange = function () {
        handle(this);
      };
    });
  }

  async request() {
    if (this.active)
      return;

    try {
      this.#sentinel = await navigator.wakeLock.request('screen');
    } catch (e) {
      // It can fail for various reasons like low battery or stubborn browsers not allowing it at all (like Opera on Android)
      console.error('Could not acquire wakelock', e);
      return;
    }

    this.#sentinel.addEventListener('release', () => this.#onReleased());

    // Disable wakelock in specified time
    if (this.#timer)
      clearTimeout(this.#timer);

    this.#timer = setTimeout(() => {
      this.#timer = 0;

      if (this.#sentinel)
        this.#sentinel.release();
    }, WakelockDuration);

    console.log('Wake lock requested');
  }

  async release() {
    if (this.#sentinel)
      await this.#sentinel.release();
  }

  #onReleased() {
    if (this.#sentinel != null && this.#sentinel.released) {
      this.#sentinel = null;
      console.log('Wake lock released');
    }

    if (this.#timer) {
      clearTimeout(this.#timer);
      this.#timer = 0;
    }
  }
}
