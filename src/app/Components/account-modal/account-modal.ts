import { Component, effect, inject, input, model, output, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import Swal from 'sweetalert2';
import { AccountServices } from '../../Shared/Services/Accounts/account-services';

@Component({
  selector: 'app-account-modal',
  imports: [ReactiveFormsModule],
  templateUrl: './account-modal.html',
  styleUrl: './account-modal.css',
})
export class AccountModal {
  private fb = inject(NonNullableFormBuilder);
  private _accountServices = inject(AccountServices);

  isOpen = model<boolean>(false);
  isEditMode = input<boolean>(false);
  accountData = input<any>(null);
  save = output<any>(); 
  isLoading = signal<boolean>(false);

  accountForm = this.fb.group({
    id: [0],
    name: ['', [Validators.required]],
    type: ['Cash', [Validators.required]],
    currentBalance: [0, [Validators.required]],
    accountNumber: [''],
    isActive: [true]
  });

  constructor() {
    effect(() => {
      if (this.isOpen()) {
        const data = this.accountData();        
        if (this.isEditMode() && data) {
          this.accountForm.patchValue({
            id: data.id,
            name: data.name,
            type: data.type,
            currentBalance: data.currentBalance,
            accountNumber: (data.accountNumber === 'null' || !data.accountNumber) ? '' : data.accountNumber,
            isActive: data.isActive
          });
        } else {
          this.accountForm.reset({
            id: 0,
            name: '',
            type: 'Cash',
            currentBalance: 0,
            accountNumber: '',
            isActive: true
          });
        }
      }
    });
  }

  closeModal() {
    this.isOpen.set(false);
  }

  onSubmit() {
    if (this.accountForm.invalid || this.isLoading()) {
      this.accountForm.markAllAsTouched();
      return;
    }

    this.isLoading.set(true);
    const rawValue = this.accountForm.getRawValue();

    const payload = {
      ...rawValue,
      accountNumber: rawValue.accountNumber.trim() === '' ? null : rawValue.accountNumber.trim()
    };

    if (this.isEditMode()) {
      this._accountServices.UpdateAccount(payload.id, payload).subscribe({
        next: (response) => {
          this.isLoading.set(false);
          this.save.emit(response || payload);
          this.closeModal();
       Swal.fire({ 
          title: 'تم تحديث الحساب بنجاح!',
          icon: 'success',
          showCloseButton: true,
          confirmButtonColor: '#3b82f6',
          confirmButtonText: 'موافق',
          background: '#1a1a2e',
          color: '#fff' 
        });
        },
        error: (err) => {
          this.isLoading.set(false);
         Swal.fire({
          icon: 'error',
          title: 'خطأ',
          text: 'فشل تحديث بيانات الحساب المالي، يرجى المحاولة لاحقاً',
          showCloseButton: true,
          confirmButtonColor: '#ef4444',
          confirmButtonText: 'إغلاق',
          background: '#1a1a2e',
          color: '#ffffff',
        });

        }
      });
    } else {
      const { id, ...createPayload } = payload;
      this._accountServices.CreateAccount(createPayload).subscribe({
        next: (response) => {
          this.isLoading.set(false);
          this.save.emit(response);
          this.closeModal();
        Swal.fire({
          title: 'تم إنشاء الحساب بنجاح!',
          icon: 'success',
          showConfirmButton: true,
          confirmButtonColor: '#3b82f6',
          confirmButtonText: 'موافق',
          background: '#1a1a2e',
          color: '#fff' 
        });
        },
        error: (err) => {
          this.isLoading.set(false);
              Swal.fire({
          icon: 'error',
          title: 'خطأ',
          text: 'فشل إضافة الحساب المالي الجديد، يرجى المحاولة لاحقاً',
          showConfirmButton: true,
          confirmButtonColor: '#ef4444',
          confirmButtonText: 'إغلاق',
          background: '#1a1a2e',
          color: '#ffffff',
        });
        }
      });
    }
  }
}
