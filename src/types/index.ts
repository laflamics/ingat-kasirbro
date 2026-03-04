export type StorageType = 'local' | 'redis';

// ========== BRANCH & MULTI-DEVICE ==========
export interface Branch {
  id: string;
  name: string;
  location: string;
  code: string; // Unique identifier for QR/setup
  ownerId: string;
  managers: string[]; // user IDs with management access
  createdAt: string;
  updatedAt?: string;
}

export interface SyncEvent {
  id: string;
  type: 'create' | 'update' | 'delete';
  entity: 'product' | 'order' | 'inventory' | 'user' | 'category' | 'table';
  branchId: string;
  entityId: string;
  timestamp: number;
  userId: string;
  userName?: string;
  data?: any; // Full entity data if needed
}

// ========== USERS & PRODUCTS & ORDERS ==========
export interface User {
  ownerRedisUrl: any;
  ownerRedisToken: any;
  id: string;
  username: string;
  name?: string; // Nama lengkap user (optional)
  email: string;
  password?: string; // Password untuk login
  phone?: string; // Nomor telepon user
  role: string; // 'admin' | 'cashier' | 'manager' | 'owner'
  permissions?: string[]; // Array of menu paths yang bisa diakses
  branchId?: string; // Branch yang user assign ke (optional, default: all branches)
  ownerId?: string; // Link to owner (if staff user) - untuk inherit license
  licenseCode?: string; // License code untuk owner (hanya diisi jika role === 'owner')
  licenseStatus?: 'trial' | 'active' | 'expired' | 'revoked'; // License status (owner's license or inherited)
  licenseExpiresAt?: string; // License expiry date (owner's license or inherited)
  createdAt: string;
  isActive: boolean;
}

export interface Product {
  id: string;
  name: string;
  description?: string;
  cost?: number; // Harga beli/modal
  price: number; // Harga jual
  category: string;
  image?: string;
  stock: number;
  barcode?: string;
  branchId: string; // Branch yang product miliknya (REQUIRED)
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: string;
  name: string;
  icon?: string;
  color?: string;
  costingPercentage?: number; // Persentase costing (0-100), default 0
  branchId: string; // Branch yang category miliknya (REQUIRED)
}

export interface OrderItem {
  notes: any;
  name: any;
  productId: string;
  productName: string;
  quantity: number;
  price: number;
  subtotal: number;
}

export interface PaymentDetail {
  method: 'cash' | 'card' | 'debit' | 'qris' | 'digital';
  amount: number;
  reference?: string;
}

export interface Order {
  paymentAmount?: number;
  id: string;
  items: OrderItem[];
  subtotal: number;
  tax: number;
  discount: number;
  total: number;
  userId: string;
  userName: string;
  customerName?: string;
  customerPhone?: string;
  tableId?: string;
  tableNumber?: string;
  branchId: string; // Branch yang order miliknya (REQUIRED)
  status: 'pending' | 'completed' | 'cancelled' | 'refunded';
  paymentMethod?: 'cash' | 'card' | 'debit' | 'qris' | 'digital'; // Backward compatibility
  paymentReference?: string; // Backward compatibility
  payments?: PaymentDetail[]; // Split bill support
  notes?: string;
  createdAt: string;
  completedAt?: string;
}

export interface StockMovement {
  id: string;
  productId: string;
  productName: string;
  type: 'in' | 'out' | 'adjustment' | 'opening';
  quantity: number;
  previousStock: number;
  newStock: number;
  reason?: string;
  reference?: string; // PO number, invoice, etc
  userId: string;
  userName: string;
  branchId: string; // Branch yang stock movement miliknya (REQUIRED)
  createdAt: string;
  notes?: string;
}

export interface InventoryReport {
  productId: string;
  productName: string;
  openingStock: number; // Stok awal bulan
  stockIn: number; // Total masuk
  stockOut: number; // Total keluar
  adjustment: number; // Adjustment
  closingStock: number; // Stok akhir
  period: string; // YYYY-MM format
}

export interface Table {
  id: string;
  number: string;
  name?: string;
  capacity: number;
  status: 'available' | 'occupied' | 'reserved' | 'cleaning';
  currentOrderId?: string;
  currentOrder?: Order;
  branchId: string; // Branch yang table miliknya (REQUIRED)
  createdAt: string;
  updatedAt: string;
}

export interface Customer {
  id: string;
  name: string;
  phone?: string;
  email?: string;
  totalVisits: number;
  totalSpending: number;
  lastVisitAt?: string;
  branchId: string; // Branch yang customer miliknya (REQUIRED)
  createdAt: string;
  notes?: string;
}

