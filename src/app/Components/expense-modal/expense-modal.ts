import { Component, effect, inject, input, model, output, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import Swal from 'sweetalert2';
import { ExpenceService } from '../../Shared/Services/Expenses/expence-service';
import { IAccount } from '../../Shared/Interfaces/iaccount';
import { Iexpenses, IexpensesCreate } from '../../Shared/Interfaces/iexpenses';

@Component({
  selector: 'app-expense-modal',
  imports: [ReactiveFormsModule],
  templateUrl: './expense-modal.html',
  styleUrl: './expense-modal.css',
})
export class ExpenseModal {
  private fb = inject(NonNullableFormBuilder);
  private _expenseServices = inject(ExpenceService);

  isOpen = model<boolean>(false);
  isEditMode = input<boolean>(false);
  expenseData = input<any>(null);
  accountsList = input<IAccount[]>([]); 
  save = output<any>();
  isLoading = signal<boolean>(false);

  expenseForm = this.fb.group({
    id: [0],
    name: ['', [Validators.required]],
    type: ['', [Validators.required]], 
    amount: [0, [Validators.required, Validators.min(1)]],
    accountId: [0, [Validators.required, Validators.min(1)]], 
    date: ['', [Validators.required]],
    notes: ['']
  });

  private formValueSignal = signal(this.expenseForm.getRawValue());

  constructor() {
    this.expenseForm.valueChanges.subscribe(() => {
      this.formValueSignal.set(this.expenseForm.getRawValue());
    });

    effect(() => {
      if (!this.isOpen()) return;

      const data = this.expenseData();

      if (this.isEditMode() && data) {
        this.expenseForm.patchValue({
          id: data.id || 0,
          name: data.name || '',
          type: data.type || '',
          amount: data.amount || 0,
          accountId: data.accountId || 0,
          date: data.date ? new Date(data.date).toISOString().split('T')[0] : '',
          notes: data.notes || '',
        });
      } else {
        this.expenseForm.reset({
          id: 0,
          name: '',
          type: '',
          amount: 0,
          accountId: 0,
          date: new Date().toISOString().split('T')[0],
          notes: '',
        });
      }

      this.formValueSignal.set(this.expenseForm.getRawValue());
    });
  }

  closeModal() {
    this.isOpen.set(false);
  }

  onSubmit() {
    if (this.expenseForm.invalid) {
      this.expenseForm.markAllAsTouched();
      return;
    }

    this.isLoading.set(true);
    const raw = this.expenseForm.getRawValue();

    if (this.isEditMode()) {
      const finalExpensePayload: Iexpenses = {
        id: raw.id,
        name: raw.name,
        type: raw.type,
        amount: raw.amount,
        accountName: '', // يمكنكِ تركه فارغاً أو تمرير اسم الحساب إن كانت قاعدة البيانات تحتاجه، ولكن الأساس هو الـ ID
        date: raw.date,
        notes: raw.notes,
        accountId: Number(raw.accountId) // التأكد من تحويل القيمة لرقم
      };

      this._expenseServices.updateExpense(finalExpensePayload.id, finalExpensePayload).subscribe({
        next: (response) => {
          this.isLoading.set(false);
          this.save.emit(response || finalExpensePayload);
          
          Swal.fire({
            icon: 'success',
            title: 'تم الحفظ',
            text: 'تم تحديث بيانات المصروف المالي بنجاح',
            timer: 1500,
            showConfirmButton: false,
            background: '#1a1a2e',
            color: '#ffffff',
          });
          
          this.closeModal();
        },
        error: (err) => {
          this.isLoading.set(false);
          Swal.fire({
            icon: 'error',
            title: 'خطأ',
            text: 'فشل تحديث بيانات المصروف، يرجى المحاولة لاحقاً',
            background: '#1a1a2e',
            color: '#ffffff',
          });
        },
      });
    } else {
      const postPayload : IexpensesCreate = {
        name: raw.name,
        type: raw.type,
        amount: raw.amount,
        date: raw.date,
        notes: raw.notes,
        accountId: Number(raw.accountId) 
      };
      console.log(postPayload);
      
      this._expenseServices.CreateExpense(postPayload).subscribe({
        next: (response) => {
          this.isLoading.set(false);
          this.save.emit(response);

          Swal.fire({
            icon: 'success',
            title: 'تم التسجيل',
            text: 'تم إضافة المصروف الجديد بنجاح',
            timer: 1500,
            showConfirmButton: false,
            background: '#1a1a2e',
            color: '#ffffff',
          });

          this.closeModal();
        },
        error: (err) => {
          this.isLoading.set(false);
          Swal.fire({
            icon: 'error',
            title: 'خطأ',
            text: err.error.errors[0],
            background: '#1a1a2e',
            color: '#ffffff',
          });
        },
      });
    }
  }
}