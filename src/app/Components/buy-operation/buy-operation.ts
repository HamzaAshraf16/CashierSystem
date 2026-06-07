import { CurrencyPipe, DatePipe, isPlatformBrowser } from '@angular/common';
import { Component, computed, EmbeddedViewRef, inject, OnInit, PLATFORM_ID, Renderer2, signal, TemplateRef, ViewChild, ViewContainerRef } from '@angular/core';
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
import { BuyOpearation } from '../../Shared/Services/BuyOperation/buy-opearation';
import { ProductServices } from '../../Shared/Services/Product/productservices';
import { SupplyServices } from '../../Shared/Services/Supply/supply-services';

import { IAccount } from '../../Shared/Interfaces/iaccount';
import { IProduct } from '../../Shared/Interfaces/iproduct';
import { Isupply } from '../../Shared/Interfaces/isupply';
import { CreateBuy } from '../../Shared/Interfaces/buy';
import { AuthServices } from '../../Shared/Services/Auth/auth-services';

type SupplierMode = 'existing' | 'new';
type ItemMode = 'existing' | 'new';
type PaymentMode = 'Cash' | 'Credit' | 'Partial';
type UnitType = 'MainUnit' | 'SubUnit';

@Component({
  selector: 'app-buy-operation',
  standalone: true,
  imports: [ReactiveFormsModule, FormsModule, CurrencyPipe,DatePipe],
  templateUrl: './buy-operation.html',
  styleUrl: './buy-operation.css',
})
export class BuyOperation implements OnInit {
  private fb = inject(FormBuilder);
  private purchaseService = inject(BuyOpearation);
  private productService = inject(ProductServices);
  private accountService = inject(AccountServices);
  private supplyService = inject(SupplyServices);
  private _AuthServices=inject(AuthServices)
  private _ViewContainerRef=inject(ViewContainerRef)
  private  _renderer=inject(Renderer2)
  private platformId = inject(PLATFORM_ID); 

  suppliers = signal<Isupply[]>([]);
  products = signal<IProduct[]>([]);
  accounts = signal<IAccount[]>([]);
  isLoading = signal(false);
  isSaving = signal(false);
  UserIdToken=signal('');
  cashiear=signal<any>(null);
  currentUserId=signal<number|null>(null)
  responseBuyoperation :any;
  printdata:any;
  
  errors = signal<string[]>([]);
@ViewChild('confirmTemplate', { static: true }) confirmTemplate!: TemplateRef<any>;
  purchaseForm = this.fb.group({
    supplierMode: this.fb.nonNullable.control<SupplierMode>('existing'),
    selectedSupplierId: this.fb.control<number | null>(null),

    newSupplier: this.fb.group({
      name: [''],
      phoneNumber: [''],
      address: [''],
      taxNumber: [''],
    }),

    items: this.fb.array<FormGroup>([]),

    supplierDiscount: this.fb.nonNullable.control(0, [Validators.min(0)]),
    extraExpenses: this.fb.nonNullable.control(0, [Validators.min(0)]),
    paymentMode: this.fb.nonNullable.control<PaymentMode>('Cash'),
    accountId: this.fb.control<number | null>(null, [Validators.required]),
    paidAmountInput: this.fb.nonNullable.control(0, [Validators.min(0)]),
    notes: [''],
    invoiceDate: this.fb.nonNullable.control(this.toInputDateTime(new Date()), [Validators.required]),
    cashierId: this.fb.nonNullable.control(4, [Validators.required]),
  });

  formValues = signal(this.purchaseForm.getRawValue());

  constructor() {
    this.purchaseForm.valueChanges.subscribe(() => {
      this.refreshValues();
    });
  }

  get itemsFormArray(): FormArray<FormGroup> {
    return this.purchaseForm.controls.items;
  }

