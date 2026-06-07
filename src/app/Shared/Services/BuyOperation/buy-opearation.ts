import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { CreateBuy, IBuyOperation } from '../../Interfaces/buy';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class BuyOpearation {
  private baseUrl='http://localhost:5249/api/BuyOperations';
  private _http=inject(HttpClient);
  GetData():Observable<IBuyOperation[]>{
      return this._http.get<IBuyOperation[]>(this.baseUrl);
  }
  ReturnAll(id:number,cashierId:number):Observable<any>{
    return this._http.post(`${this.baseUrl}/returnfull/${id}`,cashierId)
  }
  CreateBuyOperation(buyOpearation:CreateBuy):Observable<any>{
    return this._http.post(this.baseUrl,buyOpearation)
  }
}
