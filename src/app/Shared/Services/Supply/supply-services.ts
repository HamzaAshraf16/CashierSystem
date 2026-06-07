import { Observable } from 'rxjs';
import { inject, Injectable } from '@angular/core';
import { Isupply, SupplierPayment } from '../../Interfaces/isupply';
import { HttpClient } from '@angular/common/http';

@Injectable({
  providedIn: 'root',
})
export class SupplyServices {
  private suppliersUrl = 'http://localhost:5249/api/Suppliers';
  private paymentsUrl = 'http://localhost:5249/SuppliesPayments';
  private pendingInvoices=`http://localhost:5249/api/Suppliers/pending-invoices`
  private payUrl=`http://localhost:5249/api/Suppliers/pay`;
  private _Http=inject(HttpClient)
  GetSupply():Observable<Isupply[]>{
    return this._Http.get<Isupply[]>(this.suppliersUrl);
  }
  GetSupplyPayment():Observable<SupplierPayment[]>{
    return this._Http.get<SupplierPayment[]>(this.paymentsUrl);
  }
  GetpendingInvoices(id:number):Observable<any>{
    return this._Http.get<any>(`${this.pendingInvoices}/${id}`);
  }
  createSupply(supply:any):Observable<any>{
    return this._Http.post(this.suppliersUrl,supply)
  }
  PaybuyOperation(payment:any):Observable<any>{
    return this._Http.post(this.payUrl,payment)
  }
  updateSupply(id:number,supply:any):Observable<any>{
    return this._Http.put(`${this.suppliersUrl}/${id}`,supply)
  }
}
