import { create } from 'zustand';
import type {
  User,
  Product,
  Category,
  Order,
  AppSettings,
  StorageType,
  SyncReport,
  StorageSnapshot,
  LicensePlanType,
  LicenseStatusState,
  Branch,
  SyncEvent,
} from '@/types';
import { initializeStorage, resetStorage } from '@/storage';
import { RedisStorage } from '@/storage/redis';
import type { IStorage } from '@/storage/base';
import { getLocalReceiptLogo, setLocalReceiptLogo } from '@/storage/receiptLogo';

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

const applyLocalReceiptLogo = (settings: AppSettings): AppSettings => {
  if (settings.storageType === 'redis') {
    return {
      ...settings,
      receiptLogo: getLocalReceiptLogo(),
    };
  }
  return settings;
};

const sanitizeSettingsPayload = (settings: Partial<AppSettings>, target: StorageType): Partial<AppSettings> => {
  if (target === 'redis') {
    const { receiptLogo, ...rest } = settings;
    return rest;
  }
  return settings;
};

// ============================================================================
// APP STATE INTERFACE
// ============================================================================

interface AppState {
  // Storage
  storage: IStorage | null;
  storageType: StorageType;
  isInitialized: boolean;

  // Current User
  currentUser: User | null;

  // Data
  users: User[];
  products: Product[];
  categories: Category[];
  orders: Order[];
  tables: any[];
  stockMovements: any[];
  activityLogs: any[];
  settings: AppSettings;
  isSyncing: boolean;
  lastSyncReport: SyncReport | null;
  syncError: string | null;

  // Cart
  cart: Array<{
    productId: string;
    productName: string;
    quantity: number;
    price: number;
  }>;

  // Multi-Branch & Sync
  currentBranch: string | null;
  branches: Branch[];
  syncQueue: SyncEvent[];
  syncListeners: Map<string, Set<Function>>;

  // License
  licenseStatus: LicenseStatusState;
  licenseType?: LicensePlanType;
  licenseExpiresAt?: string;
  licenseMessage?: string;
  isLicenseModalOpen: boolean;
  isLicenseRequesting: boolean;

  // ========================================================================
  // ACTIONS
  // ========================================================================

  // Core
  initialize: (settings?: AppSettings) => Promise<void>;
  switchStorage: (type: StorageType, redisUrl?: string, redisToken?: string) => Promise<void>;
  syncNow: () => Promise<void>;
  setCurrentUser: (user: User | null) => void;

  // Branch Management
  setCurrentBranch: (branchId: string) => void;
  loadBranches: () => Promise<void>;
  getUserBranches: (userId: string) => Promise<Branch[]>;
  createBranch: (branch: Omit<Branch, 'id' | 'createdAt'>) => Promise<Branch>;
  updateBranch: (id: string, branch: Partial<Branch>) => Promise<Branch>;
  deleteBranch: (id: string) => Promise<void>;

  // Event Subscription
  subscribeToDelta: (entity: string, callback: (event: SyncEvent) => void) => () => void;
  unsubscribeFromDelta: (entity: string, callback: (event: SyncEvent) => void) => void;
  getSyncEvents: (since: number) => SyncEvent[];

  // Auth
  login: (email: string, password?: string) => Promise<User | null>;

  // Users
  loadUsers: () => Promise<void>;
  createUser: (user: Omit<User, 'id' | 'createdAt'>) => Promise<User>;
  updateUser: (id: string, user: Partial<User>) => Promise<User>;
  deleteUser: (id: string) => Promise<void>;

  // Products
  loadProducts: () => Promise<void>;
  createProduct: (product: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>) => Promise<Product>;
  updateProduct: (id: string, product: Partial<Product>) => Promise<Product>;
  deleteProduct: (id: string) => Promise<void>;

  // Categories
  loadCategories: () => Promise<void>;
  createCategory: (category: Omit<Category, 'id'>) => Promise<Category>;
  updateCategory: (id: string, category: Partial<Category>) => Promise<Category>;
  deleteCategory: (id: string) => Promise<void>;

  // Orders
  loadOrders: () => Promise<void>;
  createOrder: (order: Omit<Order, 'id' | 'createdAt'>) => Promise<Order>;
  updateOrder: (id: string, order: Partial<Order>) => Promise<Order>;
  deleteOrder: (id: string) => Promise<void>;

  // Tables
  loadTables: () => Promise<void>;
  createTable: (table: any) => Promise<any>;
  updateTable: (id: string, table: Partial<any>) => Promise<any>;
  deleteTable: (id: string) => Promise<void>;

  // Stock Movements
  loadStockMovements: () => Promise<void>;
  createStockMovement: (movement: any) => Promise<any>;
  updateStockMovement: (id: string, movement: Partial<any>) => Promise<any>;
  deleteStockMovement: (id: string) => Promise<void>;

  // Activity Logs
  loadActivityLogs: () => Promise<void>;
  createActivityLog: (log: any) => Promise<any>;

  // Cart
  addToCart: (product: Product, quantity?: number) => void;
  removeFromCart: (productId: string) => void;
  updateCartQuantity: (productId: string, quantity: number) => void;
  clearCart: () => void;

  // Settings
  loadSettings: () => Promise<void>;
  updateSettings: (settings: Partial<AppSettings>) => Promise<void>;

