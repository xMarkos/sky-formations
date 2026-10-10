/// <reference types="jasmine" />
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CardComponent } from './card.component';

describe('CardComponent', () => {
  let component: CardComponent;
  let fixture: ComponentFixture<CardComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CardComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(CardComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('id', 'A');
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should accept optional name and badge inputs', () => {
    fixture.componentRef.setInput('name', 'Open');
    fixture.componentRef.setInput('badge', '1a');
    fixture.detectChanges();
    expect(component.name()).toBe('Open');
    expect(component.badge()).toBe('1a');
  });

  it('should compute cssUrl from src', () => {
    fixture.componentRef.setInput('src', 'a.png');
    fixture.detectChanges();
    expect(component.cssUrl()).toBe(`url(${CSS.escape('a.png')})`);
  });

  it('should clear cssUrl when src is removed', () => {
    fixture.componentRef.setInput('src', 'a.png');
    fixture.detectChanges();
    expect(component.cssUrl()).toBeDefined();

    fixture.componentRef.setInput('src', undefined);
    fixture.detectChanges();
    expect(component.cssUrl()).toBeUndefined();
  });

  it('should escape special characters in src', () => {
    const tricky = 'a b"(x).png';
    fixture.componentRef.setInput('src', tricky);
    fixture.detectChanges();
    expect(component.cssUrl()).toBe(`url(${CSS.escape(tricky)})`);
  });

  it('should not touch cssUrl when unrelated inputs change', () => {
    fixture.componentRef.setInput('src', 'a.png');
    fixture.detectChanges();
    const before = component.cssUrl();

    fixture.componentRef.setInput('name', 'Renamed');
    fixture.detectChanges();
    expect(component.cssUrl()).toBe(before);
  });
});
