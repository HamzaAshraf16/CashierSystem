import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, input, output, signal } from '@angular/core';

@Component({
  selector: 'app-details-modal',
  imports: [DatePipe,CurrencyPipe],
  templateUrl: './details-modal.html',
  styleUrl: './details-modal.css',
})
export class DetailsModal {
  data = input<any>([]);
  closeEvent = output<void>();
  closeModal() {
    this.closeEvent.emit();
  }
loaddata():void{
  console.log(this.data());
  
}
}
