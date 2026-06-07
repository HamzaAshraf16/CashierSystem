import { Component, computed, inject, PLATFORM_ID, signal } from '@angular/core';
import { Isupply, SupplierPayment } from '../../Shared/Interfaces/isupply';
import { SupplyServices } from '../../Shared/Services/Supply/supply-services';
import { CurrencyPipe, DatePipe, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { SupplyModal } from '../supply-modal/supply-modal';
import { NgxPaginationModule } from 'ngx-pagination';
import { AuthServices } from '../../Shared/Services/Auth/auth-services';

@Component({
  selector: 'app-supplies',
  imports: [DatePipe,CurrencyPipe,FormsModule,SupplyModal,NgxPaginationModule],
  templateUrl: './supplies.html',
  styleUrl: './supplies.css',
})
export class Supplies {
  private _SupplyServices=inject(SupplyServices)
    private platformId = inject(PLATFORM_ID); 
  private _AuthServices = inject(AuthServices); 

  suppliers = signal<Isupply[]>([]);
  payments = signal<SupplierPayment[]>([]);
     

  search = signal('');
  status = signal<'all' | 'active' | 'inactive' | 'owed'>('all');
  isLoading = signal(false);
  currentPage:number=1;
  paymentPage:number = 1;

  filteredSuppliers = computed(() => {
    const q = this.search().trim().toLowerCase();
    const status = this.status();

    return this.suppliers().filter(s => {
      const matchesSearch =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.phoneNumber?.toLowerCase().includes(q) ||
        s.address?.toLowerCase().includes(q) ||
        s.taxNumber?.toLowerCase().includes(q);

      const matchesStatus =
        status === 'all' ||
        (status === 'active' && s.isActive) ||
        (status === 'inactive' && !s.isActive) ||
        (status === 'owed' && s.totalOwed > 0);

      return matchesSearch && matchesStatus;
    });
  });

  totalSuppliers = computed(() => this.suppliers().length);
  activeSuppliers = computed(() => this.suppliers().filter(s => s.isActive).length);
  inactiveSuppliers = computed(() => this.suppliers().filter(s => !s.isActive).length);
  totalOwed = computed(() => this.suppliers().reduce((sum, s) => sum + (s.totalOwed || 0), 0));
  totalPaid = computed(() => this.payments().reduce((sum, p) => sum + (p.amount || 0), 0));

  ngOnInit(): void {
    this.loadData();
    if (isPlatformBrowser(this.platformId)) {
      this.getManger();
    } 
  }

  loadData(): void {
    this.isLoading.set(true);
    this._SupplyServices.GetSupply().subscribe({
      next: res => {
        this.suppliers.set(res);
        this.isLoading.set(false);
      },
      error: err => {
        this.isLoading.set(false);
      },
    });

    this._SupplyServices.GetSupplyPayment().subscribe({
      next: res => this.payments.set(res),
    });
  }
    
 
 
  cashier=signal("")
  getManger():string{
    this.cashier.set(this._AuthServices.getUserData()['role'])
   return  this.cashier();
  }

  setStatus(value: 'all' | 'active' | 'inactive' | 'owed'): void {
    this.status.set(value);
  }

  trackSupplier(_: number, item: Isupply): number {
    return item.supplyId;
  }

  trackPayment(_: number, item: SupplierPayment): number {
    return item.id;
  }



  //modal
  isCreateModalOpen = signal<boolean>(false);
  isPaymentModalOpen = signal<boolean>(false);
  selectedSupplierId = signal<number>(0);
  selectedSupplierName = signal<string>('');
  isEditMode = signal<boolean>(false);
  selectedSupplierData = signal<any>(null);
  openCreateSupplier(): void {
  this.isCreateModalOpen.set(true);
  this.isEditMode.set(false);
  this.selectedSupplierId.set(0);
  this.selectedSupplierData.set(null);
  this.isCreateModalOpen.set(true);
}
openEditModal(supplier: any): void {
  this.isEditMode.set(true);
  this.selectedSupplierId.set(supplier.supplyId); 
  this.selectedSupplierName.set(supplier.name);
  this.selectedSupplierData.set(supplier); 
  this.isCreateModalOpen.set(true); 
}

  openPayment(supplierId: number, supplierName: string): void {
    this.selectedSupplierId.set(supplierId);
    this.selectedSupplierName.set(supplierName);
    this.isPaymentModalOpen.set(true);
  }

  refreshTable(): void {
    this.loadData();
  }
}
