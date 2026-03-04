/**
 * SyncEventProcessor - Handles incoming sync events from other devices
 * Listens to SyncEvents and updates local cache without full refresh
 */

import { getCacheManager } from './cacheManager';
import type { SyncEvent } from '@/types';

export interface SyncEventSubscriber {
  (event: SyncEvent): Promise<void>;
}

/**
 * SyncEventProcessor manages real-time updates across devices
 * When another device changes data, this processor updates the local cache
 * and notifies UI listeners about the change
 */
export class SyncEventProcessor {
  private subscribers: Map<string, Set<SyncEventSubscriber>> = new Map();
  private eventQueue: SyncEvent[] = [];
  private isProcessing = false;
  private maxQueueSize = 100;

  constructor() {
  }

  /**
   * Start listening to sync events
   */
  async start(): Promise<void> {
    console.log('[SyncEventProcessor] Starting event listener...');

    // Listen to sync events from SyncManager
    // This would be implemented based on how events are broadcast
    this.startPolling();
  }

  /**
   * Poll for new sync events (fallback method)
   */
  private startPolling(): void {
    setInterval(async () => {
      try {
        // This would fetch recent events from Redis
        // For now, this is a placeholder
        console.log('[SyncEventProcessor] Polling for events...');
      } catch (error) {
        console.error('[SyncEventProcessor] Error polling events:', error);
      }
    }, 5000); // Poll every 5 seconds
  }

  /**
   * Subscribe to sync events for specific entity
   * @param pattern Entity pattern (e.g., 'products:branch-1')
   * @param callback Function to call when event occurs
   * @returns Unsubscribe function
   */
  subscribe(pattern: string, callback: SyncEventSubscriber): () => void {
    if (!this.subscribers.has(pattern)) {
      this.subscribers.set(pattern, new Set());
    }
    this.subscribers.get(pattern)!.add(callback);

    console.log(`[SyncEventProcessor] Subscribed to: ${pattern}`);

    // Return unsubscribe function
    return () => {
      this.subscribers.get(pattern)?.delete(callback);
      if (this.subscribers.get(pattern)?.size === 0) {
        this.subscribers.delete(pattern);
      }
      console.log(`[SyncEventProcessor] Unsubscribed from: ${pattern}`);
    };
  }

  /**
   * Process incoming sync event
   * @param event Incoming sync event from another device
   */
  async processEvent(event: SyncEvent): Promise<void> {
    // Event processing: could check user, device, or just process all events
    try {
      // We process all events regardless of source
      // In future, could filter based on userId or other criteria
    } catch {
      // Continue if check fails
    }

    console.log(`[SyncEventProcessor] Processing event:`, event);

    // Add to queue
    if (this.eventQueue.length < this.maxQueueSize) {
      this.eventQueue.push(event);
    }

    // Process queue if not already processing
    if (!this.isProcessing) {
      await this.processQueue();
    }
  }

  /**
   * Process event queue sequentially
   */
  private async processQueue(): Promise<void> {
    if (this.isProcessing) return;
    this.isProcessing = true;

    try {
      while (this.eventQueue.length > 0) {
        const event = this.eventQueue.shift()!;
        await this.handleEvent(event);
      }
    } finally {
      this.isProcessing = false;
    }
  }

  /**
   * Handle a single sync event
   */
  private async handleEvent(event: SyncEvent): Promise<void> {
    try {
      const cacheManager = getCacheManager();

      // Update cache based on event type
      switch (event.type) {
        case 'update':
          console.log(
            `[SyncEventProcessor] Handling UPDATE: ${event.entity}/${event.entityId}`
          );
          cacheManager.invalidateCache(event.entity as any, event.branchId);
          break;

        case 'delete':
          console.log(
            `[SyncEventProcessor] Handling DELETE: ${event.entity}/${event.entityId}`
          );
          cacheManager.invalidateCache(event.entity as any, event.branchId);
          break;

        case 'create':
          console.log(
            `[SyncEventProcessor] Handling CREATE: ${event.entity}/${event.entityId}`
          );
          cacheManager.invalidateCache(event.entity as any, event.branchId);
          break;

        default:
          console.warn(`[SyncEventProcessor] Unknown event type: ${event.type}`);
      }

      // Notify subscribers
      await this.notifySubscribers(event);

      // Log to activity log
      await this.logEvent(event);
    } catch (error) {
      console.error('[SyncEventProcessor] Error handling event:', error);
    }
  }

  /**
   * Notify subscribers about the event
   */
  private async notifySubscribers(event: SyncEvent): Promise<void> {
    const pattern = `${event.entity}${event.branchId ? ':' + event.branchId : ''}`;

    // Get subscribers for this pattern
    const callbacks = this.subscribers.get(pattern);
    if (!callbacks) {
      return;
    }

    // Call all subscribers
    const promises = Array.from(callbacks).map((callback) =>
      callback(event).catch((error) => {
        console.error('[SyncEventProcessor] Error in subscriber callback:', error);
      })
    );

    await Promise.all(promises);
  }

  /**
   * Log event to activity log
   */
  private async logEvent(event: SyncEvent): Promise<void> {
    try {
      // This would write to an activity log in the database
      // For now, just log to console
      console.log(`[SyncEventProcessor] Event logged:`, {
        type: event.type,
        entity: event.entity,
        entityId: event.entityId,
        timestamp: event.timestamp,
        userId: event.userId,
      });
    } catch (error) {
      console.error('[SyncEventProcessor] Error logging event:', error);
    }
  }

  /**
   * Get queue length
   */
  getQueueLength(): number {
    return this.eventQueue.length;
  }

  /**
   * Get subscriber count for pattern
   */
  getSubscriberCount(pattern: string): number {
    return this.subscribers.get(pattern)?.size || 0;
  }

  /**
   * Clear all subscribers
   */
  clearSubscribers(): void {
    this.subscribers.clear();
  }

  /**
   * Clear event queue
   */
  clearQueue(): void {
    this.eventQueue = [];
  }
}

/**
 * Global SyncEventProcessor instance
 */
let globalSyncEventProcessor: SyncEventProcessor | null = null;

export function initializeSyncEventProcessor(): SyncEventProcessor {
  globalSyncEventProcessor = new SyncEventProcessor();
  globalSyncEventProcessor.start().catch((error) => {
    console.error('[SyncEventProcessor] Error starting processor:', error);
  });
  return globalSyncEventProcessor;
}

export function getSyncEventProcessor(): SyncEventProcessor {
  if (!globalSyncEventProcessor) {
    throw new Error('SyncEventProcessor not initialized. Call initializeSyncEventProcessor first.');
  }
  return globalSyncEventProcessor;
}
