import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Account, BuyOperation, CustomerCollection, Expense, ExpenseSummary, Product, SaleOperation, Supplier, SupplierPayment } from '../Interfaces/dashboard-data';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class Dashboard {
  private readonly http = inject(HttpClient);
  private readonly base = 'http://localhost:5249/api';
getAccounts():Observable<Account[]> {
  return this.http.get<Account[]>(`${this.base}/Accounts`);
}

getBuyOperations():Observable<BuyOperation[]> {
  return this.http.get<BuyOperation[]>(`${this.base}/BuyOperations`);
}

getCollections():Observable<CustomerCollection[]> {
  return this.http.get<CustomerCollection[]>(`${this.base}/Customers/CustomersColliection`);
}

getExpenses():Observable<Expense[]> {
  return this.http.get<Expense[]>(`${this.base}/Expenses`);
}

getExpenseSummary(year: number):Observable<ExpenseSummary> {
  return this.http.get<ExpenseSummary>(`${this.base}/Expenses/summary/${year}`);
}

getProducts():Observable<Product[]> {
  return this.http.get<Product[]>(`${this.base}/Products`);
}

getSaleOperations():Observable<SaleOperation[]> {
  return this.http.get<SaleOperation[]>(`${this.base}/SaleOperations`);
}

getSuppliers():Observable<Supplier[]>{
  return this.http.get<Supplier[]>(`${this.base}/Suppliers`);
}

getSupplierPayments():Observable<SupplierPayment[]> {
  return this.http.get<SupplierPayment[]>(`${this.base}/SuppliesPayments`);
}

}