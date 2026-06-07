import { Router } from '@angular/router';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { inject, Injectable, PLATFORM_ID, signal } from '@angular/core';
import { jwtDecode } from 'jwt-decode'
import { Observable } from 'rxjs';
import { AdminChange, ILogin, IRegister, IupdateInfo } from '../../Interfaces/iauth';
import { ICashier } from '../../../Components/employee/employee';
import { isPlatformBrowser } from '@angular/common';

@Injectable({
  providedIn: 'root',
})

export class AuthServices {
  private baseUrl=`http://localhost:5249/api/Authentication`
  private _http = inject(HttpClient);
  private _router=inject(Router)
  private platformId = inject(PLATFORM_ID);
   userDataToken = signal<any>(null);
   email = signal<string>('');
   role = signal<string>('');
 
   saveUserData(): void {
    if (isPlatformBrowser(this.platformId)) {
     const encodeToken = localStorage.getItem('eToken');
     if (encodeToken) {
         const decodeToken = jwtDecode(encodeToken);
         this.userDataToken.set(decodeToken); 
     }
    }
   }
   getUserData(): any {
    this.saveUserData();
    return this.userDataToken(); 
   }
  register(userData: IRegister): Observable<any> {
    return this._http.post(`${this.baseUrl}/register`, userData);
  }
  loginDashboard(manager: ILogin): Observable<any> {
    return this._http.post(`${this.baseUrl}/login`, manager);
  }
  AdminchangePassword(id:number,data: AdminChange): Observable<any> {
     return this._http.post(`${this.baseUrl}/AdminForceChangePassword/${id}`, data );
  }
  updateInfo(id:number,data: IupdateInfo): Observable<any> {
     return this._http.put(`${this.baseUrl}/updateCashierInfo/${id}`,  data );
  }
  GetCashiear():Observable<any[]>{
    return this._http.get<any[]>(this.baseUrl);
  }
  DeleteCashiear(id:number):Observable<any>{
  return this._http.delete(`${this.baseUrl}/deleteCashier/${id}`);
  }
 
  logOut(): void {
   this.userDataToken.set(null);
    this.email.set('');
    this.role.set('');
     localStorage.removeItem('eToken');
     this._router.navigate(['/login']);
  }

}




