import { Router } from '@angular/router';
import { Component, inject, signal } from '@angular/core';
import { AuthServices } from '../../Shared/Services/Auth/auth-services';
import { ILogin } from '../../Shared/Interfaces/iauth';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-login',
  imports: [FormsModule],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login {
  private _AuthServices=inject(AuthServices)
    private _Router=inject(Router)

  loginData=signal<ILogin>({
  username: "",
  password:"string"
  })
  errorMessage = signal<string | null>(null);
  onLoginSubmit(formData: ILogin){
    this.errorMessage.set(null);
    this.loginData.set(formData);
    this._AuthServices.loginDashboard(this.loginData()).subscribe({
      next: (response) => {
          if (response && response.token) {
          localStorage.setItem('eToken', response.token);
          this._AuthServices.saveUserData();
        }
        this._Router.navigate(['/saleoperation']);
      },
      error: (err) => {      
      let customError = 'اسم المستخدم أو كلمة المرور غير صحيحة، يرجى المحاولة مرة أخرى.';
      console.log(err.error.error);
      if(err.error.error=="اسم المستخدم أو كلمة المرور غير صحيحة."){
        this.errorMessage.set("اسم المستخدم أو كلمة المرور غير صحيحة.")
      }else{
       this.errorMessage.set("الرجاء المحاولة في وقت لاحق");
      }
      }
    });
  }

  }
