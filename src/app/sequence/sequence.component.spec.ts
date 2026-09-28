/// <reference types="jasmine" />
import { CdkDragDrop } from '@angular/cdk/drag-drop';
import { ErrorHandler } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatIconRegistry } from '@angular/material/icon';
import { lastValueFrom } from 'rxjs';

import { provideTestIcons } from '../../icons/icon-testing';

import { FormationProviderService } from '../formation-provider.service';
import { SequenceComponent } from './sequence.component';

describe('SequenceComponent', () => {
  let component: SequenceComponent;
  let fixture: ComponentFixture<SequenceComponent>;
  let getFigureSpy: jasmine.Spy;
  const unexpectedErrors: unknown[] = [];

  function mockFigure(status: string, value?: unknown): unknown {
    return {
      status: () => status,
      value: () => value,
    };
  }

  beforeEach(async () => {
    getFigureSpy = jasmine.createSpy('getFigure');
    getFigureSpy.and.callFake((pool: string, figure: string) => {
      if (pool === 'missing')
        return mockFigure('error');

      if (pool === 'loading')
        return mockFigure('loading');

      return mockFigure('resolved', {
        id: figure,
        name: `Figure ${figure}`,
        badge: undefined,
        src: ['a.png', 'b.png'],
        compress: [1],
        alt: ['B'],
        styles: { card: 'card-style', sequence: 'seq-style' },
      });
    });

    await TestBed.configureTestingModule({
      imports: [SequenceComponent],
      providers: [
        provideTestIcons(),
        { provide: FormationProviderService, useValue: { getFigure: getFigureSpy } },
        { provide: ErrorHandler, useValue: { handleError: (err: unknown) => unexpectedErrors.push(err) } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SequenceComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('figures', []);
    fixture.detectChanges();
  });

  afterEach(() => {
    expect(unexpectedErrors).toEqual([]);
    unexpectedErrors.length = 0;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should resolve every icon used by its template', async () => {
    const registry = TestBed.inject(MatIconRegistry);
    for (const name of ['delete', 'drag-handle', 'swap-ab', 'add-new', 'move-up', 'move-down']) {
      const svg = await lastValueFrom(registry.getNamedSvgIcon(name, ''));
      expect(svg instanceof SVGElement).toBeTrue();
    }
  });

  it('should transform resolved figures into card groups', () => {
    fixture.componentRef.setInput('figures', [{ pool: 'fs4', figure: 'A' }]);
    fixture.detectChanges();
    const cards = component.cards();
    expect(cards.length).toBe(1);
    const group = <{ status?: string; id: string; cards: { url?: string; badge?: string; compress: boolean }[]; hasAlts: boolean }>cards[0];
    expect(group.id).toBe('A');
    expect(group.cards.length).toBe(2);
    expect(group.cards[0].badge).toBe('1a');
    expect(group.cards[1].badge).toBe('1b');
    expect(group.cards[1].compress).toBeTrue();
    expect(group.hasAlts).toBeTrue();
  });

  it('should skip spacer system figures except spacers', () => {
    fixture.componentRef.setInput('figures', [
      { pool: 'SYSTEM', figure: 'spacer' },
      { pool: 'SYSTEM', figure: 'unknown' },
    ]);
    fixture.detectChanges();
    const cards = component.cards();
    expect(cards.length).toBe(1);
    expect((<{ id: string }>cards[0]).id).toBe('~');
  });

  it('should surface loading and error states', () => {
    fixture.componentRef.setInput('figures', [
      { pool: 'loading', figure: 'A' },
      { pool: 'missing', figure: 'B' },
    ]);
    fixture.detectChanges();
    const cards = component.cards();
    expect((<{ status: string }>cards[0]).status).toBe('loading');
    expect((<{ status: string }>cards[1]).status).toBe('error');
  });

  it('should emit cardRemoving on delete', () => {
    let emitted: number[] | undefined;
    component.cardRemoving.subscribe((x) => (emitted = x));
    component.handleCardDelete(2);
    expect(emitted).toEqual([2]);
  });

  it('should emit cardSwapping on swap', () => {
    let emitted: unknown;
    component.cardSwapping.subscribe((x) => (emitted = x));
    const figure = { pool: 'fs4', figure: 'A' };
    component.handleCardSwap(1, figure);
    expect(emitted).toEqual({ figure, index: 1 });
  });

  it('should emit cardClick with payload and stop propagation when observed', () => {
    let emitted: unknown;
    component.cardClick.subscribe((x) => (emitted = x));
    const figure = { pool: 'fs4', figure: 'A' };
    component.handleCardClick(0, figure, 1);
    expect(emitted).toEqual({ figure, index: 0, subIndex: 1 });
  });

  it('should emit cardMoving on drop', () => {
    let emitted: unknown;
    component.cardMoving.subscribe((x) => (emitted = x));
    const event = <CdkDragDrop<never[], never[], never>>{ previousIndex: 0, currentIndex: 1 };
    component.handleCardDrop(<never>event);
    expect(emitted).toBe(<never>event);
  });

  it('should filter compressed cards when compress is on', () => {
    const group = {
      id: 'A',
      name: 'A',
      cards: [
        { url: 'a.png', compress: false },
        { url: 'b.png', compress: true },
      ],
      hasAlts: false,
    };
    expect(component.refineCardGroup(group).length).toBe(2);
    fixture.componentRef.setInput('compress', true);
    expect(component.refineCardGroup(group).length).toBe(1);
  });
});
