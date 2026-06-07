import { CurrencyPipe, DatePipe, isPlatformBrowser } from '@angular/common';
import { Component, computed, inject, OnInit, PLATFORM_ID, signal } from '@angular/core';
import { IAccount, ManualTransactionRequest } from '../../Shared/Interfaces/iaccount';
import { AccountServices} from '../../Shared/Services/Accounts/account-services';
import { FormsModule } from '@angular/forms';
import { NgxPaginationModule } from 'ngx-pagination';
import Swal from 'sweetalert2';
import { AccountModal } from '../account-modal/account-modal';
import { AuthServices } from '../../Shared/Services/Auth/auth-services';

@Component({
  selector: 'app-account',
  imports: [DatePipe, CurrencyPipe, FormsModule, NgxPaginationModule, AccountModal],
  templateUrl: './account.html',
  styleUrl: './account.css',
})
export class Account implements OnInit {
  private _AccountServices = inject(AccountServices);
    private platformId = inject(PLATFORM_ID); 
  private _AuthServices = inject(AuthServices); 

  currentPage: number = 1;
  AccountList = signal<IAccount[]>([]);
  searchQuery = signal<string>('');
  selectedStatus = signal<string>('');
  selectedtypes = signal<string>('');

  // ── Computed Signals ────────────────────────────────────────────────
  totalMoney = computed(() => { return this.AccountList().filter(a => a.isActive == true).reduce((acc, a) => acc + (a.currentBalance || 0), 0) })
  totalMonyCash = computed(() => { return this.AccountList().filter(a => a.isActive == true && a.type == 'Cash').reduce((acc, a) => acc + (a.currentBalance || 0), 0) })
  totalMonyWallet = computed(() => { return this.AccountList().filter(a => a.isActive == true && a.type == 'Wallet').reduce((acc, a) => acc + (a.currentBalance || 0), 0) })
  totalMonyBank = computed(() => { return this.AccountList().filter(a => a.isActive == true && a.type == 'Bank').reduce((acc, a) => acc + (a.currentBalance || 0), 0) })
  totalAccountActive = computed(() => { return this.AccountList().filter(a => a.isActive == true).length })
  totalAccountnotActive = computed(() => { return this.AccountList().filter(a => a.isActive != true).length })
  
  availablePercentage = computed(() => {
    const total = this.AccountList().length;
    if (total === 0) return 0;
    return Math.round((this.totalAccountActive() / total) * 100);
  });

  types = computed(() => {
    const units = this.AccountList()
      .map(p => p.type)
      .filter(name => name != null && name.trim() !== '');
    return [...new Set(units)];
  });

  filteredAccount = computed(() => {
    let list = this.AccountList();

    const search = this.searchQuery().trim().toLowerCase();
    if (search) {
      list = list.filter(p =>
        (p.name && p.name.toLowerCase().includes(search)) ||
        (p.accountNumber == search)
      );
    }
    const statusFilter = this.selectedStatus();
    if (statusFilter) {
      list = list.filter(p => {
        if (statusFilter === 'active') return p.isActive == true;
        if (statusFilter === 'notactive') return p.isActive == false;
        return true;
      });
    }

    const selectedtypes = this.selectedtypes();
    if (selectedtypes) {
      list = list.filter(p => p.type == selectedtypes);
    }

    return list;
  });

  // ── Core Modal Signals (Create & Edit) ─────────────────────────────
  isModalOpen = signal<boolean>(false);
  isEditMode = signal<boolean>(false);
  selectedAccount = signal<any>(null);

  // ── ➕ New Features Modals Properties & Signals ─────────────────────
  isTxModalOpen: boolean = false;
  txDirection: 'Deposit' | 'Withdrawal' = 'Deposit';
  txAmount: number | null = null;
  txNotes: string = '';
  selectedAccountForTx: IAccount | null = null;

  isStatementModalOpen= signal<boolean>(false);
  selectedAccountForStatement: IAccount | null = null;
  accountTransactions: any[] = [];

  // ── Lifecycle & Data Loading ────────────────────────────────────────
  ngOnInit(): void {
    this.loadData();
    if (isPlatformBrowser(this.platformId)) {
      this.getManger();
    }
  }

 
 
  cashier=signal("")
  getManger():string{
    this.cashier.set(this._AuthServices.getUserData()['role'])
   return  this.cashier();
  }

  loadData(): void {
    this._AccountServices.GetAccount().subscribe({
      next: (response) => {
        this.AccountList.set(response);
      },
      error: () => {
        this.showToast('حدث خطأ أثناء تحميل الحسابات المادية', 'error');
      }
    });
  }

  loadAccounts(): void {
    this.loadData();
    this.showToast('تم تحديث قائمة الأرصدة بنجاح', 'success');
  }

  openAccountModal(account: any = null): void {
    if (account) {
      this.isEditMode.set(true);
      this.selectedAccount.set(account);
    } else {
      this.isEditMode.set(false);
      this.selectedAccount.set(null);
    }
    this.isModalOpen.set(true);
  }

  onAccountSaved(updatedData: any) {
    this.loadData();
  }

