import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { IProduct } from '../../Interfaces/iproduct';

@Injectable({
  providedIn: 'root',
})
export class ProductServices {
  private baseurl=`http://localhost:5249/api/Products`
  private _HttpClient=inject(HttpClient)
   getProduct():Observable<IProduct[]>{
    return this._HttpClient.get<IProduct[]>(this.baseurl);
  }
  updateProduct(id:number,item:any):Observable<any>{
    return this._HttpClient.put(`${this.baseurl}/${id}`,item);
  }
   DeleteProduct(id:number):Observable<any>{
    return this._HttpClient.delete(`${this.baseurl}/${id}`);
  }
  CreateProduct(product:any):Observable<any>{
    return this._HttpClient.post(this.baseurl,product)
  }
}
