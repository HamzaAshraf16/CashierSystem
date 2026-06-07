import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { ProductServices } from '../../Shared/Services/Product/productservices';
import { IProduct } from '../../Shared/Interfaces/iproduct';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import Swal from 'sweetalert2';
import { NgxPaginationModule } from 'ngx-pagination';
import { ProductModal } from '../product-modal/product-modal';

@Component({
  selector: 'app-product',
  imports: [DatePipe,CurrencyPipe,FormsModule,NgxPaginationModule,ProductModal],
  templateUrl: './product.html',
  styleUrl: './product.css',
})
export class Product implements OnInit{
  private _productservices=inject(ProductServices)
  ProductList=signal<IProduct[]>([])
  searchQuery = signal<string>('');
  selectedStatus = signal<string>('');
  selectedMainUnit = signal<string>('');
  selectedSubUnit = signal<string>('');
  currentPage:number=1;
  isModalOpen = signal<boolean>(false);
  isEditMode = signal<boolean>(false);
  selectedProduct = signal<IProduct | null>(null);
  productCount=computed(()=>this.ProductList().length)
  totalAvailableProducts = computed(() => {
    return this.ProductList().filter(p => p.isActive === true && p.subUnitNum > 0 && p.mainUnitNum > 1).length;                           
  });
  totalLowStockProducts = computed(() => {
    return this.ProductList().filter(p =>p.isActive === true && p.subUnitNum > 0 && p.mainUnitNum <= 4).length;
  });
  totalOutOfStockProducts = computed(() => {
    return this.ProductList().filter(p =>p.isActive === true && p.subUnitNum <= 0 && p.mainUnitNum<=0).length;
  });

  totalbuyProduct = computed(() => {
    return this.ProductList().reduce((acc, p) => {
      const stock = p.mainUnitNum || 0;
      const price = p.purchasePricePerMainUnit || 0;
      return acc + (stock * price);
    }, 0);
  });

  totalsellMain = computed(() => {
    return this.ProductList().reduce((acc, p) => {
      const stock = p.mainUnitNum || 0;
      const price = p.wholesalePricePerMainUnit || 0;
      return acc + (stock * price);
    }, 0);
  });

  totalsellhalf = computed(() => {
    return this.ProductList().reduce((acc, p) => {
      const stock = p.mainUnitNum || 0;
      const price = p.halfWholesalePricePerMainUnit || 0;
      return acc + (stock * price);
    }, 0);
  });

  totalsellSubunnit = computed(() => {
    return this.ProductList().reduce((acc, p) => {
      const stockInSub = p.subUnitNum || 0;
      const pricePerSub = p.retailPricePerSubUnit || 0;
      return acc + (stockInSub * pricePerSub);
    }, 0);
  });
  availablePercentage = computed(() => {
    const total = this.ProductList().length;
    if (total === 0) return 0;
     return Math.round((this.totalAvailableProducts() / total) * 100);
  });
  ngOnInit(): void {
      this.loadData();
  }


  loadData():void{
    this._productservices.getProduct().subscribe({
      next:(response)=>{
        console.log(response);
        
        this.ProductList.set(response)
      },
      error:(err)=>{
        console.log(err);
        
      }
    })
  }



availableMainUnits = computed(() => {
    const units = this.ProductList()
      .map(p => p.mainUnitName)
      .filter(name => name != null && name.trim() !== '');
    return [...new Set(units)]; 
  });

  availableSubUnits = computed(() => {
    const units = this.ProductList()
      .map(p => p.subUnitName)
      .filter(name => name != null && name.trim() !== '');
    return [...new Set(units)]; 
  });

  filteredProduct = computed(() => {
    let list = this.ProductList();
    
    const search = this.searchQuery().trim().toLowerCase();
    if (search) {
      list = list.filter(p => 
        p.id.toString().includes(search) || 
        (p.name && p.name.toLowerCase().includes(search)) || 
        (p.mainUnitName && p.mainUnitName.toLowerCase().includes(search)) || 
        (p.subUnitName && p.subUnitName.toLowerCase().includes(search)) ||
        (p.group && p.group.toLowerCase().includes(search))
      );
    }
    const statusFilter = this.selectedStatus();
    if (statusFilter) {
      list = list.filter(p => {
        if (statusFilter === 'outOfStock') return p.subUnitNum <= 0;
        if (statusFilter === 'inactive') return p.isActive === false;
        if (statusFilter === 'lowStock') return p.subUnitNum > 0 && p.mainUnitNum <= 1;
        if (statusFilter === 'available') return p.isActive && p.subUnitNum > 0 && p.mainUnitNum > 1;
        return true;
      });
    }

    const mainUnitFilter = this.selectedMainUnit();
    if (mainUnitFilter) {
      list = list.filter(p => p.mainUnitName === mainUnitFilter);
    }

    const subUnitFilter = this.selectedSubUnit();
    if (subUnitFilter) {
      list = list.filter(p => p.subUnitName === subUnitFilter);
    }

    return list;
  });


