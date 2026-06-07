export interface BuyOperationItem{
   id:number;
   productId: number;
   productName: string;
   unitType: string,
   quantity: number;
   quantityInSubUnits: number;
   finalUnitPrice: number;
   totalPrice: number;
   discountPercentage: number;
   discountAmount: number;
   isReturned?: boolean;
   returnedQuantity?: number;
   returnCashierId?: number,
   originalUnitPrice:number,
   returnCashierName?: string,
  returnedAt: string
 }
export interface IBuyOperation {
  id: number;
  supplierName?: string;
  invoiceDate: string;
  netTotal: number;
  remainingAmount: number;
  paymentMode: 'Cash' | 'Partial' | 'Credit' | string;
  paidAmount: number;
  isReturned: boolean;
  cashierId: number;
  updatedAt:string;
  cashierName:string;
  subTotal:number;
  ExtraExpenses:number;
  InvoiceDiscountAmount:number;
  items: BuyOperationItem[];
}
export interface CreateBuy {
  supplierId: number;
  invoiceDate: string;
  paymentMode: 'Cash' | 'Partial' | 'Credit' | string;
  paidAmount: number;
  isReturned: boolean;
  cashierId: number;
  extraExpenses:number;
  supplierDiscount: number,
  notes: string,
  accountId: number,
  UnitType?:string,
  items: CreateBuyItems[];
}
export interface CreateBuyItems {
  productId: number,
  quantity: number,
  originalUnitPrice: number,
  discountPercentage: number,
  discountAmount: number
}

