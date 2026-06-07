import { DetailsModal } from './../details-modal/details-modal';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { Sale } from '../../Shared/Services/saleOperation/sale';
import { SaleOperationList } from '../../Shared/Interfaces/sale';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { NgxPaginationModule } from 'ngx-pagination'; 
import Swal from 'sweetalert2'; // 🟢 استيراد المكتبة مباشرة

@Component({
  selector: 'app-sales-invoices',
  imports: [DatePipe,CurrencyPipe,RouterLink,FormsModule,DetailsModal,NgxPaginationModule],
  templateUrl: './sales-invoices.html',
  styleUrl: './sales-invoices.css',
})
export class SalesInvoices implements OnInit {
  private _SaleServices=inject(Sale)
  SaleOperationList = signal<SaleOperationList[]>([]);
  currentPage: number = 1; 
  totalSalesCount = computed(() => this.SaleOperationList().length);
  totalSalesVolume = computed(() => {return this.SaleOperationList().reduce((sum, sale) => sum + sale.netTotal, 0);});
  totalDebts = computed(() => {
  return this.SaleOperationList()
    .filter(sale => sale.paymentMode === 'Partial')
    .reduce((sum, sale) => sum + sale.remainingAmount, 0);
});
ReturndSale = computed(() => {
  return this.SaleOperationList()
    .filter(sale => sale.isReturned == true).length;
});

