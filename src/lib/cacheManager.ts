/**
 * CacheManager - Smart cache with Redis fallback
 * Implements intelligent get/set with automatic sync event emission
 */

import { RedisCache, CACHE_TTL, getGlobalCache } from './redisCache';
import type { IStorage } from '@/storage/base';
import { SyncManager } from './syncManager';
import type { Product, Order, Category, Table } from '@/types';

export type EntityType = 'product' | 'order' | 'category' | 'user' | 'inventory' | 'table' | 'branch';

export interface CacheEntry {
  type: EntityType;
  branchId?: string;
  id?: string;
  data: any;
  timestamp: number;
}

/**
 * CacheManager orchestrates caching strategy:
 * 1. Try local cache first (fast)
 * 2. If miss, fetch from Redis
 * 3. Update local cache with TTL
 * 4. Emit sync events on updates
 */
export class CacheManager {
  private cache: RedisCache;
  private storage: IStorage;
  private syncManager: SyncManager;

  constructor(storage: IStorage, syncManager: SyncManager) {
    this.cache = getGlobalCache();
    this.storage = storage;
    this.syncManager = syncManager;
  }

  /**
   * Get products
   */
  async getProducts(): Promise<Product[]> {
    const cacheKey = `products:all`;
    const cached = this.cache.get(cacheKey) as Product[] | undefined;

    if (cached) {
      console.log(`[CacheManager] Cache HIT: products`);
      return cached;
    }

    console.log(`[CacheManager] Cache MISS: products - fetching from storage`);
    try {
      const products = await this.storage.getProducts();
      this.cache.set(cacheKey, products || [], CACHE_TTL.PRODUCTS);
      return products || [];
    } catch (error) {
      console.error(`[CacheManager] Error fetching products:`, error);
      return [];
    }
  }

  /**
   * Save product and emit sync event
   */
  async saveProduct(product: Product): Promise<void> {
    try {
      // Save to storage
      await this.storage.updateProduct(product.id, product);

      // Invalidate products cache
      this.cache.invalidate(`products:all`);

      // Emit sync event
      await this.syncManager.emitChange({
        id: this.generateSyncEventId(),
        type: 'update',
        entity: 'product',
        branchId: product.branchId || 'default',
        entityId: product.id,
        timestamp: Date.now(),
        userId: await this.getCurrentUserId(),
        data: product,
      });

      console.log(`[CacheManager] Product saved and sync event emitted: ${product.id}`);
    } catch (error) {
      console.error(`[CacheManager] Error saving product:`, error);
      throw error;
    }
  }

  /**
   * Delete product and emit sync event
   */
  async deleteProduct(productId: string): Promise<void> {
    try {
      // Delete from storage
      await this.storage.deleteProduct(productId);

      // Invalidate products cache
      this.cache.invalidate(`products:all`);

      // Emit sync event
      await this.syncManager.emitChange({
        id: this.generateSyncEventId(),
        type: 'delete',
        entity: 'product',
        branchId: 'default',
        entityId: productId,
        timestamp: Date.now(),
        userId: await this.getCurrentUserId(),
      });

      console.log(`[CacheManager] Product deleted and sync event emitted: ${productId}`);
    } catch (error) {
      console.error(`[CacheManager] Error deleting product:`, error);
      throw error;
    }
  }

  /**
   * Get orders
   */
  async getOrders(): Promise<Order[]> {
    const cacheKey = `orders:all`;
    const cached = this.cache.get(cacheKey) as Order[] | undefined;

    if (cached) {
      console.log(`[CacheManager] Cache HIT: orders`);
      return cached;
    }

    console.log(`[CacheManager] Cache MISS: orders - fetching from storage`);
    try {
      const orders = await this.storage.getOrders();
      this.cache.set(cacheKey, orders || [], CACHE_TTL.ORDERS);
      return orders || [];
    } catch (error) {
      console.error(`[CacheManager] Error fetching orders:`, error);
      return [];
    }
  }

  /**
   * Create order and emit sync event
   */
  async createOrder(order: Order): Promise<Order> {
    try {
      // Save to storage
      const savedOrder = await this.storage.createOrder(order);

      // Invalidate orders cache
      this.cache.invalidate(`orders:all`);

      // Emit sync event
      await this.syncManager.emitChange({
        id: this.generateSyncEventId(),
        type: 'create',
        entity: 'order',
        branchId: order.branchId || 'default',
        entityId: savedOrder.id,
        data: savedOrder,
        timestamp: Date.now(),
        userId: await this.getCurrentUserId(),
      });

      console.log(`[CacheManager] Order created and sync event emitted: ${savedOrder.id}`);
      return savedOrder;
    } catch (error) {
      console.error(`[CacheManager] Error creating order:`, error);
      throw error;
    }
  }

