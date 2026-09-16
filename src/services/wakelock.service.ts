import { computed, inject, Injectable, signal } from '@angular/core';
import { FullscreenService } from './fullscreen.service';

// Wakelock set to 45 minutes (i.e. 15 minute session ×2 + extra for delays)
const WakelockDuration = 15 * 3 * 60 * 1000;

@Injectable({
  providedIn: 'root'
})
export class WakelockService {
  readonly #permission = signal<PermissionState>('denied');
  readonly available = computed(() => this.#permission() === 'granted');

  readonly #fullScreen = inject(FullscreenService);
  readonly #sentinel = signal<WakeLockSentinel | null>(null);
  #timer: number = 0;

  // Remembers if lock was requested across lock auto-release (like when switching a tab),
  //  so that we can reackquire it again.
  #wanted = false;

  readonly active = computed(() => {
    const sentinel = this.#sentinel();
    return !!sentinel && !sentinel.released;
  });

  constructor() {
    const handler = (permission: PermissionStatus) => {
      (permission.state === 'granted' ? console.log : console.warn)(`Permission: ${permission.name}, state: ${permission.state}`);
      this.#permission.set(permission.state);
    }

    navigator.permissions.query({ name: 'screen-wake-lock' }).then((permissionStatus) => {
      handler(permissionStatus);
      permissionStatus.onchange = function () {
        handler(this);
      };
    });

    // Re-acquire the wakelock if it was previously lost.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && this.#wanted && this.#fullScreen.active() && !this.active())
        void this.request();
    });
  }

  async request() {
    if (this.active())
      return;

    let sentinel: WakeLockSentinel;
    try {
      sentinel = await navigator.wakeLock.request('screen');
    } catch (e) {
      // It can fail for various reasons like low battery or stubborn browsers not allowing it at all (like Opera on Android)
      console.error('Could not acquire wakelock', e);
      return;
    }

    this.#sentinel.set(sentinel);
    this.#wanted = true;
    sentinel.addEventListener('release', () => this.#onReleased());

    // Disable wakelock in specified time
    if (this.#timer)
      clearTimeout(this.#timer);

    this.#timer = setTimeout(() => {
      this.#timer = 0;
      this.#wanted = false;

      const current = this.#sentinel();
      if (current)
        current.release();
    }, WakelockDuration);

    console.log('Wake lock requested');
  }

  async release() {
    this.#wanted = false;

    const sentinel = this.#sentinel();
    if (sentinel)
      await sentinel.release();
  }

  #onReleased() {
    const sentinel = this.#sentinel();
    if (sentinel != null && sentinel.released) {
      this.#sentinel.set(null);
      console.log('Wake lock released');
    }

    if (this.#timer) {
      clearTimeout(this.#timer);
      this.#timer = 0;
    }
  }
}
