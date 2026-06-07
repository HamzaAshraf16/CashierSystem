import { CurrencyPipe, DatePipe, isPlatformBrowser } from '@angular/common';
import { Component, computed, inject, OnInit, PLATFORM_ID, signal } from '@angular/core';
import { FinancialSummaryResponse, Iexpenses } from '../../Shared/Interfaces/iexpenses';
import { ExpenceService } from '../../Shared/Services/Expenses/expence-service';
import Swal from 'sweetalert2';
import { IAccount } from '../../Shared/Interfaces/iaccount';
import { AccountServices } from '../../Shared/Services/Accounts/account-services';
import { ExpenseModal } from '../expense-modal/expense-modal';
import { AuthServices } from '../../Shared/Services/Auth/auth-services';

@Component({
  selector: 'app-expenes',
  imports: [DatePipe,CurrencyPipe,ExpenseModal],
  templateUrl: './expenes.html',
  styleUrl: './expenes.css',
})
export class Expenes implements OnInit {
  private _ExpenceService = inject(ExpenceService);
  financialSummaryData = signal<FinancialSummaryResponse | null>(null);
    private platformId = inject(PLATFORM_ID); 
  private _AuthServices = inject(AuthServices); 

  expenseList = signal<Iexpenses[]>([]); 
  filterType = signal<'monthly' | 'yearly'>('monthly'); 
  selectedMonth = signal<number>(new Date().getMonth() + 1); 
  selectedYear = signal<number>(new Date().getFullYear());
  selectedCategory = signal<string>('all');
  searchQuery = signal<string>('');



  ngOnInit(): void {
    this.loadData();
    this.getAccount();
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
    const year = this.selectedYear();
    this._ExpenceService.getExpense().subscribe({
      next: (response) => {
        this.expenseList.set(response);
      },
      error: (err) => {
        console.error('حدث خطأ أثناء جلب المصروفات:', err);
      }
    });
    this._ExpenceService.getFinancialSummary(year).subscribe({
      next: (response) => {
        this.financialSummaryData.set(response);
      },
      error: (err) => console.error('حدث خطأ أثناء جلب ملخص الأداء المالي:', err)
    });
  }
 DeleteExpense(id: number): void {
  Swal.fire({
    title: 'هل أنت متأكد؟',
    text: 'سيتم حذف المصروف نهائياً من النظام',
    icon: 'warning',
    showCancelButton: true,
    confirmButtonText: 'نعم، احذف',
    cancelButtonText: 'إلغاء',
    confirmButtonColor: '#dc2626',
    cancelButtonColor: '#6b7280',
    background: '#1a1a2e',
    color: '#ffffff'
  }).then((result) => {
    if (result.isConfirmed) {

      this._ExpenceService.DeleteExpense(id).subscribe({
        next: () => {
          Swal.fire({
            icon: 'success',
            title: 'تم الحذف بنجاح',
            text: 'تم حذف المصروف من النظام',
            timer: 1500,
            showConfirmButton: false,
            background: '#1a1a2e',
            color: '#ffffff'
          });
          this.loadData();
        },
        error: () => {
          Swal.fire({
            title: 'فشل الحذف',
            text: 'حدث خطأ أثناء حذف المصروف',
            icon: 'error',
            confirmButtonText: 'إغلاق',
            background: '#1a1a2e',
            color: '#ffffff',
            confirmButtonColor: '#dc2626'
          });

        }
      });

    }

  });

}
 filteredExpenses = computed(() => {
    const expenses = this.expenseList();
    const month = this.selectedMonth();
    const year = this.selectedYear();
    const category = this.selectedCategory();
    const query = this.searchQuery().trim().toLowerCase();

    return expenses.filter(expense => {
      const expDate = new Date(expense.date);
      const matchMonth = expDate.getMonth() + 1 === month;
      const matchYear = expDate.getFullYear() === year;
      const matchCategory = category === 'all' || expense.type === category;
      
      const matchSearch = !query || 
        expense.name?.toLowerCase().includes(query) ||
        expense.type?.toLowerCase().includes(query) ||
        expense.accountName?.toLowerCase().includes(query) ||
        expense.notes?.toLowerCase().includes(query);

      return matchMonth && matchYear && matchCategory && matchSearch;
    });
  });



