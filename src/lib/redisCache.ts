/**
 * RedisCache - In-memory cache with TTL support
 * Stores frequently accessed data locally to reduce Redis calls
 */

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
  createdAt: number;
}

export interface CacheStats {
  hits: number;
  misses: number;
  entries: number;
  hitRate: number;
}

/**
 * TTL configuration by entity type (in seconds)
 */
export const CACHE_TTL = {
  PRODUCTS: 5 * 60, // 5 minutes
  ORDERS: 3 * 60, // 3 minutes
  INVENTORY: 5 * 60, // 5 minutes
  USERS: 10 * 60, // 10 minutes
  CATEGORIES: 15 * 60, // 15 minutes
  TABLES: 15 * 60, // 15 minutes
  BRANCHES: 30 * 60, // 30 minutes
  SERVER_CONFIG: 60 * 60, // 1 hour
};

export class RedisCache<T = any> {
  private cache: Map<string, CacheEntry<T>> = new Map();
  private maxEntries: number;
  private stats = {
    hits: 0,
    misses: 0,
  };
  private cleanupInterval: NodeJS.Timeout | null = null;

  /**
   * Initialize RedisCache
   * @param maxEntries Maximum number of entries to store (default: 1000)
   */
  constructor(maxEntries: number = 1000) {
    this.maxEntries = maxEntries;
    // Clean up expired entries every 5 minutes
    this.startCleanupTimer();
  }

  /**
   * Start automatic cleanup timer
   */
  private startCleanupTimer(): void {
    this.cleanupInterval = setInterval(() => {
      this.cleanup();
    }, 5 * 60 * 1000); // Every 5 minutes
  }

  /**
   * Stop cleanup timer
   */
  destroy(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
    this.cache.clear();
  }

  /**
   * Get value from cache
   * @param key Cache key
   * @returns Cached value or undefined if expired/not found
   */
  get(key: string): T | undefined {
    const entry = this.cache.get(key);

    if (!entry) {
      this.stats.misses++;
      return undefined;
    }

    // Check if expired
    if (entry.expiresAt < Date.now()) {
      this.cache.delete(key);
      this.stats.misses++;
      return undefined;
    }

    this.stats.hits++;
    return entry.data;
  }

  /**
   * Set value in cache with TTL
   * @param key Cache key
   * @param data Value to cache
   * @param ttl Time to live in seconds (optional)
   */
  set(key: string, data: T, ttl?: number): void {
    // Remove oldest entry if cache is full
    if (this.cache.size >= this.maxEntries && !this.cache.has(key)) {
      const entries = Array.from(this.cache.entries());
      const oldestEntry = entries.reduce((min, current) =>
        current[1].createdAt < min[1].createdAt ? current : min
      );
      this.cache.delete(oldestEntry[0]);
    }

    const ttlMs = ((ttl || 5 * 60) * 1000); // Default 5 minutes
    const entry: CacheEntry<T> = {
      data,
      expiresAt: Date.now() + ttlMs,
      createdAt: Date.now(),
    };

    this.cache.set(key, entry);
  }

  /**
   * Check if key exists and is not expired
   * @param key Cache key
   * @returns true if key exists and not expired
   */
  has(key: string): boolean {
    const entry = this.cache.get(key);
    if (!entry) return false;

    if (entry.expiresAt < Date.now()) {
      this.cache.delete(key);
      return false;
    }

    return true;
  }

  /**
   * Invalidate/delete specific key
   * @param key Cache key
   */
  invalidate(key: string): void {
    this.cache.delete(key);
  }

  /**
   * Invalidate all keys matching a pattern
   * @param pattern Regex or glob pattern to match keys
   */
  invalidatePattern(pattern: string | RegExp): void {
    const regex = pattern instanceof RegExp ? pattern : new RegExp(pattern);
    const keysToDelete = Array.from(this.cache.keys()).filter((key) => regex.test(key));
    keysToDelete.forEach((key) => this.cache.delete(key));
  }

  /**
   * Clear entire cache
   */
  clear(): void {
    this.cache.clear();
    this.stats.hits = 0;
    this.stats.misses = 0;
  }

  /**
   * Get cache statistics
   * @returns Cache stats including hit rate
   */
  getStats(): CacheStats {
    const totalRequests = this.stats.hits + this.stats.misses;
    const hitRate = totalRequests === 0 ? 0 : (this.stats.hits / totalRequests) * 100;

    return {
      hits: this.stats.hits,
      misses: this.stats.misses,
      entries: this.cache.size,
      hitRate: Math.round(hitRate * 100) / 100, // 2 decimal places
    };
  }

  /**
   * Remove expired entries from cache
   */
  private cleanup(): void {
    const now = Date.now();
    const expiredKeys = Array.from(this.cache.entries())
      .filter(([_, entry]) => entry.expiresAt < now)
      .map(([key, _]) => key);

    expiredKeys.forEach((key) => this.cache.delete(key));
  }

  /**
   * Get cache size in bytes (approximate)
   * @returns Approximate size in bytes
   */
  getSize(): number {
    let size = 0;
    this.cache.forEach((entry) => {
      size += JSON.stringify(entry.data).length;
    });
    return size;
  }
}

/**
 * Create a global cache instance for the app
 */
let globalCacheInstance: RedisCache | null = null;

export function initializeGlobalCache(maxEntries?: number): RedisCache {
  if (!globalCacheInstance) {
    globalCacheInstance = new RedisCache(maxEntries);
  }
  return globalCacheInstance;
}

export function getGlobalCache(): RedisCache {
  if (!globalCacheInstance) {
    globalCacheInstance = new RedisCache();
  }
  return globalCacheInstance;
}

export function destroyGlobalCache(): void {
  if (globalCacheInstance) {
    globalCacheInstance.destroy();
    globalCacheInstance = null;
  }
}
