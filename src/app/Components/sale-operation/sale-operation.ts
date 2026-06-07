// sale-operation.component.ts
import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, EmbeddedViewRef, inject, OnInit, Renderer2, signal, TemplateRef, ViewChild, ViewContainerRef } from '@angular/core';
import {
  FormArray,
  FormBuilder,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import Swal from 'sweetalert2';
import { AccountServices } from '../../Shared/Services/Accounts/account-services';
import { ProductServices } from '../../Shared/Services/Product/productservices';
import { CustomerServices } from '../../Shared/Services/Customer/customer-services';
import { IAccount } from '../../Shared/Interfaces/iaccount';
import { IProduct } from '../../Shared/Interfaces/iproduct';
import { CreateSale } from '../../Shared/Interfaces/sale';
import { Sale } from '../../Shared/Services/saleOperation/sale';
import { Icustomer } from '../../Shared/Interfaces/icustomer';
import { AuthServices } from '../../Shared/Services/Auth/auth-services';

type CustomerMode = 'existing' | 'new';
type PaymentMode = 'Cash' | 'Credit' | 'Partial';
type UnitType = 'MainUnit' | 'SubUnit';
type PriceType = 'retailPricePerSubUnit' | 'wholesalePricePerMainUnit' | 'halfWholesalePricePerMainUnit';

@Component({
  selector: 'app-sale-operation',
  standalone: true,
  imports: [ReactiveFormsModule, FormsModule, CurrencyPipe,DatePipe],
  templateUrl: './sale-operation.html',
  styleUrl: './sale-operation.css',
})
export class SaleOperationComponent implements OnInit {
  private fb = inject(FormBuilder);
  private saleService = inject(Sale);
  private productService = inject(ProductServices);
  private accountService = inject(AccountServices);
  private customerService = inject(CustomerServices);
  private _ViewContainerRef = inject(ViewContainerRef);
  private _renderer = inject(Renderer2);
  private _AuthServices=inject(AuthServices)
  customers = signal<Icustomer[]>([]);
  products = signal<IProduct[]>([]);
  accounts = signal<IAccount[]>([]);
  isLoading = signal(false);
  isSaving = signal(false);
  UserIdToken=signal('');
  cashiear=signal<any>(null);
  currentUserId=signal<number|null>(null)
  responseSaleOperation = signal<any>(null);
  printdata: any;
  
  errors = signal<string[]>([]);
  @ViewChild('confirmTemplate', { static: true }) confirmTemplate!: TemplateRef<any>;

  saleForm = this.fb.group({
    customerMode: this.fb.nonNullable.control<CustomerMode>('existing'),
    customerId: this.fb.control<number | null>(null),

    newCustomer: this.fb.group({
      name: [''],
      phoneNumber: [''],
      address: [''],
    }),

    items: this.fb.array<FormGroup>([]),

    invoiceDiscountAmount: this.fb.nonNullable.control(0, [Validators.min(0)]),
    extraExpenses: this.fb.nonNullable.control(0, [Validators.min(0)]),
    paymentMode: this.fb.nonNullable.control<PaymentMode>('Cash'),
    accountId: this.fb.control<number | null>(null, [Validators.required]),
    paidAmount: this.fb.nonNullable.control(0, [Validators.min(0)]),
    notes: [''],
    invoiceDate: this.fb.nonNullable.control(this.toInputDateTime(new Date()), [Validators.required]),
    cashierId: this.fb.nonNullable.control(4, [Validators.required]),
    isReturned: this.fb.nonNullable.control(false)
  });

  formValues = signal(this.saleForm.getRawValue());

  constructor() {
    this.saleForm.valueChanges.subscribe(() => {
      this.refreshValues();
    });
  }

  get itemsFormArray(): FormArray<FormGroup> {
    return this.saleForm.controls.items;
  }

  ngOnInit(): void {
    this.loadLookups();
    this.addRow();
    this.adjustCustomerValidators('Cash');
    this.loadCashierId()
  }
  loadCashierId():void{
    this.UserIdToken.set(this._AuthServices.getUserData()['nameidentifier'])
    this._AuthServices.GetCashiear().subscribe({
      next:(response)=>{
        this.cashiear.set(response)
        const currentCashier = response.find((c: any) => c.userId === this.UserIdToken());
        this.currentUserId.set(currentCashier.chashierId)
      }
   })

  }

  async loadLookups(): Promise<void> {
    this.isLoading.set(true);
    try {
      const [customers, products, accounts] = await Promise.all([
        firstValueFrom(this.customerService.getCustomer()),
        firstValueFrom(this.productService.getProduct()),
        firstValueFrom(this.accountService.GetAccount()),
      ]);

      this.customers.set(customers);
      this.products.set(products);
      this.accounts.set(accounts.filter(a => a.isActive));
    } catch (err) {
      console.error(err);
      const loadErrors = ['حدث خطأ أثناء تحميل البيانات المساعدة من السيرفر'];
      this.errors.set(loadErrors);
      await this.showErrorsSwal(loadErrors);
    } finally {
      this.isLoading.set(false);
    }
  }

  subTotal = computed(() => {
    const items = this.formValues().items ?? [];
    return items.reduce((sum, item: any) => sum + this.rowTotal(item), 0);
  });

  netTotal = computed(() => {
    const form = this.formValues();
    return Math.max(0, this.subTotal() - (form.invoiceDiscountAmount || 0) + (form.extraExpenses || 0));
  });

  calculatedPaidAmount = computed(() => {
    const form = this.formValues();
    if (form.paymentMode === 'Cash' || form.paymentMode === 'Credit') {
      return this.netTotal();
    }
    return form.paidAmount || 0;
  });

  remainingAmount = computed(() => {
    return Math.max(0, this.netTotal() - this.calculatedPaidAmount());
  });

  selectedAccount = computed(() => {
    const id = this.formValues().accountId;
    return this.accounts().find(a => a.id === id) ?? null;
  });

  setCustomerMode(mode: CustomerMode): void {
    this.saleForm.patchValue({ customerMode: mode });
    this.adjustCustomerValidators(this.saleForm.controls.paymentMode.value);
  }

  setPaymentMode(mode: PaymentMode): void {
    this.saleForm.patchValue({ paymentMode: mode });
    
    const paid = this.saleForm.controls.paidAmount;
    if (mode === 'Partial') {
      paid.setValidators([Validators.required, Validators.min(0)]);
    } else {
      paid.clearValidators();
      paid.setValue(0);
    }
    paid.updateValueAndValidity();
    this.adjustCustomerValidators(mode);
  }

  private adjustCustomerValidators(mode: PaymentMode): void {
    const customerIdControl = this.saleForm.controls.customerId;
    const newCustomerNameControl = this.saleForm.controls.newCustomer.controls.name;
    const customerMode = this.saleForm.controls.customerMode.value;

    if (mode === 'Partial') {
      if (customerMode === 'existing') {
        customerIdControl.setValidators([Validators.required]);
        newCustomerNameControl.clearValidators();
      } else {
        customerIdControl.clearValidators();
        newCustomerNameControl.setValidators([Validators.required]);
      }
    } else {
      customerIdControl.clearValidators();
      newCustomerNameControl.clearValidators();
    }

    customerIdControl.updateValueAndValidity({ emitEvent: false });
    newCustomerNameControl.updateValueAndValidity({ emitEvent: false });
  }

  addRow(): void {
    this.itemsFormArray.push(this.createItemGroup());
  }

  removeRow(index: number): void {
    if (this.itemsFormArray.length === 0) return;
    this.itemsFormArray.removeAt(index);
    if (this.itemsFormArray.length === 0) {
      this.addRow();
    }
    this.refreshValues();
  }

  onProductSelected(event: Event, index: number): void {
    const name = (event.target as HTMLInputElement).value.trim();
    const product = this.products().find(p => p.name === name);

    if (!product) return;

    const row = this.itemsFormArray.at(index);
    row.patchValue({
      productId: product.id,
      productName: product.name,
      unitType: 'SubUnit', 
      priceType: 'retailPricePerSubUnit' 
    });

    this.updatePriceByUnit(index);
  }

  onRowParamChanged(index: number): void {
    const row = this.itemsFormArray.at(index);
    const raw = row.getRawValue() as any;

    if (raw.unitType === 'SubUnit' && raw.priceType !== 'retailPricePerSubUnit') {
      row.patchValue({ priceType: 'retailPricePerSubUnit' }, { emitEvent: false });
    } 
    else if (raw.unitType === 'MainUnit' && raw.priceType === 'retailPricePerSubUnit') {
      row.patchValue({ priceType: 'wholesalePricePerMainUnit' }, { emitEvent: false });
    }

    this.updatePriceByUnit(index);
  }

  getSelectedProductInRow(index: number): any {
    const row = this.itemsFormArray.at(index).getRawValue() as any;
    return this.products().find(p => p.id === row.productId) ?? null;
  }

  updatePriceByUnit(index: number): void {
    const row = this.itemsFormArray.at(index);
    const raw = row.getRawValue() as any;

    if (!raw.productId) return;

    const product = this.products().find(p => p.id === raw.productId);
    if (!product) return;

    let finalCalculatedPrice = 0;

    if (raw.unitType === 'SubUnit') {
      finalCalculatedPrice = Number((product as any).retailPricePerSubUnit) || 0;
    } else {
      if (raw.priceType === 'wholesalePricePerMainUnit') {
        finalCalculatedPrice = Number((product as any).wholesalePricePerMainUnit) || 0;
      } else if (raw.priceType === 'halfWholesalePricePerMainUnit') {
        finalCalculatedPrice = Number((product as any).halfWholesalePricePerMainUnit) || 0;
      } else {
        finalCalculatedPrice = Number((product as any).wholesalePricePerMainUnit) || 0;
      }
    }

    row.patchValue({ 
      overrideUnitPrice: finalCalculatedPrice 
    }, { emitEvent: true });
  }

  onDiscountPercentageInput(index: number): void {
    const row = this.itemsFormArray.at(index);
    if (Number(row.get('discountPercentage')?.value) > 0) {
      row.patchValue({ discountAmount: 0 }, { emitEvent: false });
    }
    this.refreshTotalsOnly();
  }

  onDiscountAmountInput(index: number): void {
    const row = this.itemsFormArray.at(index);
    if (Number(row.get('discountAmount')?.value) > 0) {
      row.patchValue({ discountPercentage: 0 }, { emitEvent: false });
    }
    this.refreshTotalsOnly();
  }

  refreshTotalsOnly(): void {
    this.saleForm.updateValueAndValidity();
    this.refreshValues();
  }

  getProductUnitLabel(index: number): string {
    const row = this.itemsFormArray.at(index).getRawValue() as any;
    const product = this.products().find(p => p.id === row.productId);

    if (!product) {
      return row.unitType === 'MainUnit' ? 'كرتونة' : 'قطعة';
    }

    return row.unitType === 'MainUnit'
      ? ((product as any).mainUnitName || 'كرتونة')
      : ((product as any).subUnitName || 'قطعة');
  }

  rowDiscount(item: any): number {
    const price = Number(item.overrideUnitPrice) || 0;
    const percent = Number(item.discountPercentage) || 0;
    const amount = Number(item.discountAmount) || 0;

    if (percent > 0) return (price * percent) / 100;
    if (amount > 0) return amount;

    return 0;
  }

  rowFinalPrice(item: any): number {
    return Math.max(0, (Number(item.overrideUnitPrice) || 0) - this.rowDiscount(item));
  }

  rowTotal(item: any): number {
    return this.rowFinalPrice(item) * (Number(item.quantity) || 0);
  }

  async submit(): Promise<void> {
    this.errors.set([]);
    this.saleForm.markAllAsTouched();
    this.refreshValues();

    const customErrors = this.validateBusinessRules();

    if (this.saleForm.invalid || customErrors.length) {
      const allErrors = [
        ...customErrors,
        ...(this.saleForm.invalid ? ['يرجى مراجعة وتصحيح البيانات الإلزامية داخل الفاتورة'] : []),
      ];
      this.errors.set(allErrors);
      await this.showErrorsSwal(allErrors);
      return;
    }

    const confirmed = await this.showConfirmOrderSwal();
    if (!confirmed) return;

    this.isSaving.set(true);

    try {
      const raw = this.saleForm.getRawValue();
      let customerId = raw.customerId;

      if (raw.paymentMode === 'Partial') {
        if (raw.customerMode === 'new') {
          const createdCustomer: any = await firstValueFrom(
            this.customerService.CreateCustomer(raw.newCustomer as Icustomer)
          );
          customerId = createdCustomer.data.customerId ?? createdCustomer.id;
        }
      } else {
        customerId = raw.customerId || null;
      }

      const itemsPayload = raw.items.map((item: any) => ({
        productId: item.productId,
        unitType: item.unitType,
        quantity: Number(item.quantity),
        overrideUnitPrice: Number(item.overrideUnitPrice),
        discountPercentage: Number(item.discountPercentage) > 0 ? Number(item.discountPercentage) : 0,
        discountAmount: Number(item.discountAmount) > 0 ? Number(item.discountAmount) : 0,
      }));

      const payload: CreateSale = {
        customerId,
        items: itemsPayload,
        invoiceDiscountAmount: Number(raw.invoiceDiscountAmount) || 0,
        extraExpenses: Number(raw.extraExpenses) || 0,
        paymentMode: raw.paymentMode,
        accountId: raw.accountId!,
        paidAmount: raw.paymentMode === 'Partial' ? Number(raw.paidAmount) || 0 : this.netTotal(),
        notes: raw.notes || '',
        invoiceDate: new Date(raw.invoiceDate).toISOString(),
        isReturned: false,
        cashierId: Number(this.currentUserId()),
      };
      
      const result = await firstValueFrom(this.saleService.CreateSale(payload));
      this.responseSaleOperation.set(result);
      this.printdata = result.data;
      
      await this.showSuccessSwal();
      this.resetForm();
      await this.loadLookups();
    } catch (err: any) {
      console.error(err);
      console.log(err);
      const apiErrors = this.extractApiErrors(err);
      this.errors.set(apiErrors);
      await this.showErrorsSwal(apiErrors);
    } finally {
      this.isSaving.set(false);
    }
  }


onCustomerSelected(event: Event): void {
  const inputElement = event.target as HTMLInputElement;
  const selectedValue = inputElement.value.trim();

  const matchedCustomer = this.customers().find(
    (c) => `${c.name} - ${c.phoneNumber}` === selectedValue
  );

  if (matchedCustomer) {
    this.saleForm.get('customerId')?.setValue(matchedCustomer.customerId);
  } else {
    this.saleForm.get('customerId')?.setValue(null);
  }
  
  this.saleForm.get('customerId')?.markAsTouched();
}

getCustomerSearchText(customerId: any): string {
  if (!customerId) return '';
  const customer = this.customers().find((c) => c.customerId === customerId);
  return customer ? `${customer.name} - ${customer.phoneNumber}` : '';
}

  private async showErrorsSwal(errors: string[]): Promise<void> {
    await Swal.fire({
      icon: 'error',
      title: 'خطأ في التحقق من الفاتورة',
      html: `
        <div class="swal-errors-list" dir="rtl" style="text-align: right; font-family: sans-serif;">
          ${errors.map(error => `
            <div class="swal-error-row" style="margin-bottom: 8px; color: #d32f2f;">
              <i class="fa-solid fa-circle-xmark"></i> <span style="margin-right: 6px;">${error}</span>
            </div>
          `).join('')}
        </div>
      `,
      confirmButtonText: 'تصحيح البيانات',
      buttonsStyling: true,
    });
  }

  private async showConfirmOrderSwal(): Promise<boolean> {
    const container = this._renderer.createElement('div');
    const viewRef: EmbeddedViewRef<any> = this._ViewContainerRef.createEmbeddedView(this.confirmTemplate);
    viewRef.detectChanges();

    viewRef.rootNodes.forEach(node => {
      this._renderer.appendChild(container, node);
    });

    const result = await Swal.fire({
      icon: 'info',
      title: 'تأكيد اعتماد مراجعة المبيعات',
      html: container,
      showCancelButton: true,
      confirmButtonText: 'إصدار الفاتورة وتحديث المخازن',
      cancelButtonText: 'تعديل',
      reverseButtons: true,
      width: '800px',
      didClose: () => {
        viewRef.destroy();
      }
    });

    return result.isConfirmed;
  }

  private async showSuccessSwal(): Promise<boolean> {
    const result = await Swal.fire({
      icon: 'success',
      title: 'تم إصدار فاتورة البيع بنجاح',
      text: 'تم ترحيل الفاتورة وتعديل الأرصدة النقدية والمخزون الموحد بالكامل.',
      showCancelButton: true,
      confirmButtonText: 'طباعة الإيصال الحراري',
      cancelButtonText: 'إغلاق الفاتورة',
      reverseButtons: true,
    });

    if (result.isConfirmed) {
      await Swal.close();
      setTimeout(() => {
        this.printReceipt();
      }, 200);
    }
    return result.isConfirmed;
  }

  private validateBusinessRules(): string[] {
    const errors: string[] = [];
    const raw = this.saleForm.getRawValue();

    if (raw.paymentMode === 'Partial') {
      if (raw.customerMode === 'existing' && !raw.customerId) {
        errors.push('البيع بالأجل يتطلب إلزامياً اختيار عميل مسجل لإتمام الحركة البيعية.');
      }
      if (raw.customerMode === 'new' && !raw.newCustomer.name?.trim()) {
        errors.push('اسم العميل الجديد إلزامي في المبيعات الآجلة عند تفعيل خيار العميل الجديد.');
      }
    }

    if (!raw.items.length) {
      errors.push('الفاتورة فارغة. يرجى إدراج صنف واحد على الأقل للبيع.');
    }

    raw.items.forEach((item: any, index: number) => {
      const rowNo = index + 1;
      if (!item.productId) {
        errors.push(`السطر ${rowNo}: يرجى تحديد المنتج المطلوب بيعه.`);
      }
      if (Number(item.quantity) <= 0) {
        errors.push(`السطر ${rowNo}: الكمية المطلوبة غير صالحة.`);
      }

      const percent = Number(item.discountPercentage) || 0;
      const amount = Number(item.discountAmount) || 0;

      if (percent > 0 && amount > 0) {
        errors.push(`السطر ${rowNo}: لا يمكن دمج خصم النسبة ومبلغ الخصم معاً على نفس الصنف.`);
      }
      if (percent > 100) {
        errors.push(`السطر ${rowNo}: لا يمكن أن تتجاوز نسبة خصم الصنف 100%.`);
      }
      if (this.rowDiscount(item) > Number(item.overrideUnitPrice || 0)) {
        errors.push(`السطر ${rowNo}: إجمالي خصومات الصنف تفوق سعر بيع الوحدة الأصلية.`);
      }

      const product = this.products().find(p => p.id === item.productId);
      if (product) {
        if (item.unitType === 'MainUnit') {
          if ((product as any).mainUnitNum < item.quantity) {
            errors.push(`السطر ${rowNo}: كمية الكراتين المتاحة بالرصيد غير كافية لمنتج (${product.name}). المتاح: ${(product as any).mainUnitNum}`);
          }
        } else {
          if ((product as any).subUnitNum < item.quantity) {
            errors.push(`السطر ${rowNo}: عدد الوحدات الفرعية المتاحة غير كافية لمنتج (${product.name}). المتاح: ${(product as any).subUnitNum}`);
          }
        }
      }
    });

    if (raw.paymentMode === 'Partial') {
      if ((raw.paidAmount || 0) < 0) {
        errors.push('في حالة الدفع الجزئي، يجب إدخال قيمة النقدية المستلمة الفورية.');
      }
      if ((raw.paidAmount || 0) >= this.netTotal()) {
        errors.push('قيمة الدفع الجزئي يجب أن تكون أقل من صافي الفاتورة الكلي. استخدم كاش أو تحويل.');
      }
    }

    return errors;
  }

  private createItemGroup(): FormGroup {
    return this.fb.group({
      productId: this.fb.control<number | null>(null, [Validators.required]),
      productName: this.fb.nonNullable.control('', [Validators.required]),
      unitType: this.fb.nonNullable.control<UnitType>('SubUnit', [Validators.required]),
      priceType: this.fb.nonNullable.control<PriceType>('retailPricePerSubUnit', [Validators.required]),
      quantity: this.fb.nonNullable.control(1, [Validators.required, Validators.min(1)]),
      overrideUnitPrice: this.fb.nonNullable.control(0, [Validators.required, Validators.min(0)]),
      discountPercentage: this.fb.control<number | null>(null, [Validators.min(0), Validators.max(100)]),
      discountAmount: this.fb.control<number | null>(null, [Validators.min(0)]),
    });
  }

  getCustomerName(raw: any): string {
    if (raw.paymentMode !== 'Partial') {
      return 'عميل نقدي / كاش سريع';
    }
    if (raw.customerMode === 'new') {
      return raw.newCustomer?.name || 'عميل جديد غير مسجل';
    }
    const customer = this.customers().find(c => c.customerId === raw.customerId);
    return customer?.name ?? 'عميل آجل غير محدد';
  }

  getPaymentModeText(mode: PaymentMode): string {
    switch (mode) {
      case 'Cash': return 'نقدي / كاش';
      case 'Credit': return 'تحويل بنكي / شبكة';
      case 'Partial': return 'دفع جزئي / آجل';
      default: return 'غير محدد';
    }
  }

  private extractApiErrors(err: any): string[] {
    const body = err?.error;
    if (Array.isArray(body?.errors)) return body.errors;
    if (body?.errors && typeof body.errors === 'object') return Object.values(body.errors).flat().map(String);
    if (typeof body?.message === 'string') return [body.message];
    if (typeof body?.error === 'string') return [body.error];
    return ['فشل في ترحيل فاتورة المبيعات للمخزن الرئيسي'];
  }

  private getUnitsPerMain(product: any): number {
    if (product.unitsPerMainUnit && Number(product.unitsPerMainUnit) > 0) return Number(product.unitsPerMainUnit);
    const mainUnits = Number(product.mainUnits) || 0;
    const subUnits = Number(product.subUnits) || 0;
    if (mainUnits > 0 && subUnits > 0) return Math.max(1, Math.round(subUnits / mainUnits));
    return 1;
  }

  private resetForm(): void {
    this.saleForm.reset({
      customerMode: 'existing',
      customerId: null,
      invoiceDiscountAmount: 0,
      extraExpenses: 0,
      paymentMode: 'Cash',
      accountId: null,
      paidAmount: 0,
      notes: '',
      invoiceDate: this.toInputDateTime(new Date()),
      cashierId: 4,
      isReturned: false
    });
    this.itemsFormArray.clear();
    this.addRow();
    this.errors.set([]);
    this.adjustCustomerValidators('Cash');
    this.refreshValues();
  }

  private refreshValues(): void {
    this.formValues.set(this.saleForm.getRawValue());
  }

  private toInputDateTime(date: Date): string {
    const pad = (v: number) => String(v).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }

  printReceipt() {
    console.log(this.printdata);
    
    const rawForm = this.saleForm.getRawValue();
    const customerName = this.getCustomerName(rawForm) || 'عميل_نقدي';
    const invoiceDate = this.saleForm.controls.invoiceDate.value;
    const formattedDate = invoiceDate ? new Date(invoiceDate).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10);
    const originalTitle = document.title;
    const invoiceId = this.printdata?.id ?? 'NEW_SALE';

    document.title = `فاتورة_مبيعات_${customerName}_${formattedDate}_#${invoiceId}`;
    window.print();
    setTimeout(() => { document.title = originalTitle; }, 1000);
  }
}