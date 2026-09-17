/// <reference types="jasmine" />
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatTabSwipeBehaviorDirective } from './mat-tab-swipe-behavior.directive';

describe('MatTabSwipeBehaviorDirective', () => {
  @Component({
    standalone: true,
    imports: [MatTabSwipeBehaviorDirective],
    template: `<div [matTabSwipeBehavior]="target"></div><div #target></div>`,
  })
  class HostComponent { }

  let fixture: ComponentFixture<HostComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HostComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
  });

  it('should create an instance', () => {
    expect(fixture).toBeTruthy();
  });
});
