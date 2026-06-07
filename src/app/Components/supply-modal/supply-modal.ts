import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { SupplyServices } from '../../Shared/Services/Supply/supply-services';
import { AccountServices } from '../../Shared/Services/Accounts/account-services';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-supply-modal',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './supply-modal.html',
  styleUrl: './supply-modal.css',
})
export class SupplyModal {
  private fb = inject(NonNullableFormBuilder);
  private _SupplyServices = inject(SupplyServices);
  private _AccountServices = inject(AccountServices);

  isCreateModalOpen = input<boolean>(false);
  isPaymentModalOpen = input<boolean>(false);
  isEditMode = input<boolean>(false); 
  selectedSupplierId = input<number>(0);
  selectedSupplierName = input<string>('');
  
  supplierData = input<any>(null); 

  closeCreateModal = output<void>();
  closePaymentModal = output<void>();
  onOperationSuccess = output<string>();

  pendingInvoices = signal<any[]>([]);
  resaccounts = signal<any[]>([]); 
  isLoadingInvoices = signal<boolean>(false);

  createSupplierForm = this.fb.group({
    name: ['', [Validators.required]],
    phoneNumber: [''],
    address: [''],
    taxNumber: [''],
    isActive: [true] 
  });

  paymentForm = this.fb.group({
    amount: [0, [Validators.required, Validators.min(1)]],
    accountId: ['', [Validators.required]],
    buyOperationId: [null as number | null],
    notes: ['']
  });

  constructor() {
    effect(() => {
      if (this.isCreateModalOpen()) {
        if (this.isEditMode() && this.supplierData()) {
          const supplier = this.supplierData();
          this.createSupplierForm.reset({
            name: supplier.name || '',
            phoneNumber: supplier.phoneNumber || '',
            address: supplier.address || '',
            taxNumber: supplier.taxNumber || '',
            isActive: supplier.isActive ?? true
          });
        } else {
          this.createSupplierForm.reset({
            name: '',
            phoneNumber: '',
            address: '',
            taxNumber: '',
            isActive: true
          });
        }
      }
    });

    effect(() => {
      if (this.isPaymentModalOpen() && this.selectedSupplierId() > 0) {
        this.fetchPendingInvoices(this.selectedSupplierId());
        this.fetchActiveAccounts();
        this.paymentForm.reset({
          amount: 0,
          accountId: '',
          buyOperationId: null,
          notes: ''
        });
      }
    });
  }

  fetchPendingInvoices(supplierId: number) {
    this.isLoadingInvoices.set(true);
    this._SupplyServices.GetpendingInvoices(supplierId).subscribe({
      next: (res) => {
        this.pendingInvoices.set(res);
        this.isLoadingInvoices.set(false);
      },
      error: () => this.isLoadingInvoices.set(false)
    });
  }

  fetchActiveAccounts() {
    this._AccountServices.GetAccount().subscribe(res => this.resaccounts.set(res));
  }

  accounts = computed(() => this.resaccounts().filter(a => a.isActive === true));

  onInvoiceChange(event: any) {
    const invoiceId = event.target.value === 'null' || event.target.value === '' ? null : Number(event.target.value);
    if (invoiceId) {
      const selectedInv = this.pendingInvoices().find(i => i.id === invoiceId);
      if (selectedInv) {
        const amountToPay = selectedInv.remaining !== undefined ? selectedInv.remaining : selectedInv.remainingAmount;
        this.paymentForm.patchValue({ amount: amountToPay });
      }
    }
  }

  onCreateSubmit() {
    if (this.createSupplierForm.invalid) return;
    
    Swal.fire({
      title: this.isEditMode() ? 'جاري تحديث بيانات المورد...' : 'جاري الحفظ المالي المباشر...',
      allowOutsideClick: false,
      target: document.querySelector('.custom-modal') as HTMLElement || 'body',
      didOpen: () => { Swal.showLoading(); }
    });

    const rawData = this.createSupplierForm.getRawValue();

    if (this.isEditMode()) {
      const updatePayload = {
        id: this.selectedSupplierId(), 
        name: rawData.name,
        phoneNumber: rawData.phoneNumber,
        address: rawData.address,
        taxNumber: rawData.taxNumber,
        isActive: rawData.isActive
      };

      this._SupplyServices.updateSupply(updatePayload.id, updatePayload).subscribe({
        next: (res) => {
          Swal.close();
          if (res && res.success === false) {
            const errMsg = res.errors && res.errors.length > 0 ? res.errors[0] : 'تعذر تعديل بيانات المورد.';
            this.showErrorAlert(errMsg);
            return;
          }

          Swal.fire({
            title: 'تم التعديل بنجاح!',
            text: 'تمت تحديث بيانات المورد وحفظ التغييرات في النظام.',
            icon: 'success',
            timer: 1800,
            showConfirmButton: false,
            target: 'body'
          });

          this.onOperationSuccess.emit('تم تعديل بيانات المورد بنجاح');
          this.closeCreateModal.emit();
        },
        error: (err) => this.handleHttpError(err)
      });

    } else {
      const createPayload = {
        name: rawData.name,
        phoneNumber: rawData.phoneNumber,
        address: rawData.address,
        taxNumber: rawData.taxNumber
      };

      this._SupplyServices.createSupply(createPayload).subscribe({
        next: () => {
          Swal.close();
          Swal.fire({
            title: 'تم تسجيل المورد!',
            text: 'تمت إضافة بيانات المورد بنجاح إلى قاعدة البيانات.',
            icon: 'success',
            timer: 1800,
            showConfirmButton: false,
            target: 'body'
          });

          this.onOperationSuccess.emit('تم إنشاء المورد كمعلومات بنجاح');
          this.createSupplierForm.reset();
          this.closeCreateModal.emit(); 
        },
        error: (err) => this.handleHttpError(err)
      });
    }
  }

