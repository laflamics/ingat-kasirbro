import { Redis } from '@upstash/redis';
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
  type Entity,
} from './snapshotUtils';

interface ChunkMeta {
  version: 'chunked';
  kind: 'array' | 'string';
  chunks: number;
}

export class RedisStorage implements IStorage {
  private readonly MAX_PAYLOAD_SIZE = 600_000; // ~0.6 MB buffer for 1MB Upstash limit
  private readonly CHUNK_META_SUFFIX = '__meta';
  private readonly CHUNK_KEY_PREFIX = '__chunk__';

  private redis: Redis | null = null;
  private redisUrl: string;
  private redisToken: string;

  constructor(url: string, token: string) {
    // Clean URL if it has env var format
    let cleanUrl = url;
    
    // If it's in format: UPSTASH_REDIS_REST_URL="https://..."
    if (url.includes('UPSTASH_REDIS_REST_URL=')) {
      const match = url.match(/UPSTASH_REDIS_REST_URL="([^"]+)"/);
      if (match) {
        cleanUrl = match[1];
      } else {
        // Try without quotes: UPSTASH_REDIS_REST_URL=https://...
        const match2 = url.match(/UPSTASH_REDIS_REST_URL=([^\s]+)/);
        if (match2) {
          cleanUrl = match2[1];
        }
      }
    }
    