  ngOnInit(): void {
    this.loadLookups();
    this.addRow();
    this.loadCashierId()
    if (isPlatformBrowser(this.platformId)) {
      this.getManger();
    } 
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
    
  cashier=signal("")
  getManger():string{
    this.cashier.set(this._AuthServices.getUserData()['role'])
   return  this.cashier();
  }

  async loadLookups(): Promise<void> {
    this.isLoading.set(true);

    try {
      const [suppliers, products, accounts] = await Promise.all([
        firstValueFrom(this.supplyService.GetSupply()),
        firstValueFrom(this.productService.getProduct()),
        firstValueFrom(this.accountService.GetAccount()),
      ]);

      this.suppliers.set(suppliers);
      this.products.set(products);
      this.accounts.set(accounts.filter(a => a.isActive));
    } catch (err) {
      console.error(err);
      const loadErrors = ['حدث خطأ أثناء تحميل البيانات المساعدة'];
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
    return Math.max(0, this.subTotal() - (form.supplierDiscount || 0) + (form.extraExpenses || 0));
  });

  paidAmount = computed(() => {
    const form = this.formValues();

    if (form.paymentMode === 'Cash' || form.paymentMode === 'Credit') {
      return this.netTotal();
    }

    return form.paidAmountInput || 0;
  });

  remainingAmount = computed(() => {
    return Math.max(0, this.netTotal() - this.paidAmount());
  });

  selectedAccount = computed(() => {
    const id = this.formValues().accountId;
    return this.accounts().find(a => a.id === id) ?? null;
  });

  setSupplierMode(mode: SupplierMode): void {
    this.purchaseForm.patchValue({ supplierMode: mode });

    const name = this.purchaseForm.controls.newSupplier.controls.name;

    if (mode === 'new') {
      this.purchaseForm.patchValue({ selectedSupplierId: null });
      name.setValidators([Validators.required]);
    } else {
      name.clearValidators();
    }

    name.updateValueAndValidity();
  }

  setPaymentMode(mode: PaymentMode): void {
    this.purchaseForm.patchValue({ paymentMode: mode });

    const paid = this.purchaseForm.controls.paidAmountInput;

    if (mode === 'Partial') {
      paid.setValidators([Validators.required, Validators.min(1)]);
    } else {
      paid.clearValidators();
      paid.setValue(0);
    }

    paid.updateValueAndValidity();
  }

  addRow(): void {
    this.itemsFormArray.push(this.createItemGroup());
  }

  removeRow(index: number): void {
    if (this.itemsFormArray.length === 1) return;

    this.itemsFormArray.removeAt(index);
    this.refreshValues();
  }

  setItemMode(index: number, mode: ItemMode): void {
    const group = this.itemsFormArray.at(index);
    const productId = group.get('productId');
    const productName = group.get('productName');
    const newProduct = group.get('newProduct') as FormGroup;

    group.patchValue({ mode });

    const newControls = [
      newProduct.get('name'),
      newProduct.get('groupName'),
      newProduct.get('mainUnitName'),
      newProduct.get('subUnitName'),
      newProduct.get('mainUnits'),
      newProduct.get('subUnits'),
    ];

    if (mode === 'existing') {
      productId?.setValidators([Validators.required]);
      productName?.setValidators([Validators.required]);
      newControls.forEach(control => control?.clearValidators());
    } else {
      group.patchValue({
        productId: null,
        productName: '',
        unitType: 'MainUnit',
      });

      productId?.clearValidators();
      productName?.clearValidators();

      newProduct.get('name')?.setValidators([Validators.required]);
      newProduct.get('groupName')?.setValidators([Validators.required]);
      newProduct.get('mainUnitName')?.setValidators([Validators.required]);
      newProduct.get('subUnitName')?.setValidators([Validators.required]);
      newProduct.get('mainUnits')?.setValidators([Validators.required, Validators.min(1)]);
      newProduct.get('subUnits')?.setValidators([Validators.required, Validators.min(1)]);
    }

    productId?.updateValueAndValidity();
    productName?.updateValueAndValidity();
    newControls.forEach(control => control?.updateValueAndValidity());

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
    });

