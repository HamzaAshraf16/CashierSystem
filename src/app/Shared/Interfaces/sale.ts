export interface SaleOperationItem {
  id:number;
  productId: number;
  productName: string;
  unitType: string,
  quantity: number;
  quantityInSubUnits: number;
  originalUnitPrice: number;
  finalUnitPrice: number;
  totalPrice: number;
  discountPercentage: number;
  discountAmount: number;
  isReturned?: boolean;
  returnedQuantity?: number;
  returnCashierId?: number,
  returnCashierName?: string,
   returnedAt: string,
}

export interface SaleOperationList {
  id: number;
  customerName?: string;
  invoiceDate: string;
  netTotal: number;
  remainingAmount: number;
  paymentMode: 'Cash' | 'Partial' | 'Credit' | string;
  paidAmount: number;
  isReturned: boolean;
  cashierId: number;
  cashierName: string,
  updatedAt:string;
  ExtraExpenses:number;
  subTotal:number;
  InvoiceDiscountAmount:number;
  items: SaleOperationItem[];
}
export interface CreateSale{
  customerId: number | null,
  invoiceDiscountAmount: number,
  extraExpenses: number,
  paymentMode: string,
  accountId: number,
  paidAmount: number,
  notes: string,
  invoiceDate: string,
  isReturned: boolean,
  cashierId: number,
  items:CreateSaleItem[];
}
export interface CreateSaleItem{
    productId: number,
    unitType: string,
    quantity: number,
    overrideUnitPrice: number,
    discountPercentage: number,
    discountAmount: number
}
