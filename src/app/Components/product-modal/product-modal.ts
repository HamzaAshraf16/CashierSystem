import { Component, computed, effect, inject, input, model, output, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ProductServices } from '../../Shared/Services/Product/productservices';
import Swal from 'sweetalert2';
import { IProduct } from '../../Shared/Interfaces/iproduct';

@Component({
  selector: 'app-product-modal',
  imports: [ReactiveFormsModule],
  templateUrl: './product-modal.html',
  styleUrl: './product-modal.css',
})
export class ProductModal {
  private fb = inject(NonNullableFormBuilder);
  private _productServices = inject(ProductServices);

  isOpen = model<boolean>(false);
  isEditMode = input<boolean>(false);
  productData = input<any>(null);
  save = output<any>();
  isLoading = signal<boolean>(false);

  productForm = this.fb.group({
    id: [0],
    name: ['', [Validators.required]],
    mainUnitName: ['', [Validators.required]],
    subUnitName: ['', [Validators.required]],
    mainUnitNum: [0, [Validators.required, Validators.min(0)]],
    subUnitNum: [0, [Validators.required, Validators.min(0)]],
    unitsSubPerMainUnit: [1, [Validators.required, Validators.min(1)]],
    purchasePricePerMainUnit: [0, [Validators.required, Validators.min(0)]],
    wholesalePricePerMainUnit: [0, [Validators.required, Validators.min(0)]],
    halfWholesalePricePerMainUnit: [0, [Validators.required, Validators.min(0)]],
    retailPricePerSubUnit: [0, [Validators.required, Validators.min(0)]],
    allowRetailSale: [true],
    isActive: [true],
    group:['']
  });

  private formValueSignal = signal(this.productForm.getRawValue());

  subUnitNum = computed(() => {
    const values = this.formValueSignal();

    const mainUnitNum = values.mainUnitNum || 0;
    const unitsSubPerMainUnit = values.unitsSubPerMainUnit || 1;

    return mainUnitNum * unitsSubPerMainUnit;
  });

  constructor() {
    this.productForm.valueChanges.subscribe(() => {
      this.formValueSignal.set(this.productForm.getRawValue());
    });

    effect(() => {
      if (!this.isOpen()) return;

      const data = this.productData();

      if (this.isEditMode() && data) {
        this.productForm.patchValue({
          id: data.id || 0,
          name: data.name || '',
          mainUnitName: data.mainUnitName || '',
          subUnitName: data.subUnitName || '',
          mainUnitNum: data.mainUnitNum,
          subUnitNum:data.subUnitNum,
          unitsSubPerMainUnit:data.unitsSubPerMainUnit,
          purchasePricePerMainUnit: data.purchasePricePerMainUnit || 0,
          wholesalePricePerMainUnit: data.wholesalePricePerMainUnit || 0,
          halfWholesalePricePerMainUnit: data.halfWholesalePricePerMainUnit || 0,
          retailPricePerSubUnit: data.retailPricePerSubUnit || 0,
          allowRetailSale: data.allowRetailSale ?? true,
          isActive: data.isActive ?? true,
          group:data.group ?? ''
        });
      } else {
        this.productForm.reset({
          id: 0,
          name: '',
          mainUnitName: '',
          subUnitName: '',
          mainUnitNum: 0,
          subUnitNum:0,
          purchasePricePerMainUnit: 0,
          wholesalePricePerMainUnit: 0,
          halfWholesalePricePerMainUnit: 0,
          retailPricePerSubUnit: 0,
          allowRetailSale: true,
          isActive: true,
          group:''
        });
      }

      this.formValueSignal.set(this.productForm.getRawValue());
    });
  }

  closeModal() {
    this.isOpen.set(false);
  }

  onSubmit() {
    if (this.productForm.invalid) {
      this.productForm.markAllAsTouched();
      return;
    }

    this.isLoading.set(true);

    const raw = this.productForm.getRawValue();

    const finalProductPayload: IProduct = {
      id: raw.id,
      name: raw.name,
      mainUnitName: raw.mainUnitName,
      subUnitName: raw.subUnitName,
      subUnitNum:this.subUnitNum(),
      mainUnitNum: raw.mainUnitNum,
      purchasePricePerMainUnit: raw.purchasePricePerMainUnit,
      wholesalePricePerMainUnit: raw.wholesalePricePerMainUnit,
      halfWholesalePricePerMainUnit: raw.halfWholesalePricePerMainUnit,
      retailPricePerSubUnit: raw.retailPricePerSubUnit,
      allowRetailSale: raw.allowRetailSale,
      isActive: raw.isActive,
      createdAt: '',
      updatedAt: '',
      group:raw.group
    };

    if (this.isEditMode()) {
      this._productServices.updateProduct(finalProductPayload.id, finalProductPayload).subscribe({
        next: (response) => {
          this.isLoading.set(false);
          this.save.emit(response || finalProductPayload);
          this.closeModal();
        },
        error: (err) => {
          this.isLoading.set(false);
          Swal.fire({
            icon: 'error',
            title: 'خطأ',
            text: 'فشل تحديث بيانات المنتج، يرجى المحاولة لاحقاً',
            background: '#1a1a2e',
            color: '#ffffff',
          });
        },
      });
    } else {
      const { id, ...postPayload } = finalProductPayload;

      this._productServices.CreateProduct(postPayload).subscribe({
        next: (response) => {
          this.isLoading.set(false);
          this.save.emit(response);
          this.closeModal();
        },
        error: (err) => {
          this.isLoading.set(false);
          console.error(err);
          Swal.fire({
            icon: 'error',
            title: 'خطأ',
            text: 'فشل حفظ المنتج الجديد، يرجى التحقق من المدخلات',
            background: '#1a1a2e',
            color: '#ffffff',
          });
        },
      });
    }
  }
}