    this.redisUrl = cleanUrl;
    this.redisToken = token;
    this.redis = new Redis({
      url: cleanUrl,
      token: token,
      enableAutoPipelining: false,
    });
  }

  async initialize(): Promise<void> {
    if (!this.redis) {
      this.redis = new Redis({
        url: this.redisUrl,
        token: this.redisToken,
        enableAutoPipelining: false,
      });
    }

    // Test connection with retry logic
    let lastError: Error | null = null;
    const maxRetries = 3;
    const retryDelays = [1000, 2000, 4000]; // exponential backoff

    for (let attempt = 0; attempt < maxRetries; attempt++) {
      try {
        console.log(`[RedisStorage] Testing connection (attempt ${attempt + 1}/${maxRetries}) with URL:`, this.redisUrl);
        await this.redis.get('__connection_test__');
        console.log('✅ Redis connection successful');
        lastError = null;
        break;
      } catch (error) {
        lastError = error as Error;
        console.error(`❌ Redis connection failed (attempt ${attempt + 1}):`, error);
        
        if (attempt < maxRetries - 1) {
          const delay = retryDelays[attempt];
          console.log(`[RedisStorage] Retrying in ${delay}ms...`);
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      }
    }

    if (lastError) {
      const errorMsg = lastError instanceof Error ? lastError.message : 'Unknown error';
      console.error('[RedisStorage] ❌ Failed to connect after retries:', errorMsg);
      throw new Error(`Gagal terhubung ke Redis setelah ${maxRetries} percobaan: ${errorMsg}`);
    }

    // Check if users exist, if not create default admin
    try {
      const users = await this.getUsers();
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
        await this.createUser(defaultAdmin);
      }
    } catch (error) {
      console.error('[RedisStorage] Error initializing users:', error);
      throw error;
    }

    // Initialize default categories
    try {
      const categories = await this.getCategories();
      if (categories.length === 0) {
        const defaultCategories: Category[] = [
        ];
        for (const cat of defaultCategories) {
          await this.createCategory(cat);
        }
      }
    } catch (error) {
      console.error('[RedisStorage] Error initializing categories:', error);
      throw error;
    }
  }

  private buildMetaKey(key: string): string {
    return `${key}:${this.CHUNK_META_SUFFIX}`;
  }

  private buildChunkKey(key: string, index: number): string {
    return `${key}:${this.CHUNK_KEY_PREFIX}${index}`;
  }

  private async getChunkMeta(key: string): Promise<ChunkMeta | null> {
    if (!this.redis) throw new Error('Redis not initialized');
    const meta = await this.redis.get(this.buildMetaKey(key));
    if (meta && typeof meta === 'object' && (meta as ChunkMeta).version === 'chunked') {
      return meta as ChunkMeta;
    }
    return null;
  }

  private async clearChunks(key: string, providedMeta?: ChunkMeta | null): Promise<void> {
    if (!this.redis) throw new Error('Redis not initialized');
    const meta = providedMeta ?? (await this.getChunkMeta(key));
    if (meta) {
      for (let i = 0; i < meta.chunks; i++) {
        await this.redis.del(this.buildChunkKey(key, i));
      }
    }
    await this.redis.del(this.buildMetaKey(key));
  }

  private async readChunkedArray(key: string, meta: ChunkMeta): Promise<any[]> {
    const aggregated: any[] = [];
    for (let i = 0; i < meta.chunks; i++) {
      const chunk = await this.redis!.get(this.buildChunkKey(key, i));
      if (Array.isArray(chunk)) {
        aggregated.push(...chunk);
      } else if (typeof chunk === 'string') {
        try {
          const parsed = JSON.parse(chunk);
          if (Array.isArray(parsed)) {
            aggregated.push(...parsed);
          }
        } catch {
          // ignore
        }
      }
    }
    return aggregated;
  }

  private async readChunkedString(key: string, meta: ChunkMeta): Promise<string> {
    let result = '';
    for (let i = 0; i < meta.chunks; i++) {
      const chunk = await this.redis!.get(this.buildChunkKey(key, i));
      if (typeof chunk === 'string') {
        result += chunk;
      } else if (Array.isArray(chunk) || typeof chunk === 'object') {
        result += JSON.stringify(chunk);
      }
    }
    return result;
  }

  private async setChunkedString(key: string, value: string | null): Promise<void> {
    if (!this.redis) throw new Error('Redis not initialized');
    if (!value) {
      await this.clearChunks(key);
      await this.redis.del(key);
      return;
    }
    if (value.length <= this.MAX_PAYLOAD_SIZE) {
      await this.clearChunks(key);
      await this.redis.set(key, value);
      return;
    }
    const chunks = Math.ceil(value.length / this.MAX_PAYLOAD_SIZE);
    await this.clearChunks(key);
    await this.redis.del(key);
    for (let i = 0; i < chunks; i++) {
      const slice = value.slice(i * this.MAX_PAYLOAD_SIZE, (i + 1) * this.MAX_PAYLOAD_SIZE);
      await this.redis.set(this.buildChunkKey(key, i), slice);
    }
    await this.redis.set(this.buildMetaKey(key), { version: 'chunked', kind: 'string', chunks });
    console.log(`[RedisStorage] Key ${key} (string) displit jadi ${chunks} chunk`);
  }

  private async setJsonValue(key: string, value: any): Promise<void> {
    const serialized = JSON.stringify(value);
    await this.setChunkedString(key, serialized);
  }

  private async getJsonValue<T>(key: string): Promise<T | null> {
    if (!this.redis) throw new Error('Redis not initialized');
    const meta = await this.getChunkMeta(key);
    if (meta && meta.kind === 'string') {
      const raw = await this.readChunkedString(key, meta);
      try {
        return JSON.parse(raw) as T;
      } catch {
        return null;
      }
    }
    if (meta && meta.kind === 'array') {
      const aggregated = await this.readChunkedArray(key, meta);
      return aggregated as T;
    }
    const data = await this.redis.get(key);
    if (typeof data === 'string') {
      try {
        return JSON.parse(data) as T;
      } catch {
        return null;
      }
    }
    return (data ?? null) as T | null;
  }

  private chunkArray<T>(value: T[]): T[][] {
    const chunks: T[][] = [];
    let current: T[] = [];
    let currentSize = 2; // account for []

    for (const item of value) {
      const itemString = JSON.stringify(item);
      const itemSize = itemString.length + 1; // comma

      if (current.length && currentSize + itemSize > this.MAX_PAYLOAD_SIZE) {
        chunks.push(current);
        current = [];
        currentSize = 2;
      }

      current.push(item);
      currentSize += itemSize;
    }

    if (current.length) {
      chunks.push(current);
    }

    return chunks;
  }

  private async getKey<T>(key: string): Promise<T[]> {
    if (!this.redis) throw new Error('Redis not initialized');
    try {
      const meta = await this.getChunkMeta(key);
      if (meta && meta.kind === 'array') {
        return (await this.readChunkedArray(key, meta)) as T[];
      }
      if (meta && meta.kind === 'string') {
        const raw = await this.readChunkedString(key, meta);
        try {
          const parsed = JSON.parse(raw);
          return Array.isArray(parsed) ? (parsed as T[]) : [];
        } catch {
          console.warn(`[RedisStorage] Gagal parse chunk string untuk ${key}, reset array`);
          await this.clearChunks(key, meta);
          await this.redis!.del(key);
          return [];
        }
      }

      const data = await this.redis.get(key);
      if (data && !Array.isArray(data)) {
        console.warn(`[RedisStorage] Key ${key} tipe beda, reset ke array[]`);
        await this.redis.del(key);
        return [];
      }
      return (data as T[]) ?? [];
    } catch (error) {
      if (error instanceof Error && error.message.includes('WRONGTYPE')) {
        console.warn(`[RedisStorage] Key ${key} WRONGTYPE, reset ke array[]`);
        await this.clearChunks(key);
        await this.redis!.del(key);
        return [];
      }
      throw error;
    }
  }

  private async setKey<T>(key: string, value: T[]): Promise<void> {
    if (!this.redis) throw new Error('Redis not initialized');
    const serializedLength = JSON.stringify(value).length;

    if (serializedLength <= this.MAX_PAYLOAD_SIZE) {
      await this.clearChunks(key);
      try {
        await this.redis.set(key, value);
      } catch (error) {
        if (error instanceof Error && error.message.includes('WRONGTYPE')) {
          console.warn(`[RedisStorage] Key ${key} tipe beda saat set, force reset`);
          await this.redis.del(key);
          await this.redis.set(key, value);
          return;
        }
        throw error;
      }
      return;
    }

    const chunks = this.chunkArray(value);
    await this.clearChunks(key);
    await this.redis.del(key);

    for (let i = 0; i < chunks.length; i++) {
      await this.redis.set(this.buildChunkKey(key, i), chunks[i]);
    }
    await this.redis.set(this.buildMetaKey(key), { version: 'chunked', kind: 'array', chunks: chunks.length });
    console.log(`[RedisStorage] Key ${key} displit jadi ${chunks.length} chunk biar aman <1MB`);
  }

  // Users
  async getUsers(): Promise<User[]> {
    return this.getKey('users');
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
    await this.setKey('users', [...users, newUser]);
    return newUser;
  }

  async updateUser(id: string, user: Partial<User>): Promise<User> {
    const users = await this.getUsers();
    const index = users.findIndex(u => u.id === id);
    if (index === -1) throw new Error('User not found');
    users[index] = { ...users[index], ...user };
    await this.setKey('users', users);
    return users[index];
  }

  async deleteUser(id: string): Promise<boolean> {
    const users = await this.getUsers();
    const filtered = users.filter(u => u.id !== id);
    await this.setKey('users', filtered);
    return true;
  }

  // Products
  async getProducts(branchId?: string): Promise<Product[]> {
    const allProducts = await this.getKey<Product>('products');
    console.log('[REDIS] getProducts called with branchId:', branchId, 'total products:', allProducts.length);
    if (!branchId) {
      console.log('[REDIS] No branchId provided, returning all products');
      return allProducts;
    }
    const filtered = allProducts.filter(p => p.branchId === branchId);
    console.log('[REDIS] Filtered products for branch', branchId, ':', filtered.length);
    return filtered;
  }

  async getProduct(id: string): Promise<Product | null> {
    const allProducts = await this.getKey<Product>('products');
    return allProducts.find(p => p.id === id) || null;
  }

  async createProduct(product: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>): Promise<Product> {
    if (!product.branchId) {
      throw new Error('[STORAGE] branchId wajib diisi untuk product');
    }
    const allProducts = await this.getKey<Product>('products');
    const now = new Date().toISOString();
    const newProduct: Product = {
      ...product,
      id: `prod-${Date.now()}`,
      createdAt: now,
      updatedAt: now,
    };
    await this.setKey<Product>('products', [...allProducts, newProduct]);
    return newProduct;
  }

  async updateProduct(id: string, product: Partial<Product>): Promise<Product> {
    const allProducts = await this.getKey<Product>('products');
    const index = allProducts.findIndex(p => p.id === id);
    if (index === -1) throw new Error('Product not found');
    allProducts[index] = { ...allProducts[index], ...product, updatedAt: new Date().toISOString() };
    await this.setKey<Product>('products', allProducts);
    return allProducts[index];
  }

  async deleteProduct(id: string): Promise<boolean> {
    const allProducts = await this.getKey<Product>('products');
    const filtered = allProducts.filter(p => p.id !== id);
    await this.setKey<Product>('products', filtered);
    return true;
  }

  // Categories
  async getCategories(branchId?: string): Promise<Category[]> {
    const allCategories = await this.getKey<Category>('categories');
    if (!branchId) {
      return allCategories;
    }
    return allCategories.filter(c => c.branchId === branchId);
  }

  async getCategory(id: string): Promise<Category | null> {
    const allCategories = await this.getKey<Category>('categories');
    return allCategories.find(c => c.id === id) || null;
  }

  async createCategory(category: Omit<Category, 'id'>): Promise<Category> {
    if (!category.branchId) {
      throw new Error('[STORAGE] branchId wajib diisi untuk category');
    }
    const allCategories = await this.getKey<Category>('categories');
    const newCategory: Category = {
      ...category,
      id: `cat-${Date.now()}`,
    };
    await this.setKey<Category>('categories', [...allCategories, newCategory]);
    return newCategory;
  }

  async updateCategory(id: string, category: Partial<Category>): Promise<Category> {
    const allCategories = await this.getKey<Category>('categories');
    const index = allCategories.findIndex(c => c.id === id);
    if (index === -1) throw new Error('Category not found');
    allCategories[index] = { ...allCategories[index], ...category };
    await this.setKey<Category>('categories', allCategories);
    return allCategories[index];
  }

  async deleteCategory(id: string): Promise<boolean> {
    const allCategories = await this.getKey<Category>('categories');
    const filtered = allCategories.filter(c => c.id !== id);
    await this.setKey<Category>('categories', filtered);
    return true;
  }

  // Orders
  async getOrders(branchId?: string): Promise<Order[]> {
    const allOrders = await this.getKey<Order>('orders');
    if (!branchId) {
      return allOrders;
    }
    return allOrders.filter(o => o.branchId === branchId);
  }

  async getOrder(id: string): Promise<Order | null> {
    const allOrders = await this.getKey<Order>('orders');
    return allOrders.find(o => o.id === id) || null;
  }

  async createOrder(order: Omit<Order, 'id' | 'createdAt'>): Promise<Order> {
    if (!order.branchId) {
      throw new Error('[STORAGE] branchId wajib diisi untuk order');
    }
    const allOrders = await this.getKey<Order>('orders');
    const newOrder: Order = {
      ...order,
      id: `order-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    await this.setKey<Order>('orders', [...allOrders, newOrder]);
    return newOrder;
  }

  async updateOrder(id: string, order: Partial<Order>): Promise<Order> {
    const allOrders = await this.getKey<Order>('orders');
    const index = allOrders.findIndex(o => o.id === id);
    if (index === -1) throw new Error('Order not found');
    allOrders[index] = { ...allOrders[index], ...order };
    await this.setKey<Order>('orders', allOrders);
    return allOrders[index];
  }

  async deleteOrder(id: string): Promise<boolean> {
    const allOrders = await this.getKey<Order>('orders');
    const filtered = allOrders.filter(o => o.id !== id);
    await this.setKey<Order>('orders', filtered);
    return true;
  }

  // Branches
  async getBranches(): Promise<Branch[]> {
    return this.getKey<Branch>('branches');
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
    await this.setKey<Branch>('branches', [...branches, newBranch]);
    return newBranch;
  }

  async updateBranch(id: string, branch: Partial<Branch>): Promise<Branch> {
    const branches = await this.getBranches();
    const index = branches.findIndex(b => b.id === id);
    if (index === -1) throw new Error('Branch not found');
    branches[index] = { ...branches[index], ...branch };
    await this.setKey<Branch>('branches', branches);
    return branches[index];
  }

  async deleteBranch(id: string): Promise<boolean> {
    const branches = await this.getBranches();
    const filtered = branches.filter(b => b.id !== id);
    await this.setKey<Branch>('branches', filtered);
    return true;
  }

  async getUserBranches(userId: string): Promise<Branch[]> {
    const branches = await this.getBranches();
    return branches.filter(b => b.ownerId === userId);
  }

  // Settings
  async getSettings(): Promise<AppSettings> {
    const settings = await this.getJsonValue<AppSettings>('settings');
    if (settings) {
      return {
        storageType: settings.storageType ?? 'redis',
        taxRate: settings.taxRate ?? 0.1,
        taxDisplayMode: settings.taxDisplayMode ?? 'include_hide',
        currency: settings.currency ?? 'IDR',
        companyName: settings.companyName ?? 'Ingat Kasir',
        storeName: settings.storeName ?? 'Toko Saya',
        storeAddress: settings.storeAddress ?? '',
        storePhone: settings.storePhone ?? '',
        voidPin: settings.voidPin ?? '',
        redisUrl: settings.redisUrl,
        redisToken: settings.redisToken,
        receiptHeader: settings.receiptHeader,
        receiptFooter: settings.receiptFooter,
        autoSyncIntervalHours: settings.autoSyncIntervalHours,
        lastSyncedAt: settings.lastSyncedAt,
        lastSyncDirection: settings.lastSyncDirection,
        licenseCode: settings.licenseCode,
        licenseToken: settings.licenseToken,
        licenseType: settings.licenseType,
        licenseStatus: settings.licenseStatus,
        licenseExpiresAt: settings.licenseExpiresAt,
        licenseLastSyncedAt: settings.licenseLastSyncedAt,
        licenseDeviceId: settings.licenseDeviceId,
        licenseMessage: settings.licenseMessage,
      };
    }
    return {
      storageType: 'redis',
      taxRate: 0.1,
      taxDisplayMode: 'include_hide',
      currency: 'IDR',
      companyName: 'Ingat Kasir',
      storeName: 'Toko Saya',
      storeAddress: '',
      storePhone: '',
      voidPin: '',
    };
  }

  async updateSettings(settings: Partial<AppSettings>): Promise<AppSettings> {
    const current = await this.getSettings();
    const updated = { ...current, ...settings };
    if (this.redis) {
      const { receiptLogo, ...rest } = updated;
      await this.setJsonValue('settings', rest);
      await this.clearChunks('settings:receiptLogo');
      await this.redis.del('settings:receiptLogo');
    }
    return updated;
  }

  // Stock Movements
  async getStockMovements(branchId?: string): Promise<StockMovement[]> {
    const movements = await this.getKey<StockMovement>('stockMovements');
    if (branchId) {
      return movements.filter((m: any) => m.branchId === branchId);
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
    await this.setKey('stockMovements', [...movements, newMovement]);

    // Update product stock
    const products = await this.getProducts();
    const productIndex = products.findIndex((p) => p.id === movement.productId);
    if (productIndex !== -1) {
      products[productIndex].stock = movement.newStock;
      products[productIndex].updatedAt = new Date().toISOString();
      await this.setKey('products', products);
    }

    return newMovement;
  }

  async updateStockMovement(id: string, movement: Partial<StockMovement>): Promise<StockMovement> {
    const movements = await this.getStockMovements();
    const index = movements.findIndex((m) => m.id === id);
    if (index === -1) throw new Error('Stock movement not found');
    
    const updated = { ...movements[index], ...movement };
    movements[index] = updated;
    await this.setKey('stockMovements', movements);
    return updated;
  }

  async deleteStockMovement(id: string): Promise<boolean> {
    const movements = await this.getStockMovements();
    const filtered = movements.filter((m) => m.id !== id);
    if (filtered.length === movements.length) return false;
    await this.setKey('stockMovements', filtered);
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
      await this.setKey('stockMovements', movements);
    } else {
      await this.setKey('stockMovements', [...movements, newMovement]);
    }
  }

  // Tables
  async getTables(branchId?: string): Promise<Table[]> {
    const tables = await this.getKey<Table>('tables');
    if (branchId) {
      return tables.filter((t: any) => t.branchId === branchId);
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
    await this.setKey('tables', [...tables, newTable]);
    return newTable;
  }

  async updateTable(id: string, table: Partial<Table>): Promise<Table> {
    const tables = await this.getTables();
    const index = tables.findIndex((t) => t.id === id);
    if (index === -1) throw new Error('Table not found');
    const updated = { ...tables[index], ...table, updatedAt: new Date().toISOString() };
    tables[index] = updated;
    await this.setKey('tables', tables);
    return updated;
  }

  async deleteTable(id: string): Promise<boolean> {
    const tables = await this.getTables();
    const filtered = tables.filter((t) => t.id !== id);
    await this.setKey('tables', filtered);
    return filtered.length < tables.length;
  }

  async getTableByNumber(number: string): Promise<Table | null> {
    const tables = await this.getTables();
    return tables.find((t) => t.number === number) || null;
  }

  // Activity Logs
  async getActivityLogs(branchId?: string): Promise<ActivityLog[]> {
    const logs = await this.getKey<ActivityLog>('activityLogs');
    if (branchId) {
      return logs.filter((l: any) => l.branchId === branchId);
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
    await this.setKey('activityLogs', updatedLogs);
    return newLog;
  }

  async updateActivityLog(id: string, log: Partial<ActivityLog>): Promise<ActivityLog> {
    const logs = await this.getActivityLogs();
    const index = logs.findIndex((l) => l.id === id);
    if (index === -1) throw new Error('Activity log not found');
    
    const updated = { ...logs[index], ...log };
    logs[index] = updated;
    await this.setKey('activityLogs', logs);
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
    await this.setKey('orders', filtered);
    return beforeCount - filtered.length;
  }

  async deleteStockMovementsByDateRange(startDate: string, endDate: string): Promise<number> {
    const movements = await this.getStockMovements();
    const beforeCount = movements.length;
    const filtered = movements.filter((m) => {
      const movementDate = new Date(m.createdAt).toISOString();
      return movementDate < startDate || movementDate > `${endDate}T23:59:59.999Z`;
    });
    await this.setKey('stockMovements', filtered);
    return beforeCount - filtered.length;
  }

  async deleteActivityLogsByDateRange(startDate: string, endDate: string): Promise<number> {
    const logs = await this.getActivityLogs();
    const beforeCount = logs.length;
    const filtered = logs.filter((l) => {
      const logDate = new Date(l.createdAt).toISOString();
      return logDate < startDate || logDate > `${endDate}T23:59:59.999Z`;
    });
    await this.setKey('activityLogs', filtered);
    return beforeCount - filtered.length;
  }

  async deleteAllOrders(): Promise<number> {
    const orders = await this.getOrders();
    const count = orders.length;
    await this.setKey('orders', []);
    return count;
  }

  async deleteAllStockMovements(): Promise<number> {
    const movements = await this.getStockMovements();
    const count = movements.length;
    await this.setKey('stockMovements', []);
    return count;
  }

  async deleteAllActivityLogs(): Promise<number> {
    const logs = await this.getActivityLogs();
    const count = logs.length;
    await this.setKey('activityLogs', []);
    return count;
  }

  // Expenses
  async getExpenses(branchId?: string): Promise<Expense[]> {
    const expenses = await this.getKey<Expense>('expenses');
    if (branchId) {
      return expenses.filter((e: any) => e.branchId === branchId);
    }
    return expenses;
  }

  async getExpense(id: string): Promise<Expense | null> {
    const expenses = await this.getExpenses();
    return expenses.find((e) => e.id === id) || null;
  }

  async createExpense(expense: Omit<Expense, 'id' | 'createdAt'>): Promise<Expense> {
    const expenses = await this.getExpenses();
    const newExpense: Expense = {
      ...expense,
      id: `exp_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      createdAt: new Date().toISOString(),
    };
    await this.setKey('expenses', [...expenses, newExpense]);
    return newExpense;
  }

  async updateExpense(id: string, expense: Partial<Expense>): Promise<Expense> {
    const expenses = await this.getExpenses();
    const index = expenses.findIndex((e) => e.id === id);
    if (index === -1) throw new Error('Expense not found');
    
    const updated = { ...expenses[index], ...expense, updatedAt: new Date().toISOString() };
    expenses[index] = updated;
    await this.setKey('expenses', expenses);
    return updated;
  }

  async deleteExpense(id: string): Promise<boolean> {
    const expenses = await this.getExpenses();
    const filtered = expenses.filter((e) => e.id !== id);
    await this.setKey('expenses', filtered);
    return filtered.length < expenses.length;
  }

  async getExpensesByCategory(category: ExpenseCategory, branchId?: string): Promise<Expense[]> {
    const expenses = await this.getExpenses(branchId);
    return expenses.filter((e) => e.category === category);
  }

  async getExpensesByDateRange(startDate: string, endDate: string, branchId?: string): Promise<Expense[]> {
    const expenses = await this.getExpenses(branchId);
    return expenses.filter((e) => e.createdAt >= startDate && e.createdAt <= endDate);
  }

  async deleteExpensesByDateRange(startDate: string, endDate: string): Promise<number> {
    const expenses = await this.getExpenses();
    const beforeCount = expenses.length;
    const filtered = expenses.filter((e) => {
      const expenseDate = new Date(e.createdAt).toISOString();
      return expenseDate < startDate || expenseDate > `${endDate}T23:59:59.999Z`;
    });
    await this.setKey('expenses', filtered);
    return beforeCount - filtered.length;
  }

  async deleteAllExpenses(): Promise<number> {
    const expenses = await this.getExpenses();
    const count = expenses.length;
    await this.setKey('expenses', []);
    return count;
  }

  async exportSnapshot(): Promise<StorageSnapshot> {
    const [users, products, categories, orders, stockMovements, tables, activityLogs] = await Promise.all([
      this.getUsers(),
      this.getProducts(),
      this.getCategories(),
      this.getOrders(),
      this.getStockMovements(),
      this.getTables(),
      this.getActivityLogs(),
    ]);

    return {
      generatedAt: new Date().toISOString(),
      users,
      products,
      categories,
      orders,
      stockMovements,
      tables,
      activityLogs,
    };
  }

  async importSnapshot(
    snapshot: StorageSnapshot,
    options?: SnapshotImportOptions
  ): Promise<SyncReport> {
    const normalized = normalizeSnapshot(snapshot);
    const report = createEmptySyncReport();

    const mergeAndStore = async <T extends Entity>(
      key: SnapshotCollectionKey,
      getter: () => Promise<T[]>,
      setter: (data: T[]) => Promise<void>,
      incoming: T[]
    ) => {
      const existing = await getter();
      const merged = mergeCollection<T>(existing, incoming, options);
      await setter(merged.data);
      report.entities[key] = merged.stats;
    };

    await mergeAndStore<User>('users', () => this.getUsers(), data => this.setKey('users', data), normalized.users);
    await mergeAndStore<Product>('products', () => this.getProducts(), data => this.setKey('products', data), normalized.products);
    await mergeAndStore<Category>(
      'categories',
      () => this.getCategories(),
      data => this.setKey('categories', data),
      normalized.categories
    );
    await mergeAndStore<Order>('orders', () => this.getOrders(), data => this.setKey('orders', data), normalized.orders);
    await mergeAndStore<StockMovement>(
      'stockMovements',
      () => this.getStockMovements(),
      data => this.setKey('stockMovements', data),
      normalized.stockMovements
    );
    await mergeAndStore<Table>('tables', () => this.getTables(), data => this.setKey('tables', data), normalized.tables);
    await mergeAndStore<ActivityLog>(
      'activityLogs',
      () => this.getActivityLogs(),
      data => this.setKey('activityLogs', data),
      normalized.activityLogs
    );

    return finalizeReport(report);
  }

  // Seed functions - delegate to LocalStorage implementation
  async seedCoffeeShop(branchId?: string): Promise<{ success: boolean; message: string }> {
    try {
      if (!branchId) {
        return { success: false, message: 'Branch ID diperlukan untuk seed data' };
      }

      console.log('[SEED] Starting coffee shop seed for branch:', branchId);

      // Seed Categories with branchId
      const existingCategories = await this.getCategories();
      const newCategories: Category[] = [
        { id: 'cat-makanan', name: 'Makanan', icon: '🍽️', color: '#FF6B35', branchId, costingPercentage: 30 },
        { id: 'cat-minuman', name: 'Minuman', icon: '🥤', color: '#3D96F7', branchId, costingPercentage: 25 },
        { id: 'cat-pastry', name: 'Pastry/Bakery', icon: '🥐', color: '#FFD700', branchId, costingPercentage: 35 },
      ];

      let categoriesAdded = 0;
      for (const cat of newCategories) {
        const exists = existingCategories.find(c => c.id === cat.id && c.branchId === branchId);
        if (!exists) {
          await this.createCategory(cat);
          categoriesAdded++;
        }
      }

      // Seed Products with branchId and images
      const existingProducts = await this.getProducts();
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
        const exists = existingProducts.find(p => p.barcode === prod.barcode && p.branchId === branchId);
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

      const existingCategories = await this.getCategories();
      const newCategories: Category[] = [
        { id: 'cat-fashion-1', name: 'Pakaian Pria', color: '#4A90E2', branchId },
        { id: 'cat-fashion-2', name: 'Pakaian Wanita', color: '#E91E63', branchId },
        { id: 'cat-fashion-3', name: 'Aksesoris', color: '#9C27B0', branchId },
      ];

      let categoriesAdded = 0;
      for (const cat of newCategories) {
        const exists = existingCategories.find(c => c.id === cat.id && c.branchId === branchId);
        if (!exists) {
          await this.createCategory(cat);
          categoriesAdded++;
        }
      }

      const existingProducts = await this.getProducts();
      const newProducts: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>[] = [
        { name: 'Kemeja Formal', category: 'cat-fashion-1', price: 250000, stock: 20, barcode: 'FASH001', branchId },
        { name: 'Celana Jeans', category: 'cat-fashion-1', price: 300000, stock: 15, barcode: 'FASH002', branchId },
        { name: 'Dress Casual', category: 'cat-fashion-2', price: 320000, stock: 12, barcode: 'FASH006', branchId },
        { name: 'Blouse Formal', category: 'cat-fashion-2', price: 200000, stock: 25, barcode: 'FASH007', branchId },
        { name: 'Tas Selempang', category: 'cat-fashion-3', price: 180000, stock: 15, barcode: 'FASH011', branchId },
        { name: 'Dompet Kulit', category: 'cat-fashion-3', price: 120000, stock: 25, barcode: 'FASH012', branchId },
      ];

      let productsAdded = 0;
      for (const prod of newProducts) {
        const exists = existingProducts.find(p => p.barcode === prod.barcode && p.branchId === branchId);
        if (!exists) {
          await this.createProduct(prod);
          productsAdded++;
        }
      }

      return {
        success: true,
        message: `✅ Seed fashion berhasil! ${categoriesAdded} kategori dan ${productsAdded} produk ditambahkan ke branch ${branchId}.`,
      };
    } catch (error) {
      console.error('[SEED] Fashion seed error:', error);
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Gagal seed fashion data',
      };
    }
  }

  async seedPetShop(branchId?: string): Promise<{ success: boolean; message: string }> {
    try {
      if (!branchId) {
        return { success: false, message: 'Branch ID diperlukan untuk seed data' };
      }

      const existingCategories = await this.getCategories();
      const newCategories: Category[] = [
        { id: 'cat-pet-1', name: 'Makanan Hewan', color: '#FF9800', branchId },
        { id: 'cat-pet-2', name: 'Aksesoris Hewan', color: '#795548', branchId },
        { id: 'cat-pet-3', name: 'Grooming', color: '#00BCD4', branchId },
      ];

      let categoriesAdded = 0;
      for (const cat of newCategories) {
        const exists = existingCategories.find(c => c.id === cat.id && c.branchId === branchId);
        if (!exists) {
          await this.createCategory(cat);
          categoriesAdded++;
        }
      }

      const existingProducts = await this.getProducts();
      const newProducts: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>[] = [
        { name: 'Dog Food Premium 1kg', category: 'cat-pet-1', price: 85000, stock: 30, barcode: 'PET001', branchId },
        { name: 'Cat Food Premium 1kg', category: 'cat-pet-1', price: 75000, stock: 35, barcode: 'PET002', branchId },
        { name: 'Dog Collar', category: 'cat-pet-2', price: 45000, stock: 25, barcode: 'PET006', branchId },
        { name: 'Cat Litter Box', category: 'cat-pet-2', price: 120000, stock: 15, barcode: 'PET007', branchId },
        { name: 'Pet Shampoo', category: 'cat-pet-3', price: 45000, stock: 25, barcode: 'PET011', branchId },
        { name: 'Nail Clipper', category: 'cat-pet-3', price: 35000, stock: 20, barcode: 'PET012', branchId },
      ];

      let productsAdded = 0;
      for (const prod of newProducts) {
        const exists = existingProducts.find(p => p.barcode === prod.barcode && p.branchId === branchId);
        if (!exists) {
          await this.createProduct(prod);
          productsAdded++;
        }
      }

      return {
        success: true,
        message: `✅ Seed pet shop berhasil! ${categoriesAdded} kategori dan ${productsAdded} produk ditambahkan ke branch ${branchId}.`,
      };
    } catch (error) {
      console.error('[SEED] Pet shop seed error:', error);
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Gagal seed pet shop data',
      };
    }
  }

  async seedToko(branchId?: string): Promise<{ success: boolean; message: string }> {
    try {
      if (!branchId) {
        return { success: false, message: 'Branch ID diperlukan untuk seed data' };
      }

      const existingCategories = await this.getCategories();
      const newCategories: Category[] = [
        { id: 'cat-toko-1', name: 'Makanan & Minuman', color: '#4CAF50', branchId },
        { id: 'cat-toko-2', name: 'Minuman Kemasan', color: '#2196F3', branchId },
        { id: 'cat-toko-3', name: 'Snack & Cemilan', color: '#FFC107', branchId },
      ];

      let categoriesAdded = 0;
      for (const cat of newCategories) {
        const exists = existingCategories.find(c => c.id === cat.id && c.branchId === branchId);
        if (!exists) {
          await this.createCategory(cat);
          categoriesAdded++;
        }
      }

      const existingProducts = await this.getProducts();
      const newProducts: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>[] = [
        { name: 'Beras Premium 5kg', category: 'cat-toko-1', price: 75000, stock: 50, barcode: 'TOKO001', branchId },
        { name: 'Minyak Goreng 2L', category: 'cat-toko-1', price: 35000, stock: 40, barcode: 'TOKO002', branchId },
        { name: 'Air Mineral 600ml', category: 'cat-toko-2', price: 3000, stock: 100, barcode: 'TOKO006', branchId },
        { name: 'Susu UHT 1L', category: 'cat-toko-2', price: 18000, stock: 40, barcode: 'TOKO008', branchId },
        { name: 'Keripik Kentang', category: 'cat-toko-3', price: 10000, stock: 60, barcode: 'TOKO011', branchId },
        { name: 'Biskuit Kaleng', category: 'cat-toko-3', price: 35000, stock: 25, barcode: 'TOKO012', branchId },
      ];

      let productsAdded = 0;
      for (const prod of newProducts) {
        const exists = existingProducts.find(p => p.barcode === prod.barcode && p.branchId === branchId);
        if (!exists) {
          await this.createProduct(prod);
          productsAdded++;
        }
      }

      return {
        success: true,
        message: `✅ Seed toko berhasil! ${categoriesAdded} kategori dan ${productsAdded} produk ditambahkan ke branch ${branchId}.`,
      };
    } catch (error) {
      console.error('[SEED] Toko seed error:', error);
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Gagal seed toko data',
      };
    }
  }

  async clearSeedData(): Promise<{ success: boolean; message: string }> {
    try {
      // Get all products and categories
      const products = await this.getProducts();
      const categories = await this.getCategories();

      // Define seed barcode prefixes
      const seedPrefixes = ['CAFE', 'FASH', 'PET', 'TOKO', 'COFFEE', 'PASTRY', 'BREAD', 'SNACK', 'DESSERT'];
      
      // Define seed category names
      const seedCategoryNames = [
        'Coffee', 'Pastries', 'Breads',
        'Pakaian Pria', 'Pakaian Wanita', 'Aksesoris',
        'Makanan Hewan', 'Aksesoris Hewan', 'Grooming',
        'Makanan & Minuman', 'Minuman Kemasan', 'Snack & Cemilan'
      ];

      // Filter products to delete (those with seed barcodes)
      const productsToDelete = products.filter(p => 
        p.barcode && seedPrefixes.some(prefix => p.barcode!.startsWith(prefix))
      );

      // Filter categories to delete (those with seed names)
      const categoriesToDelete = categories.filter(c => 
        seedCategoryNames.includes(c.name)
      );

      // Delete products
      const remainingProducts = products.filter(p => !productsToDelete.includes(p));
      await this.setKey('products', remainingProducts);

      // Delete categories
      const remainingCategories = categories.filter(c => !categoriesToDelete.includes(c));
      await this.setKey('categories', remainingCategories);

      const deletedCount = productsToDelete.length + categoriesToDelete.length;

      return {
        success: true,
        message: `Berhasil menghapus ${deletedCount} item seed data (${productsToDelete.length} produk, ${categoriesToDelete.length} kategori)`
      };
    } catch (error) {
      console.error('Clear seed error:', error);
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Gagal menghapus seed data'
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
      await this.setKey('products', []);
      await this.setKey('categories', []);
      await this.setKey('orders', []);
      await this.setKey('stockMovements', []);
      await this.setKey('tables', []);
      await this.setKey('activityLogs', []);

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
        message: error instanceof Error ? error.message : 'Gagal menghapus semua data'
      };
    }
  }
}

