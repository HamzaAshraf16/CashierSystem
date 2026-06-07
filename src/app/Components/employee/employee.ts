import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators, AbstractControl } from '@angular/forms';
import { AuthServices } from '../../Shared/Services/Auth/auth-services';
import { AdminChange, IRegister } from '../../Shared/Interfaces/iauth';

export interface ICashier {
  chashierId: number;
  username:string;
  name: string;
  phoneNumber: string;
  address: string;
  isActive:boolean
}

@Component({
  selector: 'app-employee',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './employee.html',
  styleUrls: ['./employee.css']
})
export class Employee implements OnInit {
  private fb = inject(FormBuilder);
  private _AuthServices=inject(AuthServices)
  cashiers = signal<ICashier[]>([]);

  searchQuery = signal<string>('');

  filteredCashiers = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    if (!query) return this.cashiers();
    return this.cashiers().filter(c => 
      c.name.toLowerCase().includes(query) || 
      c.phoneNumber.includes(query) || 
      c.username.toLowerCase().includes(query)
    );
  });

  selectedCashier = signal<ICashier | null>(null);
  activeModal = signal<'edit' | 'password' | 'create' | 'delete' | null>(null);
  isLoading = signal<boolean>(false);
  toast = signal<{ message: string; type: 'success' | 'error' } | null>(null);
  editForm!: FormGroup;
  passwordForm!: FormGroup;
  createForm!: FormGroup; 
  ngOnInit(): void {
    this.initForms();
    this.loadData()
  }

  loadData():void{
    this._AuthServices.GetCashiear().subscribe({
      next:(response)=>{
        this.cashiers.set(response)
        console.log(this.cashiers());
        
      },
      error:(err)=>{
        this.showToast('حدث خطأ أثناء تحميل بيانات الموظفين', 'error');
      }
    })
  }

  private initForms(): void {
    this.editForm = this.fb.group({
      name: ['', [Validators.required, Validators.minLength(3)]],
      phoneNumber: ['', [Validators.required, Validators.pattern(/^(?:\+20|0)?1[0125]\d{8}$/)]],
      address: ['', [Validators.required, Validators.minLength(5)]],
      isActive: [true]
    });

    this.passwordForm = this.fb.group({
      newPassword: ['', [Validators.required, Validators.minLength(6)]],
      confirmPassword: ['', [Validators.required]]
    }, { validators: this.passwordMatchValidator('newPassword', 'confirmPassword') });
    this.createForm = this.fb.group({
      name: ['', [Validators.required, Validators.minLength(3)]],
      username: ['', [Validators.required, Validators.minLength(3)]],
      password: ['', [Validators.required, Validators.minLength(6)]],
      confirmPassword: ['', [Validators.required]],
      age: [null, [Validators.required, Validators.min(18), Validators.max(100)]],
      phoneNumber: ['', [Validators.required, Validators.pattern(/^(?:\+20|0)?1[0125]\d{8}$/)]],
      address: ['', [Validators.required, Validators.minLength(5)]],
      role: ['', [Validators.required]]
    }, { validators: this.passwordMatchValidator('password', 'confirmPassword') });
  }

  private passwordMatchValidator(passwordKey: string, confirmPasswordKey: string) {
  return (control: AbstractControl): { [key: string]: boolean } | null => {
    const password = control.get(passwordKey);
    const confirm = control.get(confirmPasswordKey);

    if (password && confirm && password.value !== confirm.value) {
      confirm.setErrors({ mismatch: true });
      return { mismatch: true };
    }
        if (confirm && confirm.hasError('mismatch') && password?.value === confirm.value) {
      const remainingErrors = { ...confirm.errors };
      delete remainingErrors['mismatch'];
      confirm.setErrors(Object.keys(remainingErrors).length ? remainingErrors : null);
    }

    return null;
  };
}

  onSearch(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.searchQuery.set(target.value);
  }

  openEditModal(cashier: ICashier): void {
    this.selectedCashier.set(cashier);
    this.editForm.patchValue(cashier);
    this.activeModal.set('edit');
  }

  openPasswordModal(cashier: ICashier): void {
    this.selectedCashier.set(cashier);
    this.passwordForm.reset();
    this.activeModal.set('password');
  }
  openCreateModal(): void {
    this.createForm.reset({ role: '', age: null });
    this.activeModal.set('create');
  }

   openDeleteModal(cashier: ICashier): void {
    this.selectedCashier.set(cashier);
     this.activeModal.set('delete');
  }
