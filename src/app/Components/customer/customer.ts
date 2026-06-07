import { CommonModule, CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { CreateCreditCollection, CreateCustomer, CreditCollection, Icustomer, UpdateCustomer } from '../../Shared/Interfaces/icustomer';
import { CustomerServices } from '../../Shared/Services/Customer/customer-services';
import { AccountServices } from '../../Shared/Services/Accounts/account-services';
import { IAccount } from '../../Shared/Interfaces/iaccount';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-customer',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, CurrencyPipe, DatePipe,FormsModule],
  templateUrl: './customer.html',
  styleUrl: './customer.css',
})
export class Customer implements OnInit {
  private fb = inject(FormBuilder);
  private _CustomerServices = inject(CustomerServices);
  private _AccountServices = inject(AccountServices);
  isModalOpen = signal<boolean>(false);
  isEditMode = signal<boolean>(false);  
  customerForm = signal<any>({
    id:0,
    name: '',
    phoneNumber: '',
    address: '',
    isActive: true
  });
  customers = signal<Icustomer[]>([]);
  account = signal<IAccount[]>([]);
  collections = signal<CreditCollection[]>([]);

  customerInvoices = signal<any[]>([]);

  activeTab = signal<'customers' | 'history'>('customers');

  customerSearchQuery = signal<string>('');
  customerFilterDebt = signal<'all' | 'active' | 'inactive' | 'withDebt' | 'noDebt'>('all');

  historySearchQuery = signal<string>('');
  historyAccountFilter = signal<string>('all');
  historyStartDate = signal<string>('');
  historyEndDate = signal<string>('');

  isStatementModalOpen = signal<boolean>(false);
  isCollectionModalOpen = signal<boolean>(false);

  selectedCustomer = signal<Icustomer | null>(null);

  collectionForm!: FormGroup;

  stats = computed(() => {
    const list = this.customers();
    const collList = this.collections();
    const todayStr = new Date().toISOString().slice(0, 10);
    const thisMonthStr = new Date().toISOString().slice(0, 7);

    const totalOutstanding = list.reduce((acc, c) => acc + c.totalDebt, 0);
    const totalCollectedToday = collList
      .filter(c => c.collectionDate && c.collectionDate.startsWith(todayStr))
      .reduce((acc, c) => acc + c.amount, 0);
    const totalCollectedThisMonth = collList
      .filter(c => c.collectionDate && c.collectionDate.startsWith(thisMonthStr))
      .reduce((acc, c) => acc + c.amount, 0);

    return {
      totalCustomers: list.length,
      activeCustomers: list.filter(c => c.isActive).length,
      totalOutstanding,
      totalCollectedToday,
      totalCollectedThisMonth
    };
  });

  // Filtered Lists Computeds
  filteredCustomers = computed(() => {
    const query = this.customerSearchQuery().trim().toLowerCase();
    const filter = this.customerFilterDebt();
    let result = this.customers();

    if (query) {
      result = result.filter(c => 
        c.name.toLowerCase().includes(query) ||
        c.phoneNumber.includes(query) ||
        c.address.toLowerCase().includes(query)
      );
    }

    switch(filter) {
      case 'active': result = result.filter(c => c.isActive); break;
      case 'inactive': result = result.filter(c => !c.isActive); break;
      case 'withDebt': result = result.filter(c => c.totalDebt > 0); break;
      case 'noDebt': result = result.filter(c => c.totalDebt === 0); break;
    }

    return result;
  });

  filteredCollections = computed(() => {
    const query = this.historySearchQuery().trim().toLowerCase();
    const accountFilter = this.historyAccountFilter();
    const start = this.historyStartDate();
    const end = this.historyEndDate();
    let result = this.collections();

    if (query) {
      result = result.filter(c => 
        (c.customerName && c.customerName.toLowerCase().includes(query)) ||
        (c.notes && c.notes.toLowerCase().includes(query)) ||
        (c.saleOperationId && c.saleOperationId.toString() === query)
      );
    }

    if (accountFilter !== 'all') {
      result = result.filter(c => c.accountId === Number(accountFilter));
    }

    if (start) {
      result = result.filter(c => c.collectionDate >= start);
    }

    if (end) {
      result = result.filter(c => c.collectionDate <= `${end}T23:59:59`);
    }

    return [...result].sort((a, b) => new Date(b.collectionDate).getTime() - new Date(a.collectionDate).getTime());
  });

