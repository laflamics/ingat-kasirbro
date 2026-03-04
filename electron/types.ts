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

// ========== USERS & PERMISSIONS ==========
export interface User {
  id: string;
  username: string;
  name?: string; // Nama lengkap
  email: string;
  phone?: string; // Nomor telepon
  password?: string; // Password untuk login
  role: string; // 'admin' | 'cashier' | 'manager' | 'owner'
  permissions?: string[]; // Array of menu paths yang bisa diakses
  branchId?: string; // Branch yang user assign ke (optional, default: all branches)
  licenseCode?: string; // License code untuk owner (hanya diisi jika role === 'owner')
  licenseStatus?: 'trial' | 'active' | 'expired' | 'revoked'; // License status per owner
  licenseExpiresAt?: string; // License expiry date per owner
  createdAt: string;
  isActive: boolean;
}

export interface Product {
  id: string;
  name: string;
  description?: string;
  price: number;
  category: string;
  image?: string;
  stock: number;
  barcode?: string;
  branchId?: string; // Branch yang product miliknya (optional, default: all branches)
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: string;
  name: string;
  icon?: string;
  color?: string;
  costingPercentage?: number; // Persentase costing (0-100), default 0
}

export interface OrderItem {
  productId: string;
  productName: string;
  quantity: number;
  price: number;
  subtotal: number;
}

export interface Order {
  id: string;
  items: OrderItem[];
  subtotal: number;
  tax: number;
  discount: number;
  total: number;
  userId: string;
  userName: string;
  tableId?: string;
  tableNumber?: string;
  branchId?: string; // Branch yang order miliknya (optional, default: current branch)
  status: 'pending' | 'completed' | 'cancelled';
  paymentMethod: 'cash' | 'card' | 'debit' | 'qris' | 'digital';
  paymentReference?: string; // Reference code untuk kartu, debit, QRIS, dll
  createdAt: string;
  completedAt?: string;
}

export interface Table {
  id: string;
  number: string;
  name?: string;
  capacity: number;
  status: 'available' | 'occupied' | 'reserved' | 'cleaning';
  currentOrderId?: string;
  currentOrder?: Order;
  createdAt: string;
  updatedAt: string;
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

export type ActivityCategory = 
  | 'order' 
  | 'void' 
  | 'stock' 
  | 'product' 
  | 'user' 
  | 'table' 
  | 'settings' 
  | 'inventory'
  | 'payment';

export interface ActivityLog {
  id: string;
  category: ActivityCategory;
  action: string; // 'create', 'update', 'delete', 'void', 'stock_in', 'stock_out', etc
  description: string;
  userId?: string;
  userName?: string;
  branchId?: string; // Branch yang melakukan aksi (for multi-branch isolation)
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
    cartTotal?: number;
    items?: Array<{
      productName: string;
      quantity: number;
      price: number;
      subtotal: number;
    }>;
    [key: string]: any;
  };
  createdAt: string;
  ipAddress?: string;
}

export interface AppSettings {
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

