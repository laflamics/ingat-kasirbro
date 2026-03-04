/**
 * Excel Export Utility - Comprehensive Report Generation
 * Exports data to Excel format using SheetJS
 * Supports both browser and Android via Capacitor
 */

import { Capacitor } from '@capacitor/core';
import { saveFileToStorage } from './permissionManager';

export interface ExcelSheet {
  name: string;
  data: any[];
  columns?: string[];
}

export const exportToExcel = async (sheets: ExcelSheet[], filename: string) => {
  try {
    console.log('[EXCEL] Starting export:', filename);
    console.log('[EXCEL] Platform:', Capacitor.getPlatform());
    
    const XLSX = await import('xlsx');
    const workbook = XLSX.utils.book_new();

    sheets.forEach(sheet => {
      const worksheet = XLSX.utils.json_to_sheet(sheet.data);
      if (sheet.columns) {
        const colWidths = sheet.columns.map(() => 15);
        worksheet['!cols'] = colWidths.map(width => ({ wch: width }));
      }
      XLSX.utils.book_append_sheet(workbook, worksheet, sheet.name);
    });

    // For native Android, use Capacitor Filesystem
    if (Capacitor.isNativePlatform()) {
      console.log('[EXCEL] Exporting to Android storage');
      try {
        const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
        const blob = new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
        
        const filepath = `${filename}_${Date.now()}.xlsx`;
        console.log('[EXCEL] Saving file:', filepath);
        const result = await saveFileToStorage(filepath, blob, 'DOWNLOADS');
        console.log('[EXCEL] ✅ Export successful:', result);
      } catch (androidError) {
        console.error('[EXCEL] ❌ Android export failed:', androidError);
        // Fallback to browser download
        console.log('[EXCEL] Falling back to browser download');
        XLSX.writeFile(workbook, `${filename}.xlsx`);
      }
    } else {
      // For browser, use standard download
      console.log('[EXCEL] Exporting to browser');
      XLSX.writeFile(workbook, `${filename}.xlsx`);
      console.log('[EXCEL] ✅ Export successful');
    }
  } catch (error) {
    console.error('[EXCEL] ❌ Export error:', error);
    throw new Error(`Gagal export Excel: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
};

// ========== MASTER DATA REPORTS ==========

export const exportProductList = (products: any[], categories: any[]) => {
  const data = products.map(product => ({
    'ID': product.id,
    'Nama Produk': product.name,
    'Kategori': categories.find(c => c.id === product.category)?.name || '-',
    'Harga Jual': product.price,
    'Harga Beli': product.cost || '-',
    'Stok': product.stock,
    'Barcode': product.barcode || '-',
    'Deskripsi': product.description || '-',
  }));

  return exportToExcel([{ name: 'Daftar Produk', data }], 'Daftar_Produk');
};

export const exportProductListWithBOM = (products: any[], categories: any[]) => {
  const data = products.map(product => ({
    'ID': product.id,
    'Nama Produk': product.name,
    'Kategori': categories.find(c => c.id === product.category)?.name || '-',
    'Harga Jual': product.price,
    'Harga Beli': product.cost || '-',
    'Stok': product.stock,
    'BOM': product.bom ? 'Ya' : 'Tidak',
    'Barcode': product.barcode || '-',
  }));

  return exportToExcel([{ name: 'Daftar Produk BOM', data }], 'Daftar_Produk_BOM');
};

export const exportCategoryList = (categories: any[]) => {
  const data = categories.map(cat => ({
    'ID': cat.id,
    'Nama Kategori': cat.name,
    'Warna': cat.color || '-',
    'Costing %': cat.costingPercentage || 0,
  }));

  return exportToExcel([{ name: 'Daftar Kategori', data }], 'Daftar_Kategori');
};

// ========== SALES REPORTS ==========

export const exportOrderList = (orders: any[], users: any[]) => {
  const data = orders
    .filter(o => o.status === 'completed')
    .map(order => ({
      'No. Pesanan': order.id,
      'Tanggal': new Date(order.createdAt).toLocaleDateString('id-ID'),
      'Kasir': users.find(u => u.id === order.userId)?.name || order.userName,
      'Pelanggan': order.customerName || '-',
      'Subtotal': order.subtotal,
      'Pajak': order.tax,
      'Diskon': order.discount,
      'Total': order.total,
      'Metode Pembayaran': order.paymentMethod || 'cash',
    }));

  return exportToExcel([{ name: 'Pesanan Penjualan', data }], 'Pesanan_Penjualan');
};

export const exportOrderItems = (orders: any[]) => {
  const data: any[] = [];

  orders
    .filter(o => o.status === 'completed')
    .forEach(order => {
      order.items?.forEach((item: any) => {
        data.push({
          'No. Pesanan': order.id,
          'Tanggal': new Date(order.createdAt).toLocaleDateString('id-ID'),
          'Nama Item': item.productName,
          'Qty': item.quantity,
          'Harga Satuan': item.price,
          'Subtotal': item.subtotal,
        });
      });
    });

  return exportToExcel([{ name: 'Detail Item Pesanan', data }], 'Detail_Item_Pesanan');
};

export const exportSalesByCategory = (orders: any[], products: any[], categories: any[]) => {
  const categoryStats: Record<string, any> = {};

  orders
    .filter(o => o.status === 'completed')
    .forEach(order => {
      order.items?.forEach((item: any) => {
        const product = products.find(p => p.id === item.productId);
        if (product) {
          const categoryName = categories.find(c => c.id === product.category)?.name || 'Uncategorized';
          if (!categoryStats[categoryName]) {
            categoryStats[categoryName] = { quantity: 0, revenue: 0 };
          }
          categoryStats[categoryName].quantity += item.quantity;
          categoryStats[categoryName].revenue += item.subtotal;
        }
      });
    });

  const data = Object.entries(categoryStats).map(([category, stats]: any) => ({
    'Kategori': category,
    'Qty Terjual': stats.quantity,
    'Total Penjualan': stats.revenue,
  }));

  return exportToExcel([{ name: 'Penjualan Per Kategori', data }], 'Penjualan_Per_Kategori');
};

export const exportSalesByPaymentMethod = (orders: any[]) => {
  const paymentStats: Record<string, any> = {};

  orders
    .filter(o => o.status === 'completed')
    .forEach(order => {
      const method = order.paymentMethod || 'cash';
      if (!paymentStats[method]) {
        paymentStats[method] = { count: 0, total: 0 };
      }
      paymentStats[method].count += 1;
      paymentStats[method].total += order.total;
    });

  const data = Object.entries(paymentStats).map(([method, stats]: any) => ({
    'Metode Pembayaran': method,
    'Jumlah Transaksi': stats.count,
    'Total': stats.total,
  }));

  return exportToExcel([{ name: 'Penjualan Per Metode', data }], 'Penjualan_Per_Metode');
};

export const exportDailySales = (orders: any[]) => {
  const dailyStats: Record<string, any> = {};

  orders
    .filter(o => o.status === 'completed')
    .forEach(order => {
      const date = new Date(order.createdAt).toLocaleDateString('id-ID');
      if (!dailyStats[date]) {
        dailyStats[date] = { count: 0, total: 0 };
      }
      dailyStats[date].count += 1;
      dailyStats[date].total += order.total;
    });

  const data = Object.entries(dailyStats)
    .sort((a, b) => new Date(a[0]).getTime() - new Date(b[0]).getTime())
    .map(([date, stats]: any) => ({
      'Tanggal': date,
      'Jumlah Transaksi': stats.count,
      'Total Penjualan': stats.total,
    }));

  return exportToExcel([{ name: 'Penjualan Harian', data }], 'Penjualan_Harian');
};

export const exportMonthlySales = (orders: any[]) => {
  const monthlyStats: Record<string, any> = {};

  orders
    .filter(o => o.status === 'completed')
    .forEach(order => {
      const date = new Date(order.createdAt);
      const month = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      if (!monthlyStats[month]) {
        monthlyStats[month] = { count: 0, total: 0 };
      }
      monthlyStats[month].count += 1;
      monthlyStats[month].total += order.total;
    });

  const data = Object.entries(monthlyStats)
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([month, stats]: any) => ({
      'Bulan': month,
      'Jumlah Transaksi': stats.count,
      'Total Penjualan': stats.total,
    }));

  return exportToExcel([{ name: 'Penjualan Bulanan', data }], 'Penjualan_Bulanan');
};

export const exportTopProducts = (orders: any[], products: any[]) => {
  const productStats: Record<string, any> = {};

  orders
    .filter(o => o.status === 'completed')
    .forEach(order => {
      order.items?.forEach((item: any) => {
        if (!productStats[item.productName]) {
          productStats[item.productName] = { quantity: 0, revenue: 0 };
        }
        productStats[item.productName].quantity += item.quantity;
        productStats[item.productName].revenue += item.subtotal;
      });
    });

  const data = Object.entries(productStats)
    .sort((a: any, b: any) => b[1].revenue - a[1].revenue)
    .slice(0, 20)
    .map(([product, stats]: any) => ({
      'Nama Produk': product,
      'Qty Terjual': stats.quantity,
      'Total Penjualan': stats.revenue,
    }));

  return exportToExcel([{ name: 'Produk Terbaik', data }], 'Produk_Terbaik');
};

export const exportStaffPerformance = (orders: any[], users: any[]) => {
  const staffStats: Record<string, any> = {};

  orders
    .filter(o => o.status === 'completed')
    .forEach(order => {
      if (!staffStats[order.userName]) {
        staffStats[order.userName] = { orders: 0, revenue: 0 };
      }
      staffStats[order.userName].orders += 1;
      staffStats[order.userName].revenue += order.total;
    });

  const data = Object.entries(staffStats)
    .sort((a: any, b: any) => b[1].revenue - a[1].revenue)
    .map(([staff, stats]: any) => ({
      'Nama Karyawan': staff,
      'Jumlah Transaksi': stats.orders,
      'Total Penjualan': stats.revenue,
      'Rata-rata': stats.revenue / stats.orders,
    }));

  return exportToExcel([{ name: 'Performa Karyawan', data }], 'Performa_Karyawan');
};

// ========== INVENTORY REPORTS ==========

export const exportStockReport = (products: any[], categories: any[]) => {
  const data = products.map(product => ({
    'Nama Produk': product.name,
    'Kategori': categories.find(c => c.id === product.category)?.name || '-',
    'Stok': product.stock,
    'Harga Beli': product.cost || '-',
    'Harga Jual': product.price,
    'Nilai Stok (Beli)': (product.cost || 0) * product.stock,
    'Nilai Stok (Jual)': product.price * product.stock,
  }));

  return exportToExcel([{ name: 'Stok Barang', data }], 'Stok_Barang');
};

export const exportStockByValue = (products: any[], categories: any[], priceType: 'cost' | 'selling') => {
  const data = products.map(product => {
    const price = priceType === 'cost' ? product.cost || 0 : product.price;
    const totalValue = price * product.stock;

    return {
      'Nama Produk': product.name,
      'Kategori': categories.find(c => c.id === product.category)?.name || '-',
      'Stok': product.stock,
      'Harga': price,
      'Total Nilai': totalValue,
    };
  });

  const sheetName = priceType === 'cost' ? 'Stok Harga Beli' : 'Stok Harga Jual';
  const filename = priceType === 'cost' ? 'Stok_Harga_Beli' : 'Stok_Harga_Jual';

  return exportToExcel([{ name: sheetName, data }], filename);
};

export const exportStockMovement = (orders: any[]) => {
  const data: any[] = [];

  orders
    .filter(o => o.status === 'completed')
    .forEach(order => {
      order.items?.forEach((item: any) => {
        data.push({
          'Tanggal': new Date(order.createdAt).toLocaleDateString('id-ID'),
          'Nama Produk': item.productName,
          'Tipe': 'Keluar',
          'Qty': item.quantity,
          'Referensi': order.id,
          'Keterangan': `Penjualan ${order.id}`,
        });
      });
    });

  return exportToExcel([{ name: 'Mutasi Stok', data }], 'Mutasi_Stok');
};

export const exportTotalInventoryValue = (products: any[], categories: any[]) => {
  const data = products.map(product => {
    const costValue = (product.cost || 0) * product.stock;
    const sellingValue = product.price * product.stock;

    return {
      'Nama Produk': product.name,
      'Kategori': categories.find(c => c.id === product.category)?.name || '-',
      'Stok': product.stock,
      'Nilai Beli': costValue,
      'Nilai Jual': sellingValue,
      'Margin': sellingValue - costValue,
    };
  });

  const totalCost = data.reduce((sum, row) => sum + row['Nilai Beli'], 0);
  const totalSelling = data.reduce((sum, row) => sum + row['Nilai Jual'], 0);

  data.push({
    'Nama Produk': 'TOTAL',
    'Kategori': '',
    'Stok': data.reduce((sum, row) => sum + row['Stok'], 0),
    'Nilai Beli': totalCost,
    'Nilai Jual': totalSelling,
    'Margin': totalSelling - totalCost,
  });

  return exportToExcel([{ name: 'Nilai Persediaan', data }], 'Nilai_Persediaan');
};
