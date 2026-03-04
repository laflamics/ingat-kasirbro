/**
 * Report Generator
 * Generates Excel reports from store data
 */

import * as XLSX from 'xlsx';
import type { Product, Order, User, Category } from '@/types';

interface BatchData {
  batchId: string;
  timestamp: number;
  metrics: {
    totalOrders: number;
    totalRevenue: number;
    avgOrderValue: number;
    topProduct: string;
    [key: string]: any;
  };
  [key: string]: any;
}

interface ReportData {
  title: string;
  generatedAt: string;
  period: string;
  data: {
    [key: string]: any;
  };
}

export class ReportGenerator {
  /**
   * Export Excel file with multiple sheets
   */
  static exportExcel(
    data: any[],
    sheetName: string = 'Report',
    filename: string = 'report.xlsx'
  ): void {
    try {
      const ws = XLSX.utils.json_to_sheet(data);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, sheetName);
      XLSX.writeFile(wb, filename);
      console.log(`[ReportGenerator] Excel exported: ${filename}`);
    } catch (error) {
      console.error('[ReportGenerator] Excel export error:', error);
      throw error;
    }
  }

  /**
   * Export multi-sheet Excel workbook
   */
  static exportExcelWorkbook(
    sheets: Array<{ name: string; data: any[] }>,
    filename: string = 'report.xlsx'
  ): void {
    try {
      const wb = XLSX.utils.book_new();
      sheets.forEach(({ name, data }) => {
        const ws = XLSX.utils.json_to_sheet(data);
        XLSX.utils.book_append_sheet(wb, ws, name);
      });
      XLSX.writeFile(wb, filename);
      console.log(`[ReportGenerator] Excel workbook exported: ${filename}`);
    } catch (error) {
      console.error('[ReportGenerator] Excel export error:', error);
      throw error;
    }
  }

  /**
   * Generate Products Report
   */
  static generateProductsReport(products: Product[]): any[] {
    return products.map(p => ({
      'ID': p.id,
      'Nama Produk': p.name,
      'Kategori': p.category,
      'Harga Beli': p.cost || 0,
      'Harga Jual': p.price,
      'Stok': p.stock,
      'Barcode': p.barcode || '-',
      'Deskripsi': p.description || '-',
      'Dibuat': new Date(p.createdAt).toLocaleDateString('id-ID'),
    }));
  }

  /**
   * Generate Customers Report
   */
  static generateCustomersReport(orders: Order[]): any[] {
    const customers: Record<string, any> = {};
    
    orders.forEach(order => {
      if (order.customerName) {
        if (!customers[order.customerName]) {
          customers[order.customerName] = {
            'Nama Pelanggan': order.customerName,
            'Nomor Telepon': order.customerPhone || '-',
            'Total Transaksi': 0,
            'Total Belanja': 0,
            'Transaksi Terakhir': order.createdAt,
          };
        }
        customers[order.customerName]['Total Transaksi'] += 1;
        customers[order.customerName]['Total Belanja'] += order.total;
        customers[order.customerName]['Transaksi Terakhir'] = order.createdAt;
      }
    });

    return Object.values(customers).map(c => ({
      ...c,
      'Transaksi Terakhir': new Date(c['Transaksi Terakhir']).toLocaleDateString('id-ID'),
    }));
  }

  /**
   * Generate Sales Orders Report
   */
  static generateSalesOrdersReport(orders: Order[]): any[] {
    return orders
      .filter(o => o.status === 'completed')
      .map(o => ({
        'No. Pesanan': o.id,
        'Tanggal': new Date(o.createdAt).toLocaleDateString('id-ID'),
        'Waktu': new Date(o.createdAt).toLocaleTimeString('id-ID'),
        'Pelanggan': o.customerName || '-',
        'Kasir': o.userName,
        'Subtotal': o.subtotal,
        'Pajak': o.tax,
        'Diskon': o.discount,
        'Total': o.total,
        'Metode Pembayaran': o.paymentMethod || 'cash',
        'Status': o.status,
      }));
  }

  /**
   * Generate Sales by Category Report
   */
  static generateSalesByCategoryReport(orders: Order[], products: Product[]): any[] {
    const byCategory: Record<string, any> = {};

    orders
      .filter(o => o.status === 'completed')
      .forEach(order => {
        order.items?.forEach(item => {
          const product = products.find(p => p.id === item.productId);
          if (product) {
            if (!byCategory[product.category]) {
              byCategory[product.category] = {
                'Kategori': product.category,
                'Jumlah Item': 0,
                'Total Penjualan': 0,
              };
            }
            byCategory[product.category]['Jumlah Item'] += item.quantity;
            byCategory[product.category]['Total Penjualan'] += item.subtotal;
          }
        });
      });

    return Object.values(byCategory);
  }

  /**
   * Generate Top Products Report
   */
  static generateTopProductsReport(orders: Order[]): any[] {
    const byProduct: Record<string, any> = {};

    orders
      .filter(o => o.status === 'completed')
      .forEach(order => {
        order.items?.forEach(item => {
          if (!byProduct[item.productName]) {
            byProduct[item.productName] = {
              'Nama Produk': item.productName,
              'Jumlah Terjual': 0,
              'Total Penjualan': 0,
            };
          }
          byProduct[item.productName]['Jumlah Terjual'] += item.quantity;
          byProduct[item.productName]['Total Penjualan'] += item.subtotal;
        });
      });

    return Object.values(byProduct)
      .sort((a, b) => b['Total Penjualan'] - a['Total Penjualan'])
      .slice(0, 20);
  }

  /**
   * Generate Payment Methods Report
   */
  static generatePaymentMethodsReport(orders: Order[]): any[] {
    const byPayment: Record<string, any> = {};

    orders
      .filter(o => o.status === 'completed')
      .forEach(order => {
        const method = order.paymentMethod || 'cash';
        if (!byPayment[method]) {
          byPayment[method] = {
            'Metode Pembayaran': method,
            'Jumlah Transaksi': 0,
            'Total': 0,
          };
        }
        byPayment[method]['Jumlah Transaksi'] += 1;
        byPayment[method]['Total'] += order.total;
      });

    return Object.values(byPayment);
  }

  /**
   * Generate Staff Performance Report
   */
  static generateStaffPerformanceReport(orders: Order[]): any[] {
    const byStaff: Record<string, any> = {};

    orders
      .filter(o => o.status === 'completed')
      .forEach(order => {
        if (!byStaff[order.userName]) {
          byStaff[order.userName] = {
            'Nama Kasir': order.userName,
            'Jumlah Transaksi': 0,
            'Total Penjualan': 0,
          };
        }
        byStaff[order.userName]['Jumlah Transaksi'] += 1;
        byStaff[order.userName]['Total Penjualan'] += order.total;
      });

    return Object.values(byStaff)
      .sort((a, b) => b['Total Penjualan'] - a['Total Penjualan']);
  }

  /**
   * Generate Stock Report
   */
  static generateStockReport(products: Product[]): any[] {
    return products.map(p => ({
      'ID': p.id,
      'Nama Produk': p.name,
      'Kategori': p.category,
      'Stok Saat Ini': p.stock,
      'Harga Beli': p.cost || 0,
      'Harga Jual': p.price,
      'Nilai Stok (Harga Beli)': (p.cost || 0) * p.stock,
      'Nilai Stok (Harga Jual)': p.price * p.stock,
    }));
  }

  /**
   * Generate Categories Report
   */
  static generateCategoriesReport(categories: Category[]): any[] {
    return categories.map(c => ({
      'ID': c.id,
      'Nama Kategori': c.name,
      'Warna': c.color || '-',
      'Icon': c.icon || '-',
    }));
  }

  /**
   * Generate Users/Staff Report
   */
  static generateUsersReport(users: User[]): any[] {
    return users.map(u => ({
      'ID': u.id,
      'Username': u.username,
      'Nama': u.name || '-',
      'Email': u.email,
      'Telepon': u.phone || '-',
      'Role': u.role,
      'Status': u.isActive ? 'Aktif' : 'Tidak Aktif',
      'Dibuat': new Date(u.createdAt).toLocaleDateString('id-ID'),
    }));
  }

  /**
   * Format report data for display
   */
  static formatReportData(batches: BatchData[]): ReportData {
    try {
      if (batches.length === 0) {
        return {
          title: 'Empty Report',
          generatedAt: new Date().toISOString(),
          period: 'N/A',
          data: {},
        };
      }

      const dates = batches.map((b) => new Date(b.timestamp));
      const startDate = new Date(Math.min(...dates.map((d) => d.getTime())));
      const endDate = new Date(Math.max(...dates.map((d) => d.getTime())));

      const totalOrders = batches.reduce((sum, b) => sum + (b.metrics.totalOrders || 0), 0);
      const totalRevenue = batches.reduce((sum, b) => sum + (b.metrics.totalRevenue || 0), 0);
      const avgOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;

      const categoryCounts: { [key: string]: number } = {};
      const paymentMethods: { [key: string]: number } = {};

      batches.forEach((batch) => {
        if (batch.metrics.byCategory) {
          Object.entries(batch.metrics.byCategory).forEach(([cat, revenue]) => {
            categoryCounts[cat] = (categoryCounts[cat] || 0) + (revenue as number);
          });
        }
        if (batch.metrics.byPayment) {
          Object.entries(batch.metrics.byPayment).forEach(([method, revenue]) => {
            paymentMethods[method] = (paymentMethods[method] || 0) + (revenue as number);
          });
        }
      });

      return {
        title: 'Analytics Report',
        generatedAt: new Date().toISOString(),
        period: `${startDate.toLocaleDateString()} - ${endDate.toLocaleDateString()}`,
        data: {
          summary: {
            totalOrders,
            totalRevenue,
            averageOrderValue: Math.round(avgOrderValue * 100) / 100,
            batchCount: batches.length,
          },
          byCategory: categoryCounts,
          byPayment: paymentMethods,
          topProducts: batches
            .filter((b) => b.metrics.topProduct)
            .slice(0, 10)
            .map((b) => b.metrics.topProduct),
          rawBatches: batches,
        },
      };
    } catch (error) {
      console.error('[ReportGenerator] Format error:', error);
      throw error;
    }
  }

  /**
   * Get date range summary
   */
  static getDateRangeSummary(
    batches: BatchData[],
    dateFrom?: Date,
    dateTo?: Date
  ): {
    total: number;
    inRange: number;
    dateRange: string;
  } {
    const filtered = batches.filter((b) => {
      const batchDate = new Date(b.timestamp);
      if (dateFrom && batchDate < dateFrom) return false;
      if (dateTo && batchDate > dateTo) return false;
      return true;
    });

    const allDates = batches.map((b) => new Date(b.timestamp));
    const minDate = new Date(Math.min(...allDates.map((d) => d.getTime())));
    const maxDate = new Date(Math.max(...allDates.map((d) => d.getTime())));

    return {
      total: batches.length,
      inRange: filtered.length,
      dateRange: `${minDate.toLocaleDateString()} - ${maxDate.toLocaleDateString()}`,
    };
  }
}

export default ReportGenerator;
