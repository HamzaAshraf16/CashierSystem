import {
  Component,
  OnInit,
  signal,
  computed,
  inject,
  DestroyRef,
  PLATFORM_ID,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule, DatePipe, isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { forkJoin, catchError, of, single } from 'rxjs';
import { Account, BusinessInsight, BuyOperation, CustomerCollection, Expense, ExpenseSummary, KpiCard, Product, ProductStat, RecentActivity, SaleOperation, Supplier, SupplierPayment, TopCustomer, TopSupplier } from '../../Shared/Interfaces/dashboard-data';
import { Dashboard } from '../../Shared/Services/dashboard';
import { AuthServices } from '../../Shared/Services/Auth/auth-services';
 
  
@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './home.html',
  styleUrls: ['./home.css'],
})
export class HomeComponent implements OnInit {
  private destroyRef = inject(DestroyRef);
  private _Dashboard=inject(Dashboard)
  private readonly BASE_URL = 'http://localhost:5249/api';
  readonly today = new Date();
  readonly companyName = 'نظام إدارة المخازن والمبيعات';
  readonly Math = Math;
  private _AuthServices=inject(AuthServices)
  accounts = signal<Account[]>([]);
  buyOperations = signal<BuyOperation[]>([]);
  collections = signal<CustomerCollection[]>([]);
  expenses = signal<Expense[]>([]);
  expenseSummary = signal<ExpenseSummary | null>(null);
  products = signal<Product[]>([]);
  saleOperations = signal<SaleOperation[]>([]);
  suppliers = signal<Supplier[]>([]);
  supplierPayments = signal<SupplierPayment[]>([]);
 
  isLoading = signal<boolean>(true);
  loadingProgress = signal<number>(0);
 
  // ── KPI Computed Signals ──────────────────────────
 
  totalSales = computed(() => {
    const summary = this.expenseSummary();
    return summary?.yearlyTotalSales ?? 0;
  });
 
  totalPurchases = computed(() => {
    return this.buyOperations()
      .filter((b) => !b.isReturned)
      .reduce((sum, b) => sum + b.netTotal, 0);
  });
 
  grossProfit = computed(() => {
    const summary = this.expenseSummary();
    return summary?.yearlyGrossProfit ?? 0;
  });
 
  netProfit = computed(() => {
    const summary = this.expenseSummary();
    return summary?.yearlyNetProfit ?? 0;
  });
 
  totalExpenses = computed(() => {
    const summary = this.expenseSummary();
    return summary?.yearlyTotalExpenses ?? 0;
  });
 
  totalCustomers = computed(() => {
    const customerSet = new Set(
      this.saleOperations()
        .filter((s) => s.customerName)
        .map((s) => s.customerName)
    );
    return customerSet.size;
  });
 
  totalSuppliers = computed(() => this.suppliers().length);
 
  totalProducts = computed(() => this.products().length);
 
  outstandingCustomerDebt = computed(() => {
    return this.saleOperations()
      .filter((s) => !s.isReturned && s.remainingAmount > 0)
      .reduce((sum, s) => sum + s.remainingAmount, 0);
  });
 
  outstandingSupplierDebt = computed(() => {
    return this.suppliers().reduce((sum, s) => sum + s.totalOwed, 0);
  });
 
  totalCashInAccounts = computed(() => {
    return this.accounts()
      .filter((a) => a.isActive)
      .reduce((sum, a) => sum + a.currentBalance, 0);
  });
 
  profitPct = computed<number>(() => {
    const s = this.totalSales();
    if (s <= 0) return 0;
    return Math.max(0, Math.round((this.grossProfit() / s) * 100));
  });
 
