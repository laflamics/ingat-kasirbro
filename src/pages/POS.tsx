import { useState, useEffect } from 'react';
import { useStore } from '@/store/useStore';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Minus, Trash2, ShoppingBag, X, CreditCard, Banknote, QrCode, Wallet, CheckCircle, Clock, AlertCircle, Users, Lock, Printer, Share2, Download, Mail, MessageCircle, Copy, FileText, Smartphone } from 'lucide-react';
import LicenseCountdownBadge from '@/components/LicenseCountdownBadge';
import { useNotification } from '@/components/NotificationProvider';
import { printToBluetoothPrinter, saveReceiptAsPDF, shareReceiptNative, printReceiptHTML } from '@/lib/mobilePrint';

type NotifyHandler = (options: { type?: 'success' | 'error' | 'warning' | 'info'; title?: string; message: string; duration?: number }) => void;

export default function POS() {
  const { products, categories, cart, addToCart, removeFromCart, updateCartQuantity, clearCart, createOrder, createCategory, loadCategories, currentUser, settings, loadProducts, storage, currentBranch } = useStore();
  const { notify } = useNotification();
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'card' | 'debit' | 'qris' | 'digital'>('cash');
  const [paymentReference, setPaymentReference] = useState('');
  const [discount, setDiscount] = useState(0);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [cashReceived, setCashReceived] = useState(0);
  const [orderNotes, setOrderNotes] = useState('');
  const [payments, setPayments] = useState<{ method: 'cash' | 'card' | 'debit' | 'qris' | 'digital'; amount: number; reference?: string }[]>([]);
  const [splitPaymentAmount, setSplitPaymentAmount] = useState(0);
  const [splitPaymentMethod, setSplitPaymentMethod] = useState<'cash' | 'card' | 'debit' | 'qris' | 'digital'>('cash');
  const [splitPaymentReference, setSplitPaymentReference] = useState('');
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [isDesktop, setIsDesktop] = useState(true);
  const [selectedTable, setSelectedTable] = useState<string>('');
  const [tables, setTables] = useState<any[]>([]);
  const [tableCarts, setTableCarts] = useState<Record<string, typeof cart>>({});
  const [showPinModal, setShowPinModal] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinAction, setPinAction] = useState<(() => Promise<void>) | null>(null);
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [lastOrder, setLastOrder] = useState<any>(null);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryColor, setNewCategoryColor] = useState('#00ff88');
  const [showCreateTableModal, setShowCreateTableModal] = useState(false);
  const [newTableNumber, setNewTableNumber] = useState('');
  const [newTableCapacity, setNewTableCapacity] = useState(4);

  // Scroll to cart function for mobile
  const scrollToCart = () => {
    const cartElement = document.getElementById('cart-section');
    if (cartElement) {
      cartElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // Handle print with multiple options
  const handlePrint = async () => {
    if (!lastOrder) return;

    try {
      // Use new Bluetooth thermal printer plugin on Android
      await printToBluetoothPrinter(lastOrder, settings, notify);
      return;
    } catch (error) {
      console.log('Bluetooth print failed, falling back to HTML print:', error);
    }

    // Fallback to HTML print (desktop/web)
    printReceiptHTML(lastOrder);
  };

  // Handle save as PDF/Image
  const handleSavePDF = async () => {
    if (!lastOrder) return;
    await saveReceiptAsPDF(lastOrder, settings, notify);
  };

  // Handle native share
  const handleShare = async () => {
    if (!lastOrder) return;
    await shareReceiptNative(lastOrder, settings, notify);
  };
  

  useEffect(() => {
    const checkDesktop = () => {
      setIsDesktop(window.innerWidth >= 1024);
    };
    checkDesktop();
    window.addEventListener('resize', checkDesktop);
    return () => window.removeEventListener('resize', checkDesktop);
  }, []);

  useEffect(() => {
    loadTables();
    // Load saved table carts from localStorage
    const savedCarts = localStorage.getItem('tableCarts');
    if (savedCarts) {
      try {
        setTableCarts(JSON.parse(savedCarts));
      } catch (e) {
        console.error('Failed to load table carts:', e);
      }
    }
  }, []);

  // Save cart when it changes and table is selected
  useEffect(() => {
    if (selectedTable) {
      const newTableCarts = { ...tableCarts, [selectedTable]: cart };
      setTableCarts(newTableCarts);
      localStorage.setItem('tableCarts', JSON.stringify(newTableCarts));
    }
  }, [cart, selectedTable]);

  // Load cart when table changes
  useEffect(() => {
    if (!selectedTable) {
      clearCart();
      return;
    }

    const tableCart = tableCarts[selectedTable] || [];
    const hasPendingItems = tableCart.length > 0;

    // Update table status to occupied when selected (if not already)
    const currentTable = tables.find((t) => t.id === selectedTable);
    if (currentTable && currentTable.status === 'available' && storage && hasPendingItems) {
      storage.updateTable(selectedTable, { status: 'occupied' }).then(() => {
        loadTables();
      }).catch((error) => {
        console.error('Failed to update table status:', error);
      });
    }

    // Load cart for selected table
    if (tableCart.length > 0) {
      // Clear current cart first
      clearCart();
      // Then add items from table cart after a short delay
      const timer = setTimeout(() => {
        tableCart.forEach((item) => {
          const product = products.find((p) => p.id === item.productId);
          if (product) {
            // Add all quantity at once
            addToCart(product, item.quantity);
          }
        });
      }, 50);
      return () => clearTimeout(timer);
    } else {
      clearCart();
    }
  }, [selectedTable, tables]);

  const loadTables = async () => {
    try {
      if (storage) {
        const data = await storage.getTables();
        setTables(data);
      }
    } catch (error) {
      console.error('Failed to load tables:', error);
    }
  };

  const handleCreateTable = async () => {
    if (!newTableNumber.trim()) {
      notify({
        type: 'error',
        message: 'Nomor meja tidak boleh kosong',
      });
      return;
    }

    try {
      if (storage && currentBranch) {
        await storage.createTable({
          number: newTableNumber,
          capacity: newTableCapacity,
          status: 'available' as const,
          branchId: currentBranch,
        });
        
        // Log table create
        if (currentUser) {
          await storage.createActivityLog({
            category: 'table',
            action: 'create',
            description: `Tambah meja baru dari POS: Meja ${newTableNumber}`,
            userId: currentUser.id,
            userName: currentUser.username,
            branchId: currentBranch,
            details: {
              tableNumber: newTableNumber,
              capacity: newTableCapacity,
            },
          });
        }
        
        await loadTables();
        setShowCreateTableModal(false);
        setNewTableNumber('');
        setNewTableCapacity(4);
        notify({
          type: 'success',
          message: `Meja ${newTableNumber} berhasil dibuat`,
        });
      }
    } catch (error) {
      console.error('Failed to create table:', error);
      notify({
        type: 'error',
        message: 'Gagal membuat meja baru',
      });
    }
  };

  const getTableStatusInfo = (status: string) => {
    switch (status) {
      case 'available':
        return { label: 'Tersedia', color: '#00ff88', bg: 'rgba(0, 255, 136, 0.18)', icon: CheckCircle };
      case 'occupied':
        return { label: 'Terisi', color: '#ff6b6b', bg: 'rgba(255, 107, 107, 0.18)', icon: Users };
      case 'reserved':
        return { label: 'Dipesan', color: '#ffe66d', bg: 'rgba(255, 230, 109, 0.18)', icon: Clock };
      case 'cleaning':
        return { label: 'Bersih-bersih', color: '#00d4ff', bg: 'rgba(0, 212, 255, 0.18)', icon: AlertCircle };
      default:
        return { label: status, color: '#a0a0b0', bg: 'rgba(160, 160, 176, 0.18)', icon: AlertCircle };
    }
  };

  const renderTableManager = () => {
    if (tables.length === 0) return null;
    const activeTable = selectedTable ? tables.find((t) => t.id === selectedTable) : null;
    const activeHasOrder =
      activeTable && ((tableCarts[activeTable.id] && tableCarts[activeTable.id].length > 0) || activeTable.status === 'occupied');
    const activeStatus = activeHasOrder ? 'occupied' : activeTable?.status || 'available';
    const statusInfo = activeTable ? getTableStatusInfo(activeStatus) : null;
    const StatusIcon = statusInfo?.icon || Users;

    return (
      <div
        className="card"
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
          padding: '14px 16px',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <label style={{ fontSize: '13px', fontWeight: 600, color: '#a0a0b0' }}>Daftar Meja</label>
            <button
              className={`btn ${selectedTable === '' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => handleSelectTable('')}
              style={{ padding: '6px 10px', fontSize: '11px' }}
            >
              Tanpa Meja
            </button>
          </div>
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
              maxHeight: isDesktop ? 'calc(100vh - 320px)' : '260px',
              overflowY: 'auto',
              paddingRight: '4px',
            }}
          >
            {tables.map((table) => {
              const hasOrder = (tableCarts[table.id] && tableCarts[table.id].length > 0) || table.status === 'occupied';
              const computedStatus = hasOrder ? 'occupied' : table.status || 'available';
              const info = getTableStatusInfo(computedStatus);
              const Icon = info.icon;
              const isActive = selectedTable === table.id;

              return (
                <button
                  key={table.id}
                  onClick={() => handleSelectTable(table.id)}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '10px 12px',
                    borderRadius: '8px',
                    border: `1px solid ${isActive ? info.color : 'var(--border-color)'}`,
                    background: isActive ? info.bg : 'var(--bg-tertiary)',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                    textAlign: 'left',
                    gap: '8px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Icon size={16} color={info.color} />
                    <div>
                      <div style={{ fontSize: '14px', fontWeight: 600, color: '#fff' }}>
                        Meja {table.number} {table.name && `- ${table.name}`}
                      </div>
                      <div style={{ fontSize: '12px', color: '#a0a0b0' }}>
                        Kapasitas {table.capacity} • {info.label}
                      </div>
                    </div>
                  </div>
                  {hasOrder && <span style={{ fontSize: '11px' }}>📋</span>}
                </button>
              );
            })}
          </div>
          <button
            className="btn btn-primary"
            onClick={() => setShowCreateTableModal(true)}
            style={{
              width: '100%',
              padding: '10px 12px',
              fontSize: '13px',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
            }}
          >
            <Plus size={16} />
            Tambah Meja
          </button>
        </div>

        {selectedTable ? (
          <>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button
                className="btn btn-secondary"
                onClick={() => {
                  const cartTotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
                  setPinAction(() => async () => {
                    const newTableCarts = { ...tableCarts };
                    delete newTableCarts[selectedTable];
                    setTableCarts(newTableCarts);
                    localStorage.setItem('tableCarts', JSON.stringify(newTableCarts));
                    clearCart();

                    if (storage && currentUser) {
                      const active = tables.find((t) => t.id === selectedTable);
                      await storage.createActivityLog({
                        category: 'void',
                        action: 'clear_cart',
                        description: `Void clear cart meja ${active?.number || selectedTable}`,
                        userId: currentUser.id,
                        userName: currentUser.username,
                        branchId: currentBranch || '',
                        details: {
                          tableId: selectedTable,
                          tableNumber: active?.number,
                          voidPin: settings.voidPin || '',
                          voidBy: currentUser.username,
                          cartTotal: cartTotal,
                          items: cart.map((item) => ({
                            productName: item.productName,
                            quantity: item.quantity,
                            price: item.price,
                            subtotal: item.price * item.quantity,
                          })),
                        },
                      });
                    }
                  });
                  setShowPinModal(true);
                }}
                style={{ flex: 1, minWidth: '140px', padding: '8px 12px', fontSize: '12px' }}
              >
                Clear Cart Meja
              </button>
            </div>

            {activeTable && statusInfo && (
              <div
                style={{
                  background: statusInfo.bg,
                  border: `1px solid ${statusInfo.color}`,
                  borderRadius: '8px',
                  padding: '12px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <StatusIcon size={18} color={statusInfo.color} />
                  <div>
                    <div style={{ fontSize: '15px', fontWeight: 600, color: statusInfo.color, marginBottom: '2px' }}>
                      Meja {activeTable.number} {activeTable.name && `- ${activeTable.name}`}
                    </div>
                    <div style={{ fontSize: '12px', color: '#a0a0b0' }}>Kapasitas {activeTable.capacity} kursi</div>
                  </div>
                </div>
                <div>
                  <span style={{ fontSize: '12px', color: '#a0a0b0', display: 'block', marginBottom: '4px' }}>Status</span>
                  <select
                    className="input"
                    value={activeTable.status}
                    onChange={async (e) => {
                      const newStatus = e.target.value as 'available' | 'occupied' | 'reserved' | 'cleaning';
                      try {
                        if (storage) {
                          await storage.updateTable(selectedTable, { status: newStatus });
                          await loadTables();
                        }
                      } catch (error) {
                        console.error('Failed to update table status:', error);
                        notify({
                          type: 'error',
                          title: 'Update Status Meja',
                          message: 'Gagal update status meja. Coba lagi ya.',
                        });
                      }
                    }}
                    style={{
                      background: 'var(--bg-primary)',
                      border: `1px solid ${statusInfo.color}`,
                      color: statusInfo.color,
                      fontWeight: 600,
                      padding: '8px 10px',
                      fontSize: '13px',
                    }}
                  >
                    <option value="available">Tersedia</option>
                    <option value="occupied">Terisi</option>
                    <option value="reserved">Dipesan</option>
                    <option value="cleaning">Bersih-bersih</option>
                  </select>
                </div>
              </div>
            )}
          </>
        ) : (
          <p style={{ fontSize: '13px', color: '#606070' }}>Belum ada meja dipilih</p>
        )}
      </div>
    );
  };

  const handleSelectTable = (newTableId: string) => {
    if (newTableId === selectedTable) return;

    if (selectedTable && cart.length > 0) {
      const newTableCarts = { ...tableCarts, [selectedTable]: cart };
      setTableCarts(newTableCarts);
      localStorage.setItem('tableCarts', JSON.stringify(newTableCarts));
    }

    setSelectedTable(newTableId);
  };

  const filteredProducts = products.filter((p) => {
    const matchesCategory = selectedCategory === 'all' || p.category === selectedCategory;
    const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch && p.stock > 0;
  });

  const cartTotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const taxRate = settings.taxRate || 0.1;
  const taxDisplayMode = settings.taxDisplayMode || 'include_hide';
  
  // Calculate tax based on display mode
  let subtotal: number;
  let tax: number;
  let finalTotal: number;
  
  if (taxDisplayMode === 'exclude') {
    // Exclude: tax is added to subtotal
    subtotal = cartTotal;
    tax = cartTotal * taxRate;
    finalTotal = subtotal + tax;
  } else if (taxDisplayMode === 'include') {
    // Include: subtotal already includes tax, but show tax in receipt
    // If cartTotal is 100000 and tax is 10%, then:
    // subtotal = 100000 / 1.1 = 90909.09
    // tax = 100000 - 90909.09 = 9090.91
    finalTotal = cartTotal;
    subtotal = finalTotal / (1 + taxRate);
    tax = finalTotal - subtotal;
  } else {
    // Include Hide: harga sudah termasuk pajak, subtotal = total
    // Tax dihitung untuk laporan saja (tidak ditampilkan)
    finalTotal = cartTotal;
    subtotal = cartTotal; // Subtotal sama dengan total
    tax = cartTotal * (taxRate / (1 + taxRate)); // Tax untuk laporan: 70000 * (0.1/1.1) = 6363.64
  }

  const handleQuickCreateCategory = async () => {
    if (!newCategoryName.trim()) {
      notify({
        type: 'warning',
        title: 'Nama kategori wajib',
        message: 'Silakan isi nama kategori terlebih dahulu.',
      });
      return;
    }

    try {
      const categoryData = {
        name: newCategoryName.trim(),
        color: newCategoryColor,
        branchId: currentBranch || '',
      };

      const newCategory = await createCategory(categoryData);
      
      // Log category create
      if (storage && currentUser) {
        await storage.createActivityLog({
          category: 'product',
          action: 'create',
          description: `Tambah kategori baru dari POS: ${categoryData.name}`,
          userId: currentUser.id,
          userName: currentUser.username,
          branchId: currentBranch || '',
          details: {
            categoryId: newCategory.id,
            categoryName: categoryData.name,
            color: categoryData.color,
            createdFrom: 'POS',
          },
        });
      }
      
      // Reload categories
      await loadCategories();
      
      // Reset form and close modal
      setShowCategoryModal(false);
      setNewCategoryName('');
      setNewCategoryColor('#00ff88');
      
      notify({
        type: 'success',
        title: 'Kategori berhasil dibuat',
        message: `Kategori "${categoryData.name}" berhasil ditambahkan.`,
      });
    } catch (error) {
      console.error('Failed to create category:', error);
      notify({
        type: 'error',
        title: 'Buat kategori gagal',
        message: 'Gagal membuat kategori. Coba lagi ya.',
      });
    }
  };

  const handleCheckout = async () => {
    if (cart.length === 0 || !currentUser) return;

    const orderItems = cart.map((item) => ({
      productId: item.productId,
      name: item.productName,
      productName: item.productName,
      quantity: item.quantity,
      price: item.price,
      subtotal: item.price * item.quantity,
      notes: undefined,
    }));

    const selectedTableData = tables.find((t) => t.id === selectedTable);
    const totalAfterDiscount = finalTotal - discount;
    
    // Use split payments if available, otherwise use single payment for backward compatibility
    const finalPayments = payments.length > 0 
      ? payments 
      : [{
          method: paymentMethod,
          amount: totalAfterDiscount,
          reference: paymentMethod !== 'cash' ? paymentReference : undefined,
        }];
    
    const order = {
      items: orderItems,
      subtotal: subtotal,
      tax,
      discount: discount,
      total: totalAfterDiscount,
      userId: currentUser.id,
      userName: currentUser.username,
      customerName: customerName || undefined,
      customerPhone: customerPhone || undefined,
      tableId: selectedTable || undefined,
      tableNumber: selectedTableData?.number || undefined,
      status: 'completed' as const,
      paymentMethod: paymentMethod, // backward compatibility
      paymentReference: paymentMethod !== 'cash' ? paymentReference : undefined, // backward compatibility
      payments: finalPayments,
      notes: orderNotes || undefined,
      branchId: currentBranch || '',
    };

    try {
      const createdOrder = await createOrder(order);
      
      // Log order activity
      if (storage && currentUser) {
        await storage.createActivityLog({
          category: 'order',
          action: 'create',
          description: `Order baru - ${selectedTableData?.number ? `Meja ${selectedTableData.number}` : 'Tanpa meja'}`,
          userId: currentUser.id,
          userName: currentUser.username,
          branchId: currentBranch || '',
          details: {
            orderId: createdOrder.id,
            orderTotal: finalTotal,
            tableId: selectedTable,
            tableNumber: selectedTableData?.number,
            paymentMethod,
            paymentReference: paymentMethod !== 'cash' ? paymentReference : undefined,
            items: orderItems.map(item => ({
              productName: item.productName,
              quantity: item.quantity,
              price: item.price,
              subtotal: item.subtotal,
            })),
          },
        });
      }
      
      // Create stock out movements for each item
      if (storage) {
        for (const item of orderItems) {
          const product = products.find((p) => p.id === item.productId);
          if (product) {
            try {
              await storage.createStockMovement({
                productId: item.productId,
                productName: item.productName,
                type: 'out',
                quantity: item.quantity,
                previousStock: product.stock,
                newStock: product.stock - item.quantity,
                reason: 'Penjualan',
                userId: currentUser.id,
                userName: currentUser.username,
                branchId: currentBranch || '',
                notes: `Order #${createdOrder.id}`,
              });
              
              // Log stock out from order
              if (storage) {
                await storage.createActivityLog({
                  category: 'stock',
                  action: 'stock_out',
                  description: `Stock keluar dari order: ${item.productName} (-${item.quantity})`,
                  userId: currentUser.id,
                  userName: currentUser.username,
                  branchId: currentBranch || '',
                  details: {
                    productId: item.productId,
                    productName: item.productName,
                    quantity: item.quantity,
                    orderId: createdOrder.id,
                    previousStock: product.stock,
                    newStock: product.stock - item.quantity,
                    reason: 'Penjualan',
                  },
                });
              }
            } catch (movementError) {
              console.error('Failed to create stock movement:', movementError);
            }
          }
        }
        // Reload products to get updated stock
        await loadProducts();
      }

      // Update table status if table is selected
      if (selectedTable && storage) {
        try {
          await storage.updateTable(selectedTable, { status: 'occupied' });
          await loadTables();
        } catch (error) {
          console.error('Failed to update table status:', error);
        }
      }
      
      // Show receipt modal
      setLastOrder({
        ...createdOrder,
        items: orderItems,
        paymentReference: paymentMethod !== 'cash' ? paymentReference : undefined,
      });
      setShowPaymentModal(false);
      setShowReceiptModal(true);
      
      // Reset payment fields
      setDiscount(0);
      setCustomerName('');
      setCustomerPhone('');
      setCashReceived(0);
      setOrderNotes('');
      setPaymentMethod('cash');
      setPaymentReference('');
      setPayments([]);
      setSplitPaymentAmount(0);
      setSplitPaymentMethod('cash');
      setSplitPaymentReference('');
      
      // Clear cart and remove from table carts
      if (selectedTable) {
        const newTableCarts = { ...tableCarts };
        delete newTableCarts[selectedTable];
        setTableCarts(newTableCarts);
        localStorage.setItem('tableCarts', JSON.stringify(newTableCarts));
      }
      clearCart();
      setPaymentReference(''); // Reset payment reference
      
      // Update table status to available after payment
      if (selectedTable && storage) {
        try {
          await storage.updateTable(selectedTable, { status: 'available' });
          await loadTables();
        } catch (error) {
          console.error('Failed to update table status:', error);
        }
      }
      
      setSelectedTable('');
      notify({
        type: 'success',
        title: 'Checkout Berhasil',
        message: 'Pesanan berhasil dibuat dan struk siap dibagikan.',
      });
    } catch (error) {
      console.error('Failed to create order:', error);
      notify({
        type: 'error',
        title: 'Checkout Gagal',
        message: 'Gagal membuat pesanan. Coba lagi dalam beberapa detik.',
      });
    }
  };

  return (
    <div style={{ maxWidth: '1360px', margin: '0 auto', padding: '0 16px' }}>
      <div style={{ marginBottom: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', flexWrap: 'wrap' }}>
        <div>
          <h1
            style={{
              fontSize: '32px',
              fontWeight: 800,
              marginBottom: '8px',
              background: 'linear-gradient(135deg, #00ff88, #00d4ff)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
            }}
          >
            Point of Sale
          </h1>
          <p style={{ color: '#a0a0b0', fontSize: '16px' }}>Sistem kasir modern</p>
        </div>
        <LicenseCountdownBadge />
      </div>

      {!isDesktop && renderTableManager()}

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: isDesktop ? '240px 1fr 300px' : '1fr',
          gap: '18px',
          alignItems: 'flex-start',
        }}
      >
        {isDesktop && renderTableManager()}

        {/* Products Section */}
        <div>
          {/* Search & Category Filter - Sticky */}
          <div 
            style={{ 
              position: 'sticky',
              top: isDesktop ? '0' : '0',
              zIndex: 10,
              background: 'var(--bg-primary)',
              paddingTop: '8px',
              paddingBottom: '16px',
              marginBottom: '16px',
              borderBottom: '1px solid var(--border-color)',
            }}
          >
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '12px' }}>
              <input
                type="text"
                className="input"
                placeholder="Cari produk..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{ flex: 1, minWidth: '200px' }}
              />
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', overflowX: 'auto', paddingBottom: '4px' }}>
              <button
                className={`btn ${selectedCategory === 'all' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setSelectedCategory('all')}
                style={{ fontSize: '13px', padding: '8px 16px', whiteSpace: 'nowrap' }}
              >
                Semua
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  className={`btn ${selectedCategory === cat.id ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setSelectedCategory(cat.id)}
                  style={{ fontSize: '13px', padding: '8px 16px', whiteSpace: 'nowrap' }}
                >
                  {cat.name}
                </button>
              ))}
              <button
                className="btn btn-secondary"
                onClick={() => setShowCategoryModal(true)}
                style={{ fontSize: '13px', padding: '8px 12px', minWidth: 'auto', whiteSpace: 'nowrap' }}
                title="Tambah Kategori Baru"
              >
                <Plus size={16} />
              </button>
            </div>
          </div>

          {/* Products Grid */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))',
              gap: '10px',
            }}
          >
            {filteredProducts.map((product) => (
              <motion.div
                key={product.id}
                whileHover={{ scale: 1.02, y: -4 }}
                whileTap={{ scale: 0.98 }}
                className="card"
                style={{
                  cursor: 'pointer',
                  textAlign: 'center',
                  padding: '14px',
                }}
                onClick={() => addToCart(product)}
              >
                <div
                  style={{
                    width: '100%',
                    height: '88px',
                    background: 'var(--bg-tertiary)',
                    borderRadius: '8px',
                    marginBottom: '8px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '36px',
                  }}
                >
                  {product.image ? (
                    <img src={product.image} alt={product.name} style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '8px' }} />
                  ) : (
                    <span>🍽️</span>
                  )}
                </div>
                <h3 style={{ fontSize: '13px', fontWeight: 600, marginBottom: '4px' }}>
                  {product.name}
                </h3>
                <p style={{ color: '#00ff88', fontSize: '15px', fontWeight: 700 }}>
                  Rp {product.price.toLocaleString('id-ID')}
                </p>
                {product.stock < 10 && (
                  <p style={{ color: '#ffe66d', fontSize: '10px', marginTop: '4px' }}>
                    Stok: {product.stock}
                  </p>
                )}
              </motion.div>
            ))}
            {filteredProducts.length === 0 && (
              <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '60px', color: '#606070' }}>
                Tidak ada produk ditemukan
              </div>
            )}
          </div>
        </div>

        {/* Cart Section */}
        <div
          id="cart-section"
          className="card"
          style={{
            position: isDesktop ? 'sticky' : 'relative',
            top: isDesktop ? '16px' : 'auto',
            height: isDesktop ? 'calc(100vh - 96px)' : 'auto',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
            <ShoppingBag size={18} color="#00ff88" />
            <h2 style={{ fontSize: '16px', fontWeight: 700 }}>Keranjang</h2>
            {cart.length > 0 && (
              <button
                className="btn btn-secondary"
                onClick={() => {
                  const cartTotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
                  setPinAction(() => async () => {
                    clearCart();
                    
                    // Log void activity
                    if (storage && currentUser) {
                      await storage.createActivityLog({
                        category: 'void',
                        action: 'clear_cart',
                        description: 'Void clear cart',
                        userId: currentUser.id,
                        userName: currentUser.username,
                        branchId: currentBranch || '',
                        details: {
                          voidPin: settings.voidPin || '',
                          voidBy: currentUser.username,
                          cartTotal: cartTotal,
                          items: cart.map(item => ({
                            productName: item.productName,
                            quantity: item.quantity,
                            price: item.price,
                            subtotal: item.price * item.quantity,
                          })),
                        },
                      });
                    }
                  });
                  setShowPinModal(true);
                }}
                style={{ marginLeft: 'auto', padding: '4px 8px', fontSize: '10px' }}
              >
                <Trash2 size={14} />
                Hapus
              </button>
            )}
          </div>

          <div style={{ flex: 1, overflowY: 'auto', marginBottom: '14px' }}>
            {cart.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '40px', color: '#606070' }}>
                <ShoppingBag size={40} style={{ margin: '0 auto 12px', opacity: 0.3 }} />
                <p>Keranjang kosong</p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {cart.map((item) => {
                  const product = products.find((p) => p.id === item.productId);
                  return (
                    <div
                      key={item.productId}
                      style={{
                        padding: '8px',
                        background: 'var(--bg-tertiary)',
                        borderRadius: '6px',
                        border: '1px solid var(--border-color)',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: '8px' }}>
                        <div style={{ flex: 1 }}>
                          <h4 style={{ fontWeight: 600, marginBottom: '2px', fontSize: '13px' }}>{item.productName}</h4>
                          <p style={{ color: '#00ff88', fontSize: '14px', fontWeight: 600 }}>
                            Rp {item.price.toLocaleString('id-ID')}
                          </p>
                        </div>
                        <button
                          className="btn btn-secondary"
                          onClick={() => {
                            const itemTotal = item.price * item.quantity;
                            setPinAction(() => async () => {
                              removeFromCart(item.productId);
                              
                              // Log void per item activity
                              if (storage && currentUser) {
                                const selectedTableData = tables.find((t) => t.id === selectedTable);
                                await storage.createActivityLog({
                                  category: 'void',
                                  action: 'void_item',
                                  description: `Void item: ${item.productName}`,
                                  userId: currentUser.id,
                                  userName: currentUser.username,
                                  branchId: currentBranch || '',
                                  details: {
                                    productId: item.productId,
                                    productName: item.productName,
                                    quantity: item.quantity,
                                    price: item.price,
                                    subtotal: itemTotal,
                                    voidPin: settings.voidPin || '',
                                    voidBy: currentUser.username,
                                    tableId: selectedTable,
                                    tableNumber: selectedTableData?.number,
                                  },
                                });
                              }
                            });
                            setShowPinModal(true);
                          }}
                          style={{ padding: '3px 6px', minWidth: 'auto' }}
                        >
                          <X size={16} />
                        </button>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <button
                          className="btn btn-secondary"
                          onClick={() => updateCartQuantity(item.productId, item.quantity - 1)}
                          style={{ padding: '4px', minWidth: 'auto' }}
                        >
                          <Minus size={16} />
                        </button>
                        <span style={{ flex: 1, textAlign: 'center', fontWeight: 600, fontSize: '15px' }}>
                          {item.quantity}
                        </span>
                        <button
                          className="btn btn-secondary"
                          onClick={() => updateCartQuantity(item.productId, item.quantity + 1)}
                          disabled={product && item.quantity >= product.stock}
                          style={{ padding: '4px', minWidth: 'auto' }}
                        >
                          <Plus size={16} />
                        </button>
                      </div>
                      <p style={{ textAlign: 'right', marginTop: '6px', fontWeight: 600, color: '#00ff88', fontSize: '13px' }}>
                        Rp {(item.price * item.quantity).toLocaleString('id-ID')}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {cart.length > 0 && (
            <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px', fontSize: '13px' }}>
                <span style={{ color: '#a0a0b0' }}>Subtotal</span>
                <span style={{ fontWeight: 600 }}>Rp {subtotal.toLocaleString('id-ID')}</span>
              </div>
              {taxDisplayMode !== 'include_hide' && (
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px', fontSize: '13px' }}>
                  <span style={{ color: '#a0a0b0' }}>Pajak ({((settings.taxRate || 0.1) * 100).toFixed(0)}%)</span>
                  <span style={{ fontWeight: 600 }}>Rp {tax.toLocaleString('id-ID')}</span>
                </div>
              )}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  paddingTop: '12px',
                  borderTop: '1px solid var(--border-color)',
                  marginTop: '12px',
                }}
              >
                <span style={{ fontSize: '18px', fontWeight: 700 }}>Total</span>
                <span style={{ fontSize: '20px', fontWeight: 800, color: '#00ff88' }}>
                  Rp {finalTotal.toLocaleString('id-ID')}
                </span>
              </div>
              <button
                className="btn btn-primary"
                onClick={() => setShowPaymentModal(true)}
                style={{ width: '100%', marginTop: '14px', padding: '12px', fontSize: '14px', fontWeight: 700 }}
              >
                Checkout
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Payment Modal */}
      <AnimatePresence>
        {showPaymentModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              background: 'rgba(0, 0, 0, 0.8)',
              display: 'flex',
              alignItems: 'flex-start',
              justifyContent: 'center',
              zIndex: 1000,
              padding: '20px',
              overflowY: 'auto',
            }}
            onClick={() => setShowPaymentModal(false)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="card"
              style={{ maxWidth: '500px', width: '100%', maxHeight: '85vh', overflowY: 'auto', marginTop: '20px', marginBottom: '20px' }}
              onClick={(e) => e.stopPropagation()}
            >
              <h2 style={{ fontSize: '24px', fontWeight: 700, marginBottom: '24px' }}>Metode Pembayaran</h2>
              
              {/* Payment Reference Input - hanya untuk non-cash */}
              {paymentMethod !== 'cash' && (
                <div style={{ marginBottom: '24px' }}>
                  <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: 500 }}>
                    Reference Code / No. Transaksi
                  </label>
                  <input
                    type="text"
                    className="input"
                    placeholder={`Masukkan ref code ${paymentMethod === 'card' ? 'kartu' : paymentMethod === 'debit' ? 'debit' : paymentMethod === 'qris' ? 'QRIS' : 'digital wallet'}`}
                    value={paymentReference}
                    onChange={(e) => setPaymentReference(e.target.value)}
                    style={{ width: '100%' }}
                    autoFocus
                  />
                  <p style={{ color: '#a0a0b0', fontSize: '12px', marginTop: '4px' }}>
                    Masukkan nomor referensi transaksi dari mesin EDC/QRIS
                  </p>
                </div>
              )}
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '24px' }}>
                <div>
                  <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: 500 }}>
                    Nama Pelanggan (Optional)
                  </label>
                  <input
                    type="text"
                    className="input"
                    placeholder="Cth: Budi Santoso"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    style={{ width: '100%' }}
                  />
                </div>
                
                <div>
                  <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: 500 }}>
                    No. Telepon (Optional)
                  </label>
                  <input
                    type="tel"
                    className="input"
                    placeholder="Cth: 081234567890"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    style={{ width: '100%' }}
                  />
                </div>
                
                <div>
                  <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: 500 }}>
                    Diskon (Rp)
                  </label>
                  <input
                    type="text"
                    className="input"
                    placeholder="0"
                    value={discount || ''}
                    onChange={(e) => {
                      const val = e.target.value.replace(/[^0-9]/g, '');
                      setDiscount(val ? parseInt(val, 10) : 0);
                    }}
                    style={{ width: '100%' }}
                    inputMode="numeric"
                  />
                  <p style={{ color: '#00ff88', fontSize: '12px', marginTop: '4px', fontWeight: 600 }}>
                    Total setelah diskon: Rp {(finalTotal - discount).toLocaleString('id-ID')}
                  </p>
                </div>
                
                <div>
                  <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: 500 }}>
                    Catatan/Request (Optional)
                  </label>
                  <textarea
                    className="input"
                    placeholder="Cth: Tanpa gula, pesan 3 gelas..."
                    value={orderNotes}
                    onChange={(e) => setOrderNotes(e.target.value)}
                    style={{ width: '100%', minHeight: '60px', resize: 'vertical' }}
                  />
                </div>
              </div>
              
              {paymentMethod === 'cash' && (
                <div style={{ marginBottom: '24px', padding: '12px', background: 'rgba(0, 255, 136, 0.1)', borderRadius: '8px', border: '1px solid #00ff88' }}>
                  <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: 500 }}>
                    Jumlah Tunai Diterima
                  </label>
                  <input
                    type="text"
                    className="input"
                    placeholder="0"
                    value={cashReceived || ''}
                    onChange={(e) => {
                      const val = e.target.value.replace(/[^0-9]/g, '');
                      setCashReceived(val ? parseInt(val, 10) : 0);
                    }}
                    style={{ width: '100%', marginBottom: '8px' }}
                    inputMode="numeric"
                  />
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', marginBottom: '4px' }}>
                    <span style={{ color: '#a0a0b0' }}>Total:</span>
                    <span style={{ fontWeight: 600 }}>Rp {(finalTotal - discount).toLocaleString('id-ID')}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', marginBottom: '4px' }}>
                    <span style={{ color: '#a0a0b0' }}>Tunai:</span>
                    <span style={{ fontWeight: 600 }}>Rp {cashReceived.toLocaleString('id-ID')}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '15px', fontWeight: 700, color: '#00ff88', paddingTop: '8px', borderTop: '1px solid rgba(0, 255, 136, 0.3)' }}>
                    <span>Kembalian:</span>
                    <span>Rp {Math.max(0, cashReceived - (finalTotal - discount)).toLocaleString('id-ID')}</span>
                  </div>
                </div>
              )}
              
              {/* Split Bill Section */}
              {payments.length > 0 && (
                <div style={{ marginBottom: '24px', padding: '12px', background: 'rgba(0, 212, 255, 0.1)', borderRadius: '8px', border: '1px solid rgba(0, 212, 255, 0.3)' }}>
                  <h3 style={{ fontSize: '14px', fontWeight: 600, marginBottom: '12px', color: '#00d4ff' }}>Split Payment</h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '12px' }}>
                    {payments.map((payment, idx) => (
                      <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px', background: 'rgba(0, 0, 0, 0.3)', borderRadius: '4px' }}>
                        <span style={{ fontSize: '12px', color: '#a0a0b0' }}>
                          {payment.method === 'cash' ? '💰' : payment.method === 'card' ? '💳' : '📱'} {payment.method.toUpperCase()}
                        </span>
                        <span style={{ fontSize: '12px', fontWeight: 600 }}>Rp {payment.amount.toLocaleString('id-ID')}</span>
                        <button
                          className="btn btn-danger"
                          onClick={() => setPayments(payments.filter((_, i) => i !== idx))}
                          style={{ padding: '2px 6px', fontSize: '10px', minWidth: 'auto' }}
                        >
                          Hapus
                        </button>
                      </div>
                    ))}
                  </div>
                  <div style={{ fontSize: '12px', display: 'flex', justifyContent: 'space-between', paddingTop: '8px', borderTop: '1px solid rgba(0, 212, 255, 0.2)' }}>
                    <span style={{ color: '#a0a0b0' }}>Total:</span>
                    <span style={{ fontWeight: 600, color: '#00d4ff' }}>Rp {payments.reduce((sum, p) => sum + p.amount, 0).toLocaleString('id-ID')}</span>
                  </div>
                  {payments.reduce((sum, p) => sum + p.amount, 0) !== finalTotal && (
                    <div style={{ fontSize: '12px', color: '#ffe66d', marginTop: '8px' }}>
                      Sisa: Rp {(finalTotal - payments.reduce((sum, p) => sum + p.amount, 0)).toLocaleString('id-ID')}
                    </div>
                  )}
                </div>
              )}
              
              {/* Add Split Payment Input */}
              <div style={{ marginBottom: '24px', padding: '12px', background: 'rgba(100, 200, 255, 0.08)', borderRadius: '8px', border: '1px dashed rgba(0, 212, 255, 0.3)' }}>
                <h3 style={{ fontSize: '14px', fontWeight: 600, marginBottom: '12px', color: '#00d4ff' }}>Tambah Pembayaran</h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '12px' }}>
                  <div>
                    <label style={{ fontSize: '12px', color: '#a0a0b0', display: 'block', marginBottom: '4px' }}>Metode</label>
                    <select
                      className="input"
                      value={splitPaymentMethod}
                      onChange={(e) => setSplitPaymentMethod(e.target.value as any)}
                      style={{ width: '100%', fontSize: '12px' }}
                    >
                      <option value="cash">Tunai</option>
                      <option value="card">Kartu Kredit</option>
                      <option value="debit">Debit</option>
                      <option value="qris">QRIS</option>
                      <option value="digital">Digital Wallet</option>
                    </select>
                  </div>
                  
                  <div>
                    <label style={{ fontSize: '12px', color: '#a0a0b0', display: 'block', marginBottom: '4px' }}>Jumlah</label>
                    <input
                      type="text"
                      className="input"
                      placeholder="0"
                      value={splitPaymentAmount || ''}
                      onChange={(e) => {
                        const val = e.target.value.replace(/[^0-9]/g, '');
                        setSplitPaymentAmount(val ? parseInt(val, 10) : 0);
                      }}
                      inputMode="numeric"
                      style={{ width: '100%', fontSize: '12px' }}
                    />
                  </div>
                  
                  {splitPaymentMethod !== 'cash' && (
                    <div>
                      <label style={{ fontSize: '12px', color: '#a0a0b0', display: 'block', marginBottom: '4px' }}>Ref Code</label>
                      <input
                        type="text"
                        className="input"
                        placeholder="No. Referensi"
                        value={splitPaymentReference}
                        onChange={(e) => setSplitPaymentReference(e.target.value)}
                        style={{ width: '100%', fontSize: '12px' }}
                      />
                    </div>
                  )}
                  
                  <button
                    className="btn btn-primary"
                    onClick={() => {
                      if (splitPaymentAmount > 0) {
                        setPayments([...payments, {
                          method: splitPaymentMethod,
                          amount: splitPaymentAmount,
                          reference: splitPaymentMethod !== 'cash' ? splitPaymentReference : undefined,
                        }]);
                        setSplitPaymentAmount(0);
                        setSplitPaymentMethod('cash');
                        setSplitPaymentReference('');
                      }
                    }}
                    style={{ fontSize: '12px', padding: '6px' }}
                  >
                    Tambah Pembayaran
                  </button>
                </div>
              </div>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '24px' }}>
                <button
                  className={`btn ${paymentMethod === 'cash' ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => {
                    setPaymentMethod('cash');
                    setPaymentReference('');
                  }}
                  style={{ justifyContent: 'flex-start' }}
                >
                  <Banknote size={20} />
                  Tunai
                </button>
                <button
                  className={`btn ${paymentMethod === 'card' ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => {
                    setPaymentMethod('card');
                    setPaymentReference('');
                  }}
                  style={{ justifyContent: 'flex-start' }}
                >
                  <CreditCard size={20} />
                  Kartu Kredit
                </button>
                <button
                  className={`btn ${paymentMethod === 'debit' ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => {
                    setPaymentMethod('debit');
                    setPaymentReference('');
                  }}
                  style={{ justifyContent: 'flex-start' }}
                >
                  <Wallet size={20} />
                  Debit
                </button>
                <button
                  className={`btn ${paymentMethod === 'qris' ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => {
                    setPaymentMethod('qris');
                    setPaymentReference('');
                  }}
                  style={{ justifyContent: 'flex-start' }}
                >
                  <QrCode size={20} />
                  QRIS
                </button>
                <button
                  className={`btn ${paymentMethod === 'digital' ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => {
                    setPaymentMethod('digital');
                    setPaymentReference('');
                  }}
                  style={{ justifyContent: 'flex-start' }}
                >
                  <CreditCard size={20} />
                  Digital Wallet
                </button>
              </div>
              <div style={{ display: 'flex', gap: '12px' }}>
                <button
                  className="btn btn-secondary"
                  onClick={() => setShowPaymentModal(false)}
                  style={{ flex: 1 }}
                >
                  Batal
                </button>
                <button
                  className="btn btn-primary"
                  onClick={handleCheckout}
                  style={{ flex: 1 }}
                  disabled={
                    payments.length > 0 
                      ? payments.reduce((sum, p) => sum + p.amount, 0) !== finalTotal
                      : paymentMethod !== 'cash' && !paymentReference.trim()
                  }
                >
                  Bayar Rp {(finalTotal - discount).toLocaleString('id-ID')}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* PIN Void Modal */}
      <AnimatePresence>
        {showPinModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              background: 'rgba(0, 0, 0, 0.8)',
              display: 'flex',
              alignItems: 'flex-start',
              justifyContent: 'center',
              zIndex: 1000,
              padding: '20px',
              overflowY: 'auto',
            }}
            onClick={() => {
              setShowPinModal(false);
              setPinInput('');
              setPinAction(null);
            }}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="card"
              style={{ maxWidth: '400px', width: '100%', maxHeight: '85vh', overflowY: 'auto', marginTop: '20px', marginBottom: '20px' }}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <Lock size={24} color="#ff6b6b" />
                  <h2 style={{ fontSize: '24px', fontWeight: 700 }}>Konfirmasi PIN Void</h2>
                </div>
                <button
                  className="btn btn-secondary"
                  onClick={() => {
                    setShowPinModal(false);
                    setPinInput('');
                    setPinAction(null);
                  }}
                  style={{ padding: '8px', minWidth: 'auto' }}
                >
                  <X size={20} />
                </button>
              </div>

              <div style={{ marginBottom: '24px' }}>
                <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: 500 }}>
                  Masukkan PIN Void
                </label>
                <input
                  type="password"
                  className="input"
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder="PIN Void"
                  maxLength={6}
                  autoFocus
                  onKeyDown={async (e) => {
                    if (e.key === 'Enter') {
                      const voidPin = settings.voidPin || '';
                      if (!voidPin) {
                        notify({
                          type: 'warning',
                          title: 'PIN Void belum diset',
                          message: 'Atur PIN Void dulu di halaman Settings ya.',
                        });
                        return;
                      }
                      if (pinInput === voidPin) {
                        if (pinAction) {
                          await pinAction();
                        }
                        setShowPinModal(false);
                        setPinInput('');
                        setPinAction(null);
                      } else {
                        notify({
                          type: 'error',
                          title: 'PIN salah',
                          message: 'PIN Void yang dimasukkin belum cocok.',
                        });
                        setPinInput('');
                      }
                    }
                  }}
                  style={{ width: '100%', fontSize: '18px', textAlign: 'center', letterSpacing: '8px' }}
                />
                <p style={{ color: '#a0a0b0', fontSize: '12px', marginTop: '8px', textAlign: 'center' }}>
                  Tekan Enter untuk konfirmasi
                </p>
              </div>

              <div style={{ display: 'flex', gap: '12px' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setShowPinModal(false);
                    setPinInput('');
                    setPinAction(null);
                  }}
                  style={{ flex: 1 }}
                >
                  Batal
                </button>
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => {
                    const voidPin = settings.voidPin || '';
                    if (!voidPin) {
                      notify({
                        type: 'warning',
                        title: 'PIN Void belum diset',
                        message: 'Atur PIN Void dulu di halaman Settings ya.',
                      });
                      return;
                    }
                    if (pinInput === voidPin) {
                      if (pinAction) {
                        pinAction();
                      }
                      setShowPinModal(false);
                      setPinInput('');
                      setPinAction(null);
                    } else {
                      notify({
                        type: 'error',
                        title: 'PIN salah',
                        message: 'PIN Void yang dimasukkin belum cocok.',
                      });
                      setPinInput('');
                    }
                  }}
                  style={{ flex: 1 }}
                >
                  <Lock size={18} />
                  Konfirmasi
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Receipt Modal */}
      <AnimatePresence>
        {showReceiptModal && lastOrder && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              background: 'rgba(0, 0, 0, 0.8)',
              display: 'flex',
              alignItems: 'flex-start',
              justifyContent: 'center',
              zIndex: 1000,
              padding: '20px',
              overflowY: 'auto',
            }}
            onClick={() => setShowReceiptModal(false)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="card"
              style={{ maxWidth: '400px', width: '100%', maxHeight: '85vh', overflowY: 'auto', marginTop: '20px', marginBottom: '20px' }}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
                <h2 style={{ fontSize: '24px', fontWeight: 700 }}>Struk Pembayaran</h2>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    className="btn btn-secondary"
                    onClick={async () => {
                      // Share sesuai preview yang ditampilkan - pakai native Android share
                      if (navigator.share) {
                        try {
                          // Ambil HTML dari preview
                          const receiptElement = document.getElementById('receipt-content');
                          if (receiptElement) {
                            // Convert HTML to text untuk share
                            const receiptText = receiptElement.innerText || receiptElement.textContent || '';
                            
                            // Coba share sebagai file HTML dulu
                            if (navigator.canShare) {
                              const htmlContent = receiptElement.outerHTML;
                              const blob = new Blob([htmlContent], { type: 'text/html' });
                              const file = new File([blob], `struk-${lastOrder.id}.html`, { type: 'text/html' });
                              
                              if (navigator.canShare({ files: [file] })) {
                                await navigator.share({
                                  title: 'Struk Pembayaran',
                                  text: 'Struk sesuai preview',
                                  files: [file],
                                });
                                return;
                              }
                            }
                            
                            // Fallback: share sebagai text
                            await navigator.share({
                              title: 'Struk Pembayaran',
                              text: receiptText,
                            });
                          }
                        } catch (error: any) {
                          if (error.name !== 'AbortError') {
                            console.error('Share failed:', error);
                            // Fallback: download HTML
                            const receiptElement = document.getElementById('receipt-content');
                            if (receiptElement) {
                              const htmlContent = receiptElement.outerHTML;
                              const blob = new Blob([htmlContent], { type: 'text/html' });
                              const url = URL.createObjectURL(blob);
                              const a = document.createElement('a');
                              a.href = url;
                              a.download = `struk-${lastOrder.id}.html`;
                              document.body.appendChild(a);
                              a.click();
                              document.body.removeChild(a);
                              URL.revokeObjectURL(url);
                            }
                          }
                        }
                      } else {
                        // Fallback: download HTML
                        const receiptElement = document.getElementById('receipt-content');
                        if (receiptElement) {
                          const htmlContent = receiptElement.outerHTML;
                          const blob = new Blob([htmlContent], { type: 'text/html' });
                          const url = URL.createObjectURL(blob);
                          const a = document.createElement('a');
                          a.href = url;
                          a.download = `struk-${lastOrder.id}.html`;
                          document.body.appendChild(a);
                          a.click();
                          document.body.removeChild(a);
                          URL.revokeObjectURL(url);
                        }
                      }
                    }}
                    onTouchEnd={async (e) => {
                      e.preventDefault();
                      // Share sesuai preview yang ditampilkan
                      if (navigator.share) {
                        try {
                          const receiptElement = document.getElementById('receipt-content');
                          if (receiptElement) {
                            const receiptText = receiptElement.innerText || receiptElement.textContent || '';
                            
                            if (navigator.canShare) {
                              const htmlContent = receiptElement.outerHTML;
                              const blob = new Blob([htmlContent], { type: 'text/html' });
                              const file = new File([blob], `struk-${lastOrder.id}.html`, { type: 'text/html' });
                              
                              if (navigator.canShare({ files: [file] })) {
                                await navigator.share({
                                  title: 'Struk Pembayaran',
                                  text: 'Struk sesuai preview',
                                  files: [file],
                                });
                                return;
                              }
                            }
                            
                            await navigator.share({
                              title: 'Struk Pembayaran',
                              text: receiptText,
                            });
                          }
                        } catch (error: any) {
                          if (error.name !== 'AbortError') {
                            const receiptElement = document.getElementById('receipt-content');
                            if (receiptElement) {
                              const htmlContent = receiptElement.outerHTML;
                              const blob = new Blob([htmlContent], { type: 'text/html' });
                              const url = URL.createObjectURL(blob);
                              const a = document.createElement('a');
                              a.href = url;
                              a.download = `struk-${lastOrder.id}.html`;
                              document.body.appendChild(a);
                              a.click();
                              document.body.removeChild(a);
                              URL.revokeObjectURL(url);
                            }
                          }
                        }
                      } else {
                        const receiptElement = document.getElementById('receipt-content');
                        if (receiptElement) {
                          const htmlContent = receiptElement.outerHTML;
                          const blob = new Blob([htmlContent], { type: 'text/html' });
                          const url = URL.createObjectURL(blob);
                          const a = document.createElement('a');
                          a.href = url;
                          a.download = `struk-${lastOrder.id}.html`;
                          document.body.appendChild(a);
                          a.click();
                          document.body.removeChild(a);
                          URL.revokeObjectURL(url);
                        }
                      }
                    }}
                    style={{ padding: '8px', minWidth: 'auto' }}
                    title="Simpan/Share sesuai Preview"
                  >
                    <Download size={18} />
                  </button>
                  <button
                    className="btn btn-secondary"
                    onClick={handleShare}
                    onTouchEnd={(e) => {
                      e.preventDefault();
                      handleShare();
                    }}
                    style={{ padding: '8px', minWidth: 'auto' }}
                    title="Share Native Android"
                  >
                    <Share2 size={18} />
                  </button>
                  <button
                    className="btn btn-secondary"
                    onClick={handlePrint}
                    onTouchEnd={(e) => {
                      e.preventDefault();
                      handlePrint();
                    }}
                    style={{ padding: '8px', minWidth: 'auto' }}
                    title="Print (Bluetooth Thermal atau Preview HTML)"
                  >
                    <Printer size={18} />
                  </button>
                  <button
                    className="btn btn-secondary"
                    onClick={() => setShowReceiptModal(false)}
                    onTouchEnd={(e) => {
                      e.preventDefault();
                      setShowReceiptModal(false);
                    }}
                    style={{ padding: '8px', minWidth: 'auto' }}
                  >
                    <X size={20} />
                  </button>
                </div>
              </div>

              {/* Receipt Content */}
              <div
                id="receipt-content"
                style={{
                  background: '#fff',
                  color: '#000',
                  padding: '24px',
                  fontFamily: 'monospace',
                  fontSize: '12px',
                  lineHeight: '1.6',
                }}
              >
                <div style={{ textAlign: 'center', marginBottom: '16px' }}>
                  {settings.receiptLogo && (
                    <img
                      src={settings.receiptLogo}
                      alt="Logo"
                      style={{
                        maxWidth: '150px',
                        maxHeight: '80px',
                        objectFit: 'contain',
                        marginBottom: '12px',
                      }}
                    />
                  )}
                  {settings.receiptHeader && (
                    <div style={{ fontSize: '11px', color: '#666', marginBottom: '8px', whiteSpace: 'pre-line', lineHeight: '1.4' }}>
                      {settings.receiptHeader}
                    </div>
                  )}
                  <h3 style={{ fontSize: '18px', fontWeight: 700, marginBottom: '4px' }}>
                    {settings.companyName || 'Noxtiz Culinary Lab'}
                  </h3>
                  <p style={{ fontSize: '11px', color: '#666' }}>
                    {new Date().toLocaleString('id-ID')}
                  </p>
                </div>
                
                <div style={{ borderTop: '1px dashed #000', borderBottom: '1px dashed #000', padding: '12px 0', marginBottom: '12px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                    <span>Order ID:</span>
                    <span>{lastOrder.id}</span>
                  </div>
                  {lastOrder.tableNumber && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                      <span>Meja:</span>
                      <span>{lastOrder.tableNumber}</span>
                    </div>
                  )}
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                    <span>Kasir:</span>
                    <span>{lastOrder.userName}</span>
                  </div>
                </div>

                <div style={{ marginBottom: '12px' }}>
                  <div style={{ borderBottom: '1px solid #000', paddingBottom: '4px', marginBottom: '8px', fontWeight: 700 }}>
                    ITEM
                  </div>
                  {lastOrder.items.map((item: any, idx: number) => (
                    <div key={idx} style={{ marginBottom: '8px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '2px' }}>
                        <span style={{ fontWeight: 600 }}>{item.productName}</span>
                        <span>Rp {item.price.toLocaleString('id-ID')}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: '#666' }}>
                        <span>{item.quantity} x</span>
                        <span>Rp {(item.price * item.quantity).toLocaleString('id-ID')}</span>
                      </div>
                    </div>
                  ))}
                </div>

                <div style={{ borderTop: '1px dashed #000', paddingTop: '12px', marginBottom: '12px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                    <span>Subtotal:</span>
                    <span>Rp {lastOrder.subtotal.toLocaleString('id-ID')}</span>
                  </div>
                  {(settings.taxDisplayMode || 'include_hide') !== 'include_hide' && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                      <span>Pajak ({((settings.taxRate || 0.1) * 100).toFixed(0)}%):</span>
                      <span>Rp {lastOrder.tax.toLocaleString('id-ID')}</span>
                    </div>
                  )}
                  {lastOrder.discount > 0 && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                      <span>Diskon:</span>
                      <span>- Rp {lastOrder.discount.toLocaleString('id-ID')}</span>
                    </div>
                  )}
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '8px', paddingTop: '8px', borderTop: '1px solid #000', fontWeight: 700, fontSize: '14px' }}>
                    <span>TOTAL:</span>
                    <span>Rp {lastOrder.total.toLocaleString('id-ID')}</span>
                  </div>
                </div>

                <div style={{ borderTop: '1px dashed #000', paddingTop: '12px', marginBottom: '12px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                    <span>Metode:</span>
                    <span>
                      {lastOrder.paymentMethod === 'cash' && 'Tunai'}
                      {lastOrder.paymentMethod === 'card' && 'Kartu Kredit'}
                      {lastOrder.paymentMethod === 'debit' && 'Debit'}
                      {lastOrder.paymentMethod === 'qris' && 'QRIS'}
                      {lastOrder.paymentMethod === 'digital' && 'Digital Wallet'}
                    </span>
                  </div>
                  {lastOrder.paymentReference && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px', fontSize: '11px' }}>
                      <span>Ref Code:</span>
                      <span>{lastOrder.paymentReference}</span>
                    </div>
                  )}
                </div>

                <div style={{ textAlign: 'center', marginTop: '16px', paddingTop: '16px', borderTop: '1px dashed #000' }}>
                  {settings.receiptFooter ? (
                    <div style={{ fontSize: '11px', color: '#666', whiteSpace: 'pre-line', lineHeight: '1.4' }}>
                      {settings.receiptFooter}
                    </div>
                  ) : (
                    <>
                      <p style={{ fontSize: '11px', color: '#666' }}>Terima kasih atas kunjungan Anda!</p>
                      <p style={{ fontSize: '10px', color: '#999', marginTop: '4px' }}>
                        {lastOrder.id}
                      </p>
                    </>
                  )}
                </div>
              </div>

              <div style={{ display: 'flex', gap: '12px', marginTop: '24px' }}>
                <button
                  className="btn btn-secondary"
                  onClick={() => setShowReceiptModal(false)}
                  style={{ flex: 1 }}
                >
                  Tutup
                </button>
                <button
                  className="btn btn-primary"
                  onClick={() => {
                    const receiptContent = generateReceiptContent(lastOrder, settings);
                    const blob = new Blob([receiptContent], { type: 'text/plain' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `struk-${lastOrder.id}-${new Date().toISOString().split('T')[0]}.txt`;
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                    URL.revokeObjectURL(url);
                  }}
                  style={{ flex: 1 }}
                >
                  <Download size={18} />
                  Simpan
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Share Modal */}
      <AnimatePresence>
        {showShareModal && lastOrder && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              background: 'rgba(0, 0, 0, 0.8)',
              display: 'flex',
              alignItems: 'flex-start',
              justifyContent: 'center',
              zIndex: 1001,
              padding: '20px',
              overflowY: 'auto',
            }}
            onClick={() => setShowShareModal(false)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="card"
              style={{ maxWidth: '500px', width: '100%', maxHeight: '85vh', overflowY: 'auto', marginTop: '20px', marginBottom: '20px' }}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
                <h2 style={{ fontSize: '24px', fontWeight: 700 }}>Bagikan Struk</h2>
                <button
                  className="btn btn-secondary"
                  onClick={() => setShowShareModal(false)}
                  style={{ padding: '8px', minWidth: 'auto' }}
                >
                  <X size={20} />
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <button
                  className="btn btn-secondary"
                  onClick={async () => {
                    try {
                      const receiptContent = generateReceiptContent(lastOrder, settings);
                      await navigator.clipboard.writeText(receiptContent);
                      notify({
                        type: 'success',
                        title: 'Struk Tersalin',
                        message: 'Konten struk sudah masuk clipboard.',
                      });
                      setShowShareModal(false);
                    } catch (error) {
                      notify({
                        type: 'error',
                        title: 'Copy Struk Gagal',
                        message: 'Tidak bisa menyalin ke clipboard. Coba lagi.',
                      });
                    }
                  }}
                  style={{ justifyContent: 'flex-start', padding: '16px' }}
                >
                  <Copy size={20} />
                  Salin ke Clipboard
                </button>

                <button
                  className="btn btn-secondary"
                  onClick={() => {
                    const receiptContent = generateReceiptContent(lastOrder, settings);
                    const blob = new Blob([receiptContent], { type: 'text/plain' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `struk-${lastOrder.id}-${new Date().toISOString().split('T')[0]}.txt`;
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                    URL.revokeObjectURL(url);
                    setShowShareModal(false);
                  }}
                  style={{ justifyContent: 'flex-start', padding: '16px' }}
                >
                  <Download size={20} />
                  Simpan sebagai File
                </button>

                <button
                  className="btn btn-secondary"
                  onClick={() => {
                    const receiptContent = generateReceiptContent(lastOrder, settings);
                    const mailtoLink = `mailto:?subject=Struk Pembayaran ${lastOrder.id}&body=${encodeURIComponent(receiptContent)}`;
                    window.open(mailtoLink);
                    setShowShareModal(false);
                  }}
                  style={{ justifyContent: 'flex-start', padding: '16px' }}
                >
                  <Mail size={20} />
                  Kirim via Email
                </button>

                <button
                  className="btn btn-secondary"
                  onClick={() => {
                    const receiptContent = generateReceiptContent(lastOrder, settings);
                    const whatsappText = encodeURIComponent(`Struk Pembayaran\n\n${receiptContent}`);
                    window.open(`https://wa.me/?text=${whatsappText}`, '_blank');
                    setShowShareModal(false);
                  }}
                  style={{ justifyContent: 'flex-start', padding: '16px' }}
                >
                  <MessageCircle size={20} />
                  Share via WhatsApp
                </button>

                <button
                  className="btn btn-secondary"
                  onClick={() => {
                    const receiptContent = generateReceiptContent(lastOrder, settings);
                    const telegramText = encodeURIComponent(`Struk Pembayaran\n\n${receiptContent}`);
                    window.open(`https://t.me/share/url?url=&text=${telegramText}`, '_blank');
                    setShowShareModal(false);
                  }}
                  style={{ justifyContent: 'flex-start', padding: '16px' }}
                >
                  <MessageCircle size={20} />
                  Share via Telegram
                </button>

                {navigator.share && (
                  <button
                    className="btn btn-secondary"
                    onClick={async () => {
                      try {
                        const receiptContent = generateReceiptContent(lastOrder, settings);
                        // Share as text - Android will show native share sheet
                        await navigator.share({
                          title: 'Struk Pembayaran',
                          text: receiptContent,
                        });
                        setShowShareModal(false);
                      } catch (error: any) {
                        // User cancelled or share failed
                        if (error.name !== 'AbortError') {
                          console.error('Share failed:', error);
                        }
                        // Don't close modal if user cancelled
                        if (error.name === 'AbortError') {
                          // User cancelled - keep modal open
                        } else {
                          // Share failed - keep modal open for other options
                        }
                      }
                    }}
                    style={{ justifyContent: 'flex-start', padding: '16px' }}
                  >
                    <Share2 size={20} />
                    Share via System (Native Android/iOS)
                  </button>
                )}

                <div style={{ borderTop: '1px solid var(--border-color)', margin: '16px 0', paddingTop: '16px' }}>
                  <p style={{ fontSize: '12px', color: '#a0a0b0', marginBottom: '12px' }}>Format Khusus Printer:</p>
                  
                  <button
                    className="btn btn-secondary"
                    onClick={() => {
                      const receiptContent = generateReceiptContentPOS80(lastOrder, settings);
                      const blob = new Blob([receiptContent], { type: 'text/plain' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `struk-pos80-${lastOrder.id}.txt`;
                      document.body.appendChild(a);
                      a.click();
                      document.body.removeChild(a);
                      URL.revokeObjectURL(url);
                      setShowShareModal(false);
                    }}
                    style={{ justifyContent: 'flex-start', padding: '16px', marginBottom: '8px' }}
                  >
                    <Printer size={20} />
                    Simpan Format POS80 (Thermal)
                  </button>

                  <button
                    className="btn btn-secondary"
                    onClick={handleSavePDF}
                    onTouchEnd={(e) => {
                      e.preventDefault();
                      handleSavePDF();
                    }}
                    style={{ justifyContent: 'flex-start', padding: '16px' }}
                  >
                    <FileText size={20} />
                    Simpan sebagai PDF (Text Format)
                  </button>
                </div>

                <div style={{ borderTop: '1px solid var(--border-color)', margin: '16px 0', paddingTop: '16px' }}>
                  <p style={{ fontSize: '12px', color: '#a0a0b0', marginBottom: '12px' }}>Buka dengan Aplikasi:</p>
                  
                  <button
                    className="btn btn-primary"
                    onClick={async () => {
                      const receiptContent = generateReceiptContent(lastOrder, settings);
                      const blob = new Blob([receiptContent], { type: 'text/plain' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      const fileName = `struk-${lastOrder.id}-${Date.now()}.txt`;
                      a.download = fileName;
                      document.body.appendChild(a);
                      a.click();
                      document.body.removeChild(a);
                      URL.revokeObjectURL(url);
                      
                      // For Android/Web: File already downloaded via blob
                      // Electron-specific code removed for Android compatibility
                      setShowShareModal(false);
                    }}
                    style={{ justifyContent: 'flex-start', padding: '16px', width: '100%' }}
                  >
                    <Smartphone size={20} />
                    Simpan & Buka dengan Aplikasi Lain
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Quick Category Creation Modal */}
      <AnimatePresence>
        {showCategoryModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              background: 'rgba(0, 0, 0, 0.8)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 1000,
              padding: '20px',
            }}
            onClick={() => {
              setShowCategoryModal(false);
              setNewCategoryName('');
              setNewCategoryColor('#00ff88');
            }}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="card"
              style={{ maxWidth: '400px', width: '100%' }}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
                <h2 style={{ fontSize: '20px', fontWeight: 700 }}>
                  Tambah Kategori Cepat
                </h2>
                <button
                  className="btn btn-secondary"
                  onClick={() => {
                    setShowCategoryModal(false);
                    setNewCategoryName('');
                    setNewCategoryColor('#00ff88');
                  }}
                  style={{ padding: '8px', minWidth: 'auto' }}
                >
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={(e) => {
                e.preventDefault();
                handleQuickCreateCategory();
              }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  <div>
                    <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: 500 }}>
                      Nama Kategori *
                    </label>
                    <input
                      type="text"
                      className="input"
                      value={newCategoryName}
                      onChange={(e) => setNewCategoryName(e.target.value)}
                      placeholder="Contoh: Makanan, Minuman, Snack"
                      required
                      autoFocus
                    />
                  </div>
                  
                  <div>
                    <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: 500 }}>
                      Warna Kategori
                    </label>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <div
                        style={{
                          width: '32px',
                          height: '32px',
                          borderRadius: '6px',
                          background: newCategoryColor,
                          border: '2px solid var(--border-color)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '16px',
                        }}
                      >
                        📂
                      </div>
                      <input
                        type="color"
                        value={newCategoryColor}
                        onChange={(e) => setNewCategoryColor(e.target.value)}
                        style={{
                          width: '50px',
                          height: '32px',
                          border: 'none',
                          borderRadius: '6px',
                          cursor: 'pointer',
                        }}
                      />
                      <div style={{ flex: 1 }}>
                        <input
                          type="text"
                          className="input"
                          value={newCategoryColor}
                          onChange={(e) => setNewCategoryColor(e.target.value)}
                          placeholder="#00ff88"
                          pattern="^#[0-9A-Fa-f]{6}$"
                          style={{ fontSize: '13px' }}
                        />
                      </div>
                    </div>
                    
                    <div style={{ marginTop: '12px' }}>
                      <p style={{ fontSize: '12px', color: '#a0a0b0', marginBottom: '8px' }}>
                        Pilih warna cepat:
                      </p>
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                        {['#00ff88', '#00d4ff', '#ff6b6b', '#ffe66d', '#a78bfa', '#fb7185', '#34d399', '#60a5fa'].map((color) => (
                          <button
                            key={color}
                            type="button"
                            onClick={() => setNewCategoryColor(color)}
                            style={{
                              width: '24px',
                              height: '24px',
                              borderRadius: '4px',
                              background: color,
                              border: newCategoryColor === color ? '2px solid #fff' : '1px solid var(--border-color)',
                              cursor: 'pointer',
                              transition: 'all 0.2s ease',
                            }}
                            title={color}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
                
                <div style={{ display: 'flex', gap: '12px', marginTop: '24px' }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => {
                      setShowCategoryModal(false);
                      setNewCategoryName('');
                      setNewCategoryColor('#00ff88');
                    }}
                    style={{ flex: 1 }}
                  >
                    Batal
                  </button>
                  <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>
                    Simpan
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Create Table Modal */}
      <AnimatePresence>
        {showCreateTableModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              background: 'rgba(0, 0, 0, 0.8)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 1000,
              padding: '20px',
            }}
            onClick={() => setShowCreateTableModal(false)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="card"
              style={{ maxWidth: '400px', width: '100%' }}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                <h2 style={{ fontSize: '20px', fontWeight: 700 }}>Tambah Meja Baru</h2>
                <button
                  className="btn btn-secondary"
                  onClick={() => setShowCreateTableModal(false)}
                  style={{ padding: '8px', minWidth: 'auto' }}
                >
                  <X size={20} />
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div>
                  <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: 500 }}>
                    Nomor Meja *
                  </label>
                  <input
                    type="text"
                    className="input"
                    value={newTableNumber}
                    onChange={(e) => setNewTableNumber(e.target.value)}
                    placeholder="1, A1, VIP-1, dll"
                    autoFocus
                  />
                </div>
                <div>
                  <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: 500 }}>
                    Kapasitas *
                  </label>
                  <input
                    type="number"
                    className="input"
                    value={newTableCapacity}
                    onChange={(e) => setNewTableCapacity(parseInt(e.target.value) || 4)}
                    min="1"
                    max="20"
                  />
                </div>
              </div>

              <div style={{ display: 'flex', gap: '12px', marginTop: '20px' }}>
                <button
                  className="btn btn-secondary"
                  onClick={() => setShowCreateTableModal(false)}
                  style={{ flex: 1 }}
                >
                  Batal
                </button>
                <button
                  className="btn btn-primary"
                  onClick={handleCreateTable}
                  style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
                >
                  <Plus size={16} />
                  Tambah
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Cart Button - Mobile Only */}
      {!isDesktop && cart.length > 0 && (
        <motion.button
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0, opacity: 0 }}
          whileTap={{ scale: 0.9 }}
          onClick={scrollToCart}
          style={{
            position: 'fixed',
            bottom: '24px',
            right: '24px',
            width: '64px',
            height: '64px',
            borderRadius: '50%',
            background: 'linear-gradient(135deg, #00ff88, #00d4ff)',
            border: 'none',
            boxShadow: '0 8px 24px rgba(0, 255, 136, 0.4)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            zIndex: 999,
            color: '#000',
          }}
          aria-label="Scroll to cart"
        >
          <ShoppingBag size={24} strokeWidth={2.5} />
          <span
            style={{
              position: 'absolute',
              top: '6px',
              right: '6px',
              background: '#ff6b6b',
              color: '#fff',
              borderRadius: '50%',
              width: '22px',
              height: '22px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '11px',
              fontWeight: 700,
              border: '2px solid #000',
            }}
          >
            {cart.reduce((sum, item) => sum + item.quantity, 0)}
          </span>
        </motion.button>
      )}
    </div>
  );
}

