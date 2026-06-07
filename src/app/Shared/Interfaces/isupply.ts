export interface Isupply {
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