  totalFilteredCollectionsAmount = computed(() => {
    return this.filteredCollections().reduce((sum, item) => sum + item.amount, 0);
  });

  selectedCustomerStatement = computed(() => {
    const cust = this.selectedCustomer();
    if (!cust) return [];
    return this.collections().filter(c => c.customerId === cust.customerId);
  });

  ngOnInit(): void {
    this.initCollectionForm();
    this.loadData();
  }

  loadData(): void {
    this._CustomerServices.getCustomer().subscribe({
      next: (response) => { this.customers.set(response); }
    });
    this._CustomerServices.getCustomerCollection().subscribe({
      next: (response) => { this.collections.set(response); }
    });
    this._AccountServices.GetAccount().subscribe({
      next: (response) => { this.account.set(response); }
    });
  }



  switchTab(tab: 'customers' | 'history'): void {
    this.activeTab.set(tab);
  }

  openStatement(customer: Icustomer): void {
    this.selectedCustomer.set(customer);
    this.isStatementModalOpen.set(true);
  }

  closeStatementModal(): void {
    this.isStatementModalOpen.set(false);
    this.selectedCustomer.set(null);
  }

  openCollection(customer: Icustomer): void {
    if (!customer.isActive) {
      Swal.fire({
        title: 'تنصيب غير مسموح!',
        text: 'لا يمكن تحويل أو إضافة سند مالي لعميل تم تجميد حسابه أو غير نشط.',
        icon: 'warning',
        confirmButtonText: 'حسناً',
        confirmButtonColor: '#ffc107'
      });
      return;
    }

    if (customer.totalDebt <= 0) {
      Swal.fire({
        title: 'رصيد العميل صفر',
        text: 'هذا العميل ليس عليه مديونيات سابقة لتحصيلها حالياً.',
        icon: 'info',
        confirmButtonText: 'حسناً',
        confirmButtonColor: '#0d6efd'
      });
      return;
    }

    this.selectedCustomer.set(customer);
    const defaultAccountId = this.account().length > 0 ? this.account()[0].id : null;

    this.collectionForm.patchValue({
      amount: null, 
      accountId: defaultAccountId,
      saleOperationId: null,
      collectionDate: new Date().toISOString().substring(0, 16),
      notes: ''
    });

    Swal.fire({
      title: 'جاري جلب الفواتير الآجلة...',
      allowOutsideClick: false,
      didOpen: () => {
        Swal.showLoading();
      }
    });

    this._CustomerServices.getPendingInvoices?.(customer.customerId).subscribe({
      next: (invoices) => {
        Swal.close(); // إغلاق مؤشر التحميل فور الاستجابة نجاحاً
        this.customerInvoices.set(invoices);
        
        if (invoices.length === 0) {
          Swal.fire({
            title: 'تنبيه محاسبي',
            text: 'إجمالي المديونية مسجل بالخارج ولكن لم يتم العثور على فواتير مبيعات معلقة في جدول العمليات. يرجى مراجعة الإدارة.',
            icon: 'warning',
            confirmButtonText: 'فهمت ذلك',
            confirmButtonColor: '#fd7e14'
          });
        } else {
          this.isCollectionModalOpen.set(true);
        }
      },
      error: (err) => {
        Swal.close();
        Swal.fire({
          title: 'خطأ في الاتصال!',
          text: 'فشل النظام في جلب تفاصيل الفواتير من السيرفر للعميل الحالي.',
          icon: 'error',
          confirmButtonText: 'إغلاق',
          confirmButtonColor: '#dc3545'
        });
        this.customerInvoices.set([]);
      }
    });

    this.collectionForm.get('saleOperationId')?.valueChanges.subscribe((selectedId) => {
      if (selectedId) {
        const foundInv = this.customerInvoices().find(inv => inv.saleOperationId === Number(selectedId));
        if (foundInv) {
          this.collectionForm.get('amount')?.setValue(foundInv.amount);
          this.collectionForm.get('notes')?.setValue(`تحصيل وتصفية فاتورة مبيعات معلقة رقم #${selectedId} - للعميل: ${customer.name}`);
          
          this.collectionForm.get('amount')?.setValidators([
            Validators.required, 
            Validators.min(0.01), 
            Validators.max(foundInv.amount)
          ]);
          this.collectionForm.get('amount')?.updateValueAndValidity();
        }
      }
    });
  }