// Helper function to generate receipt content
function generateReceiptContent(order: any, settings: any) {
  const lines: string[] = [];
  lines.push('='.repeat(40));
  if (settings.receiptHeader) {
    const headerLines = settings.receiptHeader.split('\n').filter((line: string) => line.trim());
    headerLines.forEach((line: string) => {
      lines.push(line.trim());
    });
    lines.push('='.repeat(40));
  }
  lines.push(settings.companyName || 'Noxtiz Culinary Lab');
  lines.push('='.repeat(40));
  lines.push(new Date().toLocaleString('id-ID'));
  lines.push('');
  lines.push('-'.repeat(40));
  lines.push(`Order ID: ${order.id}`);
  if (order.tableNumber) {
    lines.push(`Meja: ${order.tableNumber}`);
  }
  lines.push(`Kasir: ${order.userName}`);
  lines.push('-'.repeat(40));
  lines.push('');
  lines.push('ITEM');
  lines.push('-'.repeat(40));
  order.items.forEach((item: any) => {
    lines.push(`${item.productName}`);
    lines.push(`  ${item.quantity} x Rp ${item.price.toLocaleString('id-ID')} = Rp ${(item.price * item.quantity).toLocaleString('id-ID')}`);
  });
  lines.push('');
  lines.push('-'.repeat(40));
  lines.push(`Subtotal:        Rp ${order.subtotal.toLocaleString('id-ID')}`);
  const taxDisplayMode = settings.taxDisplayMode || 'include_hide';
  if (taxDisplayMode !== 'include_hide') {
    lines.push(`Pajak (${((settings.taxRate || 0.1) * 100).toFixed(0)}%):     Rp ${order.tax.toLocaleString('id-ID')}`);
  }
  if (order.discount > 0) {
    lines.push(`Diskon:          - Rp ${order.discount.toLocaleString('id-ID')}`);
  }
  lines.push('='.repeat(40));
  lines.push(`TOTAL:           Rp ${order.total.toLocaleString('id-ID')}`);
  lines.push('='.repeat(40));
  lines.push('');
  lines.push(`Metode: ${order.paymentMethod === 'cash' ? 'Tunai' : order.paymentMethod === 'card' ? 'Kartu Kredit' : order.paymentMethod === 'debit' ? 'Debit' : order.paymentMethod === 'qris' ? 'QRIS' : 'Digital Wallet'}`);
  if (order.paymentReference) {
    lines.push(`Ref Code: ${order.paymentReference}`);
  }
  lines.push('');
  lines.push('='.repeat(40));
  if (settings.receiptFooter) {
    const footerLines = settings.receiptFooter.split('\n').filter((line: string) => line.trim());
    footerLines.forEach((line: string) => {
      lines.push(line.trim());
    });
  } else {
    lines.push('Terima kasih atas kunjungan Anda!');
  }
  lines.push('='.repeat(40));
  return lines.join('\n');
}

