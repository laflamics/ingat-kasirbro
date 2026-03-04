import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import type { IStorage } from './base';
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
import {
  createEmptySyncReport,
  finalizeReport,
  mergeCollection,
  normalizeSnapshot,
  type SnapshotCollectionKey,
} from './snapshotUtils';

const DEFAULT_SETTINGS: AppSettings = {
  storageType: 'local',
  taxRate: 0.1,
  taxDisplayMode: 'include_hide',
  currency: 'IDR',
  companyName: 'Noxtiz Culinary Lab',
  storeName: 'Toko Saya',
  storeAddress: '',
  storePhone: '',
  voidPin: '',
};

class HybridStorage {
  private prefix = 'noxtiz-pos-';
  private baseDir = 'data';
  private useFilesystem = typeof Capacitor !== 'undefined' && Capacitor.isNativePlatform();
  private dirReady = false;

  private get browserAvailable(): boolean {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  }

  private buildBrowserKey(key: string): string {
    return `${this.prefix}${key}`;
  }

  private buildPath(key: string): string {
    return `${this.baseDir}/${key}.json`;
  }

  private browserReadRaw(key: string): string | null {
    if (!this.browserAvailable) return null;
    try {
      return window.localStorage.getItem(this.buildBrowserKey(key));
    } catch {
      return null;
    }
  }

  private browserRead<T>(key: string): T | undefined {
    const raw = this.browserReadRaw(key);
    if (!raw) return undefined;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return undefined;
    }
  }

  private browserWrite<T>(key: string, value: T): void {
    if (!this.browserAvailable) return;
    try {
      window.localStorage.setItem(this.buildBrowserKey(key), JSON.stringify(value));
    } catch (error) {
      console.warn(`Gagal menulis ${key} ke localStorage:`, error);
    }
  }

  private browserRemove(key: string): void {
    if (!this.browserAvailable) return;
    try {
      window.localStorage.removeItem(this.buildBrowserKey(key));
    } catch (error) {
      console.warn(`Gagal menghapus ${key} di localStorage:`, error);
    }
  }

  private async ensureDir(): Promise<void> {
    if (!this.useFilesystem || this.dirReady) return;
    try {
      await Filesystem.mkdir({
        path: this.baseDir,
        directory: Directory.Data,
        recursive: true,
      });
    } catch (error: any) {
      if (!error?.message?.includes('AlreadyExists')) {
        console.warn('Gagal membuat folder data:', error);
      }
    }
    this.dirReady = true;
  }

  async get<T>(key: string, defaultValue: T): Promise<T> {
    if (!this.useFilesystem) {
      const value = this.browserRead<T>(key);
      return typeof value === 'undefined' ? defaultValue : value;
    }

    await this.ensureDir();
    const path = this.buildPath(key);
    try {
      const result = await Filesystem.readFile({
        path,
        directory: Directory.Data,
        encoding: 'utf8' as any,
      });
      return JSON.parse(typeof result.data === 'string' ? result.data : 'null') ?? defaultValue;
    } catch (error: any) {
      const migrated = this.browserRead<T>(key);
      if (typeof migrated !== 'undefined') {
        await this.set(key, migrated);
        this.browserRemove(key);
        return migrated;
      }
      return defaultValue;
    }
  }

  async set<T>(key: string, value: T): Promise<void> {
    if (!this.useFilesystem) {
      this.browserWrite(key, value);
      return;
    }
    await this.ensureDir();
    const path = this.buildPath(key);
    await Filesystem.writeFile({
      path,
      directory: Directory.Data,
      encoding: 'utf8' as any,
      data: JSON.stringify(value),
      recursive: true,
    });
  }

  async remove(key: string): Promise<void> {
    if (!this.useFilesystem) {
      this.browserRemove(key);
      return;
    }
    await this.ensureDir();
    const path = this.buildPath(key);
    try {
      await Filesystem.deleteFile({
        path,
        directory: Directory.Data,
      });
    } catch (error: any) {
      if (!error?.message?.includes('File does not exist')) {
        console.warn(`Gagal menghapus file ${path}:`, error);
      }
    }
  }
}

const storage = new HybridStorage();

export class LocalStorage implements IStorage {
  db: any;
  async initialize(): Promise<void> {
    // Initialize default admin user if no users exist
    const users = await storage.get<User[]>('users', []);
    if (users.length === 0) {
      const defaultAdmin: User = {
        id: 'admin-1',
        username: 'admin',
        email: 'admin@noxtiz.com',
        role: 'admin',
        createdAt: new Date().toISOString(),
        isActive: true,
        ownerRedisUrl: undefined,
        ownerRedisToken: undefined
      };
      await storage.set('users', [defaultAdmin]);
    }

    // Initialize default categories
    const categories = await storage.get<Category[]>('categories', []);
    if (categories.length === 0) {
      const defaultCategories: Category[] = [
      ];
      await storage.set('categories', defaultCategories);
    }
  }

  // Users
  async getUsers(): Promise<User[]> {
    return storage.get<User[]>('users', []);
  }

  async getUser(id: string): Promise<User | null> {
    const users = await this.getUsers();
    return users.find(u => u.id === id) || null;
  }

