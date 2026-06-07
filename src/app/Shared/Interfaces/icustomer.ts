export interface Icustomer {
    customerId: number,
    name: string,
    phoneNumber: string,
    address: string,
    totalDebt: number,
    isActive: boolean,
    createdAt: string
}
export interface CreateCustomer{
  name: string,
  phoneNumber: string,
  address: string
}
export interface UpdateCustomer{
  name: string,
  phoneNumber: string,
  address: string,
  isActive: boolean
}
export interface CreditCollection {
  id: number;
  customerId: number;
  customerName: string;
  amount: number;
  accountId: number,
  accountName: string;
  collectionDate: string;
  notes: string;
  saleOperationId: number,
}
export interface CreateCreditCollection {
  customerId: number;
  amount: number;
  accountId: number,
  notes: string;
  saleOperationId: number,
}