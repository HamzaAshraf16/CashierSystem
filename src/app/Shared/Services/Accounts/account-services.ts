import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { CreateIAccount, IAccount, ManualTransactionRequest } from '../../Interfaces/iaccount';



@Injectable({
  providedIn: 'root',
})
export class AccountServices {
  private baseUrl = `http://localhost:5249/api/Accounts`;
  private _http = inject(HttpClient);

  GetAccount(): Observable<IAccount[]> {
    return this._http.get<IAccount[]>(this.baseUrl);
  }

  UpdateAccount(id: number, account: any): Observable<any> {
    return this._http.put(`${this.baseUrl}/${id}`, account);
  }

  CreateAccount(account: CreateIAccount): Observable<any> {
    return this._http.post(this.baseUrl,account);
  }

  RecordManualTransaction(request: ManualTransactionRequest): Observable<any> {
    return this._http.post(`${this.baseUrl}/manual-transaction`, request);
  }

  GetAccountTransactions(accountId: number): Observable<any[]> {
    return this._http.get<any[]>(`${this.baseUrl}/${accountId}/transactions`);
  }
}