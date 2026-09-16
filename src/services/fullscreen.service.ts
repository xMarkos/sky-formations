import { Injectable, signal } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class FullscreenService {
  readonly #active = signal(false);
  readonly active = this.#active.asReadonly();

  get available() {
    return document.fullscreenEnabled;
  }

  constructor() {
    // Zoneless -> must use a signal to propagate the change instead of a getter.
    document.addEventListener('fullscreenchange', () => this.#updateActive());
    this.#updateActive();
  }

  async enter(element?: HTMLElement) {
    await (element ?? document.documentElement).requestFullscreen({
      navigationUI: 'hide',
    });
  }

  async exit() {
    if (this.active())
      await document.exitFullscreen();
  }

  #updateActive() {
    this.#active.set(document.fullscreenElement != null);
  }
}
