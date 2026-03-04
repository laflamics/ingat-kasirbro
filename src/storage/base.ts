import type {
  User,
  Product,
  Category,
  Order,
  AppSettings,
  StockMovement,
  InventoryReport,
  Table,
  ActivityLog,
  ActivityCategory,
  StorageSnapshot,
  SnapshotImportOptions,
  SyncReport,
  Branch,
  Expense,
  ExpenseCategory,
} from '@/types';

export interface IStorage {
  // Users
  getUsers(): Promise<User[]>;
  getUser(id: string): Promise<User | null>;
  createUser(user: Omit<User, 'id' | 'createdAt'>): Promise<User>;
  updateUser(id: string, user: Partial<User>): Promise<User>;
  deleteUser(id: string): Promise<boolean>;

  // Products
  getProducts(branchId?: string): Promise<Product[]>;
  getProduct(id: string): Promise<Product | null>;
  createProduct(product: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>): Promise<Product>;
  updateProduct(id: string, product: Partial<Product>): Promise<Product>;
  deleteProduct(id: string): Promise<boolean>;

  // Categories
  getCategories(branchId?: string): Promise<Category[]>;
  getCategory(id: string): Promise<Category | null>;
  createCategory(category: Omit<Category, 'id'>): Promise<Category>;
  updateCategory(id: string, category: Partial<Category>): Promise<Category>;
  deleteCategory(id: string): Promise<boolean>;

  // Orders
  getOrders(branchId?: string): Promise<Order[]>;
  getOrder(id: string): Promise<Order | null>;
  createOrder(order: Omit<Order, 'id' | 'createdAt'>): Promise<Order>;
  updateOrder(id: string, order: Partial<Order>): Promise<Order>;
  deleteOrder(id: string): Promise<boolean>;

  // Branches
  getBranches(): Promise<Branch[]>;
  getBranch(id: string): Promise<Branch | null>;
  createBranch(branch: Omit<Branch, 'id' | 'createdAt'>): Promise<Branch>;
  updateBranch(id: string, branch: Partial<Branch>): Promise<Branch>;
  deleteBranch(id: string): Promise<boolean>;
  getUserBranches(userId: string): Promise<Branch[]>;

  // Settings
  getSettings(): Promise<AppSettings>;
  updateSettings(settings: Partial<AppSettings>): Promise<AppSettings>;

  // Stock Movements
  getStockMovements(branchId?: string): Promise<StockMovement[]>;
  getStockMovement(id: string): Promise<StockMovement | null>;
  createStockMovement(movement: Omit<StockMovement, 'id' | 'createdAt'>): Promise<StockMovement>;
  updateStockMovement(id: string, movement: Partial<StockMovement>): Promise<StockMovement>;
  deleteStockMovement(id: string): Promise<boolean>;
  getStockMovementsByProduct(productId: string): Promise<StockMovement[]>;
  getStockMovementsByPeriod(period: string): Promise<StockMovement[]>;

  // Inventory Reports
  getInventoryReport(period: string): Promise<InventoryReport[]>;
  setOpeningStock(productId: string, period: string, quantity: number): Promise<void>;

  // Tables
  getTables(branchId?: string): Promise<Table[]>;
  getTable(id: string): Promise<Table | null>;
  createTable(table: Omit<Table, 'id' | 'createdAt' | 'updatedAt'>): Promise<Table>;
  updateTable(id: string, table: Partial<Table>): Promise<Table>;
  deleteTable(id: string): Promise<boolean>;
  getTableByNumber(number: string): Promise<Table | null>;

  // Activity Logs
  getActivityLogs(branchId?: string): Promise<ActivityLog[]>;
  getActivityLog(id: string): Promise<ActivityLog | null>;
  createActivityLog(log: Omit<ActivityLog, 'id' | 'createdAt'>): Promise<ActivityLog>;
  updateActivityLog(id: string, log: Partial<ActivityLog>): Promise<ActivityLog>;
  getActivityLogsByCategory(category: ActivityCategory): Promise<ActivityLog[]>;
  getActivityLogsByDateRange(startDate: string, endDate: string): Promise<ActivityLog[]>;
  getActivityLogsByUser(userId: string): Promise<ActivityLog[]>;

  // Expenses
  getExpenses(branchId?: string): Promise<Expense[]>;
  getExpense(id: string): Promise<Expense | null>;
  createExpense(expense: Omit<Expense, 'id' | 'createdAt'>): Promise<Expense>;
  updateExpense(id: string, expense: Partial<Expense>): Promise<Expense>;
  deleteExpense(id: string): Promise<boolean>;
  getExpensesByCategory(category: ExpenseCategory, branchId?: string): Promise<Expense[]>;
  getExpensesByDateRange(startDate: string, endDate: string, branchId?: string): Promise<Expense[]>;
  deleteExpensesByDateRange(startDate: string, endDate: string): Promise<number>;
  deleteAllExpenses(): Promise<number>;

  // Delete Data Operations
  deleteOrdersByDateRange(startDate: string, endDate: string): Promise<number>;
  deleteStockMovementsByDateRange(startDate: string, endDate: string): Promise<number>;
  deleteActivityLogsByDateRange(startDate: string, endDate: string): Promise<number>;
  deleteAllOrders(): Promise<number>;
  deleteAllStockMovements(): Promise<number>;
  deleteAllActivityLogs(): Promise<number>;

  // Initialize
  initialize(): Promise<void>;

  // Seed Data (optional, for LocalStorage)
  seedCafe?(branchId?: string): Promise<{ success: boolean; message: string }>;
  seedFashion?(branchId?: string): Promise<{ success: boolean; message: string }>;
  seedPetShop?(branchId?: string): Promise<{ success: boolean; message: string }>;
  seedToko?(branchId?: string): Promise<{ success: boolean; message: string }>;
  seedCoffeeShop?(branchId?: string): Promise<{ success: boolean; message: string }>; // Backward compatibility
  clearSeedData?(): Promise<{ success: boolean; message: string }>;
  clearAllData?(): Promise<{ success: boolean; message: string }>;

  // Snapshot helpers
  exportSnapshot(): Promise<StorageSnapshot>;
  importSnapshot(snapshot: StorageSnapshot, options?: SnapshotImportOptions): Promise<SyncReport>;
}

