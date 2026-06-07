import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { CreateCreditCollection, CreateCustomer, CreditCollection, Icustomer, UpdateCustomer } from '../../Interfaces/icustomer';

@Injectable({
  providedIn: 'root',
})
export class CustomerServices {
  private baseurl='http://localhost:5249/api/Customers';
  private baseurlCollection='http://localhost:5249/api/Customers/CustomersColliection';
  private baseurlCreateCollection='http://localhost:5249/api/Customers/collect-credit';

  private _HttpClient=inject(HttpClient)
  getCustomer():Observable<Icustomer[]>{
    return this._HttpClient.get<Icustomer[]>(this.baseurl)
  }
  CreateCustomer(customer:CreateCustomer):Observable<any>{
    return this._HttpClient.post(this.baseurl,customer)
  }
   getCustomerCollection():Observable<CreditCollection[]>{
    return this._HttpClient.get<CreditCollection[]>(this.baseurlCollection)
  }
  postCustomerCollection(collection :CreateCreditCollection):Observable<any>{
    return this._HttpClient.post(this.baseurlCreateCollection,collection)
  }
  getPendingInvoices(customerId: number): Observable<any[]> {
  return this._HttpClient.get<any[]>(`${this.baseurl}/pending-invoices/${customerId}`);
  }
  UpdateCustomer(customerId:number,customer:UpdateCustomer):Observable<any>{
    return this._HttpClient.put(`${this.baseurl}/${customerId}`,customer)
  }
  DeleteCustomer(customerId:number):Observable<any>{
    return this._HttpClient.delete(`${this.baseurl}/${customerId}`)
  }
}
