import { TestBed } from '@angular/core/testing';

import { SupplyServices } from './supply-services';

describe('SupplyServices', () => {
  let service: SupplyServices;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(SupplyServices);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