closeModal(): void {
    this.activeModal.set(null);
    this.selectedCashier.set(null);
  }

submitEdit(): void {
  if (this.editForm.invalid) return;

  const cashierId = this.selectedCashier()?.chashierId;
  if (!cashierId) return; 

  this.isLoading.set(true);
  const updatedData = this.editForm.value;
  this._AuthServices.updateInfo(cashierId, updatedData).subscribe({
    next: (response) => {
      this.showToast('تم حفظ التعديلات على ملف الموظف بنجاح', 'success');
      this.closeModal();
      this.loadData()
    },
    error: (error) => {
      this.showToast('حدث خطأ أثناء حفظ التعديلات، يرجى المحاولة مرة أخرى', 'error');
    },
   
  });
}

submitPassword(): void {
  if (this.passwordForm.invalid) return;

  const cashier = this.selectedCashier();
  if (!cashier?.chashierId) return;

  this.isLoading.set(true);

  const passwordData: AdminChange = {
    userName: cashier.username, 
    newPassword: this.passwordForm.value.newPassword 
  };

  this._AuthServices.AdminchangePassword(cashier.chashierId, passwordData).subscribe({
    next: (response) => {
      this.showToast('تمت إعادة تعيين كلمة المرور بنجاح وتأمين الحساب', 'success');
      this.closeModal();
      this.passwordForm.reset(); 
      this.loadData();
    },
    error: (error) => {
      console.error('حدث خطأ أثناء تغيير كلمة المرور:', error);
      this.showToast('حدث خطأ أثناء تغيير كلمة المرور، يرجى المحاولة مرة أخرى', 'error');
    }
  });
}
submitCreate(): void {
  if (this.createForm.invalid) return;
  this.isLoading.set(true);

  const formValue = this.createForm.value;

  const registerData: IRegister = {
    name: formValue.name,
    username: formValue.username,
    password: formValue.password,
    confirmPassword: formValue.confirmPassword || formValue.password, 
    age: Number(formValue.age) || 0, 
    phoneNumber: formValue.phoneNumber,
    address: formValue.address,
    role: 'Cashier' 
  };

  this._AuthServices.register(registerData).subscribe({
    next: (response) => {
      this.showToast('تم إدراج الموظف الجديد بنجاح في قاعدة البيانات وتفعيل الحساب', 'success');
      this.closeModal();
      this.createForm.reset(); 
      this.loadData()
    },
    error: (error) => {
      console.error('حدث خطأ أثناء إضافة الموظف:', error);
      this.showToast('حدث خطأ أثناء تسجيل الموظف الجديد، يرجى المحاولة مرة أخرى', 'error');
    },
    complete: () => {
      // إيقاف مؤشر التحميل في كل الأحوال
      this.isLoading.set(false);
    }
  });
}


confirmDelete(): void {
  const cashier = this.selectedCashier();
  if (!cashier?.chashierId) return; 

  this.isLoading.set(true);

  this._AuthServices.DeleteCashiear(cashier.chashierId).subscribe({
    next: (response) => {
      this.showToast(`تم حذف حساب ${cashier.name} بنجاح.`, 'success');
      this.closeModal();
      this.loadData();
    },
    error: (error) => {
      console.log(error);
      
      this.showToast('حدث خطأ أثناء محاولة حذف الكاشير، يرجى المحاولة مرة أخرى', 'error');
    }
  });
}


private showToast(message: string, type: 'success' | 'error'): void {
    this.toast.set({ message, type });
    setTimeout(() => this.toast.set(null), 3500);
}
}