  // License
  ensureLicense: () => Promise<void>;
  refreshLicenseStatus: (options?: { force?: boolean }) => Promise<void>;
  activateLicenseCode: (code: string) => Promise<void>;
  initializeBatchSync: (redisUrl: string, redisToken: string, userId: string) => Promise<void>;
  scheduleBatchSync: (userId: string) => void;
}

// ============================================================================
// STORE IMPLEMENTATION
// ============================================================================

export const useStore = create<AppState>((set, get) => {
  // ========================================================================
  // INTERNAL HELPERS
  // ========================================================================

  const syncLicenseStateFromSettings = (settings: AppSettings) => {
    const status = settings.licenseStatus || 'unknown';
    set({
      licenseStatus: status,
      licenseType: settings.licenseType,
      licenseExpiresAt: settings.licenseExpiresAt,
      licenseMessage: settings.licenseMessage,
      isLicenseModalOpen: false,
    });
  };

  const syncLicenseStateFromCurrentUser = (currentUser: User | null) => {
    if (!currentUser) {
      set({
        licenseStatus: 'unknown',
        licenseType: undefined,
        licenseExpiresAt: undefined,
        licenseMessage: undefined,
        isLicenseModalOpen: false,
      });
      return;
    }

    if (currentUser.role === 'owner') {
      const status = currentUser.licenseStatus || 'unknown';
      set({
        licenseStatus: status,
        licenseType: undefined,
        licenseExpiresAt: currentUser.licenseExpiresAt,
        licenseMessage: undefined,
        isLicenseModalOpen: false,
      });
    } else {
      const settings = get().settings;
      syncLicenseStateFromSettings(settings);
    }
  };

  const persistLicenseSettings = async (licenseData: any) => {
    const storage = get().storage;
    if (!storage) return;

    const currentSettings = get().settings;
    const updatedSettings = await storage.updateSettings({
      ...currentSettings,
      licenseCode: licenseData.licenseCode,
      licenseToken: licenseData.licenseToken,
      licenseType: licenseData.licenseType,
      licenseStatus: licenseData.licenseStatus,
      licenseExpiresAt: licenseData.licenseExpiresAt,
      licenseDeviceId: licenseData.licenseDeviceId,
      licenseMessage: licenseData.licenseMessage,
      licensePendingSync: licenseData.licensePendingSync,
      licenseLastSyncedAt: licenseData.licenseLastSyncedAt,
    });

    set({ settings: applyLocalReceiptLogo(updatedSettings) });
    syncLicenseStateFromSettings(updatedSettings);
  };

  // ========================================================================
  // RETURN STORE OBJECT
  // ========================================================================

  return {
    // Initial state
    storage: null,
    storageType: 'local',
    isInitialized: false,
    isSyncing: false,
    currentUser: null,
    users: [],
    products: [],
    categories: [],
    orders: [],
    tables: [],
    stockMovements: [],
    activityLogs: [],
    settings: {
      storageType: 'local',
      taxRate: 0.1,
      taxDisplayMode: 'include_hide',
      currency: 'IDR',
      companyName: 'Ingat Kasir',
      storeName: 'Toko Saya',
      storeAddress: '',
      storePhone: '',
      voidPin: '',
    },
    lastSyncReport: null,
    syncError: null,
    cart: [],
    currentBranch: null,
    branches: [],
    syncQueue: [],
    syncListeners: new Map(),
    licenseStatus: 'unknown',
    licenseType: undefined,
    licenseExpiresAt: undefined,
    licenseMessage: undefined,
    isLicenseModalOpen: false,
    isLicenseRequesting: false,

    // ====================================================================
    // CORE ACTIONS
    // ====================================================================

    initialize: async (settings?: AppSettings) => {
      try {
        console.log('[INIT] Initializing storage...');
        
        // CRITICAL: Restore storage preference from localStorage FIRST
        let currentSettings = settings || get().settings;
        
        if (typeof window !== 'undefined' && window.localStorage && !settings) {
          try {
            const savedStoragePreference = localStorage.getItem('catatan-harianku-storage-preference');
            if (savedStoragePreference) {
              const preference = JSON.parse(savedStoragePreference);
              console.log('[INIT] Restoring storage preference:', preference.storageType);
              
              // Merge saved preference with current settings
              currentSettings = {
                ...currentSettings,
                storageType: preference.storageType,
                redisUrl: preference.redisUrl,
                redisToken: preference.redisToken,
              };
              
              console.log('[INIT] ✅ Storage preference restored:', currentSettings.storageType);
            }
          } catch (error) {
            console.warn('[INIT] Failed to restore storage preference:', error);
          }
        }

        if (currentSettings.storageType === 'redis' && (!currentSettings.redisUrl || !currentSettings.redisToken)) {
          throw new Error('Redis URL dan token wajib diisi untuk storage type Redis');
        }

        console.log('[INIT] Storage type:', currentSettings.storageType);
        const storage = await initializeStorage(currentSettings);
        const loadedSettings = applyLocalReceiptLogo(await storage.getSettings());

        set({
          storage,
          storageType: loadedSettings.storageType,
          settings: loadedSettings,
          isInitialized: true,
          isSyncing: false,
          lastSyncReport: null,
          syncError: null,
        });
        syncLicenseStateFromSettings(loadedSettings);

        // ⚠️ NO localStorage persistence for auth users
        // Owner auth comes from Upstash Redis, staff auth from local storage
        // Session is kept in memory only - user must login again on page refresh

        // Load initial data only if branch is selected
        const currentBranch = get().currentBranch;
        if (currentBranch) {
          console.log('[INIT] Loading initial data for branch:', currentBranch);
          await Promise.all([
            get().loadUsers(),
            get().loadProducts(),
            get().loadCategories(),
            get().loadOrders(),
          ]);
        } else {
          console.log('[INIT] No branch selected, skipping data load');
          // Still load users for login purposes
          await get().loadUsers();
        }

        console.log('[INIT] ✅ Storage initialized successfully');

        await get().ensureLicense().catch((error) => {
          console.warn('[INIT] License check failed (non-blocking):', error);
        });
      } catch (error) {
        console.error('[INIT] ❌ Storage initialization failed:', error);
        set({ isInitialized: false, storage: null });
        throw error instanceof Error ? error : new Error('Gagal menginisialisasi storage');
      }
    },

    switchStorage: async (type: StorageType, redisUrl?: string, redisToken?: string) => {
      try {
        console.log('[STORAGE] Switching storage:', { type, hasRedisUrl: !!redisUrl, hasRedisToken: !!redisToken });

        const currentStorage = get().storage;
        const currentSettings = get().settings;
        const previousType = currentSettings.storageType;

        if (type === 'redis' && (!redisUrl || !redisToken)) {
          throw new Error('Redis URL dan token wajib diisi untuk switch ke server');
        }

        if (type === 'redis') {
          console.log('[STORAGE] Testing Redis connection...');
          try {
            const testStorage = new RedisStorage(redisUrl!, redisToken!);
            await testStorage.initialize();
            console.log('[STORAGE] ✅ Redis connection test passed');
          } catch (testError) {
            console.error('[STORAGE] ❌ Redis connection test failed:', testError);
            throw new Error(`Koneksi ke server Redis gagal: ${testError instanceof Error ? testError.message : 'Unknown error'}`);
          }
        }

        const redisChanged =
          type === 'redis' &&
          (!!redisUrl && !!redisToken) &&
          (redisUrl !== currentSettings.redisUrl || redisToken !== currentSettings.redisToken);

        let snapshot: StorageSnapshot | null = null;
        if (currentStorage && (previousType !== type || redisChanged)) {
          console.log('[STORAGE] Exporting snapshot from current storage...');
          snapshot = await currentStorage.exportSnapshot();
        }

        resetStorage();

        const newSettings: AppSettings = {
          ...currentSettings,
          storageType: type,
          redisUrl,
          redisToken,
        };

        if (type === 'redis') {
          setLocalReceiptLogo(currentSettings.receiptLogo || getLocalReceiptLogo());
        }

        console.log('[STORAGE] Initializing new storage...');
        const storage = await initializeStorage(newSettings);

        if (snapshot) {
          console.log('[STORAGE] Importing snapshot to new storage...');
          const report = await storage.importSnapshot(snapshot);
          set({ lastSyncReport: report });
        } else {
          set({ lastSyncReport: null });
        }

        const syncedAt = snapshot ? new Date().toISOString() : currentSettings.lastSyncedAt;

        const updatedSettings = await storage.updateSettings(
          sanitizeSettingsPayload(
            {
              ...currentSettings,
              storageType: type,
              redisUrl,
              redisToken,
              lastSyncedAt: syncedAt,
              lastSyncDirection: snapshot
                ? type === 'redis'
                  ? 'local_to_redis'
                  : 'redis_to_local'
                : currentSettings.lastSyncDirection,
            },
            type
          )
        );

        const mergedUpdatedSettings = applyLocalReceiptLogo(updatedSettings);

        set({
          storage,
          storageType: mergedUpdatedSettings.storageType,
          settings: mergedUpdatedSettings,
        });

        console.log('[STORAGE] Loading data from new storage...');
        
        // CRITICAL: If switching to Redis, clear all local storage data to prevent data leakage
        if (type === 'redis') {
          console.log('[STORAGE] ⚠️ Clearing local storage data (switching to Redis)...');
          if (typeof window !== 'undefined' && window.localStorage) {
            // Clear all app data from localStorage (but NOT storage preference)
            const keysToRemove = [
              'catatan-harianku-current-user',
              'catatan-harianku-current-branch',
              'catatan-harianku-products',
              'catatan-harianku-orders',
              'catatan-harianku-categories',
              'catatan-harianku-customers',
              'catatan-harianku-users',
              'catatan-harianku-tables',
              'catatan-harianku-stock-movements',
              'catatan-harianku-activity-logs',
              'catatan-harianku-settings',
            ];
            
            for (const key of keysToRemove) {
              localStorage.removeItem(key);
              console.log('[STORAGE] Removed local key:', key);
            }
            
            // Also clear any other keys that might contain app data
            const allKeys = Object.keys(localStorage);
            for (const key of allKeys) {
              if (key.includes('catatan') || key.includes('pos') || key.includes('branch')) {
                // NEVER remove storage preference!
                if (key !== 'catatan-harianku-storage-preference') {
                  localStorage.removeItem(key);
                  console.log('[STORAGE] Removed local key:', key);
                }
              }
            }
          }
          console.log('[STORAGE] ✅ Local storage cleared (preference preserved)');
        }
        
        // Auto-create default branch if current user has no branches
        const currentUser = get().currentUser;
        if (currentUser) {
          const branches = await get().getUserBranches(currentUser.id);
          if (!branches || branches.length === 0) {
            console.log('[STORAGE] No branches found, creating default branch...');
            try {
              const defaultBranch = await get().createBranch({
                name: 'Cabang Utama',
                location: 'Lokasi Utama',
                code: 'MAIN',
                ownerId: currentUser.id,
                managers: [currentUser.id],
              });
              console.log('[STORAGE] ✅ Default branch created:', defaultBranch.id);
              set({ currentBranch: defaultBranch.id });
            } catch (err) {
              console.error('[STORAGE] ❌ Failed to create default branch:', err);
            }
          } else if (branches.length > 0 && !get().currentBranch) {
            // Set first branch as current if none selected
            set({ currentBranch: branches[0].id });
          }
        }
        
        // Only load data if branch is selected
        const currentBranch = get().currentBranch;
        if (currentBranch) {
          await Promise.all([
            get().loadUsers(),
            get().loadProducts(),
            get().loadCategories(),
            get().loadOrders(),
          ]);
        } else {
          // Still load users for login purposes
          await get().loadUsers();
        }

        set({ isInitialized: true });

        console.log('[STORAGE] ✅ Storage switched successfully to:', type);

        // CRITICAL: Save storage preference to localStorage so it persists across refreshes
        if (typeof window !== 'undefined' && window.localStorage) {
          try {
            const storagePreference = {
              storageType: type,
              redisUrl: type === 'redis' ? redisUrl : undefined,
              redisToken: type === 'redis' ? redisToken : undefined,
            };
            localStorage.setItem('catatan-harianku-storage-preference', JSON.stringify(storagePreference));
            console.log('[STORAGE] ✅ Storage preference saved:', storagePreference.storageType);
          } catch (error) {
            console.error('[STORAGE] ❌ Failed to save storage preference:', error);
          }
        }

        await get().ensureLicense().catch((error) => {
          console.warn('[STORAGE] License check failed after storage switch (non-blocking):', error);
        });
      } catch (error) {
        console.error('[STORAGE] ❌ Storage switch failed:', error);
        resetStorage();
        set({ storage: null, isInitialized: false });
        throw error instanceof Error ? error : new Error('Gagal mengganti storage');
      }
    },

    syncNow: async () => {
      const { storage, settings } = get();
      if (!storage) throw new Error('Storage belum siap');
      if (settings.storageType !== 'local') {
        return;
      }
      if (!settings.redisUrl || !settings.redisToken) {
        throw new Error('Redis URL & token belum diisi');
      }

      set({ isSyncing: true, syncError: null });

      try {
        const redisStorage = new RedisStorage(settings.redisUrl, settings.redisToken);
        await redisStorage.initialize();
        const snapshot = await storage.exportSnapshot();
        const report = await redisStorage.importSnapshot(snapshot);
        const updatedSettings = await storage.updateSettings({
          lastSyncedAt: new Date().toISOString(),
          lastSyncDirection: 'local_to_redis',
        });
        set({
          settings: applyLocalReceiptLogo(updatedSettings),
          lastSyncReport: report,
          syncError: null,
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.error('Sinkronisasi gagal:', error);
        set({ syncError: message });
        throw error;
      } finally {
        set({ isSyncing: false });
      }
    },

    setCurrentUser: (user: User | null) => {
      set({ currentUser: user });
      syncLicenseStateFromCurrentUser(user);
      // ⚠️ NO localStorage persistence for auth users
      // Owner auth comes from Upstash Redis, staff auth from local storage
      // Session is kept in memory only
    },

    // ====================================================================
    // AUTH
    // ====================================================================

    login: async (email: string, password?: string) => {
      try {
        console.log('[AUTH] Login attempt:', { email, hasPassword: !!password });

        const { authenticateWithRedis, inheritOwnerLicense } = await import('@/lib/redisAuth');
        
        // Try Redis authentication first (for owner users)
        let redisUser = await authenticateWithRedis(email);

        if (redisUser) {
          console.log('[AUTH] ✅ Redis authentication successful:', redisUser.email);
          redisUser = await inheritOwnerLicense(redisUser) as typeof redisUser;
          set({ currentUser: redisUser });
          await persistLicenseSettings(redisUser.licenseData);
          console.log('[AUTH] ✅ Login successful for user:', redisUser.email);
          return redisUser;
        }

        // If Redis auth failed, try local storage (for staff users)
        console.log('[AUTH] Redis auth failed, trying local storage for staff user...');
        const storage = get().storage;
        if (!storage) {
          console.log('[AUTH] ❌ Storage not initialized');
          throw new Error('Email tidak ditemukan di sistem. Silakan hubungi administrator.');
        }

        // Load users from storage
        await get().loadUsers();
        const users = get().users;
        
        // Find user by email
        const localUser = users.find(u => u.email.toLowerCase() === email.toLowerCase());
        
        if (!localUser) {
          console.log('[AUTH] ❌ User not found in local storage:', email);
          throw new Error('Email tidak ditemukan di sistem. Silakan hubungi administrator.');
        }

        // Validate password for staff users
        if (password && localUser.password !== password) {
          console.log('[AUTH] ❌ Invalid password for user:', email);
          throw new Error('Password salah. Silakan coba lagi.');
        }

        console.log('[AUTH] ✅ Local storage authentication successful:', localUser.email);
        
        // Get owner's Redis credentials for staff user
        let ownerRedisUrl: string | undefined;
        let ownerRedisToken: string | undefined;
        
        if (localUser.role !== 'owner') {
          console.log('[AUTH] Staff user detected, fetching owner Redis credentials...');
          try {
            // Get current settings which should have owner's Redis credentials
            const currentSettings = get().settings;
            if (currentSettings.storageType === 'redis' && currentSettings.redisUrl && currentSettings.redisToken) {
              ownerRedisUrl = currentSettings.redisUrl;
              ownerRedisToken = currentSettings.redisToken;
              console.log('[AUTH] ✅ Owner Redis credentials found in settings');
            } else {
              console.warn('[AUTH] Owner Redis credentials not found in settings');
            }
          } catch (err) {
            console.warn('[AUTH] Failed to fetch owner Redis credentials:', err);
          }
        }

        // Prepare user object with Redis credentials
        const userWithRedis = {
          ...localUser,
          ownerRedisUrl,
          ownerRedisToken,
        };

        set({ currentUser: userWithRedis });
        console.log('[AUTH] ✅ Login successful for user:', localUser.email);
        return userWithRedis;
      } catch (error) {
        console.error('[AUTH] ❌ Login error:', error);
        throw error instanceof Error ? error : new Error('Login gagal. Silakan coba lagi.');
      }
    },

    // ====================================================================
    // USERS
    // ====================================================================

    loadUsers: async () => {
      const storage = get().storage;
      if (!storage) {
        console.warn('[USERS] Storage not initialized, initializing...');
        await get().initialize();
        const newStorage = get().storage;
        if (!newStorage) {
          throw new Error('Failed to initialize storage');
        }
        const users = await newStorage.getUsers();
        set({ users });
        return;
      }
      const users = await storage.getUsers();
      set({ users });
    },

    createUser: async (user) => {
      const storage = get().storage;
      if (!storage) throw new Error('Storage not initialized');

      if (!user.email || !user.email.trim()) {
        throw new Error('Email wajib diisi');
      }

      const emailLower = user.email.toLowerCase().trim();
      await get().loadUsers();
      const existingUsers = get().users;

      const emailExists = existingUsers.some(
        u => u.email.toLowerCase() === emailLower
      );

      if (emailExists) {
        throw new Error('Email sudah digunakan. Silakan gunakan email lain.');
      }

      const normalizedUser = {
        ...user,
        email: emailLower,
      };

      const newUser = await storage.createUser(normalizedUser);
      await get().loadUsers();
      return newUser;
    },

    updateUser: async (id, user) => {
      const storage = get().storage;
      if (!storage) throw new Error('Storage not initialized');
      const updatedUser = await storage.updateUser(id, user);
      await get().loadUsers();
      return updatedUser;
    },

    deleteUser: async (id) => {
      const storage = get().storage;
      if (!storage) throw new Error('Storage not initialized');
      await storage.deleteUser(id);
      await get().loadUsers();
    },

    // ====================================================================
    // PRODUCTS
    // ====================================================================

    loadProducts: async () => {
      const storage = get().storage;
      const currentBranch = get().currentBranch;
      if (!storage) throw new Error('[STORAGE] Storage not initialized');
      if (!currentBranch) throw new Error('[STORAGE] Pilih cabang terlebih dahulu');
      console.log('[STORAGE] Loading products for branch:', currentBranch);
      
      // Get all products first
      const allProducts = await storage.getProducts();
      console.log('[STORAGE] Total products in storage:', allProducts.length);
      
      // Check if any products are missing branchId
      const productsWithoutBranch = allProducts.filter(p => !p.branchId);
      if (productsWithoutBranch.length > 0) {
        console.log('[STORAGE] Found', productsWithoutBranch.length, 'products without branchId, migrating...');
        // Migrate products without branchId to current branch
        for (const product of productsWithoutBranch) {
          try {
            await storage.updateProduct(product.id, { branchId: currentBranch });
            console.log('[STORAGE] Migrated product:', product.id, 'to branch:', currentBranch);
          } catch (err) {
            console.error('[STORAGE] Failed to migrate product:', product.id, err);
          }
        }
      }
      
      // Now load products for current branch
      const products = await storage.getProducts(currentBranch);
      console.log('[STORAGE] Loaded', products.length, 'products for branch', currentBranch);
      set({ products });
    },

    createProduct: async (product) => {
      const storage = get().storage;
      const currentBranch = get().currentBranch;
      if (!storage) throw new Error('[STORAGE] Storage not initialized');
      if (!currentBranch) throw new Error('[STORAGE] Pilih cabang terlebih dahulu');
      const productWithBranch = { ...product, branchId: currentBranch };
      const newProduct = await storage.createProduct(productWithBranch);
      await get().loadProducts();
      return newProduct;
    },

    updateProduct: async (id, product) => {
      const storage = get().storage;
      if (!storage) throw new Error('[STORAGE] Storage not initialized');
      const updatedProduct = await storage.updateProduct(id, product);
      await get().loadProducts();
      return updatedProduct;
    },

    deleteProduct: async (id) => {
      const storage = get().storage;
      if (!storage) throw new Error('[STORAGE] Storage not initialized');
      await storage.deleteProduct(id);
      await get().loadProducts();
    },

    // ====================================================================
    // CATEGORIES
    // ====================================================================

    loadCategories: async () => {
      const storage = get().storage;
      const currentBranch = get().currentBranch;
      if (!storage) throw new Error('[STORAGE] Storage not initialized');
      if (!currentBranch) throw new Error('[STORAGE] Pilih cabang terlebih dahulu');
      
      // Get all categories first
      const allCategories = await storage.getCategories();
      
      // Check if any categories are missing branchId
      const categoriesWithoutBranch = allCategories.filter(c => !c.branchId);
      if (categoriesWithoutBranch.length > 0) {
        console.log('[STORAGE] Found', categoriesWithoutBranch.length, 'categories without branchId, migrating...');
        // Migrate categories without branchId to current branch
        for (const category of categoriesWithoutBranch) {
          try {
            await storage.updateCategory(category.id, { branchId: currentBranch });
          } catch (err) {
            console.error('[STORAGE] Failed to migrate category:', category.id, err);
          }
        }
      }
      
      const categories = await storage.getCategories(currentBranch);
      set({ categories });
    },

    createCategory: async (category) => {
      const storage = get().storage;
      const currentBranch = get().currentBranch;
      if (!storage) throw new Error('[STORAGE] Storage not initialized');
      if (!currentBranch) throw new Error('[STORAGE] Pilih cabang terlebih dahulu');
      const categoryWithBranch = { ...category, branchId: currentBranch };
      const newCategory = await storage.createCategory(categoryWithBranch);
      await get().loadCategories();
      return newCategory;
    },

    updateCategory: async (id, category) => {
      const storage = get().storage;
      if (!storage) throw new Error('[STORAGE] Storage not initialized');
      const updatedCategory = await storage.updateCategory(id, category);
      await get().loadCategories();
      return updatedCategory;
    },

    deleteCategory: async (id) => {
      const storage = get().storage;
      if (!storage) throw new Error('[STORAGE] Storage not initialized');
      await storage.deleteCategory(id);
      await get().loadCategories();
    },

    // ====================================================================
    // ORDERS
    // ====================================================================

    loadOrders: async () => {
      const storage = get().storage;
      const currentBranch = get().currentBranch;
      if (!storage) throw new Error('[STORAGE] Storage not initialized');
      if (!currentBranch) throw new Error('[STORAGE] Pilih cabang terlebih dahulu');
      const orders = await storage.getOrders(currentBranch);
      set({ orders });
    },

    createOrder: async (order) => {
      const storage = get().storage;
      const currentBranch = get().currentBranch;
      if (!storage) throw new Error('[STORAGE] Storage not initialized');
      if (!currentBranch) throw new Error('[STORAGE] Pilih cabang terlebih dahulu');
      const orderWithBranch = { ...order, branchId: currentBranch };
      const newOrder = await storage.createOrder(orderWithBranch);
      await get().loadOrders();
      return newOrder;
    },

    updateOrder: async (id, order) => {
      const storage = get().storage;
      if (!storage) throw new Error('[STORAGE] Storage not initialized');
      const updatedOrder = await storage.updateOrder(id, order);
      await get().loadOrders();
      return updatedOrder;
    },

    deleteOrder: async (id) => {
      const storage = get().storage;
      if (!storage) throw new Error('Storage not initialized');
      await storage.deleteOrder(id);
      await get().loadOrders();
    },

    // ====================================================================
    // TABLES
    // ====================================================================

    loadTables: async () => {
      const storage = get().storage;
      const currentBranch = get().currentBranch;
      if (!storage) throw new Error('[STORAGE] Storage not initialized');
      if (!currentBranch) throw new Error('[STORAGE] Pilih cabang terlebih dahulu');
      console.log('[STORAGE] Loading tables for branch:', currentBranch);
      
      // Get all tables first
      const allTables = await storage.getTables();
      console.log('[STORAGE] Total tables in storage:', allTables.length);
      
      // Check if any tables are missing branchId
      const tablesWithoutBranch = allTables.filter(t => !t.branchId);
      if (tablesWithoutBranch.length > 0) {
        console.log('[STORAGE] Found', tablesWithoutBranch.length, 'tables without branchId, migrating...');
        // Migrate tables without branchId to current branch
        for (const table of tablesWithoutBranch) {
          try {
            await storage.updateTable(table.id, { branchId: currentBranch });
            console.log('[STORAGE] Migrated table:', table.id, 'to branch:', currentBranch);
          } catch (err) {
            console.error('[STORAGE] Failed to migrate table:', table.id, err);
          }
        }
      }
      
      // Now load tables for current branch
      const tables = await storage.getTables(currentBranch);
      console.log('[STORAGE] Loaded', tables.length, 'tables for branch', currentBranch);
      set({ tables });
    },

    createTable: async (table) => {
      const storage = get().storage;
      const currentBranch = get().currentBranch;
      if (!storage) throw new Error('[STORAGE] Storage not initialized');
      if (!currentBranch) throw new Error('[STORAGE] Pilih cabang terlebih dahulu');
      const tableWithBranch = { ...table, branchId: currentBranch };
      const newTable = await storage.createTable(tableWithBranch);
      await get().loadTables();
      return newTable;
    },

    updateTable: async (id, table) => {
      const storage = get().storage;
      if (!storage) throw new Error('[STORAGE] Storage not initialized');
      const updatedTable = await storage.updateTable(id, table);
      await get().loadTables();
      return updatedTable;
    },

    deleteTable: async (id) => {
      const storage = get().storage;
      if (!storage) throw new Error('[STORAGE] Storage not initialized');
      await storage.deleteTable(id);
      await get().loadTables();
    },

    // ====================================================================
    // STOCK MOVEMENTS
    // ====================================================================

    loadStockMovements: async () => {
      const storage = get().storage;
      const currentBranch = get().currentBranch;
      if (!storage) throw new Error('[STORAGE] Storage not initialized');
      if (!currentBranch) throw new Error('[STORAGE] Pilih cabang terlebih dahulu');
      console.log('[STORAGE] Loading stock movements for branch:', currentBranch);
      
      // Get all stock movements first
      const allMovements = await storage.getStockMovements();
      console.log('[STORAGE] Total stock movements in storage:', allMovements.length);
      
      // Check if any movements are missing branchId
      const movementsWithoutBranch = allMovements.filter(m => !m.branchId);
      if (movementsWithoutBranch.length > 0) {
        console.log('[STORAGE] Found', movementsWithoutBranch.length, 'stock movements without branchId, migrating...');
        // Migrate movements without branchId to current branch
        for (const movement of movementsWithoutBranch) {
          try {
            await storage.updateStockMovement(movement.id, { branchId: currentBranch });
            console.log('[STORAGE] Migrated stock movement:', movement.id, 'to branch:', currentBranch);
          } catch (err) {
            console.error('[STORAGE] Failed to migrate stock movement:', movement.id, err);
          }
        }
      }
      
      // Now load stock movements for current branch
      const movements = await storage.getStockMovements(currentBranch);
      console.log('[STORAGE] Loaded', movements.length, 'stock movements for branch', currentBranch);
      set({ stockMovements: movements });
    },

    createStockMovement: async (movement) => {
      const storage = get().storage;
      const currentBranch = get().currentBranch;
      if (!storage) throw new Error('[STORAGE] Storage not initialized');
      if (!currentBranch) throw new Error('[STORAGE] Pilih cabang terlebih dahulu');
      const movementWithBranch = { ...movement, branchId: currentBranch };
      const newMovement = await storage.createStockMovement(movementWithBranch);
      await get().loadStockMovements();
      return newMovement;
    },

    updateStockMovement: async (id, movement) => {
      const storage = get().storage;
      if (!storage) throw new Error('[STORAGE] Storage not initialized');
      const updatedMovement = await storage.updateStockMovement(id, movement);
      await get().loadStockMovements();
      return updatedMovement;
    },

    deleteStockMovement: async (id) => {
      const storage = get().storage;
      if (!storage) throw new Error('[STORAGE] Storage not initialized');
      await storage.deleteStockMovement(id);
      await get().loadStockMovements();
    },

    // ====================================================================
    // ACTIVITY LOGS
    // ====================================================================

    loadActivityLogs: async () => {
      const storage = get().storage;
      const currentBranch = get().currentBranch;
      if (!storage) throw new Error('[STORAGE] Storage not initialized');
      if (!currentBranch) throw new Error('[STORAGE] Pilih cabang terlebih dahulu');
      console.log('[STORAGE] Loading activity logs for branch:', currentBranch);
      
      // Get all activity logs first
      const allLogs = await storage.getActivityLogs();
      console.log('[STORAGE] Total activity logs in storage:', allLogs.length);
      
      // Check if any logs are missing branchId
      const logsWithoutBranch = allLogs.filter(l => !l.branchId);
      if (logsWithoutBranch.length > 0) {
        console.log('[STORAGE] Found', logsWithoutBranch.length, 'activity logs without branchId, migrating...');
        // Migrate logs without branchId to current branch
        for (const log of logsWithoutBranch) {
          try {
            await storage.updateActivityLog(log.id, { branchId: currentBranch });
            console.log('[STORAGE] Migrated activity log:', log.id, 'to branch:', currentBranch);
          } catch (err) {
            console.error('[STORAGE] Failed to migrate activity log:', log.id, err);
          }
        }
      }
      
      // Now load activity logs for current branch
      const logs = await storage.getActivityLogs(currentBranch);
      console.log('[STORAGE] Loaded', logs.length, 'activity logs for branch', currentBranch);
      set({ activityLogs: logs });
    },

    createActivityLog: async (log) => {
      const storage = get().storage;
      const currentBranch = get().currentBranch;
      if (!storage) throw new Error('[STORAGE] Storage not initialized');
      if (!currentBranch) throw new Error('[STORAGE] Pilih cabang terlebih dahulu');
      const logWithBranch = { ...log, branchId: currentBranch };
      const newLog = await storage.createActivityLog(logWithBranch);
      await get().loadActivityLogs();
      return newLog;
    },

    // ====================================================================
    // CART
    // ====================================================================

    addToCart: (product, quantity = 1) => {
      const cart = get().cart;
      const existingItem = cart.find(item => item.productId === product.id);

      if (existingItem) {
        existingItem.quantity += quantity;
      } else {
        cart.push({
          productId: product.id,
          productName: product.name,
          quantity,
          price: product.price,
        });
      }

      set({ cart: [...cart] });
    },

    removeFromCart: (productId) => {
      const cart = get().cart.filter(item => item.productId !== productId);
      set({ cart });
    },

    updateCartQuantity: (productId, quantity) => {
      const cart = get().cart;
      const item = cart.find(item => item.productId === productId);
      if (item) {
        item.quantity = quantity;
        set({ cart: [...cart] });
      }
    },

    clearCart: () => {
      set({ cart: [] });
    },

    // ====================================================================
    // SETTINGS
    // ====================================================================

    loadSettings: async () => {
      const storage = get().storage;
      if (!storage) throw new Error('Storage not initialized');
      const settings = applyLocalReceiptLogo(await storage.getSettings());
      set({ settings });
      syncLicenseStateFromSettings(settings);
    },

    updateSettings: async (settings) => {
      const storage = get().storage;
      if (!storage) throw new Error('Storage not initialized');
      const updatedSettings = applyLocalReceiptLogo(
        await storage.updateSettings(sanitizeSettingsPayload(settings, get().storageType))
      );
      set({ settings: updatedSettings });
      syncLicenseStateFromSettings(updatedSettings);
    },

    // ====================================================================
    // BRANCH MANAGEMENT
    // ====================================================================

    setCurrentBranch: (branchId) => {
      set({ currentBranch: branchId });
      // Persist to localStorage
      if (typeof window !== 'undefined' && window.localStorage) {
        localStorage.setItem('catatan-harianku-current-branch', branchId);
      }
      // Reload all data for new branch
      get().loadProducts().catch(err => console.error('[STORAGE] Error loading products:', err));
      get().loadOrders().catch(err => console.error('[STORAGE] Error loading orders:', err));
      get().loadCategories().catch(err => console.error('[STORAGE] Error loading categories:', err));
      get().loadTables().catch(err => console.error('[STORAGE] Error loading tables:', err));
      get().loadStockMovements().catch(err => console.error('[STORAGE] Error loading stock movements:', err));
      get().loadActivityLogs().catch(err => console.error('[STORAGE] Error loading activity logs:', err));
    },

    loadBranches: async () => {
      const storage = get().storage;
      if (!storage) throw new Error('Storage not initialized');
      // Placeholder - branches would be loaded from storage
      set({ branches: [] });
    },

    getUserBranches: async (userId) => {
      const storage = get().storage;
      if (!storage) throw new Error('Storage not initialized');
      
      // Get branches for this user
      const branches = await storage.getUserBranches(userId);
      
      // Fix branches with empty ownerId (migration)
      const fixedBranches = branches.map(b => {
        if (!b.ownerId && b.managers && b.managers.length > 0) {
          // If ownerId is empty but managers exist, use first manager as owner
          return { ...b, ownerId: b.managers[0] };
        }
        return b;
      });
      
      // If any branches were fixed, update them
      if (fixedBranches.some((b, i) => b.ownerId !== branches[i].ownerId)) {
        console.log('[STORE] Fixing branches with empty ownerId...');
        for (let i = 0; i < fixedBranches.length; i++) {
          if (fixedBranches[i].ownerId !== branches[i].ownerId) {
            try {
              await storage.updateBranch(fixedBranches[i].id, { ownerId: fixedBranches[i].ownerId });
            } catch (err) {
              console.error('[STORE] Failed to fix branch:', err);
            }
          }
        }
      }
      
      return fixedBranches;
    },

    createBranch: async (branch) => {
      const storage = get().storage;
      if (!storage) throw new Error('Storage not initialized');
      
      // Create branch in storage - use provided ownerId or current user
      const finalOwnerId = branch.ownerId || get().currentUser?.id || '';
      console.log('[STORE] Creating branch with ownerId:', finalOwnerId, 'provided:', branch.ownerId);
      
      const newBranch = await storage.createBranch({
        ...branch,
        ownerId: finalOwnerId,
      });
      
      console.log('[STORE] Branch created:', newBranch.id, 'ownerId:', newBranch.ownerId);
      return newBranch;
    },

    updateBranch: async (id, branch) => {
      const storage = get().storage;
      if (!storage) throw new Error('Storage not initialized');
      
      // Update branch in storage
      const updated = await storage.updateBranch(id, branch);
      return updated;
    },

    deleteBranch: async (id) => {
      const storage = get().storage;
      if (!storage) throw new Error('Storage not initialized');
      
      // Delete branch from storage
      await storage.deleteBranch(id);
    },

    // ====================================================================
    // EVENT SUBSCRIPTION
    // ====================================================================

    subscribeToDelta: (entity, callback) => {
      const listeners = get().syncListeners;
      if (!listeners.has(entity)) {
        listeners.set(entity, new Set());
      }
      listeners.get(entity)!.add(callback);

      return () => {
        listeners.get(entity)?.delete(callback);
      };
    },

    unsubscribeFromDelta: (entity, callback) => {
      get().syncListeners.get(entity)?.delete(callback);
    },

    getSyncEvents: (since) => {
      return get().syncQueue.filter(event => new Date(event.timestamp).getTime() >= since);
    },

    // ====================================================================
    // LICENSE
    // ====================================================================

    ensureLicense: async () => {
      // Placeholder
    },

    refreshLicenseStatus: async () => {
      // Placeholder
    },

    activateLicenseCode: async () => {
      // Placeholder
    },

    initializeBatchSync: async () => {
      // Placeholder
    },

    scheduleBatchSync: () => {
      // Placeholder
    },
  };
});