export type ActivityCategory = 
  | 'order' 
  | 'void' 
  | 'stock' 
  | 'product' 
  | 'user' 
  | 'table' 
  | 'settings' 
  | 'inventory'
  | 'payment'
  | 'expense';

export type ExpenseCategory = 'operational' | 'material' | 'petty_cash' | 'maintenance' | 'utilities' | 'other';

export interface Expense {
  id: string;
  category: ExpenseCategory;
  description: string;
  amount: number;
  paymentMethod: 'cash' | 'card' | 'debit' | 'transfer' | 'check';
  reference?: string; // Invoice number, receipt number, etc
  userId: string;
  userName: string;
  branchId: string; // Branch yang expense miliknya (REQUIRED)
  notes?: string;
  attachmentUrl?: string; // URL to receipt/invoice image
  createdAt: string;
  updatedAt?: string;
}

export interface ActivityLog {
  id: string;
  category: ActivityCategory;
  action: string; // 'create', 'update', 'delete', 'void', 'stock_in', 'stock_out', etc
  description: string;
  userId?: string;
  userName?: string;
  branchId: string; // Branch yang melakukan aksi (REQUIRED for multi-branch isolation)
  details?: {
    orderId?: string;
    orderTotal?: number;
    voidPin?: string;
    voidBy?: string;
    productId?: string;
    productName?: string;
    quantity?: number;
    tableId?: string;
    tableNumber?: string;
    paymentMethod?: string;
    stockMovement?: string;
    previousValue?: any;
    newValue?: any;
    [key: string]: any;
  };
  createdAt: string;
  ipAddress?: string;
}

export type LicensePlanType = 'trial' | 'weekly' | 'monthly' | 'yearly' | 'lifetime';
export type LicenseStatusState = 'unknown' | 'trial' | 'active' | 'expired' | 'revoked';

export interface StaffProfile {
  userId: string;
  role: string;
  name: string;
  username?: string;
}

export interface AccountProfile {
  accountId: string;
  outletName: string;
  ownerName?: string;
  ownerPhone?: string;
  ownerEmail?: string;
  staff: StaffProfile[];
}

export interface BluetoothPrinter {
  name: string;
  address?: string;
  uuid?: string;
  isDefault?: boolean;
}

export interface AppSettings {
  storeName: string;
  storeAddress: any;
  storePhone: any;
  storageType: StorageType;
  redisUrl?: string;
  redisToken?: string;
  taxRate: number;
  taxDisplayMode?: 'exclude' | 'include' | 'include_hide'; // Default: 'include_hide'
  currency: string;
  companyName: string;
  voidPin?: string;
  receiptLogo?: string; // Base64 encoded image atau path
  receiptHeader?: string; // Header text untuk receipt (bisa multi-line)
  receiptFooter?: string; // Footer text untuk receipt (bisa multi-line)
  autoSyncIntervalHours?: number;
  lastSyncedAt?: string;
  lastSyncDirection?: 'local_to_redis' | 'redis_to_local';
  // Printer settings
  printerEnabled?: boolean;
  printerType?: 'thermal' | 'inkjet' | 'web';
  bluetoothPrinters?: BluetoothPrinter[];
  defaultBluetoothPrinter?: string; // Printer name or MAC address
  printReceiptOnCheckout?: boolean;
  // License metadata
  licenseCode?: string;
  licenseToken?: string;
  licenseType?: LicensePlanType;
  licenseStatus?: LicenseStatusState;
  licenseExpiresAt?: string;
  licenseLastSyncedAt?: string;
  licenseDeviceId?: string;
  licenseMessage?: string;
  licensePendingSync?: boolean;
}

export interface StorageSnapshot {
  generatedAt: string;
  users: User[];
  products: Product[];
  categories: Category[];
  orders: Order[];
  stockMovements: StockMovement[];
  tables: Table[];
  activityLogs: ActivityLog[];
}

export interface SyncEntityStats {
  inserted: number;
  updated: number;
  skipped: number;
}

export interface SyncReport {
  startedAt: string;
  finishedAt: string;
  entities: {
    users: SyncEntityStats;
    products: SyncEntityStats;
    categories: SyncEntityStats;
    orders: SyncEntityStats;
    stockMovements: SyncEntityStats;
    tables: SyncEntityStats;
    activityLogs: SyncEntityStats;
  };
  totalInserted: number;
}

export interface SnapshotImportOptions {
  mode?: 'insert_only' | 'upsert';
}