  closeCollectionModal(): void {
    this.isCollectionModalOpen.set(false);
    this.selectedCustomer.set(null);
    this.collectionForm.reset();
  }

  onCustomerSearch(event: Event): void {
    this.customerSearchQuery.set((event.target as HTMLInputElement).value);
  }

  onCustomerFilterChange(event: Event): void {
    this.customerFilterDebt.set((event.target as HTMLSelectElement).value as any);
  }

  onHistorySearch(event: Event): void {
    this.historySearchQuery.set((event.target as HTMLInputElement).value);
  }

  onHistoryAccountChange(event: Event): void {
    this.historyAccountFilter.set((event.target as HTMLSelectElement).value);
  }

  onStartDateChange(event: Event): void {
    this.historyStartDate.set((event.target as HTMLInputElement).value);
  }

  onEndDateChange(event: Event): void {
    this.historyEndDate.set((event.target as HTMLInputElement).value);
  }

  submitCollection(printAfterSave: boolean): void {
    if (this.collectionForm.invalid || !this.selectedCustomer()) return;

    const formVal = this.collectionForm.value;
    const currentCustomer = this.selectedCustomer()!;
    
    const selectedInvoiceId = Number(formVal.saleOperationId);
    const paidAmount = Number(formVal.amount);
    const selectedAccId = Number(formVal.accountId);
    const selectedAccountName = this.account().find(a => a.id === selectedAccId)?.name || 'الخزينة المعتمدة';

    // 1️⃣ رسالة تأكيد مالي قبل الخصم والحفظ
    Swal.fire({
      title: 'تأكيد حركة التحصيل؟',
      text: `هل أنت متأكد من استلام مبلغ ${paidAmount} ج.م وإيداعه في "${selectedAccountName}" كـ تسوية للفاتورة رقم #${selectedInvoiceId}؟`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#28a745',
      cancelButtonColor: '#dc3545',
      confirmButtonText: 'نعم، حفظ واستلام الإيداع',
      cancelButtonText: 'تراجع وإلغاء',
      reverseButtons: true
    }).then((result) => {
      if (result.isConfirmed) {

        // إظهار واجهة حظر إرشادية أثناء الرفع لحماية الداتا من الضغطات العشوائية
        Swal.fire({
          title: 'جاري تسجيل الحركة بالسيرفر...',
          allowOutsideClick: false,
          didOpen: () => { Swal.showLoading(); }
        });

        const newCollectionBody: CreateCreditCollection = {
          customerId: currentCustomer.customerId,
          amount: paidAmount,
          accountId: selectedAccId,
          notes: formVal.notes || 'تحصيل يدوي مباشر لفاتورة محددة',
          saleOperationId: selectedInvoiceId
        };

        this._CustomerServices.postCustomerCollection?.(newCollectionBody).subscribe({
          next: (savedCollectionFromDb: any) => {
            Swal.close();

            this.customers.update(list => list.map(c => {
              if (c.customerId === currentCustomer.customerId) {
                return { ...c, totalDebt: parseFloat((c.totalDebt - paidAmount).toFixed(2)) };
              }
              return c;
            }));

            const collectionForPrint: CreditCollection = {
              id: savedCollectionFromDb?.id || savedCollectionFromDb?.creditCollectionId || Math.floor(Math.random() * 1000),
              customerId: currentCustomer.customerId,
              customerName: currentCustomer.name,
              amount: paidAmount,
              accountId: selectedAccId,
              accountName: selectedAccountName,
              collectionDate: formVal.collectionDate || new Date().toISOString(),
              notes: formVal.notes,
              saleOperationId: selectedInvoiceId
            };

            this.collections.update(list => [collectionForPrint, ...list]);

            // 2️⃣ رسالة نجاح ذاتية الاختفاء لحفظ التوريد
            Swal.fire({
              title: 'تم التحصيل المالي!',
              text: `تم حفظ المستند بنجاح وتحديث حساب العميل الكلي وحساب الخزينة تلقائياً.`,
              icon: 'success',
              timer: 2200,
              showConfirmButton: false
            });

            if (printAfterSave) {
              this.triggerPrintSimulation(collectionForPrint, currentCustomer);
            } else {
              this.loadData();
            }

            this.closeCollectionModal();
          },
          error: (err) => {
            Swal.close();
            // 3️⃣ رسالة خطأ صريحة من السيرفر
            Swal.fire({
              title: 'رفضت عملية الحفظ المالي!',
              text: err.error?.message || 'فشل السيرفر في قبول عملية التحصيل النقدي، تأكد من الاتصال ومطابقة الأرقام المتوفرة بالفاتورة.',
              icon: 'error',
              confirmButtonText: 'مراجعة المدخلات مرة أخرى',
              confirmButtonColor: '#3085d6'
            });
          }
        });
      }
    });
  }
  deleteCustomer(customer: any): void {
  Swal.fire({
    title: `هل أنت متأكد من حذف العميل؟`,
    text: `العميل: ${customer.name} - سيقوم النظام بفحص السجلات والمديونيات أولاً.`,
    icon: 'warning',
    showCancelButton: true,
    confirmButtonText: 'نعم، قم بالحذف',
    cancelButtonText: 'إلغاء',
    confirmButtonColor: '#dc3545',
    cancelButtonColor: '#6c757d',
    background: '#ffffff',
    color: '#050505',
    reverseButtons: true
  }).then((result) => {
    if (result.isConfirmed) {
      Swal.showLoading();
      this._CustomerServices.DeleteCustomer(customer.customerId).subscribe({
        next: (res) => {
          Swal.close(); 
          if (res.success) {
              Swal.fire({
              title: 'تمت العملية بنجاح',
              text: res.message || 'تم معالجة حساب العميل بنجاح.',
              icon: 'success',
              confirmButtonText: 'حسناً',
              confirmButtonColor: '#050505'
            });
            this.loadData(); 
          } else {
            const errorMessage = res.errors && res.errors.length > 0 
                                 ? res.errors[0] 
                                 : 'تعذر إتمام عملية الحذف.';
            Swal.fire({
              title: 'تعذر الحذف',
              text: errorMessage, 
              icon: 'error',
              confirmButtonText: 'مفهوم',
              confirmButtonColor: '#050505'
            });
          }
        },
        error: (err) => {
          Swal.close();
          Swal.fire({
            title: 'خطأ في النظام',
            text: 'حدث خطأ أثناء الاتصال بالسيرفر، يرجى المحاولة لاحقاً.',
            icon: 'error',
            confirmButtonText: 'حسناً',
            confirmButtonColor: '#050505'
          });
        }
      });
    }
  });
}
 

openCustomerModal(customer: any = null): void {
    if (customer) {
      this.isEditMode.set(true);
      this.customerForm.set({
        id: customer.customerId,
        name: customer.name || '',
        phoneNumber: customer.phoneNumber || '',
        address: customer.address || '',
        isActive: customer.isActive ?? true
      });
    } else {
      this.isEditMode.set(false);
      this.customerForm.set({
        name: '',
        phoneNumber: '',
        address: '',
        isActive: true
      });
    }
    this.isModalOpen.set(true);
}
closeCustomerModal(): void {
    this.isModalOpen.set(false);
}

submitCustomer(): void {
    const data = this.customerForm();
    if (!data.name.trim() || !data.phoneNumber.trim()) {
      this.showAlert('تنبيه', 'يرجى إكمال الحقول المطلوبة (الاسم ورقم الهاتف)', 'warning');
      return;
    }
    const phoneRegex = /^(\+20|0)?1[0125][0-9]{8}$/;
    if (!phoneRegex.test(data.phoneNumber.trim())) {
      this.showAlert('رقم غير صحيح', 'يرجى إدخال رقم هاتف محمول صحيح مكون من 11 رقم', 'warning');
      return;
    }
    if (this.isEditMode()) {
      const updatePayload: UpdateCustomer = {
        name: data.name,
        phoneNumber: data.phoneNumber,
        address: data.address,
        isActive: data.isActive
      };
      
      this._CustomerServices.UpdateCustomer(data.id, updatePayload).subscribe({
        next: () => this.handleSuccess('تم تعديل بيانات العميل بنجاح'),
        error: () => this.showError()
      });
    } else {
      const createPayload: CreateCustomer = {
        name: data.name,
        phoneNumber: data.phoneNumber,
        address: data.address
      };

      this._CustomerServices.CreateCustomer(createPayload).subscribe({
        next: () => this.handleSuccess('تم إضافة العميل الجديد بنجاح'),
        error: () => this.showError()
      });
    }
}

private handleSuccess(message: string): void {
  this.closeBootstrapModal();
  this.showAlert('تمت العملية', message, 'success');
  this.loadData(); 
}

private showError(): void {
  this.showAlert('خطأ', 'حدثت مشكلة أثناء معالجة البيانات', 'error');
}

