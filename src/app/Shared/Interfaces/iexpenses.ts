export interface Iexpenses {
    id: number,
    name: string,
    amount: number,
    date: string,
    type: string,
    accountId: number,
    accountName: string,
    notes: string
}
export interface IexpensesCreate {
    name: string,
    amount: number,
    date: string,
    type: string,
    accountId: number,
    notes: string
}
export interface MonthlyFinancialDetail {
  month: number;
  monthName: string;
  totalSales: number;
  totalCost: number;
  grossProfit: number;
  totalExpenses: number;
  netProfit: number;
  operationsCount?: number; 
}

export interface FinancialSummaryResponse {
  year: number;
  yearlyTotalSales: number;
  yearlyGrossProfit: number;
  yearlyTotalExpenses: number;
  yearlyNetProfit: number;
  monthlyDetails: MonthlyFinancialDetail[];
}