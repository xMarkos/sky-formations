import { Injectable } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class FullscreenService {

  get available() {
    return document.fullscreenEnabled;
  }

  get active() {
    return document.fullscreenElement != null;
  }

  constructor() { }

  async enter(element?: HTMLElement) {
    await (element ?? document.documentElement).requestFullscreen({
      navigationUI: 'hide',
    });
  }

  async exit() {
    if (this.active) {
      await document.exitFullscreen();
    }
  }
}