  exportToExcel(): void {
  const currentData = this.filteredProduct();

  if (!currentData || currentData.length === 0) {
    Swal.fire({
      title: 'لا توجد بيانات متاحة للتصدير حالياً!',
      text: 'فشلت العملية',
      icon: 'error',
      confirmButtonText: 'إغلاق',
      background: '#1a1a2e',
      color: '#ffffff',
      confirmButtonColor: '#ff0000'
    });
    return;
  }
  const headers = [
    'رقم المنتج',
    'اسم المنتج',
    'الوحدة الرئيسية',
    'الوحدة الفرعية',
    'القطع داخل الوحدة الرئيسية',
    'حالة المخزون',
    'البيع القطاعي',
    'المخزون الفرعي الكلي',
    'المخزون (بالوحدة الرئيسية)',
    'المتبقي (بالوحدة الفرعية)',
    'سعر الشراء / رئيسي',
    'سعر الجملة / رئيسي',
    'سعر نصف الجملة / رئيسي',
    'سعر القطاعي / فرعي',
    'تاريخ الإضافة',
    'تاريخ آخر تحديث'
  ];

  const rows: any[] = [];

  currentData.forEach(product => {
    let statusText = 'متاح';
    if (!product.isActive) statusText = 'غير نشط';
    else if (product.subUnitNum <= 0) statusText = 'نفد';
    else if (product.subUnitNum <= product.mainUnitNum) statusText = 'منخفض';

    rows.push([
      `#${product.id}`,                                                              
      product.name,                                                                  
      product.mainUnitName,                                                          
      product.subUnitName,                                                           
      product.mainUnitNum,                                                      
      statusText,                                                                    
      product.allowRetailSale ? 'بيع قطاعي متاح' : 'بيع قطاعي غير متاح',              
      product.subUnitNum,                                               
      product.purchasePricePerMainUnit,                                              
      product.wholesalePricePerMainUnit,                                             
      product.halfWholesalePricePerMainUnit,                                         
      product.retailPricePerSubUnit,                                                 
      new Date(product.createdAt).toLocaleDateString('zh-CN'),                        
      product.updatedAt ? new Date(product.updatedAt).toLocaleDateString('zh-CN') : '-'
    ]);
  });

  const csvContent = [headers, ...rows]
    .map(e => e.map((value: any) => `"${String(value).replace(/"/g, '""')}"`).join(";"))
    .join("\r\n");

  const BOM = new Uint8Array([0xEF, 0xBB, 0xBF]);
  const blob = new Blob([BOM, csvContent], { type: 'text/csv;charset=utf-8;' });

  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  const formattedDate = new Date().toISOString().split('T')[0];

  link.setAttribute('href', url);
  link.setAttribute('download', `تقرير_مخزون_المنتجات_التفصيلي_${formattedDate}.csv`);
  link.style.visibility = 'hidden';

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}


openProductModal(product: IProduct | null = null): void {
    if (product) {
      this.isEditMode.set(true);
      const calculatedUnitsSubPerMain = (product.subUnitNum / product.mainUnitNum);
      const productWithCalculatedData = {...product,unitsSubPerMainUnit: calculatedUnitsSubPerMain };
      this.selectedProduct.set(productWithCalculatedData); 
    } else {
      this.isEditMode.set(false);
      this.selectedProduct.set(null);   
    }
    this.isModalOpen.set(true);
  }

handleSaveProduct(savedData: any): void {
    if (this.isEditMode()) {
      this.ProductList.update(list => 
        list.map(p => p.id === savedData.id ? { ...savedData, updatedAt: new Date().toISOString() } : p)
      );
      Swal.fire({
        icon: 'success',
        title: 'تم التعديل بنجاح!',
        text: 'تم تحديث بيانات ومخزون المنتج بالسيستم',
        timer: 1500,
        showConfirmButton: false,
        background: '#1a1a2e',
        color: '#ffffff'
      });
      this.loadData();
    } else {
      const newProduct: IProduct = {
        ...savedData,
        id: this.ProductList().length + 1, 
        createdAt: new Date().toISOString()
      };

      this.ProductList.update(list => [newProduct, ...list]);

      Swal.fire({
        icon: 'success',
        title: 'تمت الإضافة!',
        text: 'تم تسجيل المنتج الجديد وتحديث لوحة التحكم الفورية',
        timer: 1500,
        showConfirmButton: false,
        background: '#1a1a2e',
        color: '#ffffff'
      });
      this.loadData();
    }
  }
 DeleteProduct(id: number): void {

  Swal.fire({
    title: 'هل أنت متأكد؟',
    text: 'سيتم حذف المنتج نهائياً من النظام',
    icon: 'warning',
    showCancelButton: true,
    confirmButtonText: 'نعم، احذف',
    cancelButtonText: 'إلغاء',
    confirmButtonColor: '#dc2626',
    cancelButtonColor: '#6b7280',
    background: '#1a1a2e',
    color: '#ffffff'
  }).then((result) => {
    if (result.isConfirmed) {

      this._productservices.DeleteProduct(id).subscribe({
        next: () => {

          Swal.fire({
            icon: 'success',
            title: 'تم الحذف بنجاح',
            text: 'تم حذف المنتج من النظام',
            timer: 1500,
            showConfirmButton: false,
            background: '#1a1a2e',
            color: '#ffffff'
          });

          this.loadData();
        },

        error: () => {

          Swal.fire({
            title: 'فشل الحذف',
            text: 'حدث خطأ أثناء حذف المنتج',
            icon: 'error',
            confirmButtonText: 'إغلاق',
            background: '#1a1a2e',
            color: '#ffffff',
            confirmButtonColor: '#dc2626'
          });

        }
      });

    }

  });

}
}