  private showErrorAlert(message: string) {
    Swal.fire({
      title: 'تعذر حفظ البيانات',
      text: message,
      icon: 'error',
      confirmButtonText: 'إغلاق',
      confirmButtonColor: '#ff0000',
      target: document.querySelector('.custom-modal') as HTMLElement || 'body',
      width: '400px'
    });
  }

  private handleHttpError(err: any) {
    Swal.close();
    const errorList = err?.error?.errors || [err?.error?.message] || ['حدث خطأ أثناء معالجة الطلب بالسيرفر'];
    const messageToShow = Array.isArray(errorList) ? errorList[0] : errorList;
    this.showErrorAlert(messageToShow);
  }

  onPaymentSubmit() {
    if (this.paymentForm.invalid) return;

    const formValues = this.paymentForm.getRawValue();
    const paidAmount = formValues.amount;
    const selectedAccId = Number(formValues.accountId);
    const selectedAccountName = this.accounts().find(a => a.id === selectedAccId || a.accountsId === selectedAccId)?.name || 'الخزينة المحددة';

    const payload = {
      supplierId: this.selectedSupplierId(),
      accountId: selectedAccId,
      amount: paidAmount,
      buyOperationId: formValues.buyOperationId ? Number(formValues.buyOperationId) : null,
      notes: formValues.notes
    };

    Swal.fire({
      title: 'تأكيد صرف دفعة المورد؟',
      text: `هل أنت متأكد من خصم مبلغ ${paidAmount} ج.م من حساب "${selectedAccountName}" لصالح المورد: ${this.selectedSupplierName()}؟`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#28a745',
      cancelButtonColor: '#dc3545',
      confirmButtonText: 'نعم، إتمام الصرف المالي',
      cancelButtonText: 'إلغاء وتراجع',
      reverseButtons: true,
      target: document.querySelector('.custom-modal') as HTMLElement || 'body',
      width: '400px'
    }).then((result) => {
      if (result.isConfirmed) {

        Swal.fire({
          title: 'جاري معالجة صرف التوريد...',
          allowOutsideClick: false,
          target: document.querySelector('.custom-modal') as HTMLElement || 'body',
          didOpen: () => { Swal.showLoading(); }
        });

        this._SupplyServices.PaybuyOperation(payload).subscribe({
          next: () => {
            Swal.close();
            Swal.fire({
              title: 'تم تسجيل الدفعة بنجاح!',
              text: `تم خصم قيمة السداد بنجاح من حساب: ${selectedAccountName}`,
              icon: 'success',
              timer: 1000,
              showConfirmButton: false,
              target: 'body', 
              width: '400px',
              didClose: () => {
                document.body.classList.remove('modal-open', 'swal2-shown', 'swal2-height-auto');
                document.documentElement.classList.remove('swal2-shown', 'swal2-height-auto');
                const backdrops = document.querySelectorAll('.modal-backdrop, .swal2-container');
                backdrops.forEach(el => el.remove());
                
                document.body.style.overflow = '';
                document.body.style.paddingRight = '';

                this.onOperationSuccess.emit('تم تسجيل الدفعة وتحديث الحسابات بنجاح');
                this.closePaymentModal.emit();
              }
            });

          },
          error: (err) => {
            Swal.close();
            const errMsg = err?.error?.message || 'عذراً، فشل النظام في معالجة عملية السداد النقدي.';
            Swal.fire({
              title: 'رفضت حركة الدفع المالي',
              text: errMsg,
              icon: 'error',
              confirmButtonText: 'مراجعة الحساب والبيانات',
              confirmButtonColor: '#0d6efd',
              target: document.querySelector('.custom-modal') as HTMLElement || 'body',
              width: '400px'
            });
          }
        });
      }
    });
  }
}