  async createUser(user: Omit<User, 'id' | 'createdAt'>): Promise<User> {
    const users = await this.getUsers();
    const newUser: User = {
      ...user,
      id: `user-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    await storage.set('users', [...users, newUser]);
    return newUser;
  }

  async updateUser(id: string, user: Partial<User>): Promise<User> {
    const users = await this.getUsers();
    const index = users.findIndex(u => u.id === id);
    if (index === -1) throw new Error('User not found');
    users[index] = { ...users[index], ...user };
    await storage.set('users', users);
    return users[index];
  }

  async deleteUser(id: string): Promise<boolean> {
    const users = await this.getUsers();
    const filtered = users.filter(u => u.id !== id);
    await storage.set('users', filtered);
    return true;
  }

  // Products
  async getProducts(branchId?: string): Promise<Product[]> {
    const allProducts = await storage.get<Product[]>('products', []);
    console.log('[LOCAL] getProducts called with branchId:', branchId, 'total products:', allProducts.length);
    if (!branchId) {
      console.log('[LOCAL] No branchId provided, returning all products');
      return allProducts;
    }
    const filtered = allProducts.filter(p => p.branchId === branchId);
    console.log('[LOCAL] Filtered products for branch', branchId, ':', filtered.length);
    return filtered;
  }

  async getProduct(id: string): Promise<Product | null> {
    const allProducts = await storage.get<Product[]>('products', []);
    return allProducts.find(p => p.id === id) || null;
  }

  async createProduct(product: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>): Promise<Product> {
    if (!product.branchId) {
      throw new Error('[STORAGE] branchId wajib diisi untuk product');
    }
    const allProducts = await storage.get<Product[]>('products', []);
    const now = new Date().toISOString();
    const newProduct: Product = {
      ...product,
      id: `prod-${Date.now()}`,
      createdAt: now,
      updatedAt: now,
    };
    await storage.set('products', [...allProducts, newProduct]);
    return newProduct;
  }

  async updateProduct(id: string, product: Partial<Product>): Promise<Product> {
    const allProducts = await storage.get<Product[]>('products', []);
    const index = allProducts.findIndex(p => p.id === id);
    if (index === -1) throw new Error('Product not found');
    allProducts[index] = { ...allProducts[index], ...product, updatedAt: new Date().toISOString() };
    await storage.set('products', allProducts);
    return allProducts[index];
  }

  async deleteProduct(id: string): Promise<boolean> {
    const allProducts = await storage.get<Product[]>('products', []);
    const filtered = allProducts.filter(p => p.id !== id);
    await storage.set('products', filtered);
    return true;
  }

  // Categories
  async getCategories(branchId?: string): Promise<Category[]> {
    const allCategories = await storage.get<Category[]>('categories', []);
    if (!branchId) {
      return allCategories;
    }
    return allCategories.filter(c => c.branchId === branchId);
  }

  async getCategory(id: string): Promise<Category | null> {
    const allCategories = await storage.get<Category[]>('categories', []);
    return allCategories.find(c => c.id === id) || null;
  }

  async createCategory(category: Omit<Category, 'id'>): Promise<Category> {
    if (!category.branchId) {
      throw new Error('[STORAGE] branchId wajib diisi untuk category');
    }
    const allCategories = await storage.get<Category[]>('categories', []);
    const newCategory: Category = {
      ...category,
      id: `cat-${Date.now()}`,
    };
    await storage.set('categories', [...allCategories, newCategory]);
    return newCategory;
  }

  async updateCategory(id: string, category: Partial<Category>): Promise<Category> {
    const allCategories = await storage.get<Category[]>('categories', []);
    const index = allCategories.findIndex(c => c.id === id);
    if (index === -1) throw new Error('Category not found');
    allCategories[index] = { ...allCategories[index], ...category };
    await storage.set('categories', allCategories);
    return allCategories[index];
  }

  async deleteCategory(id: string): Promise<boolean> {
    const allCategories = await storage.get<Category[]>('categories', []);
    const filtered = allCategories.filter(c => c.id !== id);
    await storage.set('categories', filtered);
    return true;
  }

  // Orders
  async getOrders(branchId?: string): Promise<Order[]> {
    const allOrders = await storage.get<Order[]>('orders', []);
    if (!branchId) {
      return allOrders;
    }
    return allOrders.filter(o => o.branchId === branchId);
  }

  async getOrder(id: string): Promise<Order | null> {
    const allOrders = await storage.get<Order[]>('orders', []);
    return allOrders.find(o => o.id === id) || null;
  }

  async createOrder(order: Omit<Order, 'id' | 'createdAt'>): Promise<Order> {
    if (!order.branchId) {
      throw new Error('[STORAGE] branchId wajib diisi untuk order');
    }
    const allOrders = await storage.get<Order[]>('orders', []);
    const newOrder: Order = {
      ...order,
      id: `order-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    await storage.set('orders', [...allOrders, newOrder]);
    return newOrder;
  }

  async updateOrder(id: string, order: Partial<Order>): Promise<Order> {
    const allOrders = await storage.get<Order[]>('orders', []);
    const index = allOrders.findIndex(o => o.id === id);
    if (index === -1) throw new Error('Order not found');
    allOrders[index] = { ...allOrders[index], ...order };
    await storage.set('orders', allOrders);
    return allOrders[index];
  }

  async deleteOrder(id: string): Promise<boolean> {
    const allOrders = await storage.get<Order[]>('orders', []);
    const filtered = allOrders.filter(o => o.id !== id);
    await storage.set('orders', filtered);
    return true;
  }

  // Branches
  async getBranches(): Promise<Branch[]> {
    return storage.get<Branch[]>('branches', []);
  }

  async getBranch(id: string): Promise<Branch | null> {
    const branches = await this.getBranches();
    return branches.find(b => b.id === id) || null;
  }

  async createBranch(branch: Omit<Branch, 'id' | 'createdAt'>): Promise<Branch> {
    const branches = await this.getBranches();
    const newBranch: Branch = {
      ...branch,
      id: `branch-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    await storage.set('branches', [...branches, newBranch]);
    return newBranch;
  }

  async updateBranch(id: string, branch: Partial<Branch>): Promise<Branch> {
    const branches = await this.getBranches();
    const index = branches.findIndex(b => b.id === id);
    if (index === -1) throw new Error('Branch not found');
    branches[index] = { ...branches[index], ...branch };
    await storage.set('branches', branches);
    return branches[index];
  }

  async deleteBranch(id: string): Promise<boolean> {
    const branches = await this.getBranches();
    const filtered = branches.filter(b => b.id !== id);
    await storage.set('branches', filtered);
    return true;
  }

  async getUserBranches(userId: string): Promise<Branch[]> {
    const branches = await this.getBranches();
    return branches.filter(b => b.ownerId === userId);
  }

  // Settings
  async getSettings(): Promise<AppSettings> {
    const settings = await storage.get<AppSettings>('settings', DEFAULT_SETTINGS);
    if (!settings.voidPin) {
      settings.voidPin = '';
    }
    return settings;
  }

  async updateSettings(settings: Partial<AppSettings>): Promise<AppSettings> {
    const current = await this.getSettings();
    const updated = { ...current, ...settings };
    // Ensure voidPin is always set (even if empty)
    if (!updated.voidPin) {
      updated.voidPin = '';
    }
    await storage.set('settings', updated);
    return updated;
  }

  // Stock Movements
  async getStockMovements(branchId?: string): Promise<StockMovement[]> {
    const movements = await storage.get<StockMovement[]>('stockMovements', []);
    if (branchId) {
      return movements.filter(m => m.branchId === branchId);
    }
    return movements;
  }

  async getStockMovement(id: string): Promise<StockMovement | null> {
    const movements = await this.getStockMovements();
    return movements.find((m) => m.id === id) || null;
  }

  async createStockMovement(movement: Omit<StockMovement, 'id' | 'createdAt'>): Promise<StockMovement> {
    const movements = await this.getStockMovements();
    const newMovement: StockMovement = {
      ...movement,
      id: `movement-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    await storage.set('stockMovements', [...movements, newMovement]);

    // Update product stock
    const products = await this.getProducts();
    const productIndex = products.findIndex((p) => p.id === movement.productId);
    if (productIndex !== -1) {
      products[productIndex].stock = movement.newStock;
      products[productIndex].updatedAt = new Date().toISOString();
      await storage.set('products', products);
    }

    return newMovement;
  }

  async updateStockMovement(id: string, movement: Partial<StockMovement>): Promise<StockMovement> {
    const movements = await this.getStockMovements();
    const index = movements.findIndex((m) => m.id === id);
    if (index === -1) throw new Error('Stock movement not found');
    
    const updated = { ...movements[index], ...movement };
    movements[index] = updated;
    await storage.set('stockMovements', movements);
    return updated;
  }

  async deleteStockMovement(id: string): Promise<boolean> {
    const movements = await this.getStockMovements();
    const filtered = movements.filter((m) => m.id !== id);
    if (filtered.length === movements.length) return false;
    await storage.set('stockMovements', filtered);
    return true;
  }

  async getStockMovementsByProduct(productId: string): Promise<StockMovement[]> {
    const movements = await this.getStockMovements();
    return movements.filter((m) => m.productId === productId);
  }

  async getStockMovementsByPeriod(period: string): Promise<StockMovement[]> {
    const movements = await this.getStockMovements();
    return movements.filter((m) => m.createdAt.startsWith(period));
  }

  // Inventory Reports
  async getInventoryReport(period: string): Promise<InventoryReport[]> {
    const movements = await this.getStockMovements();
    const products = await this.getProducts();
    const periodMovements = movements.filter((m) => m.createdAt.startsWith(period));

    const reports: InventoryReport[] = products.map((product) => {
      const productMovements = periodMovements.filter((m) => m.productId === product.id);
      const opening = productMovements.find((m) => m.type === 'opening');
      const stockIn = productMovements
        .filter((m) => m.type === 'in')
        .reduce((sum, m) => sum + m.quantity, 0);
      const stockOut = productMovements
        .filter((m) => m.type === 'out')
        .reduce((sum, m) => sum + m.quantity, 0);
      const adjustment = productMovements
        .filter((m) => m.type === 'adjustment')
        .reduce((sum, m) => sum + (m.newStock - m.previousStock), 0);

      return {
        productId: product.id,
        productName: product.name,
        openingStock: opening?.previousStock || product.stock - stockIn + stockOut - adjustment,
        stockIn,
        stockOut,
        adjustment,
        closingStock: product.stock,
        period,
      };
    });

    return reports;
  }

  async setOpeningStock(productId: string, period: string, quantity: number): Promise<void> {
    const products = await this.getProducts();
    const product = products.find((p) => p.id === productId);
    if (!product) return;

    const movements = await this.getStockMovements();
    const existingOpening = movements.find(
      (m) => m.productId === productId && m.type === 'opening' && m.createdAt.startsWith(period)
    );

    const newMovement: StockMovement = {
      id: existingOpening?.id || `movement-${Date.now()}`,
      productId,
      productName: product.name,
      type: 'opening',
      quantity,
      previousStock: existingOpening?.previousStock || product.stock,
      newStock: quantity,
      userId: 'system',
      userName: 'System',
      branchId: product.branchId,
      createdAt: existingOpening?.createdAt || `${period}-01T00:00:00.000Z`,
      notes: 'Opening stock for period',
    };

    if (existingOpening) {
      const index = movements.findIndex((m) => m.id === existingOpening.id);
      movements[index] = newMovement;
      await storage.set('stockMovements', movements);
    } else {
      await storage.set('stockMovements', [...movements, newMovement]);
    }
  }

  // Tables
  async getTables(branchId?: string): Promise<Table[]> {
    const tables = await storage.get<Table[]>('tables', []);
    if (branchId) {
      return tables.filter(t => t.branchId === branchId);
    }
    return tables;
  }

  async getTable(id: string): Promise<Table | null> {
    const tables = await this.getTables();
    return tables.find((t) => t.id === id) || null;
  }

  async createTable(table: Omit<Table, 'id' | 'createdAt' | 'updatedAt'>): Promise<Table> {
    const tables = await this.getTables();
    const newTable: Table = {
      ...table,
      id: `table-${Date.now()}`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await storage.set('tables', [...tables, newTable]);
    return newTable;
  }

  async updateTable(id: string, table: Partial<Table>): Promise<Table> {
    const tables = await this.getTables();
    const index = tables.findIndex((t) => t.id === id);
    if (index === -1) throw new Error('Table not found');
    const updated = { ...tables[index], ...table, updatedAt: new Date().toISOString() };
    tables[index] = updated;
    await storage.set('tables', tables);
    return updated;
  }

  async deleteTable(id: string): Promise<boolean> {
    const tables = await this.getTables();
    const filtered = tables.filter((t) => t.id !== id);
    await storage.set('tables', filtered);
    return filtered.length < tables.length;
  }

  async getTableByNumber(number: string): Promise<Table | null> {
    const tables = await this.getTables();
    return tables.find((t) => t.number === number) || null;
  }

  // Activity Logs
  async getActivityLogs(branchId?: string): Promise<ActivityLog[]> {
    const logs = await storage.get<ActivityLog[]>('activityLogs', []);
    if (branchId) {
      return logs.filter(l => l.branchId === branchId);
    }
    return logs;
  }

  async getActivityLog(id: string): Promise<ActivityLog | null> {
    const logs = await this.getActivityLogs();
    return logs.find((l) => l.id === id) || null;
  }

  async createActivityLog(log: Omit<ActivityLog, 'id' | 'createdAt'>): Promise<ActivityLog> {
    const logs = await this.getActivityLogs();
    const newLog: ActivityLog = {
      ...log,
      id: `log-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      createdAt: new Date().toISOString(),
    };
    // Keep only last 10000 logs to prevent storage bloat
    const updatedLogs = [...logs, newLog].slice(-10000);
    await storage.set('activityLogs', updatedLogs);
    return newLog;
  }

  async updateActivityLog(id: string, log: Partial<ActivityLog>): Promise<ActivityLog> {
    const logs = await this.getActivityLogs();
    const index = logs.findIndex((l) => l.id === id);
    if (index === -1) throw new Error('Activity log not found');
    
    const updated = { ...logs[index], ...log };
    logs[index] = updated;
    await storage.set('activityLogs', logs);
    return updated;
  }

  async getActivityLogsByCategory(category: ActivityCategory): Promise<ActivityLog[]> {
    const logs = await this.getActivityLogs();
    return logs.filter((l) => l.category === category);
  }

  async getActivityLogsByDateRange(startDate: string, endDate: string): Promise<ActivityLog[]> {
    const logs = await this.getActivityLogs();
    return logs.filter((l) => l.createdAt >= startDate && l.createdAt <= endDate);
  }

  async getActivityLogsByUser(userId: string): Promise<ActivityLog[]> {
    const logs = await this.getActivityLogs();
    return logs.filter((l) => l.userId === userId);
  }

  // Delete Data Operations
  async deleteOrdersByDateRange(startDate: string, endDate: string): Promise<number> {
    const orders = await this.getOrders();
    const beforeCount = orders.length;
    const filtered = orders.filter((o) => {
      const orderDate = new Date(o.createdAt).toISOString();
      return orderDate < startDate || orderDate > `${endDate}T23:59:59.999Z`;
    });
    await storage.set('orders', filtered);
    return beforeCount - filtered.length;
  }

  async deleteStockMovementsByDateRange(startDate: string, endDate: string): Promise<number> {
    const movements = await this.getStockMovements();
    const beforeCount = movements.length;
    const filtered = movements.filter((m) => {
      const movementDate = new Date(m.createdAt).toISOString();
      return movementDate < startDate || movementDate > `${endDate}T23:59:59.999Z`;
    });
    await storage.set('stockMovements', filtered);
    return beforeCount - filtered.length;
  }

  async deleteActivityLogsByDateRange(startDate: string, endDate: string): Promise<number> {
    const logs = await this.getActivityLogs();
    const beforeCount = logs.length;
    const filtered = logs.filter((l) => {
      const logDate = new Date(l.createdAt).toISOString();
      return logDate < startDate || logDate > `${endDate}T23:59:59.999Z`;
    });
    await storage.set('activityLogs', filtered);
    return beforeCount - filtered.length;
  }

  async deleteAllOrders(): Promise<number> {
    const orders = await this.getOrders();
    const count = orders.length;
    await storage.set('orders', []);
    return count;
  }

  async deleteAllStockMovements(): Promise<number> {
    const movements = await this.getStockMovements();
    const count = movements.length;
    await storage.set('stockMovements', []);
    return count;
  }

  async deleteAllActivityLogs(): Promise<number> {
    const logs = await this.getActivityLogs();
    const count = logs.length;
    await storage.set('activityLogs', []);
    return count;
  }

  // Expenses
  async getExpenses(branchId?: string): Promise<Expense[]> {
    const expenses = await storage.get<Expense[]>('expenses', []);
    if (branchId) {
      return expenses.filter(e => e.branchId === branchId);
    }
    return expenses;
  }

  async getExpense(id: string): Promise<Expense | null> {
    const expenses = await this.getExpenses();
    return expenses.find(e => e.id === id) || null;
  }

  async createExpense(expense: Omit<Expense, 'id' | 'createdAt'>): Promise<Expense> {
    const expenses = await this.getExpenses();
    const newExpense: Expense = {
      ...expense,
      id: `exp_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      createdAt: new Date().toISOString(),
    };
    await storage.set('expenses', [...expenses, newExpense]);
    return newExpense;
  }

  async updateExpense(id: string, expense: Partial<Expense>): Promise<Expense> {
    const expenses = await this.getExpenses();
    const index = expenses.findIndex(e => e.id === id);
    if (index === -1) throw new Error('Expense not found');
    
    const updated = { ...expenses[index], ...expense, updatedAt: new Date().toISOString() };
    expenses[index] = updated;
    await storage.set('expenses', expenses);
    return updated;
  }

  async deleteExpense(id: string): Promise<boolean> {
    const expenses = await this.getExpenses();
    const filtered = expenses.filter(e => e.id !== id);
    await storage.set('expenses', filtered);
    return filtered.length < expenses.length;
  }

  async getExpensesByCategory(category: ExpenseCategory, branchId?: string): Promise<Expense[]> {
    const expenses = await this.getExpenses(branchId);
    return expenses.filter(e => e.category === category);
  }

  async getExpensesByDateRange(startDate: string, endDate: string, branchId?: string): Promise<Expense[]> {
    const expenses = await this.getExpenses(branchId);
    return expenses.filter(e => e.createdAt >= startDate && e.createdAt <= endDate);
  }

  async deleteExpensesByDateRange(startDate: string, endDate: string): Promise<number> {
    const expenses = await this.getExpenses();
    const filtered = expenses.filter(e => !(e.createdAt >= startDate && e.createdAt <= endDate));
    const count = expenses.length - filtered.length;
    await storage.set('expenses', filtered);
    return count;
  }

  async deleteAllExpenses(): Promise<number> {
    const expenses = await this.getExpenses();
    const count = expenses.length;
    await storage.set('expenses', []);
    return count;
  }

  // Seed Data
  async seedCoffeeShop(branchId?: string): Promise<{ success: boolean; message: string }> {
    try {
      if (!branchId) {
        return { success: false, message: 'Branch ID diperlukan untuk seed data' };
      }

      console.log('[SEED] Starting coffee shop seed for branch:', branchId);

      // Seed Categories with branchId
      const categories = await this.getCategories();
      const newCategories: Category[] = [
        { id: 'cat-makanan', name: 'Makanan', icon: '🍽️', color: '#FF6B35', branchId, costingPercentage: 30 },
        { id: 'cat-minuman', name: 'Minuman', icon: '🥤', color: '#3D96F7', branchId, costingPercentage: 25 },
        { id: 'cat-pastry', name: 'Pastry/Bakery', icon: '🥐', color: '#FFD700', branchId, costingPercentage: 35 },
      ];

      let categoriesAdded = 0;
      for (const cat of newCategories) {
        const exists = categories.find(c => c.id === cat.id && c.branchId === branchId);
        if (!exists) {
          await this.createCategory(cat);
          categoriesAdded++;
        }
      }

      // Seed Products with branchId and images
      const products = await this.getProducts();
      const newProducts: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>[] = [
        // Hot Coffees
        { name: 'Americano', description: 'Espresso dengan air panas', price: 25000, category: 'cat-minuman', stock: 100, barcode: 'COFFEE001', branchId, image: '/menuimage/americano.png' },
        { name: 'Espresso', description: 'Kopi espresso murni', price: 20000, category: 'cat-minuman', stock: 150, barcode: 'COFFEE002', branchId, image: '/menuimage/expresso.jpeg' },
        { name: 'Cappuccino', description: 'Espresso dengan steamed milk dan foam', price: 30000, category: 'cat-minuman', stock: 200, barcode: 'COFFEE004', branchId, image: '/menuimage/cappucino.jpeg' },
        { name: 'Caffe Latte', description: 'Espresso dengan steamed milk', price: 32000, category: 'cat-minuman', stock: 180, barcode: 'COFFEE005', branchId, image: '/menuimage/cafelatte.jpeg' },
        { name: 'Mocha', description: 'Espresso dengan coklat dan steamed milk', price: 35000, category: 'cat-minuman', stock: 160, barcode: 'COFFEE008', branchId, image: '/menuimage/mocachino.jpeg' },
        { name: 'Flat White', description: 'Espresso dengan microfoam milk', price: 32000, category: 'cat-minuman', stock: 120, barcode: 'COFFEE009', branchId, image: '/menuimage/flatwhite.jpeg' },
        { name: 'Macchiato', description: 'Espresso dengan sedikit milk foam', price: 28000, category: 'cat-minuman', stock: 110, barcode: 'COFFEE010', branchId, image: '/menuimage/machiato.jpeg' },
        { name: 'Cold Brew', description: 'Kopi dingin premium', price: 30000, category: 'cat-minuman', stock: 90, barcode: 'COFFEE011', branchId, image: '/menuimage/coldbrew.jpeg' },
        { name: 'Ice Americano', description: 'Americano dengan es', price: 28000, category: 'cat-minuman', stock: 100, barcode: 'COFFEE012', branchId, image: '/menuimage/iceamericano.jpeg' },
        { name: 'Ice Latte', description: 'Latte dengan es', price: 30000, category: 'cat-minuman', stock: 95, barcode: 'COFFEE013', branchId, image: '/menuimage/icelatte.jpeg' },
        { name: 'Frappuccino', description: 'Kopi dingin dengan whipped cream', price: 35000, category: 'cat-minuman', stock: 80, barcode: 'COFFEE014', branchId, image: '/menuimage/frapuchino.jpeg' },
        { name: 'Vanilla Latte', description: 'Latte dengan vanilla', price: 33000, category: 'cat-minuman', stock: 85, barcode: 'COFFEE015', branchId, image: '/menuimage/vanillalatte.jpeg' },
        { name: 'Caramel Latte', description: 'Latte dengan caramel', price: 34000, category: 'cat-minuman', stock: 88, barcode: 'COFFEE016', branchId, image: '/menuimage/caramellatte.jpeg' },
        { name: 'Matcha Latte', description: 'Latte dengan matcha', price: 36000, category: 'cat-minuman', stock: 75, barcode: 'COFFEE017', branchId, image: '/menuimage/matchalatte.jpeg' },
        // Pastry
        { name: 'Croissant', description: 'Croissant klasik Prancis', price: 25000, category: 'cat-pastry', stock: 50, barcode: 'PASTRY001', branchId, image: '/menuimage/croisant.png' },
        { name: 'Donut', description: 'Donut dengan berbagai topping', price: 15000, category: 'cat-pastry', stock: 80, barcode: 'PASTRY003', branchId, image: '/menuimage/dopio.png' },
        { name: 'Cinnamon Roll', description: 'Roll dengan cinnamon', price: 22000, category: 'cat-pastry', stock: 60, barcode: 'PASTRY004', branchId, image: '/menuimage/chinnamonroll.png' },
        { name: 'Danish', description: 'Danish pastry', price: 20000, category: 'cat-pastry', stock: 55, barcode: 'PASTRY005', branchId, image: '/menuimage/danish.png' },
        { name: 'Eclairs', description: 'Eclairs dengan berbagai rasa', price: 18000, category: 'cat-pastry', stock: 45, barcode: 'PASTRY006', branchId, image: '/menuimage/eclairs.png' },
        { name: 'Choux Pandan', description: 'Choux dengan pandan', price: 16000, category: 'cat-pastry', stock: 50, barcode: 'PASTRY007', branchId, image: '/menuimage/chouxpandan.png' },
        { name: 'Palmier Pastry', description: 'Palmier dengan coconut sugar', price: 14000, category: 'cat-pastry', stock: 70, barcode: 'PASTRY008', branchId, image: '/menuimage/palmierpastrywithcoconutsugar.png' },
        { name: 'Focaccia Basil', description: 'Focaccia dengan basil', price: 24000, category: 'cat-pastry', stock: 40, barcode: 'PASTRY009', branchId, image: '/menuimage/foccaciabasil.png' },
        { name: 'Fruit Art', description: 'Pastry dengan buah segar', price: 28000, category: 'cat-pastry', stock: 35, barcode: 'PASTRY010', branchId, image: '/menuimage/fruitart.png' },
        { name: 'Roti Abon Ayam Pedas', description: 'Roti dengan abon ayam pedas', price: 18000, category: 'cat-makanan', stock: 60, barcode: 'BREAD001', branchId, image: '/menuimage/rotiabonayampedas.png' },
        { name: 'Roti Pisang Coklat Lumer', description: 'Roti dengan pisang dan coklat', price: 16000, category: 'cat-makanan', stock: 65, barcode: 'BREAD002', branchId, image: '/menuimage/rotipisangcoklatlumer.png' },
        { name: 'Roti Sobek Gular Enkelapa', description: 'Roti sobek dengan gula dan kelapa', price: 15000, category: 'cat-makanan', stock: 70, barcode: 'BREAD003', branchId, image: '/menuimage/rotisobekgularenkelapa.png' },
        { name: 'Sweet Casava Bread', description: 'Roti singkong manis', price: 17000, category: 'cat-makanan', stock: 55, barcode: 'BREAD004', branchId, image: '/menuimage/sweetcasavabread.png' },
        { name: 'Tape Singkong Roti', description: 'Roti dengan tape singkong', price: 16000, category: 'cat-makanan', stock: 50, barcode: 'BREAD005', branchId, image: '/menuimage/tapesingkongroti.png' },
        { name: 'Abon Sapiroti', description: 'Roti dengan abon sapi', price: 19000, category: 'cat-makanan', stock: 45, barcode: 'BREAD006', branchId, image: '/menuimage/abonsapiroti.png' },
      ];

      let productsAdded = 0;
      for (const prod of newProducts) {
        const exists = products.find(p => p.barcode === prod.barcode && p.branchId === branchId);
        if (!exists) {
          await this.createProduct(prod);
          productsAdded++;
        }
      }

      console.log('[SEED] ✅ Coffee shop seed completed:', { categoriesAdded, productsAdded });
      return {
        success: true,
        message: `✅ Seed data berhasil! ${categoriesAdded} kategori dan ${productsAdded} produk ditambahkan ke branch ${branchId}.`,
      };
    } catch (error) {
      console.error('[SEED] ❌ Coffee shop seed error:', error);
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Gagal seed data',
      };
    }
  }

  async seedFashion(branchId?: string): Promise<{ success: boolean; message: string }> {
    try {
      if (!branchId) {
        return { success: false, message: 'Branch ID diperlukan untuk seed data' };
      }

      console.log('[SEED] Starting fashion seed for branch:', branchId);

      const categories = await this.getCategories();
      const newCategories: Category[] = [
        { id: 'cat-pria', name: 'Pria', icon: '👔', color: '#1E90FF', branchId, costingPercentage: 40 },
        { id: 'cat-wanita', name: 'Wanita', icon: '👗', color: '#FF69B4', branchId, costingPercentage: 40 },
        { id: 'cat-anak', name: 'Anak-anak', icon: '👶', color: '#FFB6C1', branchId, costingPercentage: 35 },
      ];

      let categoriesAdded = 0;
      for (const cat of newCategories) {
        const exists = categories.find(c => c.id === cat.id && c.branchId === branchId);
        if (!exists) {
          await this.createCategory(cat);
          categoriesAdded++;
        }
      }

      const products = await this.getProducts();
      const newProducts: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>[] = [
        // Men's Fashion
        { name: 'Kaos Polos', description: 'Kaos polos 100% katun', price: 50000, category: 'cat-pria', stock: 100, barcode: 'FASHION001', branchId },
        { name: 'Kemeja Formal', description: 'Kemeja formal untuk kantor', price: 150000, category: 'cat-pria', stock: 50, barcode: 'FASHION002', branchId },
        { name: 'Celana Jeans', description: 'Celana jeans premium', price: 200000, category: 'cat-pria', stock: 80, barcode: 'FASHION003', branchId },
        // Women's Fashion
        { name: 'Dress Casual', description: 'Dress casual untuk sehari-hari', price: 120000, category: 'cat-wanita', stock: 60, barcode: 'FASHION004', branchId },
        { name: 'Blouse Kerja', description: 'Blouse untuk kantor', price: 100000, category: 'cat-wanita', stock: 70, barcode: 'FASHION005', branchId },
        { name: 'Rok Panjang', description: 'Rok panjang muslim', price: 150000, category: 'cat-wanita', stock: 50, barcode: 'FASHION006', branchId },
        // Kids Fashion
        { name: 'Kaos Anak', description: 'Kaos anak dengan desain lucu', price: 40000, category: 'cat-anak', stock: 120, barcode: 'FASHION007', branchId },
        { name: 'Celana Anak', description: 'Celana anak nyaman', price: 60000, category: 'cat-anak', stock: 100, barcode: 'FASHION008', branchId },
      ];

      let productsAdded = 0;
      for (const prod of newProducts) {
        const exists = products.find(p => p.barcode === prod.barcode && p.branchId === branchId);
        if (!exists) {
          await this.createProduct(prod);
          productsAdded++;
        }
      }

      console.log('[SEED] ✅ Fashion seed completed:', { categoriesAdded, productsAdded });
      return {
        success: true,
        message: `✅ Seed Fashion berhasil! ${categoriesAdded} kategori dan ${productsAdded} produk ditambahkan ke branch ${branchId}.`,
      };
    } catch (error) {
      console.error('[SEED] ❌ Fashion seed error:', error);
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Gagal seed data',
      };
    }
  }

  async seedPetShop(branchId?: string): Promise<{ success: boolean; message: string }> {
    try {
      if (!branchId) {
        return { success: false, message: 'Branch ID diperlukan untuk seed data' };
      }

      console.log('[SEED] Starting pet shop seed for branch:', branchId);

      const categories = await this.getCategories();
      const newCategories: Category[] = [
        { id: 'cat-makanan-hewan', name: 'Makanan Hewan', icon: '🍖', color: '#8B4513', branchId, costingPercentage: 25 },
        { id: 'cat-aksesoris', name: 'Aksesoris', icon: '🎀', color: '#FF1493', branchId, costingPercentage: 45 },
        { id: 'cat-obat', name: 'Obat & Vitamin', icon: '💊', color: '#228B22', branchId, costingPercentage: 30 },
      ];

      let categoriesAdded = 0;
      for (const cat of newCategories) {
        const exists = categories.find(c => c.id === cat.id && c.branchId === branchId);
        if (!exists) {
          await this.createCategory(cat);
          categoriesAdded++;
        }
      }

      const products = await this.getProducts();
      const newProducts: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>[] = [
        // Pet Food
        { name: 'Makanan Kucing Premium', description: 'Makanan kucing berkualitas tinggi', price: 75000, category: 'cat-makanan-hewan', stock: 50, barcode: 'PETFOOD001', branchId },
        { name: 'Makanan Anjing Premium', description: 'Makanan anjing berkualitas tinggi', price: 85000, category: 'cat-makanan-hewan', stock: 60, barcode: 'PETFOOD002', branchId },
        { name: 'Snack Hewan', description: 'Snack untuk kucing dan anjing', price: 25000, category: 'cat-makanan-hewan', stock: 100, barcode: 'PETFOOD003', branchId },
        // Accessories
        { name: 'Kalung Hewan', description: 'Kalung dengan berbagai warna', price: 35000, category: 'cat-aksesoris', stock: 80, barcode: 'PETACC001', branchId },
        { name: 'Mainan Hewan', description: 'Mainan untuk kucing dan anjing', price: 45000, category: 'cat-aksesoris', stock: 70, barcode: 'PETACC002', branchId },
        { name: 'Tempat Tidur Hewan', description: 'Tempat tidur nyaman untuk hewan', price: 150000, category: 'cat-aksesoris', stock: 30, barcode: 'PETACC003', branchId },
        // Medicine & Vitamins
        { name: 'Vitamin Hewan', description: 'Vitamin untuk kesehatan hewan', price: 55000, category: 'cat-obat', stock: 40, barcode: 'PETMED001', branchId },
        { name: 'Obat Cacing', description: 'Obat cacing untuk hewan peliharaan', price: 65000, category: 'cat-obat', stock: 35, barcode: 'PETMED002', branchId },
      ];

      let productsAdded = 0;
      for (const prod of newProducts) {
        const exists = products.find(p => p.barcode === prod.barcode && p.branchId === branchId);
        if (!exists) {
          await this.createProduct(prod);
          productsAdded++;
        }
      }

      console.log('[SEED] ✅ Pet shop seed completed:', { categoriesAdded, productsAdded });
      return {
        success: true,
        message: `✅ Seed Pet Shop berhasil! ${categoriesAdded} kategori dan ${productsAdded} produk ditambahkan ke branch ${branchId}.`,
      };
    } catch (error) {
      console.error('[SEED] ❌ Pet shop seed error:', error);
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Gagal seed data',
      };
    }
  }

