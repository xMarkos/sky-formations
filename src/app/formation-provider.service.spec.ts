import { TestBed } from '@angular/core/testing';

import { FormationProviderService } from './formation-provider.service';

describe('FormationProviderService', () => {
  let service: FormationProviderService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(FormationProviderService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