  searchQuery = signal<string>('');
  selectedPaymentMode = signal<string>('');
  selectedStatus = signal<string>('');
  selectedDate = signal<string>('');
  filteredSales = computed(() => {
    let list = this.SaleOperationList();
    const search = this.searchQuery().trim().toLowerCase();
    const payment = this.selectedPaymentMode();
    const status = this.selectedStatus();
    const date = this.selectedDate();

    // 🔍 أ) الفلترة بنص البحث (رقم الفاتورة أو اسم العميل)
    if (search) {
      list = list.filter(sale => 
        sale.id.toString().includes(search) || (sale.customerName && sale.customerName.toLowerCase().includes(search))
      );
    }

    // 💳 ب) الفلترة بطريقة الدفع
    if (payment) {
      list = list.filter(sale => sale.paymentMode === payment);
    }

    // 📊 ج) الفلترة بحالة الفاتورة (مكتملة، عليها متبقي، مرتجعة...)
    if (status) {
      list = list.filter(sale => {
        if (status === 'completed') return !sale.isReturned && sale.remainingAmount === 0;
        if (status === 'hasRemaining') return sale.remainingAmount > 0;
        if (status === 'fullReturned') return sale.isReturned; // حسب منطق الـ API لديك
        if (status === 'partialReturned'){
          for (let ele in sale.items) {
            return sale.items[ele].isReturned==true;
          }
        }
      
           return true;
      });
    }

  if (date) {
  // نقوم بتوحيد شكل التاريخ القادم من الفلتر ليكون بفواصل شرطة '-'
  const formattedFilterDate = date.replace(/\//g, '-'); 

  list = list.filter(sale => {
    if (!sale.invoiceDate) return false;
    
    // توحيد شكل تاريخ الفاتورة الأصلية أيضاً وتبسيط المقارنة
    const formattedInvoiceDate = sale.invoiceDate.replace(/\//g, '-');
    
    return formattedInvoiceDate.startsWith(formattedFilterDate);
  });
}

    return list;
  });

  ngOnInit(): void {
      this.loadData();
  }
loadData():void{
this._SaleServices.GetData().subscribe({
        next:(response:SaleOperationList[])=>{
          this.SaleOperationList.set(response)
        },
        error:(err)=>{
          console.log(err);
        }
      })
    }

selectedSaleForDetails = signal<any>(null);

  openDetails(sale: any) {
    this.selectedSaleForDetails.set(sale);
  }

  closeDetails() {
    this.selectedSaleForDetails.set(null); 
  }


  exportToExcel():void {

  const currentData = this.filteredSales();

  if (!currentData || currentData.length === 0) {
    alert('لا توجد بيانات متاحة للتصدير حالياً!');
    return;
  }

  // 2. تحديث عناوين الأعمدة لتشمل تفاصيل المنتجات والخصومات والمصاريف الكلية
 
  const headers = [
    'رقم الفاتورة',
    'تاريخ الفاتورة',
    'وقت الفاتورة',
    'اسم العميل',
    'طريقة الدفع',
    'اسم المنتج',
    'الكمية المباعة',
    'سعر القطعة النهائي',
    'خصم صنف فرعي',
    'إجمالي الصنف',
    'خصم الفاتورة الكلي',
    'مصاريف الفاتورة الإضافية',
    'صافي الفاتورة النهائي',
    'المبلغ المدفوع',
    'المبلغ المتبقي'
  ];

  // 3. بناء الأسطر تفصيلياً (كل منتج داخل الفاتورة سيأخذ سطر مستقل يحمل بيانات الفاتورة الأم)
 const rows: any[] = [];

  currentData.forEach(sale => {
    // توحيد نصوص الدفع
    let paymentModeText = 'نقدي';
    if (sale.paymentMode === 'Partial') paymentModeText = 'آجل';
    else if (sale.paymentMode === 'Credit') paymentModeText = 'تحويل';

    // حساب المدفوع الكلي للفاتورة
    const totalPaid = sale.netTotal - sale.remainingAmount;

    // التأكد من وجود منتجات داخل الفاتورة لتفصيصها
    if (sale.items && sale.items.length > 0) {
      sale.items.forEach((item: any) => {
        rows.push([
          `#${sale.id}`,                                                 // رقم الفاتورة
          new Date(sale.invoiceDate).toLocaleDateString('zh-CN'),         // تاريخ الفاتورة
          new Date(sale.invoiceDate).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }), // وقت الفاتورة
          sale.customerName ?? 'عميل نقدي',                              // اسم العميل
          paymentModeText,                                               // طريقة الدفع
          item.productName,                                              // اسم المنتج
          item.quantity,                                                 // الكمية المباعة
          item.finalUnitPrice,                                           // سعر القطعة النهائي
          item.discountAmount || 0,                                      // خصم صنف فرعي
          item.totalPrice,                                               // إجمالي الصنف
          sale.InvoiceDiscountAmount || 0,                               // خصم الفاتورة الكلي
          sale.ExtraExpenses || 0,                                       // مصاريف الفاتورة الإضافية
          sale.netTotal,                                                 // صافي الفاتورة النهائي
          totalPaid,                                                     // المبلغ المدفوع
          sale.remainingAmount || 0                                      // المبلغ المتبقي
        ]);
      });
    } else {
      // حالة احتياطية: إذا كانت الفاتورة فارغة من المنتجات لسبب ما، يتم تسجيل بيانات الفاتورة مع ترك خانات المنتجات فارغة (-)
      rows.push([
        `#${sale.id}`,
        new Date(sale.invoiceDate).toLocaleDateString('zh-CN'),
        new Date(sale.invoiceDate).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
        sale.customerName ?? 'عميل نقدي',
        paymentModeText,
        'لا توجد منتجات مسجلة', // اسم المنتج
        '-',                    // الكمية المباعة
        '-',                    // سعر القطعة النهائي
        '-',                    // خصم صنف فرعي
        '-',                    // إجمالي الصنف
        sale.InvoiceDiscountAmount || 0,
        sale.ExtraExpenses || 0,
        sale.netTotal,
        totalPaid,
        sale.remainingAmount || 0
      ]);
    }
  });

  // 4. تحويل المصفوفة إلى صيغة التشفير النصي CSV مع تنظيف النصوص لمنع تشتت الأعمدة
// 4. تحويل مصفوفة الصفوف إلى نص، وتم تغيير الفاصلة إلى (;) ليتوافق مع إعدادات Excel الإقليمية وينفصل كل بيان في عمود خاص به
  const csvContent = [headers, ...rows]
    .map(e => e.map((value: any) => `"${String(value).replace(/"/g, '""')}"`).join(";")) // 🟢 تم التعديل هنا إلى ;
.join("\r\n");

  // 5. حماية الحروف العربية باستخدام الـ BOM (Byte Order Mark) لفتحها على Excel مباشرة بدون مشاكل
  const BOM = new Uint8Array([0xEF, 0xBB, 0xBF]);
  const blob = new Blob([BOM, csvContent], { type: 'text/csv;charset=utf-8;' });

  // 6. تحميل الملف تلقائياً للمستخدم
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  const formattedDate = new Date().toISOString().split('T')[0];
  
  link.setAttribute('href', url);
  link.setAttribute('download', `تقرير_المبيعات_التفصيلي_${formattedDate}.csv`);
  link.style.visibility = 'hidden';
  
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

triggerReturn(item: SaleOperationList) {
  
    Swal.fire({
      title: 'هل أنت متأكد؟',
      text: `هل تريد إرجاع الفاتورة رقم #${item.id}؟`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#00e676', // اللون الأخضر المعتمد في نظام الكاشير لديكِ
      cancelButtonColor: '#d33',     // اللون الأحمر للمنع/الإلغاء
      confirmButtonText: 'نعم، قم بالمرتجع',
      cancelButtonText: 'إلغاء',
      background: '#1a1a2e',         // خلفية داكنة متناسقة مع شاشتك (Dark Mode)
      color: '#ffffff',              // لون النص أبيض ليظهر بوضوح
      iconColor: '#ffc107'           // لون علامة التحذير الأصفر
    }).then((result) => {
      // إذا ضغط المستخدم على زر "نعم"
      if (result.isConfirmed) {
        this._SaleServices.ReturnInvoice(item.id,item.cashierId).subscribe({
          next:(response)=>{
           Swal.fire({
          title: 'تم المرتجع!',
          text: 'تم تسجيل الفاتورة كمرتجع بنجاح.',
          icon: 'success',
          confirmButtonText: 'موافق',
          background: '#1a1a2e',
          color: '#ffffff',
          confirmButtonColor: '#00e676'
        });
        this.loadData();
          },
          error:(err)=>{
            if(err.error.errors[0]=='هذه الفاتورة تم إرجاعها بالكامل بالفعل مسبقاً'){
              Swal.fire({
          title: 'هذه الفاتورة تم إرجاعها بالكامل بالفعل مسبقاً',
          text: 'فشلت العملية',
          icon: 'error',
          confirmButtonText: 'إغلاق',
          background: '#1a1a2e',
          color: '#ffffff',
          confirmButtonColor: '#ff0000'
              });
            }else{
                Swal.fire({
          title: ' حدث خطأ اثناء الاسترجاع!',
          text: 'فشلت العملية',
          icon: 'error',
          confirmButtonText: 'إغلاق',
          background: '#1a1a2e',
          color: '#ffffff',
          confirmButtonColor: '#ff0000'
        });

            }
             
          }
        })
      }
    });
  }
printReceipt(item: SaleOperationList) {
const customerName = item?.customerName || 'عميل_نقدي';
  const invoiceDate = item?.invoiceDate;
  const formattedDate = invoiceDate ? new Date(invoiceDate).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10);
  const invoiceId = item?.id ?? 'NEW_SALE';
  const title = `فاتورة_مبيعات_${customerName}_${formattedDate}_#${invoiceId}`;

  const numsubTotal = Number(item?.subTotal ?? (item as any)?.subTotal ?? 0);
  const numDiscount = Number(item?.InvoiceDiscountAmount ?? (item as any)?.invoiceDiscountAmount ?? 0);
  const numExpenses = Number(item?.ExtraExpenses ?? (item as any)?.extraExpenses ?? 0);
  const numNetTotal = Number(item?.netTotal ?? 0);
  const numPaidAmount = Number(item?.paidAmount ?? 0);
  const numRemainingAmount = Number(item?.remainingAmount ?? 0);
  const cashierName = item?.cashierName || 'غير محدد';
  let paymentModeStr = 'نقدي (كاش)';
  const pMode = item?.paymentMode;
  if (pMode === 'Credit') paymentModeStr = 'تحويل بنكي';
  if (pMode === 'Partial') paymentModeStr = 'آجل (جزئي)';

  const formattedInvoiceDate = invoiceDate ? new Date(invoiceDate).toLocaleString('sv-SE').slice(0, 16) : '';

  let itemsHtml = '';
  const invoiceItems = item?.items ?? (item as any)?.Items;
  if (invoiceItems && Array.isArray(invoiceItems)) {
    invoiceItems.forEach((p: any) => {
      const uPriceNum = p?.finalUnitPrice ?? p?.FinalUnitPrice ?? p?.unitPrice ?? p?.UnitPrice ?? 0;
      const tPriceNum = p?.totalPrice ?? p?.TotalPrice ?? 0;
      
      const uPrice = uPriceNum.toLocaleString('en-US', { maximumFractionDigits: 0 });
      const tPrice = tPriceNum.toLocaleString('en-US', { maximumFractionDigits: 0 });
      const pName = p?.productName || p?.ProductName || 'صنف غير معرف';
      const pQty = p?.quantity ?? p?.Quantity ?? 0;

      itemsHtml += `
        <tr>
          <td class="td-name"><span class="print-item-main-title">${pName}</span></td>
          <td class="td-qty">${pQty}</td>
          <td class="td-price">${uPrice}</td>
          <td class="td-total">${tPrice}</td>
        </tr>
      `;
    });
  }

  // 1️⃣ فتح نافذة (Tab) جديدة في المتصفح
  const printWindow = window.open('', '_blank', 'width=800,height=900');
  if (!printWindow) {
    alert('الرجاء السماح بالنوافذ المنبثقة (Pop-ups) في المتصفح لتتمكن من الطباعة');
    return;
  }

  // 2️⃣ كتابة مستند الـ HTML مع التأكد من إزالة الـ Backslash لقراءة المتغيرات برمجياً
  printWindow.document.write(`
    <html dir="rtl">
    <head>
      <title>${title}</title>
      <style>
      .text{
          text-align: right;      
      }
        @page { 
          margin: 0mm !important; 
          size: auto;
        }
        body {
          margin: 0 !important;
          padding: 0 !important;
          background: #ffffff !important;
          color: #000000 !important;
          direction: rtl !important;
          font-family: 'Segoe UI', Cairo, Arial, sans-serif !important;
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
        }
        
        #receipt-print-zone {
          display: block !important;
          width: 76mm !important;
          max-width: 76mm !important;
          margin: 0 auto !important;
          padding: 4mm 2mm !important;
          box-sizing: border-box !important;
          background: #fff !important;
          color: #000 !important;
          font-size: 11px !important;
        }

        .receipt-header-container { text-align: center; margin-bottom: 4px; }
        .receipt-header-container h2 { margin: 0 0 2px; font-size: 15px; font-weight: 800; }
        
        .print-dashed-line {
          display: block !important;
          border: none !important;
          border-top: 1px dashed #000 !important;
          margin: 5px 0 !important;
          height: 0 !important;
          width: 100% !important;
        }
        .receipt-metadata-container p{
          display: flex !important;
          justify-content: flex-start !important;
          align-items: baseline !important;
          margin: 3px 0 !important;
          font-size: 10.5px !important;
          line-height: 1.4 !important;
        }
        
        .receipt-totals-print-block p {
          display: flex !important;
          justify-content: space-between !important;
          align-items: baseline !important;
          margin: 3px 0 !important;
          font-size: 10.5px !important;
          line-height: 1.4 !important;
        }

        .receipt-metadata-container p span,
        .receipt-totals-print-block p span {
          color: #333;
          white-space: nowrap;
        }

        .receipt-metadata-container strong,
        .receipt-totals-print-block strong {
          font-weight: 700;
        }

        /* ── جدول الأصناف ── */
        .receipt-items-print-table {
          width: 100% !important;
          border-collapse: collapse !important;
          table-layout: fixed !important;
          margin: 6px 0 !important;
          font-size: 10.5px !important;
          display: table !important;
        }
        .receipt-items-print-table thead th {
          border-bottom: 1.5px solid #000 !important;
          padding: 3px 2px 5px !important;
          font-weight: 700 !important;
          font-size: 10px !important;
        }
        .receipt-items-print-table td {
          padding: 4px 2px !important;
          vertical-align: middle !important;
          word-break: break-word !important;
        }
        .receipt-items-print-table tbody tr + tr td {
          border-top: 0.5px dashed #ccc !important;
        }

        /* تحديد مساحات الأعمدة بدقة لمنع التداخل */
        .td-name  { width: 42% !important; text-align: right !important; }
        .td-qty   { width: 13% !important; text-align: center !important; }
        .td-price { width: 22% !important; text-align: center !important; }
        .td-total { width: 23% !important; text-align: left !important; }

        .print-item-main-title {
          display: block !important;
          font-weight: 600 !important;
          font-size: 10px !important;
          line-height: 1.35 !important;
        }

        .td-qty, .td-price, .td-total {
          white-space: nowrap !important;
        }

        /* ── الإجماليات والأسعار ── */
        .receipt-totals-print-block { margin: 4px 0; }

        .print-net-total-row {
          display: flex !important;
          justify-content: space-between !important;
          align-items: center !important;
          border: 1.5px solid #000 !important;
          padding: 5px 7px !important;
          margin: 7px 0 !important;
          font-size: 12px !important;
          font-weight: 800 !important;
          background: #f5f5f5 !important;
        }

        .receipt-footer-container {
          text-align: center;
          margin-top: 8px;
          font-size: 9.5px;
          line-height: 1.5;
        }
        .text-danger { color: #dc3545 !important; }
        
        tr, td, th { page-break-inside: avoid; }
      </style>
    </head>
    <body>

      <div id="receipt-print-zone">
        <div class="receipt-header-container">
          <h2>كريستال للأدوات المنزلية</h2>
          <p>فاتورة بيع مواد / بضائع</p>
          <p>رقم الفاتورة #${invoiceId}</p>
          <div class="print-dashed-line"></div>
        </div>

        <div class="receipt-metadata-container">
          <p><span>اسم العميل:</span><strong>${customerName}</strong></p>
          <p><span>طريقة الدفع:</span><strong>${paymentModeStr}</strong></p>
          <p><span>تاريخ الفاتورة:</span><strong>${formattedInvoiceDate}</strong></p>
          <p><span>الموظف المسؤول:</span><strong>${cashierName}</strong></p>
        </div>

        <div class="print-dashed-line"></div>

        <table class="receipt-items-print-table">
          <thead>
            <tr>
              <th style="text-align:right; width: 42%">الصنف</th>
              <th style="text-align:center; width: 13%">الكمية</th>
              <th style="text-align:center; width: 22%">سعر الوحدة</th>
              <th style="text-align:left; width: 23%">الإجمالي</th>
            </tr>
          </thead>
          <tbody>
            ${itemsHtml}
          </tbody>
        </table>

        <div class="print-dashed-line"></div>

        <div class="receipt-totals-print-block">
          <p><span>الإجمالي قبل الخصم:</span><strong>${numsubTotal} ج.م</strong></p>
          <p><span>إجمالي الخصم:</span><strong>${numDiscount} ج.م</strong></p>
          <p><span>مصاريف إضافية / لوجستية:</span><strong>${numExpenses} ج.م</strong></p>
          
          <div class="print-dashed-line"></div>
          
          <div class="print-net-total-row">
            <span>الصافي النهائي:</span>
            <strong class="net-price-badge">${numNetTotal} ج.م</strong>
          </div>
          
          <p><span>المبلغ المدفوع:</span><strong>${numPaidAmount} ج.م</strong></p>
          <p><span>المتبقي (المديونية):</span><strong class="text-danger">${numRemainingAmount} ج.م</strong></p>
        </div>

        <div class="receipt-footer-container">
          <div class="print-dashed-line"></div>
          <p style="font-weight: bold; font-size:11px; margin-bottom: 4px;">شكراً لزيارتكم كريستال 💎</p>
          <p>تم إصدار ومراجعة المستند آلياً بواسطة نظام كريستال لإدارة المبيعات والمخازن</p>
        </div>
      </div>

      <script>
        window.onload = function() {
          window.print();
          setTimeout(function() { window.close(); }, 300);
        };
      <\/script>

    </body>
    </html>
  `);
  printWindow.document.close();
}
}

