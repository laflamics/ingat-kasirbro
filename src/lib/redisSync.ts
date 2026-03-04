/**
 * Redis Sync Functions
 * 
 * Handles saving, updating, and deleting data in Redis
 * while automatically emitting sync events for other devices.
 * 
 * Pattern:
 * 1. POST/PUT/DELETE to Redis
 * 2. Emit SyncEvent
 * 3. Local listeners get notified
 * 4. Other devices fetch via event listener
 */

import type { SyncEvent } from '@/types';
import { getSyncManager } from './syncManager';

/**
 * Save data to Redis and emit sync event
 * @param redis - Redis storage instance
 * @param key - Redis key (e.g., 'products:branch-1:prod-123')
 * @param data - Data to save
 * @param branchId - Branch ID
 * @param entityType - Entity type (e.g., 'product', 'order')
 * @param userId - User making the change
 */
export async function saveToRedis(
  redis: any, // IStorage interface
  key: string,
  data: any,
  branchId: string,
  entityType: 'product' | 'order' | 'inventory' | 'user' | 'category' | 'table',
  userId: string
): Promise<SyncEvent> {
  try {
    // 1. Save to Redis
    await redis.setValue(key, JSON.stringify(data));

    // 2. Create and emit sync event
    const syncEvent: SyncEvent = {
      id: `sync-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      type: 'create',
      entity: entityType,
      branchId,
      entityId: data.id,
      timestamp: Date.now(),
      userId,
      data,
    };

    // 3. Emit to local listeners
    const syncManager = getSyncManager();
    await syncManager.emitChange(syncEvent);

    return syncEvent;
  } catch (error) {
    console.error('[redisSync] saveToRedis error:', error);
    throw error;
  }
}

/**
 * Update data in Redis and emit sync event
 * @param redis - Redis storage instance
 * @param key - Redis key
 * @param data - Updated data
 * @param branchId - Branch ID
 * @param entityType - Entity type
 * @param userId - User making the change
 */
export async function updateInRedis(
  redis: any,
  key: string,
  data: any,
  branchId: string,
  entityType: 'product' | 'order' | 'inventory' | 'user' | 'category' | 'table',
  userId: string
): Promise<SyncEvent> {
  try {
    // 1. Update in Redis
    await redis.setValue(key, JSON.stringify(data));

    // 2. Create and emit sync event
    const syncEvent: SyncEvent = {
      id: `sync-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      type: 'update',
      entity: entityType,
      branchId,
      entityId: data.id,
      timestamp: Date.now(),
      userId,
      data,
    };

    // 3. Emit to local listeners
    const syncManager = getSyncManager();
    await syncManager.emitChange(syncEvent);

    return syncEvent;
  } catch (error) {
    console.error('[redisSync] updateInRedis error:', error);
    throw error;
  }
}

/**
 * Delete data from Redis and emit sync event
 * @param redis - Redis storage instance
 * @param key - Redis key
 * @param branchId - Branch ID
 * @param entityType - Entity type
 * @param entityId - ID of entity being deleted
 * @param userId - User making the change
 */
export async function deleteFromRedis(
  redis: any,
  key: string,
  branchId: string,
  entityType: 'product' | 'order' | 'inventory' | 'user' | 'category' | 'table',
  entityId: string,
  userId: string
): Promise<SyncEvent> {
  try {
    // 1. Delete from Redis
    await redis.deleteKey(key);

    // 2. Create and emit sync event
    const syncEvent: SyncEvent = {
      id: `sync-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      type: 'delete',
      entity: entityType,
      branchId,
      entityId,
      timestamp: Date.now(),
      userId,
    };

    // 3. Emit to local listeners
    const syncManager = getSyncManager();
    await syncManager.emitChange(syncEvent);

    return syncEvent;
  } catch (error) {
    console.error('[redisSync] deleteFromRedis error:', error);
    throw error;
  }
}

/**
 * Fetch and update from Redis
 * Used when a device receives a sync event and needs to pull the latest data
 * @param redis - Redis storage instance
 * @param key - Redis key
 * @returns Parsed data from Redis, or null if not found
 */
export async function updateFromRedis(
  redis: any,
  key: string
): Promise<any | null> {
  try {
    const raw = await redis.getValue(key);
    
    if (!raw) {
      return null;
    }

    // Parse if it's JSON string
    if (typeof raw === 'string') {
      return JSON.parse(raw);
    }

    return raw;
  } catch (error) {
    console.error('[redisSync] updateFromRedis error:', error);
    throw error;
  }
}

/**
 * Batch save multiple items to Redis
 * Used for bulk operations with single sync event
 * @param redis - Redis storage instance
 * @param items - Array of { key, data }
 * @param branchId - Branch ID
 * @param entityType - Entity type
 * @param userId - User making the change
 */
export async function saveBatchToRedis(
  redis: any,
  items: Array<{ key: string; data: any }>,
  branchId: string,
  entityType: 'product' | 'order' | 'inventory' | 'user' | 'category' | 'table',
  userId: string
): Promise<SyncEvent[]> {
  try {
    const syncEvents: SyncEvent[] = [];
    const syncManager = getSyncManager();

    // Save all items
    for (const { key, data } of items) {
      await redis.setValue(key, JSON.stringify(data));

      // Create sync event for each item
      const syncEvent: SyncEvent = {
        id: `sync-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        type: 'create',
        entity: entityType,
        branchId,
        entityId: data.id,
        timestamp: Date.now(),
        userId,
        data,
      };

      syncEvents.push(syncEvent);
      
      // Emit immediately for each
      await syncManager.emitChange(syncEvent);
    }

    return syncEvents;
  } catch (error) {
    console.error('[redisSync] saveBatchToRedis error:', error);
    throw error;
  }
}

/**
 * Get all items of a type for a branch from Redis
 * Used for initial load or full refresh
 * @param redis - Redis storage instance
 * @param pattern - Key pattern (e.g., 'products:branch-1:*')
 * @returns Array of parsed items
 */
export async function getAllFromRedis(
  redis: any,
  pattern: string
): Promise<any[]> {
  try {
    const keys = await redis.getKeys(pattern);
    const items: any[] = [];

    for (const key of keys) {
      const raw = await redis.getValue(key);
      
      if (raw) {
        const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
        items.push(parsed);
      }
    }

    return items;
  } catch (error) {
    console.error('[redisSync] getAllFromRedis error:', error);
    throw error;
  }
}

/**
 * Subscribe to changes for an entity type
 * Local wrapper around SyncManager subscription
 * @param entityType - Entity type to listen for
 * @param callback - Function to call on change
 * @returns Unsubscribe function
 */
export function subscribeToChanges(
  entityType: string,
  callback: (event: SyncEvent) => void | Promise<void>
): () => void {
  const syncManager = getSyncManager();
  return syncManager.subscribe(entityType, callback);
}

/**
 * Get recent sync events for recovery/debugging
 * @param entityType - Entity type
 * @param sinceMinutesAgo - How many minutes back to look
 * @returns Array of sync events
 */
export function getRecentSyncEvents(
  entityType: string,
  sinceMinutesAgo: number = 60
): SyncEvent[] {
  const syncManager = getSyncManager();
  const since = Date.now() - sinceMinutesAgo * 60 * 1000;
  return syncManager.getSyncEvents(since, entityType);
}
