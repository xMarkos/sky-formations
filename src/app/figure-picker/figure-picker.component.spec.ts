/// <reference types="jasmine" />
import { ErrorHandler, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatIconRegistry } from '@angular/material/icon';
import { lastValueFrom } from 'rxjs';

import { provideTestIcons } from '../../icons/icon-testing';

import { ALTS_POOL_ID, FormationProviderService } from '../formation-provider.service';
import { FigurePickerComponent } from './figure-picker.component';

describe('FigurePickerComponent', () => {
  let component: FigurePickerComponent;
  let fixture: ComponentFixture<FigurePickerComponent>;
  let providerStub: {
    getPools: jasmine.Spy;
    getFigure: jasmine.Spy;
    isPoolEnabled: jasmine.Spy;
    enablePool: jasmine.Spy;
    disablePool: jasmine.Spy;
  };
  let poolsMap: WritableSignal<Map<string, unknown>>;
  let figuresMap: WritableSignal<Map<string, unknown>>;
  const unexpectedErrors: unknown[] = [];

  function poolResource(status: string, pool?: unknown, id = 'fs4'): unknown {
    const fn = <Record<string, unknown>><unknown>(() => pool);
    Object.assign(fn, {
      status: () => status,
      value: () => pool,
      metadata: { id, url: 'definitions/fs4.yaml' },
    });
    return fn;
  }

  function figureResource(status: string, value?: unknown): unknown {
    return {
      status: () => status,
      value: () => value,
    };
  }

  beforeEach(async () => {
    providerStub = {
      getPools: jasmine.createSpy('getPools'),
      getFigure: jasmine.createSpy('getFigure'),
      isPoolEnabled: jasmine.createSpy('isPoolEnabled').and.returnValue(true),
      enablePool: jasmine.createSpy('enablePool'),
      disablePool: jasmine.createSpy('disablePool'),
    };
    poolsMap = signal(new Map());
    figuresMap = signal(new Map());
    providerStub.getPools.and.callFake(() => poolsMap());
    providerStub.getFigure.and.callFake(
      (pool: string, figure: string) => figuresMap().get(`${pool}:${figure}`) ?? figureResource('error'),
    );

    await TestBed.configureTestingModule({
      imports: [FigurePickerComponent],
      providers: [
        provideTestIcons(),
        { provide: FormationProviderService, useValue: providerStub },
        { provide: ErrorHandler, useValue: { handleError: (err: unknown) => unexpectedErrors.push(err) } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(FigurePickerComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    expect(unexpectedErrors).toEqual([]);
    unexpectedErrors.length = 0;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should resolve the cog icon used by its template', async () => {
    const svg = await lastValueFrom(TestBed.inject(MatIconRegistry).getNamedSvgIcon('cog', ''));
    expect(svg instanceof SVGElement).toBeTrue();
  });

  it('should expose alts pool id to the template', () => {
    expect(component.ALTS_POOL_ID).toBe(ALTS_POOL_ID);
  });

  it('should map loaded pools into picker groups', () => {
    poolsMap.set(
      new Map([
        [
          'fs4',
          poolResource('success', {
            id: 'fs4',
            name: 'FS 4-way',
            pools: [{ id: 'g1', name: 'Group', figures: [{ id: 'A' }, { id: 'B' }] }],
          }),
        ],
      ]),
    );
    fixture.detectChanges();
    const pools = component.pools();
    expect(pools.length).toBe(1);
    const pool = <{ status?: string; groups: { figures: { pool: string; figure: string }[] }[] }>pools[0];
    expect(pool.groups[0].figures).toEqual([
      { pool: 'fs4', figure: 'A' },
      { pool: 'fs4', figure: 'B' },
    ]);
  });

  it('should surface loading pools while triggering their load', () => {
    const valueSpy = jasmine.createSpy('value');
    const loading = Object.assign(() => undefined, {
      status: () => 'loading',
      value: valueSpy,
      metadata: { id: 'fs4', url: 'u' },
    });
    poolsMap.set(new Map([['fs4', loading]]));
    fixture.detectChanges();
    const pools = component.pools();
    expect(pools[0].status).toBe('loading');
    expect(valueSpy).toHaveBeenCalledTimes(1);
  });

  it('should return no alt pools without a context figure', () => {
    expect(component.altPools()).toEqual([]);
    expect(component.allPools().length).toBe(component.pools().length);
  });

  it('should build alt pools from figure alts', () => {
    fixture.componentRef.setInput('showAltsOf', { pool: 'fs4', figure: 'A' });
    figuresMap.set(
      new Map([
        ['fs4:A', figureResource('resolved', { id: 'A', name: 'Open', badge: '1', src: ['a.png'], compress: [], alt: ['B'] })],
        ['fs4:B', figureResource('resolved', { id: 'B', name: 'Closed', badge: 'B', src: ['b.png'], compress: [], alt: [] })],
      ]),
    );
    fixture.detectChanges();
    const alts = component.altPools();
    expect(alts.length).toBe(1);
    const pool = <{ id: string; groups: { figures: { pool: string; figure: string }[] }[] }>alts[0];
    expect(pool.id).toBe(ALTS_POOL_ID);
    expect(pool.groups[0].figures).toEqual([{ pool: 'fs4', figure: 'B' }]);
  });

  it('should return loading alt pool while context figure loads', () => {
    fixture.componentRef.setInput('showAltsOf', { pool: 'fs4', figure: 'A' });
    figuresMap.set(new Map([['fs4:A', figureResource('loading')]]));
    fixture.detectChanges();
    expect(component.altPools()[0].status).toBe('loading');
  });

  it('should return empty alt pools when figure has no alts', () => {
    fixture.componentRef.setInput('showAltsOf', { pool: 'fs4', figure: 'A' });
    figuresMap.set(new Map([['fs4:A', figureResource('resolved', { id: 'A', src: ['a.png'], compress: [], alt: [] })]]));
    fixture.detectChanges();
    expect(component.altPools()).toEqual([]);
  });

  it('should emit card clicks with callback context', () => {
    fixture.componentRef.setInput('callbackContext', { sequenceIdx: 1, cardIdx: 2 });
    fixture.detectChanges();
    let emitted: unknown;
    component.cardClick.subscribe((x) => (emitted = x));
    component.handleCardClick({ figure: { pool: 'fs4', figure: 'A' }, index: 0, subIndex: 0 });
    expect(emitted).toEqual({
      figure: { pool: 'fs4', figure: 'A' },
      context: { sequenceIdx: 1, cardIdx: 2 },
    });
  });

  it('should delegate pool enablement to the provider', () => {
    expect(component.isPoolEnabled('fs4')).toBeTrue();
    expect(providerStub.isPoolEnabled).toHaveBeenCalledWith('fs4');

    component.handleSelectedPoolsSettingChange('fs4', true);
    expect(providerStub.enablePool).toHaveBeenCalledWith('fs4');

    component.handleSelectedPoolsSettingChange('fs4', false);
    expect(providerStub.disablePool).toHaveBeenCalledWith('fs4');
  });

  it('should track tab indexes with a root fallback', () => {
    expect(component.bindTabIndex(null)).toBe(0);
    expect(component.bindTabIndex({})).toBe(0);

    const group = <never>{ selectedIndex: 1 };
    component.handleTabChange(null, <never>{ index: 2 }, <never>group);
    expect(component.bindTabIndex(null)).toBe(2);
  });
});