    this.updatePriceByUnit(index);
  }

  onUnitTypeChanged(index: number): void {
    this.updatePriceByUnit(index);
  }

  updatePriceByUnit(index: number): void {
    const row = this.itemsFormArray.at(index);
    const raw = row.getRawValue() as any;

    if (raw.mode !== 'existing' || !raw.productId) return;

    const product = this.products().find(p => p.id === raw.productId);
    if (!product) return;

    const mainPrice = Number((product as any).purchasePricePerMainUnit) || 0;

    if (raw.unitType === 'MainUnit') {
      row.patchValue({ originalUnitPrice: mainPrice });
      return;
    }

    const unitsPerMain = this.getUnitsPerMain(product);

    row.patchValue({
      originalUnitPrice: unitsPerMain > 0 ? mainPrice / unitsPerMain : mainPrice,
    });
  }

  getProductUnitLabel(index: number): string {
    const row = this.itemsFormArray.at(index).getRawValue() as any;

    if (row.mode === 'new') {
      const p = row.newProduct;
      return row.unitType === 'MainUnit'
        ? p?.mainUnitName || 'رئيسية'
        : p?.subUnitName || 'فرعية';
    }

    const product = this.products().find(p => p.id === row.productId);

    if (!product) {
      return row.unitType === 'MainUnit' ? 'رئيسية' : 'فرعية';
    }

    return row.unitType === 'MainUnit'
      ? ((product as any).mainUnitName || 'رئيسية')
      : ((product as any).subUnitName || 'فرعية');
  }

  rowDiscount(item: any): number {
    const price = Number(item.originalUnitPrice) || 0;
    const percent = Number(item.discountPercentage) || 0;
    const amount = Number(item.discountAmount) || 0;

    if (percent > 0) return price * percent / 100;
    if (amount > 0) return amount;

    return 0;
  }

  rowFinalPrice(item: any): number {
    return Math.max(0, (Number(item.originalUnitPrice) || 0) - this.rowDiscount(item));
  }

  rowTotal(item: any): number {
    return this.rowFinalPrice(item) * (Number(item.quantity) || 0);
  }

 async submit(): Promise<void> {
    this.errors.set([]);
    this.purchaseForm.markAllAsTouched();
    this.refreshValues();

    const customErrors = this.validateBusinessRules();

    if (this.purchaseForm.invalid || customErrors.length) {
      const allErrors = [
        ...customErrors,
        ...(this.purchaseForm.invalid ? ['من فضلك راجع البيانات المطلوبة داخل الفاتورة'] : []),
      ];

      this.errors.set(allErrors);
      await this.showErrorsSwal(allErrors);
      return;
    }

    const account = this.selectedAccount();

    if (account && this.paidAmount() > account.currentBalance) {
      const balanceErrors = [
        `رصيد الحساب المالي غير كافٍ. المتاح: ${this.formatMoney(account.currentBalance)}`,
      ];

      this.errors.set(balanceErrors);
      await this.showErrorsSwal(balanceErrors);
      return;
    }

    const confirmed = await this.showConfirmOrderSwal();
    if (!confirmed) return;

    this.isSaving.set(true);

    try {
      const raw = this.purchaseForm.getRawValue();
      let supplierId = raw.selectedSupplierId;

      // 1. معالجة إنشاء المورد الجديد
      if (raw.supplierMode === 'new') {
        try {
          const res: any = await firstValueFrom(
            this.supplyService.createSupply(raw.newSupplier)
          );
          
          supplierId = res?.data?.id ?? res?.id ?? res?.data?.supplyId ?? res?.supplyId;
          
        } catch (supplierErr: any) {
          const supplierApiErrors = this.extractApiErrors(supplierErr);
          this.errors.set(supplierApiErrors);
          await this.showErrorsSwal(supplierApiErrors);
          this.isSaving.set(false);
          return;
        }
      }

      // التأكد من أن المورد تم تحديده أو إنشاؤه بنجاح
      if (!supplierId) {
        const supplierErrors = ['يجب تحديد المورد بشكل صحيح'];
        this.errors.set(supplierErrors);
        await this.showErrorsSwal(supplierErrors);
        return;
      }

      const itemsPayload: any[] = [];

      for (const item of raw.items as any[]) {
        let productId = item.productId;

        if (item.mode === 'new') {
          const productPayload: any = {
            name: item.newProduct.name,
            groupName: item.newProduct.groupName,
            mainUnitName: item.newProduct.mainUnitName,
            subUnitName: item.newProduct.subUnitName,
            mainUnits: Number(item.newProduct.mainUnits) || 0,
            subUnits: Number(item.newProduct.subUnits) || 0,
            currentStockInSubUnits: Number(item.newProduct.subUnits) || 0,
            purchasePricePerMainUnit: Number(item.originalUnitPrice) || 0,
            wholesalePricePerMainUnit: Number(item.newProduct.wholesalePricePerMainUnit) || 0,
            halfWholesalePricePerMainUnit: Number(item.newProduct.halfWholesalePricePerMainUnit) || 0,
            retailPricePerSubUnit: Number(item.newProduct.retailPricePerSubUnit) || 0,
            allowRetailSale: !!item.newProduct.allowRetailSale,
            isActive: true,
          };

          const createdProduct: any = await firstValueFrom(
            this.productService.CreateProduct(productPayload)
          );

          productId = createdProduct?.data?.id ?? createdProduct?.id ?? createdProduct?.data?.productId ?? createdProduct?.productId;
        }

        itemsPayload.push({
          productId,
          unitType: item.unitType,
          quantity: Number(item.quantity),
          originalUnitPrice: Number(item.originalUnitPrice),
          discountPercentage: Number(item.discountPercentage) > 0 ? Number(item.discountPercentage) : null,
          discountAmount: Number(item.discountAmount) > 0 ? Number(item.discountAmount) : null,
        });
      }

      const payload: CreateBuy = {
        supplierId,
        items: itemsPayload,
        supplierDiscount: Number(raw.supplierDiscount) || 0,
        extraExpenses: Number(raw.extraExpenses) || 0,
        paymentMode: raw.paymentMode,
        accountId: raw.accountId!,
        paidAmount: raw.paymentMode === 'Partial' ? Number(raw.paidAmountInput) || 0 : 0,
        notes: raw.notes || '',
        invoiceDate: new Date(raw.invoiceDate).toISOString(),
        isReturned: false,
        cashierId: Number(this.currentUserId()),
      };

      this.responseBuyoperation = await firstValueFrom(this.purchaseService.CreateBuyOperation(payload));

      await this.showSuccessSwal();
      this.printdata = this.responseBuyoperation.data;

      this.resetForm();
      await this.loadLookups();
    } catch (err: any) {
      console.error(err);
      const apiErrors = this.extractApiErrors(err);
      this.errors.set(apiErrors);
      await this.showErrorsSwal(apiErrors);
    } finally {
      this.isSaving.set(false);
    }
  }
