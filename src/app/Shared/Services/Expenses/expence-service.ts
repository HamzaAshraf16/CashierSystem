import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { FinancialSummaryResponse, Iexpenses, IexpensesCreate } from '../../Interfaces/iexpenses';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class ExpenceService {
    private baseurl=`http://localhost:5249/api/Expenses`
  private _HttpClient=inject(HttpClient)
   getExpense():Observable<Iexpenses[]>{
    return this._HttpClient.get<Iexpenses[]>(this.baseurl);
  }
getFinancialSummary(year: number): Observable<FinancialSummaryResponse> {
    return this._HttpClient.get<FinancialSummaryResponse>(`${this.baseurl}/summary/${year}`);
}
updateExpense(id:number,expense:Iexpenses):Observable<any>{
  return this._HttpClient.put(`${this.baseurl}/${id}`,expense)
}
CreateExpense(expense:IexpensesCreate):Observable<any>{
    return this._HttpClient.post(`${this.baseurl}`,expense)
}
DeleteExpense(id:number){
    return this._HttpClient.delete(`${this.baseurl}/${id}`)

}
}
