export interface Account {
  id: number;
  name: string;
  accountNumber: string | null;
  currentBalance: number;
  type: 'Cash' | 'Bank' | 'Wallet';
  isActive: boolean;
  createdAt: string;
}
 
export interface BuyOperationItem {
  id: number;
  productId: number;
  productName: string;
  quantity: number;
  quantityInSubUnits: number;
  originalUnitPrice: number;
  discountPercentage: number;
  discountAmount: number;
  finalUnitPrice: number;
  totalPrice: number;
  isReturned: boolean;
  returnedQuantity: number;
  returnCashierId: number | null;
  returnCashierName: string | null;
  returnedAt: string | null;
}
 
export interface BuyOperation {
  id: number;
  invoiceDate: string;
  supplierName: string;
  netTotal: number;
  extraExpenses: number;
  supplierDiscount: number;
  paidAmount: number;
  subTotal: number;
  remainingAmount: number;
  paymentMode: 'Cash' | 'Credit' | 'Partial';
  updatedAt: string | null;
  isReturned: boolean;
  cashierId: number;
  cashierName: string;
  returnCashierId: number | null;
  returnCashierName: string | null;
  items: BuyOperationItem[];
}
 
export interface CustomerCollection {
  id: number;
  customerId: number;
  customerName: string;
  saleOperationId: number;
  amount: number;
  accountId: number;
  accountName: string;
  collectionDate: string;
  notes: string;
}
 
export interface Expense {
  id: number;
  name: string;
  amount: number;
  date: string;
  type: string;
  accountId: number;
  accountName: string;
  notes: string;
}
 
export interface MonthlyDetail {
  month: number;
  monthName: string;
  totalSales: number;
  totalCost: number;
  grossProfit: number;
  totalExpenses: number;
  netProfit: number;
}
 
export interface ExpenseSummary {
  year: number;
  yearlyTotalSales: number;
  yearlyGrossProfit: number;
  yearlyTotalExpenses: number;
  yearlyNetProfit: number;
  monthlyDetails: MonthlyDetail[];
}
 
export interface Product {
  id: number;
  name: string;
  mainUnitName: string;
  subUnitName: string;
  purchasePricePerMainUnit: number;
  wholesalePricePerMainUnit: number;
  halfWholesalePricePerMainUnit: number;
  retailPricePerSubUnit: number;
  allowRetailSale: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  subUnitNum: number;
  mainUnitNum: number;
  group: string;
}
 
export interface SaleOperationItem {
  id: number;
  productId: number;
  productName: string;
  unitType: string | null;
  quantity: number;
  originalUnitPrice: number;
  discountPercentage: number;
  discountAmount: number | null;
  finalUnitPrice: number;
  totalPrice: number;
  isReturned: boolean;
  returnedQuantity: number;
  returnCashierId: number | null;
  returnCashierName: string | null;
  returnedAt: string | null;
}
 
export interface SaleOperation {
  id: number;
  invoiceDate: string;
  customerName: string | null;
  netTotal: number;
  subTotal: number;
  remainingAmount: number;
  extraExpenses: number;
  invoiceDiscountAmount: number;
  cashierId: number;
  cashierName: string;
  returnCashierId: number;
  returnCashierName: string;
  paymentMode: 'Cash' | 'Credit' | 'Partial';
  updatedAt: string | null;
  isReturned: boolean;
  items: SaleOperationItem[];
}
 
export interface Supplier {
  supplyId: number;
  name: string;
  phoneNumber: string;
  address: string;
  taxNumber: string;
  totalOwed: number;
  isActive: boolean;
  createdAt: string;
}
 
export interface SupplierPayment {
  id: number;
  supplierId: number;
  supplierName: string;
  buyOperationId: number;
  amount: number;
  accountId: number;
  accountName: string;
  paymentDate: string;
  notes: string;
}
 
export interface KpiCard {
  title: string;
  value: string;
  subtitle: string;
  trend: number;
  trendLabel: string;
  icon: string;
  colorClass: string;
  gradient: string;
}
 
export interface ChartDataPoint {
  name: string;
  value: number;
}
 
export interface BusinessInsight {
  type: 'warning' | 'success' | 'danger' | 'info';
  title: string;
  message: string;
  icon: string;
  priority: number;
}
 
export interface RecentActivity {
  id: number;
  type: 'sale' | 'purchase' | 'payment' | 'collection';
  title: string;
  subtitle: string;
  amount: number;
  date: string;
  status: 'completed' | 'pending' | 'partial';
  icon: string;
}
 
export interface TopCustomer {
  name: string;
  totalPurchases: number;
  outstanding: number;
  invoiceCount: number;
}
 
export interface TopSupplier {
  name: string;
  totalPurchased: number;
  outstanding: number;
  invoiceCount: number;
}
 
export interface ProductStat {
  name: string;
  group: string;
  salesCount: number;
  totalRevenue: number;
  returnCount: number;
  purchasePrice: number;
  wholesalePrice: number;
  mainUnitNum: number;
}