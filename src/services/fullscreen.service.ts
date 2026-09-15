import { Injectable, signal } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class FullscreenService {
  readonly #active = signal(document.fullscreenElement != null);

  get available() {
    return document.fullscreenEnabled;
  }

  readonly active = this.#active.asReadonly();

  constructor() {
    // A native global listener cannot trigger zoneless change detection
    // on its own, so it writes a signal instead.
    document.addEventListener('fullscreenchange', () => {
      this.#active.set(document.fullscreenElement != null);
    });
  }

  async enter(element?: HTMLElement) {
    await (element ?? document.documentElement).requestFullscreen({
      navigationUI: 'hide',
    });
  }

  async exit() {
    if (this.active()) {
      await document.exitFullscreen();
    }
  }
}
