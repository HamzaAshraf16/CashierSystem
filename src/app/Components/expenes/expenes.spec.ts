import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Expenes } from './expenes';

describe('Expenes', () => {
  let component: Expenes;
  let fixture: ComponentFixture<Expenes>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Expenes],
    }).compileComponents();

    fixture = TestBed.createComponent(Expenes);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