// Generate receipt content in POS80/Thermal printer format
function generateReceiptContentPOS80(order: any, settings: any) {
  const lines: string[] = [];
  // ESC/POS commands for thermal printer
  const ESC = '\x1B';
  const GS = '\x1D';
  
  // Initialize printer
  lines.push(ESC + '@'); // Initialize
  lines.push(ESC + 'a' + '\x01'); // Center align
  
  // Header
  if (settings.receiptHeader) {
    const headerLines = settings.receiptHeader.split('\n').filter((line: string) => line.trim());
    headerLines.forEach((line: string) => {
      lines.push(ESC + '!' + '\x00'); // Normal
      lines.push(line.trim());
    });
    lines.push('-'.repeat(32));
  }
  lines.push(ESC + '!' + '\x08'); // Double height
  lines.push(settings.companyName || 'Noxtiz Culinary Lab');
  lines.push(ESC + '!' + '\x00'); // Normal
  lines.push('-'.repeat(32));
  lines.push(new Date().toLocaleString('id-ID'));
  lines.push('');
  
  // Order info
  lines.push(ESC + 'a' + '\x00'); // Left align
  lines.push(`Order: ${order.id}`);
  if (order.tableNumber) {
    lines.push(`Meja: ${order.tableNumber}`);
  }
  lines.push(`Kasir: ${order.userName}`);
  lines.push('-'.repeat(32));
  lines.push('');
  
  // Items
  lines.push(ESC + '!' + '\x01'); // Emphasized
  lines.push('ITEM');
  lines.push(ESC + '!' + '\x00'); // Normal
  lines.push('-'.repeat(32));
  order.items.forEach((item: any) => {
    lines.push(item.productName);
    lines.push(`  ${item.quantity}x ${item.price.toLocaleString('id-ID')} = ${(item.price * item.quantity).toLocaleString('id-ID')}`);
  });
  lines.push('');
  
  // Totals
  lines.push('-'.repeat(32));
  lines.push(`Subtotal:     ${order.subtotal.toLocaleString('id-ID')}`);
  const taxDisplayMode = settings.taxDisplayMode || 'include_hide';
  if (taxDisplayMode !== 'include_hide') {
    lines.push(`Pajak (${((settings.taxRate || 0.1) * 100).toFixed(0)}%):    ${order.tax.toLocaleString('id-ID')}`);
  }
  if (order.discount > 0) {
    lines.push(`Diskon:        -${order.discount.toLocaleString('id-ID')}`);
  }
  lines.push('='.repeat(32));
  lines.push(ESC + '!' + '\x08'); // Double height
  lines.push(`TOTAL: ${order.total.toLocaleString('id-ID')}`);
  lines.push(ESC + '!' + '\x00'); // Normal
  lines.push('='.repeat(32));
  lines.push('');
  
  // Payment
  lines.push(`Metode: ${order.paymentMethod === 'cash' ? 'Tunai' : order.paymentMethod === 'card' ? 'Kartu' : order.paymentMethod === 'debit' ? 'Debit' : order.paymentMethod === 'qris' ? 'QRIS' : 'Digital'}`);
  if (order.paymentReference) {
    lines.push(`Ref: ${order.paymentReference}`);
  }
  lines.push('');
  lines.push(ESC + 'a' + '\x01'); // Center align
  if (settings.receiptFooter) {
    const footerLines = settings.receiptFooter.split('\n').filter((line: string) => line.trim());
    footerLines.forEach((line: string) => {
      lines.push(ESC + '!' + '\x00'); // Normal
      lines.push(line.trim());
    });
  } else {
    lines.push('Terima kasih!');
  }
  lines.push('');
  lines.push(GS + 'V' + '\x41' + '\x03'); // Cut paper
  lines.push(ESC + '@'); // Initialize
  
  return lines.join('\n');
}

