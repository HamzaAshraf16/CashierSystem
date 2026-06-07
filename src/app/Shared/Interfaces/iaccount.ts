export interface IAccount {
    id: number,
    name: string,
    accountNumber: string | null,
    currentBalance:number,
    type: string,
    isActive: boolean,
    createdAt: string
}
export interface CreateIAccount{
    name: string,
    accountNumber: string | null,
    currentBalance:number,
    type: string,
    isActive: boolean,
}
export interface ManualTransactionRequest {
  accountId: number;
  amount: number;
  direction: 'Deposit' | 'Withdrawal';
  notes?: string;
}