  yearlySummary = computed(() => {
    const data = this.financialSummaryData();
    const rawExpenses = this.expenseList();
    
    if (!data) return [];

    return data.monthlyDetails.map(detail => {
      const count = rawExpenses.filter(e => {
        const d = new Date(e.date);
        return d.getMonth() + 1 === detail.month && d.getFullYear() === data.year;
      }).length;

      return {
        monthIndex: detail.month,
        monthName: detail.monthName,
        totalExpenses: detail.totalExpenses, // يقرأ الـ 450 ج.م مباشرة من الباكيند
        netProfit: detail.netProfit,         // يقرأ الـ 2850 ج.م الحقيقية مباشرة
        operationsCount: count > 0 ? count : (detail.totalExpenses > 0 ? 1 : 0) // حماية لعرض العمليات
      };
    });
  });
totalExpensesSum = computed(() => {
    if (this.filterType() === 'monthly') {
      return this.filteredExpenses().reduce((sum, e) => sum + e.amount, 0);
    }
    return this.financialSummaryData()?.yearlyTotalExpenses ?? 0;
  });
 netProfitSum = computed(() => {
    if (this.filterType() === 'monthly') {
      const currentMonthNum = this.selectedMonth();
      const monthDetail = this.financialSummaryData()?.monthlyDetails.find(m => m.month === currentMonthNum);
      return monthDetail ? monthDetail.netProfit : 0;
    }
    return this.financialSummaryData()?.yearlyNetProfit ?? 0; // يقرأ الـ 2850 ج.م الإجمالية للسنة
  });

operationsCount = computed(() => {
    if (this.filterType() === 'monthly') {
      return this.filteredExpenses().length;
    }
    return this.expenseList().filter(e => new Date(e.date).getFullYear() === this.selectedYear()).length;
  });

  setFilterType(type: 'monthly' | 'yearly') {
    this.filterType.set(type);
  }

  onMonthChange(event: Event) {
    this.selectedMonth.set(Number((event.target as HTMLSelectElement).value));
  }

  onYearChange(event: Event) {
    this.selectedYear.set(Number((event.target as HTMLSelectElement).value));
    this.loadData(); // إعادة جلب البيانات فوراً من السيرفر للسنة الجديدة
  }
  onSearch(event: Event) {
    this.searchQuery.set((event.target as HTMLInputElement).value);
  }


exportToExcel(): void {
  let headers: string[] = [];
  let rows: any[] = [];
  let fileName = '';

  // 1️⃣ التحقق من وجود بيانات أولاً بناءً على نوع الفلتر الحالي
  if (this.filterType() === 'monthly') {
    const currentData = this.filteredExpenses();
    
    if (!currentData || currentData.length === 0) {
      this.showNoDataAlert();
      return;
    }

    fileName = `مصروفات_${this.selectedMonth()}_${this.selectedYear()}.csv`;
    
    headers = [
      'اسم المصروف',
      'النوع',
      'المبلغ',
      'الحساب المالي',
      'التاريخ',
      'الملاحظات'
    ];

    currentData.forEach(expense => {
      const dateText = expense.date
        ? new Date(expense.date).toISOString().split('T')[0]
        : '-';

      rows.push([
        expense.name || '',
        expense.type || '',
        expense.amount ?? 0,
        expense.accountName || 'الخزينة الرئيسية',
        dateText,
        expense.notes || 'لا توجد ملاحظات'
      ]);
    });

  } else {
    const currentData = this.yearlySummary();
    
    if (!currentData || currentData.length === 0) {
      this.showNoDataAlert();
      return;
    }

    fileName = `الأداء_المالي_${this.selectedYear()}.csv`;
    
    headers = [
      'الشهر',
      'إجمالي المصروفات',
      'عدد العمليات',
      'صافي الربح'
    ];

    currentData.forEach(row => {
      rows.push([
        row.monthName || '',
        row.totalExpenses ?? 0,
        row.operationsCount ?? 0,
        row.netProfit ?? 0
      ]);
    });
  }

  // 2️⃣ تحويل البيانات إلى CSV Content باستخدام الفاصلة المنقوطة (;) والـ Escape المظبوط
  const csvContent = [headers, ...rows]
    .map(e => e.map((value: any) => `"${String(value).replace(/"/g, '""').replace(/\r?\n/g, ' ')}"`).join(";"))
    .join("\r\n");

  // 3️⃣ إضافة الـ BOM بالتكنيك الناجح لحل مشكلة الطلاسم واللغة العربية
  const BOM = new Uint8Array([0xEF, 0xBB, 0xBF]);
  const blob = new Blob([BOM, csvContent], { type: 'text/csv;charset=utf-8;' });

  // 4️⃣ تنزيل الملف برمجياً
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);

  link.setAttribute('href', url);
  link.setAttribute('download', fileName);
  link.style.visibility = 'hidden';

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

private showNoDataAlert(): void {
  Swal.fire({
    title: 'لا توجد بيانات متاحة للتصدير حالياً!',
    text: 'فشلت العملية',
    icon: 'error',
    confirmButtonText: 'إغلاق',
    background: '#1a1a2e',
    color: '#ffffff',
    confirmButtonColor: '#ff0000'
  });
}
//modal 
private _accountServics=inject(AccountServices)
isEditModalOpen = signal<boolean>(false);
isEditMode = signal<boolean>(false); 
selectedExpenseToEdit = signal<any>(null);
accountsList = signal<IAccount[]>([]);

getAccount():void{
this._accountServics.GetAccount().subscribe({
  next:(response)=>{
    this.accountsList.set(response)
  }
})
}
  openAddModal(): void {
    this.isEditMode.set(false);        
    this.selectedExpenseToEdit.set(null); 
    this.isEditModalOpen.set(true);      
  }

  openEditModal(expense: any): void {
    this.isEditMode.set(true);             
    this.selectedExpenseToEdit.set(expense); 
    this.isEditModalOpen.set(true);          
  }
  handleExpenseSaved(){
    this.loadData();
  }
}
