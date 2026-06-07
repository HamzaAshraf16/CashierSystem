import { ComponentFixture, TestBed } from '@angular/core/testing';

import { BuyOperation } from './buy-operation';

describe('BuyOperation', () => {
  let component: BuyOperation;
  let fixture: ComponentFixture<BuyOperation>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BuyOperation],
    }).compileComponents();

    fixture = TestBed.createComponent(BuyOperation);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