  expensePct = computed<number>(() => {
    const s = this.totalSales();
    if (s <= 0) return 0;
    return Math.max(0, Math.round((this.totalExpenses() / s) * 100));
  });
 
 
  kpiCards = computed<KpiCard[]>(() => [
    {
      title: 'إجمالي المبيعات',
      value: this.formatCurrency(this.totalSales()),
      subtitle: 'السنة الحالية 2026',
      trend: 14.5,
      trendLabel: 'مقارنة بالشهر الماضي',
      icon: 'bi-graph-up-arrow',
      colorClass: 'primary',
      gradient: 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
    },
    {
      title: 'إجمالي المشتريات',
      value: this.formatCurrency(this.totalPurchases()),
      subtitle: 'جميع الفواتير النشطة',
      trend: -3.2,
      trendLabel: 'مقارنة بالشهر الماضي',
      icon: 'bi-cart-check',
      colorClass: 'warning',
      gradient: 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)',
    }, 
    {
      title: 'صافي الربح',
      value: this.formatCurrency(this.netProfit()),
      subtitle: 'بعد خصم المصروفات',
      trend: this.netProfit() > 0 ? 12.1 : -12.1,
      trendLabel: 'الربح الصافي',
      icon: 'bi-trophy',
      colorClass: this.netProfit() > 0 ? 'success' : 'danger',
      gradient:
        this.netProfit() > 0
          ? 'linear-gradient(135deg, #3B82F6 0%, #2563EB 100%)'
          : 'linear-gradient(135deg, #EF4444 0%, #DC2626 100%)',
    },
   
    {
      title: 'ديون العملاء',
      value: this.formatCurrency(this.outstandingCustomerDebt()),
      subtitle: 'مستحقات غير محصّلة',
      trend: this.outstandingCustomerDebt() > 5000 ? -5 : 0,
      trendLabel: 'يحتاج متابعة',
      icon: 'bi-exclamation-triangle',
      colorClass: this.outstandingCustomerDebt() > 0 ? 'danger' : 'success',
      gradient:
        this.outstandingCustomerDebt() > 0
          ? 'linear-gradient(135deg, #EF4444 0%, #DC2626 100%)'
          : 'linear-gradient(135deg, #22C55E 0%, #16A34A 100%)',
    },
    {
      title: 'ديون الموردين',
      value: this.formatCurrency(this.outstandingSupplierDebt()),
      subtitle: 'مستحقات غير مسددة',
      trend: this.outstandingSupplierDebt() > 0 ? -2 : 0,
      trendLabel: 'يحتاج سداد',
      icon: 'bi-credit-card',
      colorClass: this.outstandingSupplierDebt() > 0 ? 'warning' : 'success',
      gradient:
        this.outstandingSupplierDebt() > 0
          ? 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)'
          : 'linear-gradient(135deg, #22C55E 0%, #16A34A 100%)',
    },
  ]);
 
  // ── Monthly Chart Data ────────────────────────────
 
  activeMonths = computed(() => {
    return (
      this.expenseSummary()?.monthlyDetails.filter(
        (m) => m.totalSales > 0 || m.totalCost > 0 || m.totalExpenses > 0
      ) ?? []
    );
  });
 
  monthlyChartData = computed(() => {
    const months = this.expenseSummary()?.monthlyDetails ?? [];
    return months.filter(
      (m) => m.totalSales > 0 || m.totalCost > 0 || m.totalExpenses > 0
    );
  });
 
  // ── Top Products ──────────────────────────────────
 
  productStats = computed<ProductStat[]>(() => {
    const productMap = new Map<number, ProductStat>();
    this.products().forEach((p) => {
      productMap.set(p.id, {
        name: p.name,
        group: p.group,
        salesCount: 0,
        totalRevenue: 0,
        returnCount: 0,
        purchasePrice: p.purchasePricePerMainUnit,
        wholesalePrice: p.wholesalePricePerMainUnit,
        mainUnitNum: p.mainUnitNum,
      });
    });
 
    this.saleOperations().forEach((sale) => {
      if (!sale.isReturned) {
        sale.items.forEach((item) => {
          if (productMap.has(item.productId)) {
            const stat = productMap.get(item.productId)!;
            stat.salesCount += item.quantity;
            stat.totalRevenue += item.totalPrice;
          }
        });
      }
    });
 
    this.saleOperations().forEach((sale) => {
      if (sale.isReturned) {
        sale.items.forEach((item) => {
          if (productMap.has(item.productId)) {
            const stat = productMap.get(item.productId)!;
            stat.returnCount += item.returnedQuantity || item.quantity;
          }
        });
      }
    });
 
    return Array.from(productMap.values()).sort(
      (a, b) => b.totalRevenue - a.totalRevenue
    );
  });
 
  // ── Top Customers ─────────────────────────────────
 
  topCustomers = computed<TopCustomer[]>(() => {
    const customerMap = new Map<
      string,
      { totalPurchases: number; outstanding: number; invoiceCount: number }
    >();
 
    this.saleOperations()
      .filter((s) => s.customerName && !s.isReturned)
      .forEach((sale) => {
        const name = sale.customerName!;
        if (!customerMap.has(name)) {
          customerMap.set(name, {
            totalPurchases: 0,
            outstanding: 0,
            invoiceCount: 0,
          });
        }
        const c = customerMap.get(name)!;
        c.totalPurchases += sale.netTotal;
        c.outstanding += sale.remainingAmount;
        c.invoiceCount++;
      });
 
    return Array.from(customerMap.entries())
      .map(([name, data]) => ({ name, ...data }))
      .sort((a, b) => b.totalPurchases - a.totalPurchases)
      .slice(0, 5);
  });
 
  // ── Top Suppliers ─────────────────────────────────
 
  topSuppliers = computed<TopSupplier[]>(() => {
    const supplierMap = new Map<
      string,
      { totalPurchased: number; outstanding: number; invoiceCount: number }
    >();
 
    this.buyOperations()
      .filter((b) => !b.isReturned)
      .forEach((buy) => {
        const name = buy.supplierName;
        if (!supplierMap.has(name)) {
          supplierMap.set(name, {
            totalPurchased: 0,
            outstanding: 0,
            invoiceCount: 0,
          });
        }
        const s = supplierMap.get(name)!;
        s.totalPurchased += buy.netTotal;
        s.outstanding += buy.remainingAmount;
        s.invoiceCount++;
      });
 
    return Array.from(supplierMap.entries())
      .map(([name, data]) => ({ name, ...data }))
      .sort((a, b) => b.totalPurchased - a.totalPurchased)
      .slice(0, 5);
  });
 
  // ── Business Insights ─────────────────────────────
 
  businessInsights = computed<BusinessInsight[]>(() => {
    const insights: BusinessInsight[] = [];
 
    // Supplier debt warning
    if (this.outstandingSupplierDebt() > 2000) {
      insights.push({
        type: 'danger',
        title: 'تحذير: ديون موردين مرتفعة',
        message: `يوجد ${this.formatCurrency(this.outstandingSupplierDebt())} مستحقة لموردين، يُنصح بالسداد العاجل لتجنب التأثير على علاقات التوريد.`,
        icon: 'bi-exclamation-octagon',
        priority: 1,
      });
    }
 
    // Customer debt warning
    if (this.outstandingCustomerDebt() > 3000) {
      insights.push({
        type: 'warning',
        title: 'تنبيه: ديون عملاء معلقة',
        message: `${this.formatCurrency(this.outstandingCustomerDebt())} مستحقة من العملاء. يُنصح بمتابعة التحصيل لتحسين التدفق النقدي.`,
        icon: 'bi-cash-stack',
        priority: 2,
      });
    }
 
    // Positive net profit
    if (this.netProfit() > 0) {
      insights.push({
        type: 'success',
        title: 'أداء مالي ممتاز',
        message: `صافي الربح لهذا العام ${this.formatCurrency(this.netProfit())} — الأعمال تسير بشكل مربح ومستدام.`,
        icon: 'bi-graph-up-arrow',
        priority: 3,
      });
    } else if (this.netProfit() < 0) {
      insights.push({
        type: 'danger',
        title: 'تحذير: خسارة صافية',
        message: `الأعمال تعاني خسارة صافية قدرها ${this.formatCurrency(Math.abs(this.netProfit()))}. يُنصح بمراجعة المصروفات وتحسين هامش الربح.`,
        icon: 'bi-arrow-down-circle',
        priority: 1,
      });
    }

     if (this.totalCashInAccounts() < 5000) {
      insights.push({
        type: 'warning',
        title: 'تنبيه: رصيد نقدي منخفض',
        message: `إجمالي الأرصدة في الحسابات ${this.formatCurrency(this.totalCashInAccounts())} — يُنصح بمتابعة السيولة.`,
        icon: 'bi-wallet2',
        priority: 2,
      });
    }

     const returnedBuys = this.buyOperations().filter((b) => b.isReturned);
    if (returnedBuys.length > 0) {
      insights.push({
        type: 'info',
        title: 'مرتجعات مشتريات',
        message: `يوجد ${returnedBuys.length} فواتير شراء مرتجعة. تأكد من تسوية الحسابات مع الموردين.`,
        icon: 'bi-arrow-counterclockwise',
        priority: 4,
      });
    }
 
    const returnedSales = this.saleOperations().filter((s) => s.isReturned);
    if (returnedSales.length > 0) {
      insights.push({
        type: 'warning',
        title: 'مرتجعات مبيعات',
        message: `يوجد ${returnedSales.length} فواتير مبيعات مرتجعة. راجع أسباب الإرجاع لتحسين جودة المنتجات.`,
        icon: 'bi-arrow-return-left',
        priority: 3,
      });
    }
 
    if (this.totalProducts() >= 3) {
      insights.push({
        type: 'info',
        title: 'تنوع جيد في المنتجات',
        message: `يوجد ${this.totalProducts()} منتجات مختلفة في المخزون موزعة على عدة فئات.`,
        icon: 'bi-boxes',
        priority: 5,
      });
    }
 
    return insights.sort((a, b) => a.priority - b.priority).slice(0, 6);
  });
 
 
  recentActivities = computed<RecentActivity[]>(() => {
    const activities: RecentActivity[] = [];
 
    this.saleOperations()
      .filter((s) => !s.isReturned)
      .slice(0, 4)
      .forEach((sale) => {
        activities.push({
          id: sale.id,
          type: 'sale',
          title: `فاتورة بيع #${sale.id}`,
          subtitle: sale.customerName || 'عميل نقدي',
          amount: sale.netTotal,
          date: sale.invoiceDate,
          status:
            sale.paymentMode === 'Cash'
              ? 'completed'
              : sale.remainingAmount > 0
              ? 'partial'
              : 'completed',
          icon: 'bi-receipt',
        });
      });
 
    // Recent purchases (top 3)
    this.buyOperations()
      .filter((b) => !b.isReturned)
      .slice(0, 3)
      .forEach((buy) => {
        activities.push({
          id: buy.id,
          type: 'purchase',
          title: `فاتورة شراء #${buy.id}`,
          subtitle: buy.supplierName,
          amount: buy.netTotal,
          date: buy.invoiceDate,
          status:
            buy.paymentMode === 'Cash'
              ? 'completed'
              : buy.remainingAmount > 0
              ? 'partial'
              : 'completed',
          icon: 'bi-bag-check',
        });
      });
 
    // Recent collections (top 3)
    this.collections()
      .slice(0, 3)
      .forEach((col) => {
        activities.push({
          id: col.id,
          type: 'collection',
          title: `تحصيل من ${col.customerName}`,
          subtitle: col.accountName,
          amount: col.amount,
          date: col.collectionDate,
          status: 'completed',
          icon: 'bi-cash',
        });
      });
 
    // Recent supplier payments (top 3)
    this.supplierPayments()
      .slice(0, 3)
      .forEach((pay) => {
        activities.push({
          id: pay.id,
          type: 'payment',
          title: `دفع لـ ${pay.supplierName}`,
          subtitle: pay.accountName,
          amount: pay.amount,
          date: pay.paymentDate,
          status: 'completed',
          icon: 'bi-send-check',
        });
      });
 
    return activities
      .sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
      )
      .slice(0, 12);
  });
 
 
  accountBreakdown = computed(() => {
    const total = this.totalCashInAccounts();
    return this.accounts()
      .filter((a) => a.isActive && a.currentBalance > 0)
      .map((a) => ({
        ...a,
        percentage: total > 0 ? (a.currentBalance / total) * 100 : 0,
      }));
  });
 
  ngOnInit(): void {
    this.loadAllData();
if (isPlatformBrowser(this.platformId)) {
      this.getManger();
    }  
  }
 
 
  private platformId = inject(PLATFORM_ID); 
  cashier=signal("")
  getManger():string{
    this.cashier.set(this._AuthServices.getUserData()['role'])
   return  this.cashier();
  }
  loadAllData(): void {
    this.isLoading.set(true);
    const year = new Date().getFullYear();

    forkJoin({
      accounts: this._Dashboard.getAccounts().pipe(catchError(() => of([]))),
      buyOperations: this._Dashboard.getBuyOperations().pipe(catchError(() => of([]))),
      collections: this._Dashboard.getCollections().pipe(catchError(() => of([]))),
      expenses: this._Dashboard.getExpenses().pipe(catchError(() => of([]))),
expenseSummary: this._Dashboard.getExpenseSummary(year).pipe(catchError(() => of(null))),
      products: this._Dashboard.getProducts().pipe(catchError(() => of([]))),
      saleOperations: this._Dashboard.getSaleOperations().pipe(catchError(() => of([]))),
      suppliers: this._Dashboard.getSuppliers().pipe(catchError(() => of([]))),
      supplierPayments: this._Dashboard.getSupplierPayments().pipe(catchError(() => of([]))),
    })
    .pipe(takeUntilDestroyed(this.destroyRef))
    .subscribe({
      next: (data) => {
        this.accounts.set(data.accounts);
        this.buyOperations.set(data.buyOperations);
        this.collections.set(data.collections);
        this.expenses.set(data.expenses)
        this.expenseSummary.set(data.expenseSummary);
        this.products.set(data.products);
        this.saleOperations.set(data.saleOperations);
        this.suppliers.set(data.suppliers);
        this.supplierPayments.set(data.supplierPayments);
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
      }
    });
  }
  // ── Utility Helpers ───────────────────────────────
 
  formatCurrency(value: number): string {
    if (value >= 1_000_000) {
      return (value / 1_000_000).toFixed(1) + ' م';
    }
    if (value >= 1_000) {
      return (value / 1_000).toFixed(1) + ' ألف';
    }
    return value.toFixed(2);
  }
 
  formatFullCurrency(value: number): string {
    return new Intl.NumberFormat('ar-EG', {
      style: 'currency',
      currency: 'EGP',
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(value);
  }
 
  getActivityIcon(type: string): string {
    const icons: Record<string, string> = {
      sale: 'bi-receipt',
      purchase: 'bi-bag-check',
      collection: 'bi-cash',
      payment: 'bi-send-check',
    };
    return icons[type] || 'bi-circle';
  }
 
  getActivityColor(type: string): string {
    const colors: Record<string, string> = {
      sale: '#10B981',
      purchase: '#F59E0B',
      collection: '#3B82F6',
      payment: '#8B5CF6',
    };
    return colors[type] || '#A1A1AA';
  }
 
  getStatusLabel(status: string): string {
    const labels: Record<string, string> = {
      completed: 'مكتملة',
      pending: 'معلقة',
      partial: 'جزئية',
    };
    return labels[status] || status;
  }
 
  getInsightColor(type: string): string {
    const colors: Record<string, string> = {
      success: '#22C55E',
      warning: '#F59E0B',
      danger: '#EF4444',
      info: '#3B82F6',
    };
    return colors[type] || '#A1A1AA';
  }
 
  getInsightBg(type: string): string {
    const colors: Record<string, string> = {
      success: 'rgba(34,197,94,0.08)',
      warning: 'rgba(245,158,11,0.08)',
      danger: 'rgba(239,68,68,0.08)',
      info: 'rgba(59,130,246,0.08)',
    };
    return colors[type] || 'rgba(161,161,170,0.08)';
  }
 
  getMaxMonthlyValue(): number {
    const months = this.monthlyChartData();
    if (months.length === 0) return 1;
    return Math.max(...months.map((m) => Math.max(m.totalSales, m.totalCost)));
  }
 
  getBarHeight(value: number): number {
    const max = this.getMaxMonthlyValue();
    return max > 0 ? (value / max) * 100 : 0;
  }
 
  getProfitBarColor(value: number): string {
    return value >= 0 ? '#10B981' : '#EF4444';
  }
 
  getProductBarWidth(revenue: number): number {
    const stats = this.productStats();
    if (stats.length === 0) return 0;
    const max = Math.max(...stats.map((p) => p.totalRevenue));
    return max > 0 ? (revenue / max) * 100 : 0;
  }
 
  getCustomerBarWidth(amount: number): number {
    const customers = this.topCustomers();
    if (customers.length === 0) return 0;
    const max = Math.max(...customers.map((c) => c.totalPurchases));
    return max > 0 ? (amount / max) * 100 : 0;
  }
 
  getSupplierBarWidth(amount: number): number {
    const suppliers = this.topSuppliers();
    if (suppliers.length === 0) return 0;
    const max = Math.max(...suppliers.map((s) => s.totalPurchased));
    return max > 0 ? (amount / max) * 100 : 0;
  }
 
  getAccountBarWidth(balance: number): number {
    const total = this.totalCashInAccounts();
    return total > 0 ? (balance / total) * 100 : 0;
  }
 
  getAccountTypeIcon(type: string): string {
    const icons: Record<string, string> = {
      Cash: 'bi-safe',
      Bank: 'bi-bank',
      Wallet: 'bi-phone',
    };
    return icons[type] || 'bi-credit-card';
  }
 
  getAccountTypeLabel(type: string): string {
    const labels: Record<string, string> = {
      Cash: 'نقدي',
      Bank: 'بنكي',
      Wallet: 'محفظة',
    };
    return labels[type] || type;
  }
 
  getProductGroupColor(group: string): string {
    const colors: Record<string, string> = {
      زجاجيات: '#3B82F6',
      بلاستك: '#10B981',
      جرانيت: '#8B5CF6',
      معدن: '#F59E0B',
    };
    return colors[group] || '#6366F1';
  }
 
  trackById(index: number, item: { id?: number }): number {
    return item.id ?? index;
  }
 
  trackByIndex(index: number): number {
    return index;
  }
}