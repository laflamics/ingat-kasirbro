/**
 * Reports Page - Professional POS Analytics with Excel Export & Detail Preview
 * Mobile-responsive layout with expandable details
 */

import { useState, useEffect } from 'react';
import { useStore } from '@/store/useStore';
import { useNotification } from '@/components/NotificationProvider';
import { Download, Filter, Printer, ChevronDown, ChevronRight } from 'lucide-react';
import * as ExcelExport from '@/lib/excelExport';
import { requestStoragePermission } from '@/lib/permissionManager';

type ReportCategory = 'master' | 'sales' | 'inventory' | 'profitloss' | 'analytics';
type ReportType = 
  | 'product_list' | 'product_bom' | 'category_list'
  | 'order_list' | 'order_items' | 'sales_category' | 'sales_payment' | 'sales_daily' | 'sales_monthly' | 'top_products' | 'staff_performance'
  | 'stock_report' | 'stock_cost' | 'stock_selling' | 'stock_movement' | 'inventory_value'
  | 'profit_loss_detail' | 'profit_loss_item' | 'profit_loss_customer' | 'profit_loss_supplier' | 'profit_loss_sales' | 'profit_loss_region' | 'profit_loss_category' | 'margin_penjualan' | 'hpp_report'
  | 'analisa_penjualan' | 'analisa_pembelian' | 'analisa_pelanggan' | 'analisa_supplier' | 'analisa_produk' | 'trend_penjualan' | 'trend_pembelian' | 'perbandingan_periode' | 'dashboard_penjualan' | 'dashboard_pembelian' | 'dashboard_keuangan';

interface ReportDef {
  id: ReportType;
  label: string;
  category: ReportCategory;
  description: string;
}

