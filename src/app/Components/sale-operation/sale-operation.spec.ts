import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SaleOperation } from './sale-operation';

describe('SaleOperation', () => {
  let component: SaleOperation;
  let fixture: ComponentFixture<SaleOperation>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SaleOperation],
    }).compileComponents();

    fixture = TestBed.createComponent(SaleOperation);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
