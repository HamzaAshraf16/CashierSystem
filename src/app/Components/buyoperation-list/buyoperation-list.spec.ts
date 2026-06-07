import { ComponentFixture, TestBed } from '@angular/core/testing';

import { BuyoperationList } from './buyoperation-list';

describe('BuyoperationList', () => {
  let component: BuyoperationList;
  let fixture: ComponentFixture<BuyoperationList>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BuyoperationList],
    }).compileComponents();

    fixture = TestBed.createComponent(BuyoperationList);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