// Generate PDF-like text format
function generatePDFContent(order: any, settings: any) {
  const lines: string[] = [];
  lines.push('%PDF-1.4');
  lines.push('1 0 obj');
  lines.push('<<');
  lines.push('/Type /Catalog');
  lines.push('/Pages 2 0 R');
  lines.push('>>');
  lines.push('endobj');
  lines.push('');
  lines.push('%% Receipt Content (Text Format)');
  lines.push('='.repeat(60));
  if (settings.receiptHeader) {
    const headerLines = settings.receiptHeader.split('\n').filter((line: string) => line.trim());
    headerLines.forEach((line: string) => {
      lines.push(line.trim());
    });
    lines.push('='.repeat(60));
  }
  lines.push(settings.companyName || 'Noxtiz Culinary Lab');
  lines.push('='.repeat(60));
  lines.push(`Date: ${new Date().toLocaleString('id-ID')}`);
  lines.push(`Order ID: ${order.id}`);
  if (order.tableNumber) {
    lines.push(`Table: ${order.tableNumber}`);
  }
  lines.push(`Cashier: ${order.userName}`);
  lines.push('-'.repeat(60));
  lines.push('');
  lines.push('ITEMS:');
  lines.push('-'.repeat(60));
  order.items.forEach((item: any, idx: number) => {
    lines.push(`${idx + 1}. ${item.productName}`);
    lines.push(`   ${item.quantity} x Rp ${item.price.toLocaleString('id-ID')} = Rp ${(item.price * item.quantity).toLocaleString('id-ID')}`);
  });
  lines.push('');
  lines.push('-'.repeat(60));
  lines.push(`Subtotal:                    Rp ${order.subtotal.toLocaleString('id-ID')}`);
  const taxDisplayMode = settings.taxDisplayMode || 'include_hide';
  if (taxDisplayMode !== 'include_hide') {
    lines.push(`Tax (${((settings.taxRate || 0.1) * 100).toFixed(0)}%):                    Rp ${order.tax.toLocaleString('id-ID')}`);
  }
  if (order.discount > 0) {
    lines.push(`Discount:                   -Rp ${order.discount.toLocaleString('id-ID')}`);
  }
  lines.push('='.repeat(60));
  lines.push(`TOTAL:                       Rp ${order.total.toLocaleString('id-ID')}`);
  lines.push('='.repeat(60));
  lines.push('');
  lines.push(`Payment Method: ${order.paymentMethod === 'cash' ? 'Cash' : order.paymentMethod === 'card' ? 'Credit Card' : order.paymentMethod === 'debit' ? 'Debit' : order.paymentMethod === 'qris' ? 'QRIS' : 'Digital Wallet'}`);
  if (order.paymentReference) {
    lines.push(`Reference Code: ${order.paymentReference}`);
  }
  lines.push('');
  lines.push('='.repeat(60));
  if (settings.receiptFooter) {
    const footerLines = settings.receiptFooter.split('\n').filter((line: string) => line.trim());
    footerLines.forEach((line: string) => {
      lines.push(line.trim());
    });
  } else {
    lines.push('Thank you for your visit!');
  }
  lines.push('='.repeat(60));
  return lines.join('\n');
}