const REPORTS: ReportDef[] = [
  // Master Data
  { id: 'product_list', label: 'Daftar Produk', category: 'master', description: 'Laporan daftar semua produk' },
  { id: 'product_bom', label: 'Daftar Produk - BOM', category: 'master', description: 'Laporan produk dengan BOM' },
  { id: 'category_list', label: 'Daftar Kategori', category: 'master', description: 'Laporan kategori produk' },
  
  // Sales
  { id: 'order_list', label: 'Pesanan Penjualan', category: 'sales', description: 'Laporan pesanan penjualan' },
  { id: 'order_items', label: 'Pesanan Per Item', category: 'sales', description: 'Detail pesanan per item' },
  { id: 'sales_category', label: 'Penjualan Per Kategori', category: 'sales', description: 'Penjualan per kategori produk' },
  { id: 'sales_payment', label: 'Metode Pembayaran', category: 'sales', description: 'Breakdown metode pembayaran' },
  { id: 'sales_daily', label: 'Penjualan Harian', category: 'sales', description: 'Chart penjualan harian' },
  { id: 'sales_monthly', label: 'Penjualan Bulanan', category: 'sales', description: 'Chart penjualan bulanan' },
  { id: 'top_products', label: 'Produk Terbaik', category: 'sales', description: 'Chart top items penjualan' },
  { id: 'staff_performance', label: 'Performa Karyawan', category: 'sales', description: 'Laporan performa karyawan' },
  
  // Inventory
  { id: 'stock_report', label: 'Stok Barang', category: 'inventory', description: 'Laporan stok barang' },
  { id: 'stock_cost', label: 'Stok Harga Beli', category: 'inventory', description: 'Stok berdasarkan harga beli' },
  { id: 'stock_selling', label: 'Stok Harga Jual', category: 'inventory', description: 'Stok berdasarkan harga jual' },
  { id: 'stock_movement', label: 'Mutasi Stok', category: 'inventory', description: 'Laporan mutasi stok' },
  { id: 'inventory_value', label: 'Nilai Persediaan', category: 'inventory', description: 'Total nilai persediaan' },

  // Profit & Loss
  { id: 'profit_loss_detail', label: 'Laba Rugi Detail', category: 'profitloss', description: 'Laporan laba rugi detail' },
  { id: 'profit_loss_item', label: 'Laba Rugi Per Item', category: 'profitloss', description: 'Laba rugi per item' },
  { id: 'profit_loss_customer', label: 'Laba Rugi Per Pelanggan', category: 'profitloss', description: 'Laba rugi per pelanggan' },
  { id: 'profit_loss_supplier', label: 'Laba Rugi Per Supplier', category: 'profitloss', description: 'Laba rugi per supplier' },
  { id: 'profit_loss_sales', label: 'Laba Rugi Per Sales', category: 'profitloss', description: 'Laba rugi per sales' },
  { id: 'profit_loss_region', label: 'Laba Rugi Per Wilayah', category: 'profitloss', description: 'Laba rugi per wilayah' },
  { id: 'profit_loss_category', label: 'Laba Rugi Per Kategori', category: 'profitloss', description: 'Laba rugi per kategori' },
  { id: 'margin_penjualan', label: 'Margin Penjualan', category: 'profitloss', description: 'Margin penjualan' },
  { id: 'hpp_report', label: 'HPP (Harga Pokok Penjualan)', category: 'profitloss', description: 'Laporan HPP' },

  // Analytics & Graphics
  { id: 'analisa_penjualan', label: 'Analisa Penjualan', category: 'analytics', description: 'Analisa penjualan' },
  { id: 'analisa_pembelian', label: 'Analisa Pembelian', category: 'analytics', description: 'Analisa pembelian' },
  { id: 'analisa_pelanggan', label: 'Analisa Pelanggan', category: 'analytics', description: 'Analisa pelanggan' },
  { id: 'analisa_supplier', label: 'Analisa Supplier', category: 'analytics', description: 'Analisa supplier' },
  { id: 'analisa_produk', label: 'Analisa Produk', category: 'analytics', description: 'Analisa produk' },
  { id: 'trend_penjualan', label: 'Trend Penjualan', category: 'analytics', description: 'Trend penjualan' },
  { id: 'trend_pembelian', label: 'Trend Pembelian', category: 'analytics', description: 'Trend pembelian' },
  { id: 'perbandingan_periode', label: 'Perbandingan Periode', category: 'analytics', description: 'Perbandingan periode' },
  { id: 'dashboard_penjualan', label: 'Dashboard Grafik Penjualan', category: 'analytics', description: 'Dashboard penjualan' },
  { id: 'dashboard_pembelian', label: 'Dashboard Grafik Pembelian', category: 'analytics', description: 'Dashboard pembelian' },
  { id: 'dashboard_keuangan', label: 'Dashboard Grafik Keuangan', category: 'analytics', description: 'Dashboard keuangan' },
];