  /**
   * Update order and emit sync event
   */
  async updateOrder(order: Order): Promise<void> {
    try {
      // Save to storage
      await this.storage.updateOrder(order.id, order);

      // Invalidate orders cache
      this.cache.invalidate(`orders:all`);

      // Emit sync event
      await this.syncManager.emitChange({
        id: this.generateSyncEventId(),
        type: 'update',
        entity: 'order',
        branchId: order.branchId || 'default',
        entityId: order.id,
        data: order,
        timestamp: Date.now(),
        userId: await this.getCurrentUserId(),
      });

      console.log(`[CacheManager] Order updated and sync event emitted: ${order.id}`);
    } catch (error) {
      console.error(`[CacheManager] Error updating order:`, error);
      throw error;
    }
  }

  /**
   * Get categories
   */
  async getCategories(): Promise<Category[]> {
    const cacheKey = `categories:all`;
    const cached = this.cache.get(cacheKey) as Category[] | undefined;

    if (cached) {
      return cached;
    }

    try {
      const categories = await this.storage.getCategories();
      this.cache.set(cacheKey, categories || [], CACHE_TTL.CATEGORIES);
      return categories || [];
    } catch (error) {
      console.error(`[CacheManager] Error fetching categories:`, error);
      return [];
    }
  }

  /**
   * Get stock movements
   */
  async getStockMovements() {
    const cacheKey = `stock-movements:all`;
    const cached = this.cache.get(cacheKey) as any[] | undefined;

    if (cached) {
      return cached;
    }

    try {
      const movements = await this.storage.getStockMovements();
      this.cache.set(cacheKey, movements || [], CACHE_TTL.INVENTORY);
      return movements || [];
    } catch (error) {
      console.error(`[CacheManager] Error fetching stock movements:`, error);
      return [];
    }
  }

  /**
   * Create stock movement and emit sync event
   */
  async createStockMovement(movement: any): Promise<void> {
    try {
      // Save to storage
      await this.storage.createStockMovement(movement);

      // Invalidate stock movements cache
      this.cache.invalidate(`stock-movements:all`);

      // Emit sync event
      await this.syncManager.emitChange({
        id: this.generateSyncEventId(),
        type: 'update',
        entity: 'inventory',
        branchId: 'default',
        entityId: movement.productId,
        data: movement,
        timestamp: Date.now(),
        userId: await this.getCurrentUserId(),
      });
    } catch (error) {
      console.error(`[CacheManager] Error creating stock movement:`, error);
      throw error;
    }
  }

  /**
   * Get tables
   */
  async getTables(): Promise<Table[]> {
    const cacheKey = `tables:all`;
    const cached = this.cache.get(cacheKey) as Table[] | undefined;

    if (cached) {
      return cached;
    }

    try {
      const tables = await this.storage.getTables();
      this.cache.set(cacheKey, tables || [], CACHE_TTL.TABLES);
      return tables || [];
    } catch (error) {
      console.error(`[CacheManager] Error fetching tables:`, error);
      return [];
    }
  }

  /**
   * Invalidate cache for entity type
   */
  invalidateCache(type: EntityType, branchId?: string): void {
    if (branchId) {
      this.cache.invalidate(`${type}s:${branchId}`);
    } else {
      this.cache.invalidatePattern(`${type}s:.*`);
    }
  }

  /**
   * Clear all caches
   */
  clearAll(): void {
    this.cache.clear();
  }

  /**
   * Get cache statistics
   */
  getCacheStats() {
    return this.cache.getStats();
  }

  /**
   * Helper: Get current user ID for sync events
   */
  private async getCurrentUserId(): Promise<string> {
    try {
      const { useStore } = await import('@/store/useStore');
      const state = useStore.getState();
      return state.currentUser?.id || 'unknown-user';
    } catch {
      return 'unknown-user';
    }
  }

  /**
   * Helper: Generate unique sync event ID
   */
  private generateSyncEventId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }
}

/**
 * Global CacheManager instance
 */
let globalCacheManager: CacheManager | null = null;

export function initializeCacheManager(storage: IStorage, syncManager: SyncManager): CacheManager {
  globalCacheManager = new CacheManager(storage, syncManager);
  return globalCacheManager;
}

export function getCacheManager(): CacheManager {
  if (!globalCacheManager) {
    throw new Error('CacheManager not initialized. Call initializeCacheManager first.');
  }
  return globalCacheManager;
}