  private showAlert(title: string, text: string, icon: 'success' | 'error' | 'warning'): void {
    Swal.fire({
      title: title,
      text: text,
      icon: icon,
      confirmButtonText: 'حسناً',
      background: '#fff',
      color: '#050505',
      confirmButtonColor: '#050505'
    });
  }
  
private closeBootstrapModal(): void {
this.isModalOpen.set(false);
  const backdrop = document.querySelector('.modal-backdrop');
  if (backdrop) {
    backdrop.remove();
  }
  document.body.classList.remove('modal-open');
  document.body.style.overflow = '';
  document.body.style.paddingRight = '';
}
  private initCollectionForm(): void {
    this.collectionForm = this.fb.group({
      amount: [null, [Validators.required, Validators.min(0.01)]],
      accountId: [null, Validators.required], 
      saleOperationId: [null, Validators.required], 
      collectionDate: [new Date().toISOString().substring(0, 16), Validators.required],
      notes: ['']
    });
  }

  private triggerPrintSimulation(collection: CreditCollection, customer: Icustomer): void {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    const cDate = collection.collectionDate ? new Date(collection.collectionDate) : new Date();
    const safeAmount = collection.amount !== undefined && collection.amount !== null ? Number(collection.amount).toFixed(2) : '0.00';
    const safeNotes = collection.notes ? collection.notes : 'لا توجد ملاحظات إضافية';
    const safeInvoiceId = collection.saleOperationId && collection.saleOperationId > 0 ? collection.saleOperationId : 'سداد حساب عام';

    printWindow.document.write(`
      <html>
        <head>
          <title>إيصال سداد نقدي # ${collection.id || ''} وعميل ${customer.name}</title>
          <style>
            body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; direction: rtl; text-align: center; color: #000; padding: 40px; }
            .receipt-box { border: 2px dashed #000; padding: 30px; max-width: 500px; margin: 0 auto; border-radius: 8px; }
            h2 { margin-bottom: 5px; color: #111; font-size: 20px; }
            p { margin: 8px 0; font-size: 15px; }
            .divider { border-top: 1px dashed #000; margin: 15px 0; }
            .total-amount { font-size: 24px; font-weight: bold; margin: 20px 0; background: #eee; padding: 10px; border-radius: 4px; }
          </style>
        </head>
        <body onload="window.print(); window.close();">
          <div class="receipt-box">
            <h2>شركة كريستال للأدوات المنزلية</h2>
            <p>سند تحصيل نقدي رسمي</p>
            <div class="divider"></div>
            <p><strong>رقم الإيصال الإرشادي:</strong> # ${collection.id || ''}</p>
            <p><strong>التاريخ والوقت:</strong> ${cDate.toLocaleString('ar-EG')}</p>
            <p><strong>اسم العميل:</strong> ${customer.name}</p>
            <p><strong>الفاتورة المسددة:</strong> # ${safeInvoiceId}</p>
            <p><strong>قناة السداد المتلقية:</strong> ${collection.accountName || 'الخزينة المعتمدة'}</p>
            <div class="total-amount">${safeAmount} ج.م</div>
            <p><strong>البيان / الملاحظات:</strong> ${safeNotes}</p>
            <div class="divider"></div>
            <p style="font-size: 12px; color: #666;">شكرًا لتعاملكم معنا - نظام كريستال السحابي المتكامل لإدارة المبيعات والحسابات</p>
          </div>
        </body>
      </html>
    `);
    printWindow.document.close();
    this.loadData();
  }
}