export default function Reports() {
  const { branches, currentBranch, orders, products, users, categories } = useStore();
  const { notify } = useNotification();
  const [loading, setLoading] = useState(false);
  const [selectedReport, setSelectedReport] = useState<ReportType>('product_list');
  const [dateFrom, setDateFrom] = useState(() => {
    const date = new Date();
    date.setDate(date.getDate() - 30);
    return date.toISOString().split('T')[0];
  });
  const [dateTo, setDateTo] = useState(new Date().toISOString().split('T')[0]);
  const [selectedBranch, setSelectedBranch] = useState<string>(currentBranch || 'all');
  const [expandedCategory, setExpandedCategory] = useState<ReportCategory | null>('master');
  const [expandedDetails, setExpandedDetails] = useState<boolean>(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(typeof window !== 'undefined' ? window.innerWidth < 768 : false);

  // Handle window resize
  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const categoryLabels: Record<ReportCategory, string> = {
    master: '📋 Master Data',
    sales: '💰 Penjualan',
    inventory: '📦 Persediaan',
    profitloss: '📈 Laba Rugi',
    analytics: '📊 Analisa & Grafik',
  };

  const getFilteredOrders = () => {
    const dateFromObj = new Date(dateFrom);
    const dateToObj = new Date(dateTo);
    dateToObj.setHours(23, 59, 59, 999);

    return orders.filter(order => {
      const orderDate = new Date(order.createdAt);
      const inDateRange = orderDate >= dateFromObj && orderDate <= dateToObj;
      const inBranch = selectedBranch === 'all' || order.branchId === selectedBranch;
      return inDateRange && inBranch && order.status === 'completed';
    });
  };

  const getReportData = () => {
    const filteredOrders = getFilteredOrders();
    
    switch (selectedReport) {
      case 'product_list':
        return products.map(p => ({
          id: p.id,
          name: p.name,
          category: p.category || '-',
          stock: p.stock || 0,
          price: p.price || 0,
        }));
      
      case 'category_list':
        return categories.map(c => ({
          id: c.id,
          name: c.name,
          productCount: products.filter(p => p.category === c.name).length,
        }));
      
      case 'order_list':
        return filteredOrders.map(o => ({
          id: o.id,
          orderNo: o.id.slice(0, 8),
          date: new Date(o.createdAt).toLocaleDateString('id-ID'),
          total: o.total || 0,
          paymentMethod: o.paymentMethod || '-',
          staff: o.userName || '-',
        }));
      
      case 'order_items':
        const items: any[] = [];
        filteredOrders.forEach(order => {
          (order.items || []).forEach(item => {
            items.push({
              orderNo: order.id.slice(0, 8),
              productName: item.productName || '-',
              quantity: item.quantity || 0,
              price: item.price || 0,
              subtotal: (item.quantity || 0) * (item.price || 0),
            });
          });
        });
        return items;
      
      case 'stock_report':
        return products.map(p => ({
          id: p.id,
          name: p.name,
          category: p.category || '-',
          stock: p.stock || 0,
          costPrice: p.cost || 0,
          sellingPrice: p.price || 0,
          value: (p.stock || 0) * (p.cost || 0),
        }));

      case 'profit_loss_item':
        return products.map(p => {
          const itemSales = filteredOrders.reduce((sum, order) => {
            const itemInOrder = order.items?.find(i => i.productName === p.name);
            return sum + (itemInOrder ? itemInOrder.quantity * itemInOrder.price : 0);
          }, 0);
          const itemCost = (p.stock || 0) * (p.cost || 0);
          return {
            name: p.name,
            sales: itemSales,
            cost: itemCost,
            profit: itemSales - itemCost,
            margin: itemSales > 0 ? ((itemSales - itemCost) / itemSales * 100).toFixed(2) + '%' : '0%',
          };
        });

      case 'margin_penjualan':
        return filteredOrders.map(o => ({
          orderNo: o.id.slice(0, 8),
          date: new Date(o.createdAt).toLocaleDateString('id-ID'),
          subtotal: o.subtotal || 0,
          total: o.total || 0,
          margin: o.total > 0 ? ((o.total - (o.subtotal || 0)) / o.total * 100).toFixed(2) + '%' : '0%',
        }));

      case 'hpp_report':
        return products.map(p => ({
          name: p.name,
          category: p.category || '-',
          stock: p.stock || 0,
          costPrice: p.cost || 0,
          totalHPP: (p.stock || 0) * (p.cost || 0),
        }));

      case 'analisa_penjualan':
        const totalSales = filteredOrders.reduce((sum, o) => sum + (o.total || 0), 0);
        const avgSales = filteredOrders.length > 0 ? totalSales / filteredOrders.length : 0;
        return [{
          totalOrders: filteredOrders.length,
          totalSales: totalSales,
          avgPerOrder: avgSales,
          maxOrder: Math.max(...filteredOrders.map(o => o.total || 0), 0),
          minOrder: Math.min(...filteredOrders.map(o => o.total || 0), 0),
        }];

      case 'trend_penjualan':
        const salesByDate: Record<string, number> = {};
        filteredOrders.forEach(o => {
          const date = new Date(o.createdAt).toLocaleDateString('id-ID');
          salesByDate[date] = (salesByDate[date] || 0) + (o.total || 0);
        });
        return Object.entries(salesByDate).map(([date, total]) => ({
          date,
          total,
        }));

      case 'perbandingan_periode':
        const currentPeriodSales = filteredOrders.reduce((sum, o) => sum + (o.total || 0), 0);
        const prevDateFrom = new Date(dateFrom);
        prevDateFrom.setDate(prevDateFrom.getDate() - 30);
        const prevDateTo = new Date(dateFrom);
        prevDateTo.setDate(prevDateTo.getDate() - 1);
        
        const prevOrders = orders.filter(order => {
          const orderDate = new Date(order.createdAt);
          return orderDate >= prevDateFrom && orderDate <= prevDateTo && order.status === 'completed';
        });
        const prevPeriodSales = prevOrders.reduce((sum, o) => sum + (o.total || 0), 0);
        
        return [{
          period: 'Periode Saat Ini',
          sales: currentPeriodSales,
          orders: filteredOrders.length,
        }, {
          period: 'Periode Sebelumnya',
          sales: prevPeriodSales,
          orders: prevOrders.length,
        }];

      default:
        return [];
    }
  };

  const exportReport = async () => {
    try {
      setLoading(true);
      console.log('[EXPORT] Starting export for report:', selectedReport);
      
      // Request storage permission before exporting
      const hasPermission = await requestStoragePermission();
      if (!hasPermission) {
        console.warn('[EXPORT] Storage permission denied');
        notify({
          type: 'error',
          title: 'Izin Ditolak',
          message: 'Silakan aktifkan izin penyimpanan di pengaturan aplikasi.',
        });
        setLoading(false);
        return;
      }

      const filteredOrders = getFilteredOrders();

      switch (selectedReport) {
        case 'product_list':
          await ExcelExport.exportProductList(products, categories);
          break;
        case 'product_bom':
          await ExcelExport.exportProductListWithBOM(products, categories);
          break;
        case 'category_list':
          await ExcelExport.exportCategoryList(categories);
          break;
        case 'order_list':
          await ExcelExport.exportOrderList(filteredOrders, users);
          break;
        case 'order_items':
          await ExcelExport.exportOrderItems(filteredOrders);
          break;
        case 'sales_category':
          await ExcelExport.exportSalesByCategory(filteredOrders, products, categories);
          break;
        case 'sales_payment':
          await ExcelExport.exportSalesByPaymentMethod(filteredOrders);
          break;
        case 'sales_daily':
          await ExcelExport.exportDailySales(filteredOrders);
          break;
        case 'sales_monthly':
          await ExcelExport.exportMonthlySales(filteredOrders);
          break;
        case 'top_products':
          await ExcelExport.exportTopProducts(filteredOrders, products);
          break;
        case 'staff_performance':
          await ExcelExport.exportStaffPerformance(filteredOrders, users);
          break;
        case 'stock_report':
          await ExcelExport.exportStockReport(products, categories);
          break;
        case 'stock_cost':
          await ExcelExport.exportStockByValue(products, categories, 'cost');
          break;
        case 'stock_selling':
          await ExcelExport.exportStockByValue(products, categories, 'selling');
          break;
        case 'stock_movement':
          await ExcelExport.exportStockMovement(filteredOrders);
          break;
        case 'inventory_value':
          await ExcelExport.exportTotalInventoryValue(products, categories);
          break;
        default:
          notify({
            type: 'warning',
            title: 'Tidak Tersedia',
            message: 'Export untuk laporan ini belum tersedia',
          });
          setLoading(false);
          return;
      }

      console.log('[EXPORT] ✅ Export successful');
      notify({
        type: 'success',
        title: 'Berhasil',
        message: 'Laporan berhasil diexport ke folder Downloads',
      });
    } catch (error) {
      console.error('[EXPORT] ❌ Export error:', error);
      const errorMsg = error instanceof Error ? error.message : 'Gagal mengekspor laporan';
      notify({
        type: 'error',
        title: 'Export Gagal',
        message: errorMsg,
      });
    } finally {
      setLoading(false);
    }
  };

  const CategorySection = ({ category }: { category: ReportCategory }) => {
    const reports = REPORTS.filter(r => r.category === category);
    const isExpanded = expandedCategory === category;

    return (
      <div style={{ marginBottom: '12px' }}>
        <button
          onClick={() => setExpandedCategory(isExpanded ? null : category)}
          style={{
            width: '100%',
            padding: '12px 16px',
            background: 'var(--bg-tertiary)',
            border: '1px solid var(--border-color)',
            borderRadius: '8px',
            color: '#ffffff',
            fontSize: '14px',
            fontWeight: 600,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            transition: 'all 0.2s ease',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.borderColor = '#00ff88';
            e.currentTarget.style.background = 'rgba(0, 255, 136, 0.05)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.borderColor = 'var(--border-color)';
            e.currentTarget.style.background = 'var(--bg-tertiary)';
          }}
        >
          <span>{categoryLabels[category]}</span>
          <ChevronDown size={16} style={{ transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.2s ease' }} />
        </button>

        {isExpanded && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '8px', marginTop: '8px' }}>
            {reports.map(report => (
              <button
                key={report.id}
                onClick={() => {
                  setSelectedReport(report.id);
                  setIsMobileMenuOpen(false);
                }}
                style={{
                  padding: '10px 12px',
                  borderRadius: '6px',
                  border: selectedReport === report.id ? '2px solid #00ff88' : '1px solid var(--border-color)',
                  background: selectedReport === report.id ? 'rgba(0, 255, 136, 0.1)' : 'var(--bg-tertiary)',
                  color: selectedReport === report.id ? '#00ff88' : '#a0a0b0',
                  cursor: 'pointer',
                  fontSize: '12px',
                  fontWeight: selectedReport === report.id ? 600 : 500,
                  transition: 'all 0.2s ease',
                  textAlign: 'left',
                }}
                onMouseEnter={(e) => {
                  if (selectedReport !== report.id) {
                    e.currentTarget.style.borderColor = '#00ff88';
                    e.currentTarget.style.color = '#00ff88';
                  }
                }}
                onMouseLeave={(e) => {
                  if (selectedReport !== report.id) {
                    e.currentTarget.style.borderColor = 'var(--border-color)';
                    e.currentTarget.style.color = '#a0a0b0';
                  }
                }}
              >
                <div style={{ fontWeight: 600 }}>{report.label}</div>
                <div style={{ fontSize: '10px', opacity: 0.6, marginTop: '2px' }}>{report.description}</div>
              </button>
            ))}
          </div>
        )}
      </div>
    );
  };

  const reportData = getReportData();
  const hasDetailView = ['product_list', 'category_list', 'order_list', 'order_items', 'stock_report', 'profit_loss_item', 'margin_penjualan', 'hpp_report', 'analisa_penjualan', 'trend_penjualan', 'perbandingan_periode'].includes(selectedReport);

  return (
    <div style={{ background: 'var(--bg-primary)', minHeight: '100vh' }}>
      {/* Header */}
      <div style={{ padding: '20px 16px', borderBottom: '1px solid var(--border-color)' }}>
        <h1 style={{ fontSize: '24px', fontWeight: 700, marginBottom: '4px', color: '#ffffff' }}>
          Laporan & Analitik
        </h1>
        <p style={{ fontSize: '13px', color: '#a0a0b0', margin: 0 }}>
          Ekspor laporan bisnis komprehensif
        </p>
      </div>

      <div style={{ padding: '16px' }}>
        {/* Mobile Report Selector */}
        {isMobile && (
          <div style={{ marginBottom: '16px' }}>
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              style={{
                width: '100%',
                padding: '12px 16px',
                background: 'var(--bg-secondary)',
                border: '1px solid var(--border-color)',
                borderRadius: '8px',
                color: '#ffffff',
                fontSize: '14px',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <span>{REPORTS.find(r => r.id === selectedReport)?.label || 'Pilih Laporan'}</span>
              <ChevronDown size={16} style={{ transform: isMobileMenuOpen ? 'rotate(180deg)' : 'rotate(0deg)' }} />
            </button>

            {isMobileMenuOpen && (
              <div style={{ marginTop: '8px', maxHeight: '300px', overflowY: 'auto' }}>
                {(['master', 'sales', 'inventory', 'profitloss', 'analytics'] as ReportCategory[]).map(category => (
                  <CategorySection key={category} category={category} />
                ))}
              </div>
            )}
          </div>
        )}

        {/* Desktop Report Selector */}
        {!isMobile && (
          <div style={{ marginBottom: '24px' }}>
            <h2 style={{ fontSize: '14px', fontWeight: 600, color: '#a0a0b0', marginBottom: '12px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              Jenis Laporan
            </h2>
            {(['master', 'sales', 'inventory', 'profitloss', 'analytics'] as ReportCategory[]).map(category => (
              <CategorySection key={category} category={category} />
            ))}
          </div>
        )}

        {/* Filters */}
        <div style={{
          background: 'var(--bg-secondary)',
          border: '1px solid var(--border-color)',
          borderRadius: '12px',
          padding: '16px',
          marginBottom: '16px',
        }}>
          <h2 style={{ fontSize: '13px', fontWeight: 600, color: '#a0a0b0', marginBottom: '12px', textTransform: 'uppercase', letterSpacing: '0.5px', display: 'flex', alignItems: 'center', gap: '6px', margin: '0 0 12px 0' }}>
            <Filter size={14} />
            Filter
          </h2>

          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'flex-end' }}>
            <div style={{ flex: '1', minWidth: '140px' }}>
              <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: '#a0a0b0', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                Dari Tanggal
              </label>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                style={{
                  width: '100%',
                  padding: '8px 10px',
                  border: '1px solid var(--border-color)',
                  borderRadius: '6px',
                  background: 'var(--bg-tertiary)',
                  color: '#ffffff',
                  fontSize: '12px',
                  fontFamily: 'inherit',
                  boxSizing: 'border-box',
                }}
              />
            </div>

            <div style={{ flex: '1', minWidth: '140px' }}>
              <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: '#a0a0b0', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                Sampai Tanggal
              </label>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                style={{
                  width: '100%',
                  padding: '8px 10px',
                  border: '1px solid var(--border-color)',
                  borderRadius: '6px',
                  background: 'var(--bg-tertiary)',
                  color: '#ffffff',
                  fontSize: '12px',
                  fontFamily: 'inherit',
                  boxSizing: 'border-box',
                }}
              />
            </div>

            {branches.length > 1 && (
              <div style={{ flex: '1', minWidth: '140px' }}>
                <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: '#a0a0b0', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  Cabang
                </label>
                <select
                  value={selectedBranch}
                  onChange={(e) => setSelectedBranch(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 10px',
                    border: '1px solid var(--border-color)',
                    borderRadius: '6px',
                    background: 'var(--bg-tertiary)',
                    color: '#ffffff',
                    fontSize: '12px',
                    fontFamily: 'inherit',
                    cursor: 'pointer',
                    boxSizing: 'border-box',
                  }}
                >
                  <option value="all">Semua</option>
                  {branches.map((branch) => (
                    <option key={branch.id} value={branch.id}>
                      {branch.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <button
              onClick={exportReport}
              disabled={loading}
              style={{
                padding: '8px 16px',
                background: 'linear-gradient(135deg, #00ff88, #00d4ff)',
                color: '#000000',
                border: 'none',
                borderRadius: '6px',
                fontSize: '12px',
                fontWeight: 600,
                cursor: loading ? 'not-allowed' : 'pointer',
                opacity: loading ? 0.6 : 1,
                transition: 'all 0.2s ease',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                whiteSpace: 'nowrap',
              }}
              onMouseEnter={(e) => {
                if (!loading) {
                  e.currentTarget.style.transform = 'translateY(-2px)';
                  e.currentTarget.style.boxShadow = '0 6px 12px rgba(0, 255, 136, 0.3)';
                }
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.boxShadow = 'none';
              }}
            >
              <Download size={14} />
              {loading ? 'Ekspor...' : 'Excel'}
            </button>

            <button
              onClick={() => window.print()}
              style={{
                padding: '8px 16px',
                border: '1px solid #00d4ff',
                background: 'rgba(0, 212, 255, 0.1)',
                color: '#00d4ff',
                borderRadius: '6px',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                transition: 'all 0.2s ease',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'rgba(0, 212, 255, 0.2)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'rgba(0, 212, 255, 0.1)';
              }}
            >
              <Printer size={14} />
              Cetak
            </button>
          </div>
        </div>

        {/* Detail Preview */}
        {hasDetailView && (
          <div style={{
            background: 'var(--bg-secondary)',
            border: '1px solid var(--border-color)',
            borderRadius: '12px',
            overflow: 'hidden',
            marginBottom: '16px',
          }}>
            <button
              onClick={() => setExpandedDetails(!expandedDetails)}
              style={{
                width: '100%',
                padding: '16px',
                background: 'var(--bg-secondary)',
                border: 'none',
                borderBottom: expandedDetails ? '1px solid var(--border-color)' : 'none',
                color: '#ffffff',
                fontSize: '14px',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                transition: 'all 0.2s ease',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'rgba(0, 255, 136, 0.05)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'var(--bg-secondary)';
              }}
            >
              <span>👁️ Preview Data ({reportData.length} item)</span>
              <ChevronRight size={16} style={{ transform: expandedDetails ? 'rotate(90deg)' : 'rotate(0deg)', transition: 'transform 0.2s ease' }} />
            </button>

            {expandedDetails && (
              <div style={{ padding: '16px', maxHeight: '400px', overflowY: 'auto' }}>
                {reportData.length === 0 ? (
                  <p style={{ color: '#a0a0b0', fontSize: '12px', margin: 0 }}>Tidak ada data untuk ditampilkan</p>
                ) : (
                  <div style={{ overflowX: 'auto' }}>
                    <table style={{
                      width: '100%',
                      borderCollapse: 'collapse',
                      fontSize: '12px',
                    }}>
                      <thead>
                        <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                          {Object.keys(reportData[0]).map(key => (
                            <th key={key} style={{
                              padding: '8px',
                              textAlign: 'left',
                              color: '#00ff88',
                              fontWeight: 600,
                              borderRight: '1px solid var(--border-color)',
                            }}>
                              {key}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {reportData.slice(0, 10).map((row, idx) => (
                          <tr key={idx} style={{ borderBottom: '1px solid var(--border-color)' }}>
                            {Object.values(row).map((val: any, colIdx) => (
                              <td key={colIdx} style={{
                                padding: '8px',
                                color: '#a0a0b0',
                                borderRight: '1px solid var(--border-color)',
                              }}>
                                {typeof val === 'number' ? val.toLocaleString('id-ID') : val}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {reportData.length > 10 && (
                      <p style={{ color: '#a0a0b0', fontSize: '11px', marginTop: '8px', margin: '8px 0 0 0' }}>
                        ... dan {reportData.length - 10} item lainnya
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Info */}
        <div style={{
          background: 'rgba(0, 255, 136, 0.05)',
          border: '1px solid rgba(0, 255, 136, 0.2)',
          borderRadius: '8px',
          padding: '12px 16px',
        }}>
          <p style={{ fontSize: '12px', color: '#a0a0b0', margin: 0 }}>
            💡 Pilih laporan dan klik "Excel" untuk mengunduh data dalam format .xlsx
          </p>
        </div>
      </div>
    </div>
  );
}
