import { computed, inject, Injectable, signal } from '@angular/core';
import { FullscreenService } from './fullscreen.service';

// Wakelock set to 45 minutes (i.e. 15 minute session ×2 + extra for delays)
const WakelockDuration = 15 * 3 * 60 * 1000;

@Injectable({
  providedIn: 'root'
})
export class WakelockService {
  readonly #fullScreen = inject(FullscreenService);
  readonly #sentinel = signal<WakeLockSentinel | null>(null);
  #timer: number = 0;

  // Intent to hold the lock. True while a fullscreen session (or other holder)
  // wants the lock; cleared on explicit release or timer expiry, but preserved
  // across browser-initiated auto-release (hidden tab) so it can be re-acquired.
  // Plain field: only service methods depend on it, never the view.
  #wanted = false;

  readonly #permission = signal<PermissionState>('denied');

  readonly available = computed(() => this.#permission() === 'granted');

  readonly active = computed(() => {
    const sentinel = this.#sentinel();
    return !!sentinel && !sentinel.released;
  });

  constructor() {
    const handle = (permission: PermissionStatus) => {
      (permission.state === 'granted' ? console.log : console.warn)(`Permission: ${permission.name}, state: ${permission.state}`);
      this.#permission.set(permission.state);
    }

    navigator.permissions.query({ name: 'screen-wake-lock' }).then((permissionStatus) => {
      handle(permissionStatus);
      permissionStatus.onchange = function () {
        handle(this);
      };
    });

    // The platform auto-releases the lock when the tab is hidden. Re-acquiring
    // on return to visible needs no user gesture (it restores the earlier grant),
    // but only while the lock is still wanted - i.e. the fullscreen session
    // that requested it is still active.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible'
        && this.#wanted && this.#fullScreen.active() && !this.active())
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
