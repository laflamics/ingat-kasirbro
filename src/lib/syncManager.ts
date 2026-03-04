/**
 * SyncManager - Event-Driven Synchronization
 * 
 * Manages real-time synchronization across multiple devices
 * using event emission and subscription patterns.
 * 
 * Architecture:
 * - Local event broadcasting for same-device updates
 * - Event cleanup (keeps last 1 hour of events)
 * - Non-blocking emission
 * - Scalable listener management
 */

import type { SyncEvent } from '@/types';

export interface SyncChangeCallback {
  (event: SyncEvent): void | Promise<void>;
}

export interface SyncManagerOptions {
  maxEventAge?: number; // ms, default: 3600000 (1 hour)
  cleanupInterval?: number; // ms, default: 300000 (5 minutes)
  enableAutoCleanup?: boolean; // default: true
}

export class SyncManager {
  private listeners: Map<string, Set<SyncChangeCallback>> = new Map();
  private eventHistory: SyncEvent[] = [];
  private maxEventAge: number;
  private cleanupInterval: number;
  private cleanupTimer: NodeJS.Timeout | null = null;

  constructor(options: SyncManagerOptions = {}) {
    this.maxEventAge = options.maxEventAge ?? 3600000; // 1 hour
    this.cleanupInterval = options.cleanupInterval ?? 300000; // 5 minutes
    
    if (options.enableAutoCleanup !== false) {
      this.startAutoCleanup();
    }
  }

  /**
   * Subscribe to sync events for a specific entity type
   * @param entity - Entity type (e.g., 'products', 'orders', 'users')
   * @param callback - Function to call when event occurs
   * @returns Unsubscribe function
   */
  subscribe(entity: string, callback: SyncChangeCallback): () => void {
    if (!this.listeners.has(entity)) {
      this.listeners.set(entity, new Set());
    }
    
    const callbacks = this.listeners.get(entity)!;
    callbacks.add(callback);

    // Return unsubscribe function
    return () => {
      callbacks.delete(callback);
      
      // Clean up empty sets
      if (callbacks.size === 0) {
        this.listeners.delete(entity);
      }
    };
  }

  /**
   * Unsubscribe from sync events
   * @param entity - Entity type
   * @param callback - Callback function to remove
   */
  unsubscribe(entity: string, callback: SyncChangeCallback): void {
    const callbacks = this.listeners.get(entity);
    if (callbacks) {
      callbacks.delete(callback);
      
      if (callbacks.size === 0) {
        this.listeners.delete(entity);
      }
    }
  }

  /**
   * Emit a change event to all listeners
   * Non-blocking - runs async handlers concurrently
   * @param event - Sync event to emit
   */
  async emitChange(event: SyncEvent): Promise<void> {
    // Add to history for recovery/debugging
    this.addToHistory(event);

    // Get listeners for this entity type
    const callbacks = this.listeners.get(event.entity);
    if (!callbacks || callbacks.size === 0) {
      return;
    }

    // Execute all callbacks concurrently (non-blocking)
    const promises: Promise<void>[] = [];
    
    for (const callback of callbacks) {
      try {
        const result = callback(event);
        if (result instanceof Promise) {
          promises.push(result.catch((err) => {
            console.error(`[SyncManager] Error in listener for ${event.entity}:`, err);
          }));
        }
      } catch (err) {
        console.error(`[SyncManager] Error in listener for ${event.entity}:`, err);
      }
    }

    // Wait for all async handlers
    if (promises.length > 0) {
      await Promise.all(promises);
    }
  }

  /**
   * Get sync events since a given timestamp
   * @param since - Timestamp in milliseconds
   * @param entity - Optional: filter by entity type
   * @returns Array of events since timestamp
   */
  getSyncEvents(since: number, entity?: string): SyncEvent[] {
    let filtered = this.eventHistory.filter((evt) => evt.timestamp >= since);
    
    if (entity) {
      filtered = filtered.filter((evt) => evt.entity === entity);
    }
    
    return filtered;
  }

  /**
   * Get all events for a specific branch since timestamp
   * @param branchId - Branch ID
   * @param since - Timestamp in milliseconds
   * @returns Array of events
   */
  getBranchEvents(branchId: string, since: number): SyncEvent[] {
    return this.eventHistory.filter(
      (evt) => evt.branchId === branchId && evt.timestamp >= since
    );
  }

  /**
   * Clear all event history
   */
  clearHistory(): void {
    this.eventHistory = [];
  }

  /**
   * Get listener count for statistics
   * @returns Object with entity -> listener count mapping
   */
  getListenerStats(): Record<string, number> {
    const stats: Record<string, number> = {};
    
    for (const [entity, callbacks] of this.listeners) {
      stats[entity] = callbacks.size;
    }
    
    return stats;
  }

  /**
   * Get event history statistics
   */
  getHistoryStats(): {
    totalEvents: number;
    oldestEventAge: number;
    newestEventAge: number;
  } {
    const now = Date.now();
    
    return {
      totalEvents: this.eventHistory.length,
      oldestEventAge: this.eventHistory.length > 0 ? now - this.eventHistory[0].timestamp : 0,
      newestEventAge: this.eventHistory.length > 0 ? now - this.eventHistory[this.eventHistory.length - 1].timestamp : 0,
    };
  }

  /**
   * Destroy the manager and cleanup resources
   */
  destroy(): void {
    this.stopAutoCleanup();
    this.listeners.clear();
    this.eventHistory = [];
  }

  // ============ PRIVATE METHODS ============

  /**
   * Add event to history with timestamp
   */
  private addToHistory(event: SyncEvent): void {
    this.eventHistory.push({
      ...event,
      timestamp: event.timestamp || Date.now(),
    });
  }

  /**
   * Start automatic cleanup of old events
   */
  private startAutoCleanup(): void {
    this.cleanupTimer = setInterval(() => {
      this.cleanup();
    }, this.cleanupInterval);

    // Don't keep Node.js running just for this timer
    if (this.cleanupTimer.unref) {
      this.cleanupTimer.unref();
    }
  }

  /**
   * Stop automatic cleanup
   */
  private stopAutoCleanup(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = null;
    }
  }

  /**
   * Clean up events older than maxEventAge
   */
  private cleanup(): void {
    const now = Date.now();
    const cutoff = now - this.maxEventAge;

    const beforeCount = this.eventHistory.length;
    this.eventHistory = this.eventHistory.filter((evt) => evt.timestamp >= cutoff);
    const afterCount = this.eventHistory.length;

    if (beforeCount !== afterCount) {
      console.debug(`[SyncManager] Cleaned up ${beforeCount - afterCount} old events`);
    }
  }
}

/**
 * Global SyncManager instance (singleton)
 */
let globalSyncManager: SyncManager | null = null;

export function initializeSyncManager(options?: SyncManagerOptions): SyncManager {
  if (!globalSyncManager) {
    globalSyncManager = new SyncManager(options);
  }
  return globalSyncManager;
}

export function getSyncManager(): SyncManager {
  if (!globalSyncManager) {
    globalSyncManager = new SyncManager();
  }
  return globalSyncManager;
}

export function destroySyncManager(): void {
  if (globalSyncManager) {
    globalSyncManager.destroy();
    globalSyncManager = null;
  }
}
