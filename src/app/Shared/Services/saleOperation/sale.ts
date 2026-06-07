import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { CreateSale, SaleOperationList } from '../../Interfaces/sale';

@Injectable({
  providedIn: 'root',
})
export class Sale {
  private baseUrl='http://localhost:5249/api/SaleOperations'
  private _http=inject(HttpClient)

  GetData():Observable<SaleOperationList[]>{
    return this._http.get<SaleOperationList[]>(this.baseUrl);
  }
  ReturnInvoice(id:number,cashierId:number):Observable<any>{
    return this._http.post(`${this.baseUrl}/returnFull/${id}`,cashierId);
  }
  CreateSale(sale:CreateSale):Observable<any>{
    return this._http.post(this.baseUrl,sale)
  }
  
}
