import { isPlatformBrowser } from '@angular/common';
import {  Component, inject, PLATFORM_ID, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthServices } from '../../Shared/Services/Auth/auth-services';

@Component({
  selector: 'app-navbar',
  imports: [RouterLinkActive,RouterLink],
  templateUrl: './navbar.html',
  styleUrl: './navbar.css',
})
export class Navbar {
  private platformId = inject(PLATFORM_ID); 
  private _AuthServices = inject(AuthServices); 
  cashier=signal("")

    ngOnInit(): void {
if (isPlatformBrowser(this.platformId)) {
      this.getManger();
    }  
  }
 
 
  getManger():string{
    this.cashier.set(this._AuthServices.getUserData()['role'])
   return  this.cashier();
  }
  logOut(){
    this._AuthServices.logOut()
  }

}