  async seedToko(branchId?: string): Promise<{ success: boolean; message: string }> {
    try {
      if (!branchId) {
        return { success: false, message: 'Branch ID diperlukan untuk seed data' };
      }

      console.log('[SEED] Starting toko seed for branch:', branchId);

      const categories = await this.getCategories();
      const newCategories: Category[] = [
        { id: 'cat-elektronik', name: 'Elektronik', icon: '📱', color: '#FF6347', branchId, costingPercentage: 20 },
        { id: 'cat-peralatan', name: 'Peralatan Rumah', icon: '🏠', color: '#4169E1', branchId, costingPercentage: 35 },
        { id: 'cat-kebutuhan', name: 'Kebutuhan Sehari-hari', icon: '🛒', color: '#32CD32', branchId, costingPercentage: 25 },
      ];

      let categoriesAdded = 0;
      for (const cat of newCategories) {
        const exists = categories.find(c => c.id === cat.id && c.branchId === branchId);
        if (!exists) {
          await this.createCategory(cat);
          categoriesAdded++;
        }
      }

      const products = await this.getProducts();
      const newProducts: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>[] = [
        // Electronics
        { name: 'Charger USB', description: 'Charger universal USB', price: 45000, category: 'cat-elektronik', stock: 100, barcode: 'ELEC001', branchId },
        { name: 'Kabel Data', description: 'Kabel data micro USB', price: 35000, category: 'cat-elektronik', stock: 120, barcode: 'ELEC002', branchId },
        { name: 'Power Bank', description: 'Power bank 10000mAh', price: 150000, category: 'cat-elektronik', stock: 50, barcode: 'ELEC003', branchId },
        // Home Appliances
        { name: 'Lampu LED', description: 'Lampu LED hemat energi', price: 55000, category: 'cat-peralatan', stock: 80, barcode: 'HOME001', branchId },
        { name: 'Sapu', description: 'Sapu pembersih lantai', price: 25000, category: 'cat-peralatan', stock: 60, barcode: 'HOME002', branchId },
        { name: 'Ember Plastik', description: 'Ember plastik 10 liter', price: 35000, category: 'cat-peralatan', stock: 70, barcode: 'HOME003', branchId },
        // Daily Needs
        { name: 'Sabun Cuci', description: 'Sabun cuci piring', price: 15000, category: 'cat-kebutuhan', stock: 150, barcode: 'DAILY001', branchId },
        { name: 'Tissue', description: 'Tissue roll 2 ply', price: 25000, category: 'cat-kebutuhan', stock: 100, barcode: 'DAILY002', branchId },
        { name: 'Pasta Gigi', description: 'Pasta gigi 100ml', price: 20000, category: 'cat-kebutuhan', stock: 90, barcode: 'DAILY003', branchId },
      ];

      let productsAdded = 0;
      for (const prod of newProducts) {
        const exists = products.find(p => p.barcode === prod.barcode && p.branchId === branchId);
        if (!exists) {
          await this.createProduct(prod);
          productsAdded++;
        }
      }

      console.log('[SEED] ✅ Toko seed completed:', { categoriesAdded, productsAdded });
      return {
        success: true,
        message: `✅ Seed Toko berhasil! ${categoriesAdded} kategori dan ${productsAdded} produk ditambahkan ke branch ${branchId}.`,
      };
    } catch (error) {
      console.error('[SEED] ❌ Toko seed error:', error);
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Gagal seed data',
      };
    }
  }

  async clearSeedData(): Promise<{ success: boolean; message: string }> {
    try {
      // Define all seed barcode prefixes
      const seedBarcodePrefixes = ['CAFE', 'FASH', 'PET', 'TOKO', 'COFFEE', 'PASTRY', 'BREAD', 'SNACK', 'DESSERT'];
      
      // Define all seed category IDs
      const seedCategoryIds = [
        'makanan', 'pastry', 'minuman',
        'fashion-pria', 'fashion-wanita', 'aksesoris',
        'makanan-hewan', 'aksesoris-hewan', 'perawatan-hewan',
        'sembako', 'minuman-kemasan', 'snack-ringan'
      ];

      // Get all products and filter seed products
      const allProducts = await this.getProducts();
      const seedProducts = allProducts.filter(p => 
        p.barcode && seedBarcodePrefixes.some(prefix => p.barcode?.startsWith(prefix))
      );

      // Delete seed products
      let productsDeleted = 0;
      for (const product of seedProducts) {
        await this.deleteProduct(product.id);
        productsDeleted++;
      }

      // Get all categories and filter seed categories
      const allCategories = await this.getCategories();
      const seedCategories = allCategories.filter(c => seedCategoryIds.includes(c.id));

      // Delete seed categories
      let categoriesDeleted = 0;
      for (const category of seedCategories) {
        await this.deleteCategory(category.id);
        categoriesDeleted++;
      }

      return {
        success: true,
        message: `✅ Berhasil menghapus ${productsDeleted} produk dan ${categoriesDeleted} kategori dari seed data.`,
      };
    } catch (error) {
      console.error('Clear seed error:', error);
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Gagal menghapus seed data',
      };
    }
  }

  async clearAllData(): Promise<{ success: boolean; message: string }> {
    try {
      const products = await this.getProducts();
      const categories = await this.getCategories();
      const orders = await this.getOrders();
      const stockMovements = await this.getStockMovements();
      const tables = await this.getTables();
      const activityLogs = await this.getActivityLogs();

      // Clear all data EXCEPT users
      await storage.set('products', []);
      await storage.set('categories', []);
      this.db.orders = [];
      this.db.stockMovements = [];
      this.db.tables = [];
      this.db.activityLogs = [];
      
      await this.save();

      const totalDeleted = products.length + categories.length + orders.length + 
                          stockMovements.length + tables.length + activityLogs.length;

      return {
        success: true,
        message: `Berhasil menghapus ${totalDeleted} item:\n` +
                 `- ${products.length} produk\n` +
                 `- ${categories.length} kategori\n` +
                 `- ${orders.length} pesanan\n` +
                 `- ${stockMovements.length} stock movements\n` +
                 `- ${tables.length} meja\n` +
                 `- ${activityLogs.length} activity logs`
      };
    } catch (error) {
      console.error('Clear all data error:', error);
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Gagal menghapus semua data',
      };
    }
  }
  save() {
    throw new Error('Method not implemented.');
  }

  async exportSnapshot(): Promise<StorageSnapshot> {
    return {
      generatedAt: new Date().toISOString(),
      users: await this.getUsers(),
      products: await this.getProducts(),
      categories: await this.getCategories(),
      orders: await this.getOrders(),
      stockMovements: await this.getStockMovements(),
      tables: await this.getTables(),
      activityLogs: await this.getActivityLogs(),
    };
  }

  async importSnapshot(
    snapshot: StorageSnapshot,
    options?: SnapshotImportOptions
  ): Promise<SyncReport> {
    const normalized = normalizeSnapshot(snapshot);
    const report = createEmptySyncReport();

    const mergeAndStore = async <T extends { id: string }>(
      key: SnapshotCollectionKey,
      getter: () => Promise<T[]>,
      setter: (data: T[]) => Promise<void>,
      incoming: T[]
    ) => {
      const existing = await getter();
      const merged = mergeCollection(existing as any[], incoming as any[], options);
      await setter(merged.data as any[]);
      report.entities[key] = merged.stats;
    };

    await mergeAndStore('users', () => this.getUsers(), data => storage.set('users', data), normalized.users);
    await mergeAndStore(
      'products',
      () => this.getProducts(),
      data => storage.set('products', data),
      normalized.products
    );
    await mergeAndStore(
      'categories',
      () => this.getCategories(),
      data => storage.set('categories', data),
      normalized.categories
    );
    await mergeAndStore(
      'orders',
      () => this.getOrders(),
      data => storage.set('orders', data),
      normalized.orders
    );
    await mergeAndStore(
      'stockMovements',
      () => this.getStockMovements(),
      data => storage.set('stockMovements', data),
      normalized.stockMovements
    );
    await mergeAndStore('tables', () => this.getTables(), data => storage.set('tables', data), normalized.tables);
    await mergeAndStore(
      'activityLogs',
      () => this.getActivityLogs(),
      data => storage.set('activityLogs', data),
      normalized.activityLogs
    );

    return finalizeReport(report);
  }
}
