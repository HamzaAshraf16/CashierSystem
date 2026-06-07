import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SupplyModal } from './supply-modal';

describe('SupplyModal', () => {
  let component: SupplyModal;
  let fixture: ComponentFixture<SupplyModal>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SupplyModal],
    }).compileComponents();

    fixture = TestBed.createComponent(SupplyModal);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