  openTransactionModal(account: IAccount, direction: 'Deposit' | 'Withdrawal'): void {
    this.selectedAccountForTx = account;
    this.txDirection = direction;
    this.txAmount = null;
    this.txNotes = '';
    this.isTxModalOpen = true;
  }

 submitManualTransaction(): void {
    if (!this.selectedAccountForTx || !this.selectedAccountForTx.id) return;
    if (!this.txAmount || this.txAmount <= 0) {
      this.showSwalAlert('تنبيه مدخلات', 'يرجى إدخال مبلغ صحيح أكبر من الصفر لإتمام المعاملة الدفترية', 'warning');
      return;
    }
    if (this.txDirection === 'Withdrawal' && this.selectedAccountForTx.currentBalance < this.txAmount) {
      this.showSwalAlert('عذراً، رصيد غير كافٍ', `الرصيد الحالي في (${this.selectedAccountForTx.name}) هو ${this.selectedAccountForTx.currentBalance} ج.م، ولا يغطي قيمة السحب المطلوبة.`, 'error');
      return;
    }

    const request: ManualTransactionRequest = {
      accountId: this.selectedAccountForTx.id,
      amount: this.txAmount,
      direction: this.txDirection,
      notes: this.txNotes.trim() || undefined
    };

    this._AccountServices.RecordManualTransaction(request).subscribe({
      next: (res) => {
        if (res.success) {
          this.isTxModalOpen = false;
          this.loadData();
          this.showSwalAlert('نجحت العملية', res.message || 'تم تسجيل الحركة المحاسبية وتحديث الخزينة بنجاح', 'success');
        } else {
          this.showSwalAlert('فشلت العملية', res.errors?.[0] || 'لم يتم قبول السند المالي', 'error');
        }
      },
      error: (err) => {
        const errorMsg = err.error?.errors?.[0] || 'حدث خطأ غير متوقع بالخادم أثناء معالجة القيد المالي';
        this.showSwalAlert('خطأ بالسيرفر', errorMsg, 'error');
      }
    });
}

  openStatementModal(account: IAccount): void {
    if (!account || !account.id) return;
    this.selectedAccountForStatement = account;
    this.accountTransactions = [];

    this._AccountServices.GetAccountTransactions(account.id).subscribe({
      next: (res) => {
        this.accountTransactions = res;
        this.isStatementModalOpen.set(true);
      },
      error: () => {
        this.showSwalAlert('خطأ اتصال', 'فشل السيرفر في جلب كشف الحساب التفصيلي، يرجى المحاولة لاحقاً', 'error');
      }
    });
  }

  // ── Helper Notification Functions ──────────────────────────────────
  private showToast(message: string, icon: 'success' | 'error'): void {
    const Toast = Swal.mixin({
      toast: true,
      position: 'top-end',
      showConfirmButton: false,
      timer: 3000,
      timerProgressBar: true,
      background: '#1a1a2e',
      color: '#ffffff',
    });
    Toast.fire({ icon: icon, title: message });
  }

  private showSwalAlert(title: string, text: string, icon: 'success' | 'error' | 'warning'): void {
    Swal.fire({
      title: title,
      text: text,
      icon: icon,
      confirmButtonText: 'حسناً',
      background: '#1a1a2e',
      color: '#ffffff',
      confirmButtonColor: icon === 'success' ? '#28a745' : icon === 'error' ? '#dc3545' : '#ffc107'
    });
  }

  // ── Export Report Feature ──────────────────────────────────────────
  exportToExcel(): void {
    const currentData = this.filteredAccount();

    if (!currentData || currentData.length === 0) {
      this.showSwalAlert('لا توجد بيانات متاحة للتصدير حالياً!', 'فشلت العملية', 'error');
      return;
    }

    const headers = [
      'اسم الحساب',
      'نوع الحساب',
      'الرصيد الحالي',
      'رقم الحساب',
      'الحالة',
      'تاريخ الإنشاء'
    ];

    const rows: any[] = [];

    currentData.forEach(account => {
      let accountTypeText = 'حساب بنكي';
      if (account.type === 'Wallet') accountTypeText = 'محفظة';
      else if (account.type === 'Cash') accountTypeText = 'خزينة نقدية';

      const statusText = account.isActive ? 'نشط' : 'غير نشط';
      const accountNumberText = (account.accountNumber === 'null' || !account.accountNumber) ? 'غير محدد' : account.accountNumber;

      rows.push([
        account.name,
        accountTypeText,
        account.currentBalance,
        accountNumberText,
        statusText,
        account.createdAt ? new Date(account.createdAt).toLocaleDateString('zh-CN') : '-'
      ]);
    });

    const csvContent = [headers, ...rows]
      .map(e => e.map((value: any) => `"${String(value).replace(/"/g, '""')}"`).join(";"))
      .join("\r\n");

    const BOM = new Uint8Array([0xEF, 0xBB, 0xBF]);
    const blob = new Blob([BOM, csvContent], { type: 'text/csv;charset=utf-8;' });

    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    const formattedDate = new Date().toISOString().split('T')[0];

    link.setAttribute('href', url);
    link.setAttribute('download', `تقرير_الحسابات_المالية_${formattedDate}.csv`);
    link.style.visibility = 'hidden';

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
}