onSupplierSelected(event: Event): void {
  const inputElement = event.target as HTMLInputElement;
  const selectedValue = inputElement.value.trim();

  const matchedSupplier = this.suppliers().find(
    (s) => s.name === selectedValue
  );

  if (matchedSupplier) {
    this.purchaseForm.get('selectedSupplierId')?.setValue(matchedSupplier.supplyId);
  } else {
    this.purchaseForm.get('selectedSupplierId')?.setValue(null);
  }

  this.purchaseForm.get('selectedSupplierId')?.markAsTouched();
}

getSupplierSearchText(supplyId: any): string {
  if (!supplyId) return '';
  const supplier = this.suppliers().find((s) => s.supplyId === supplyId);
  return supplier ? supplier.name : '';
}
  private async showErrorsSwal(errors: string[]): Promise<void> {
    await Swal.fire({
      icon: 'error',
      title: 'يوجد أخطاء في الفاتورة',
      html: `
        <div class="swal-errors-list" dir="rtl">
          ${errors.map(error => `
            <div class="swal-error-row">
              <span class="swal-error-icon">!</span>
              <span>${error}</span>
            </div>
          `).join('')}
        </div>
      `,
      confirmButtonText: 'مراجعة البيانات',
      customClass: {
        popup: 'crystal-swal-popup',
        title: 'crystal-swal-title',
        confirmButton: 'crystal-swal-confirm',
      },
      buttonsStyling: false,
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
      icon: 'question',
      title: 'تأكيد حفظ فاتورة الشراء',
      html: container, 
      showCancelButton: true,
      confirmButtonText: 'تأكيد الحفظ',
      cancelButtonText: 'رجوع للتعديل',
      reverseButtons: true,
      customClass: {
        popup: 'crystal-swal-popup crystal-swal-wide',
        title: 'crystal-swal-title',
        confirmButton: 'crystal-swal-confirm',
        cancelButton: 'crystal-swal-cancel',
      },
      buttonsStyling: false,
            didClose: () => {
        viewRef.destroy();
      }
    });

    return result.isConfirmed;
  }

  private async showSuccessSwal(): Promise<boolean> {
    const result = await Swal.fire({
      icon: 'success',
      title: 'تم حفظ الفاتورة بنجاح',
      html: `
        <div class="swal-success-box" dir="rtl">
          <p>تم تسجيل فاتورة الشراء وتحديث المخزون والحسابات بنجاح.</p>
          <strong>هل تريد طباعة الفاتورة الآن؟</strong>
        </div>
      `,
      showCancelButton: true,
      confirmButtonText: 'طباعة',
      cancelButtonText: 'إغلاق',
      reverseButtons: true,
      customClass: {
        popup: 'crystal-swal-popup',
        title: 'crystal-swal-title',
        confirmButton: 'crystal-swal-confirm',
        cancelButton: 'crystal-swal-cancel',
      },
      buttonsStyling: false,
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
    const raw = this.purchaseForm.getRawValue();

    if (raw.supplierMode === 'existing' && !raw.selectedSupplierId) {
      errors.push('يجب اختيار المورد');
    }

    if (raw.supplierMode === 'new' && !raw.newSupplier.name?.trim()) {
      errors.push('اسم المورد الجديد مطلوب');
    }

    if (!raw.items.length) {
      errors.push('يجب إضافة منتج واحد على الأقل');
    }

    raw.items.forEach((item: any, index: number) => {
      const rowNo = index + 1;

      if (!item.unitType) {
        errors.push(`السطر ${rowNo}: يجب اختيار وحدة الشراء`);
      }

      if (item.mode === 'existing' && !item.productId) {
        errors.push(`السطر ${rowNo}: يجب اختيار المنتج`);
      }

      if (item.mode === 'new') {
        if (!item.newProduct?.name?.trim()) {
          errors.push(`السطر ${rowNo}: اسم المنتج الجديد مطلوب`);
        }

        if (!item.newProduct?.groupName?.trim()) {
          errors.push(`السطر ${rowNo}: مجموعة المنتج مطلوبة`);
        }

        if ((Number(item.newProduct?.mainUnits) || 0) <= 0) {
          errors.push(`السطر ${rowNo}: عدد الوحدات الرئيسية مطلوب`);
        }

        if ((Number(item.newProduct?.subUnits) || 0) <= 0) {
          errors.push(`السطر ${rowNo}: عدد الوحدات الفرعية مطلوب`);
        }
      }

      const percent = Number(item.discountPercentage) || 0;
      const amount = Number(item.discountAmount) || 0;

      if (percent > 0 && amount > 0) {
        errors.push(`السطر ${rowNo}: لا يمكن استخدام خصم نسبة وخصم مبلغ معاً`);
      }

      if (percent > 100) {
        errors.push(`السطر ${rowNo}: نسبة الخصم لا يمكن أن تتجاوز 100%`);
      }

      if (this.rowDiscount(item) > Number(item.originalUnitPrice || 0)) {
        errors.push(`السطر ${rowNo}: الخصم أكبر من سعر الوحدة`);
      }
    });

    if (raw.paymentMode === 'Partial') {
      if ((raw.paidAmountInput || 0) <= 0) {
        errors.push('يجب إدخال مبلغ مدفوع في الدفع الجزئي');
      }

      if ((raw.paidAmountInput || 0) >= this.netTotal()) {
        errors.push('الدفع الجزئي يجب أن يكون أقل من الإجمالي');
      }
    }

    return errors;
  }

  private createItemGroup(): FormGroup {
    return this.fb.group({
      mode: this.fb.nonNullable.control<ItemMode>('existing'),
      productId: this.fb.control<number | null>(null, [Validators.required]),
      productName: this.fb.nonNullable.control('', [Validators.required]),
      unitType: this.fb.nonNullable.control<UnitType>('MainUnit', [Validators.required]),
      quantity: this.fb.nonNullable.control(1, [Validators.required, Validators.min(1)]),
      originalUnitPrice: this.fb.nonNullable.control(0, [Validators.required, Validators.min(0)]),
      discountPercentage: this.fb.control<number | null>(null, [Validators.min(0), Validators.max(100)]),
      discountAmount: this.fb.control<number | null>(null, [Validators.min(0)]),
      newProduct: this.fb.group({
        name: [''],
        groupName: [''],
        mainUnitName: [''],
        subUnitName: [''],
        mainUnits: [1],
        subUnits: [1],
        wholesalePricePerMainUnit: [0],
        halfWholesalePricePerMainUnit: [0],
        retailPricePerSubUnit: [0],
        allowRetailSale: [true],
      }),
    });
  }

   getSupplierName(raw: any): string {
    if (raw.supplierMode === 'new') {
      return raw.newSupplier?.name || 'مورد جديد';
    }

    const supplier = this.suppliers().find(s => s.supplyId === raw.selectedSupplierId);
    return supplier?.name ?? 'غير محدد';
  }

   getPaymentModeText(mode: PaymentMode): string {
    switch (mode) {
      case 'Cash':
        return 'نقدي';
      case 'Credit':
        return 'تحويل بنكي';
      case 'Partial':
        return 'جزئي / آجل';
      default:
        return 'غير محدد';
    }
  }

  private formatMoney(value: number): string {
    return new Intl.NumberFormat('ar-EG', {
      style: 'currency',
      currency: 'EGP',
      maximumFractionDigits: 0,
    }).format(Number(value) || 0);
  }

  private extractApiErrors(err: any): string[] {
    const body = err?.error;

    if (Array.isArray(body?.errors)) {
      return body.errors;
    }

    if (body?.errors && typeof body.errors === 'object') {
      return Object.values(body.errors).flat().map(String);
    }

    if (typeof body?.message === 'string') {
      return [body.message];
    }

    if (typeof body?.error === 'string') {
      return [body.error];
    }

    return ['حدث خطأ أثناء حفظ فاتورة الشراء'];
  }

  private getUnitsPerMain(product: any): number {
    if (product.unitsPerMainUnit && Number(product.unitsPerMainUnit) > 0) {
      return Number(product.unitsPerMainUnit);
    }

    const mainUnits = Number(product.mainUnits) || 0;
    const subUnits = Number(product.subUnits) || 0;

    if (mainUnits > 0 && subUnits > 0) {
      return Math.max(1, Math.round(subUnits / mainUnits));
    }

    return 1;
  }

  private resetForm(): void {
    this.purchaseForm.reset({
      supplierMode: 'existing',
      selectedSupplierId: null,
      supplierDiscount: 0,
      extraExpenses: 0,
      paymentMode: 'Cash',
      accountId: null,
      paidAmountInput: 0,
      notes: '',
      invoiceDate: this.toInputDateTime(new Date()),
      cashierId: 4,
    });

    this.itemsFormArray.clear();
    this.addRow();
    this.errors.set([]);
    this.refreshValues();
  }

  private refreshValues(): void {
    this.formValues.set(this.purchaseForm.getRawValue());
  }

  private toInputDateTime(date: Date): string {
    const pad = (v: number) => String(v).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }



  public async handleSaveSuccess(): Promise<void> {
  const wantsToPrint = await this.showSuccessSwal();

  if (wantsToPrint) {
    this.printReceipt();
  }
}


printReceipt() {

  const rawForm = this.purchaseForm.getRawValue();

  const supplierName =
    this.getSupplierName(rawForm) || 'مورد_غير_محدد';

  const invoiceDate =
    this.purchaseForm.controls.invoiceDate.value;

  const formattedDate = invoiceDate
    ? new Date(invoiceDate).toISOString().slice(0, 10)
    : new Date().toISOString().slice(0, 10);

  const originalTitle = document.title;

  const invoiceId =
    this.printdata?.id ?? 'NEW';

  document.title =
    `فاتورة_شراء_${supplierName}_${formattedDate}_ رقم الفاتورة#${invoiceId}`;

  window.print();

  setTimeout(() => {
    document.title = originalTitle;
  }, 1000);
}
}

