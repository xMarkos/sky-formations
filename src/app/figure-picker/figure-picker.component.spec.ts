import { ComponentFixture, TestBed } from '@angular/core/testing';

import { FigurePickerComponent } from './figure-picker.component';

describe('FigurePickerComponent', () => {
  let component: FigurePickerComponent;
  let fixture: ComponentFixture<FigurePickerComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FigurePickerComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(FigurePickerComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
