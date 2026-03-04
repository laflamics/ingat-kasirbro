/**
 * Event Broadcaster
 * 
 * Handles broadcasting sync events across devices:
 * - Local: Same-device messaging
 * - Network: WebSocket (if available) or polling fallback
 * 
 * Strategy:
 * 1. Try WebSocket (real-time, ~100ms latency)
 * 2. Fallback to polling (10s interval)
 * 3. Always keep local event history
 */

import type { SyncEvent } from '@/types';
import { getSyncManager } from './syncManager';

export interface BroadcasterConfig {
  useWebSocket?: boolean;
  wsUrl?: string;
  pollInterval?: number; // ms, default: 10000 (10s)
  enablePolling?: boolean; // default: true when WebSocket unavailable
  maxRetries?: number;
  retryDelay?: number;
}

export class EventBroadcaster {
  private config: Required<BroadcasterConfig>;
  private ws: WebSocket | null = null;
  private pollTimer: NodeJS.Timeout | null = null;
  private lastPollTimestamp: number = Date.now();
  private isConnected: boolean = false;
  private retryCount: number = 0;

  constructor(config: BroadcasterConfig = {}) {
    this.config = {
      useWebSocket: config.useWebSocket ?? false,
      wsUrl: config.wsUrl ?? 'ws://localhost:5000/sync',
      pollInterval: config.pollInterval ?? 10000,
      enablePolling: config.enablePolling ?? true,
      maxRetries: config.maxRetries ?? 5,
      retryDelay: config.retryDelay ?? 5000,
    };

    // Auto-initialize
    this.initialize();
  }

  /**
   * Initialize broadcaster
   * Tries WebSocket first, then polling
   */
  async initialize(): Promise<void> {
    if (this.config.useWebSocket) {
      await this.initializeWebSocket();
    }

    // Fallback to polling
    if (!this.isConnected && this.config.enablePolling) {
      this.initializePolling();
    }
  }

  /**
   * Broadcast a sync event to all devices
   * @param event - Sync event to broadcast
   * @param targetBranchId - Optional: only broadcast to this branch
   */
  async broadcast(event: SyncEvent, _targetBranchId?: string): Promise<void> {
    // Always emit locally first
    const syncManager = getSyncManager();
    await syncManager.emitChange(event);

    // Try network broadcast
    if (this.isConnected && this.ws) {
      this.broadcastViaWebSocket(event);
    } else if (this.config.enablePolling) {
      // For polling, the server will push events back on next poll
      // Just ensure the event is in local history
      console.debug('[EventBroadcaster] Event queued for next poll');
    }
  }

  /**
   * Get broadcaster status
   */
  getStatus(): {
    isConnected: boolean;
    connectionType: 'websocket' | 'polling' | 'offline';
    wsUrl?: string;
    pollInterval: number;
    lastPoll?: Date;
    retryCount: number;
  } {
    return {
      isConnected: this.isConnected,
      connectionType: this.isConnected
        ? this.ws
          ? 'websocket'
          : 'polling'
        : 'offline',
      wsUrl: this.config.wsUrl,
      pollInterval: this.config.pollInterval,
      lastPoll: new Date(this.lastPollTimestamp),
      retryCount: this.retryCount,
    };
  }

  /**
   * Destroy broadcaster and cleanup
   */
  destroy(): void {
    this.closeWebSocket();
    this.stopPolling();
  }

  // ============ PRIVATE METHODS ============

  /**
   * Initialize WebSocket connection
   */
  private async initializeWebSocket(): Promise<void> {
    return new Promise((resolve) => {
      try {
        this.ws = new WebSocket(this.config.wsUrl);

        this.ws.onopen = () => {
          console.debug('[EventBroadcaster] WebSocket connected');
          this.isConnected = true;
          this.retryCount = 0;
          resolve();
        };

        this.ws.onmessage = (event) => {
          this.handleWebSocketMessage(event.data);
        };

        this.ws.onerror = (error) => {
          console.error('[EventBroadcaster] WebSocket error:', error);
          this.isConnected = false;
        };

        this.ws.onclose = () => {
          console.debug('[EventBroadcaster] WebSocket closed');
          this.isConnected = false;
          this.retryWebSocket();
        };

        // Timeout after 5 seconds
        setTimeout(() => {
          if (!this.isConnected && this.ws) {
            this.ws.close();
            resolve();
          }
        }, 5000);
      } catch (error) {
        console.error('[EventBroadcaster] WebSocket init error:', error);
        resolve();
      }
    });
  }

  /**
   * Broadcast via WebSocket
   */
  private broadcastViaWebSocket(event: SyncEvent): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return;
    }

    try {
      this.ws.send(JSON.stringify({
        type: 'sync:event',
        payload: event,
      }));
    } catch (error) {
      console.error('[EventBroadcaster] WebSocket send error:', error);
    }
  }

  /**
   * Handle incoming WebSocket message
   */
  private handleWebSocketMessage(data: string): void {
    try {
      const message = JSON.parse(data);

      if (message.type === 'sync:event') {
        const event: SyncEvent = message.payload;
        
        // Emit to local listeners
        const syncManager = getSyncManager();
        syncManager.emitChange(event).catch((err) => {
          console.error('[EventBroadcaster] Error handling remote event:', err);
        });
      }
    } catch (error) {
      console.error('[EventBroadcaster] Message parse error:', error);
    }
  }

  /**
   * Retry WebSocket connection
   */
  private retryWebSocket(): void {
    if (this.retryCount >= this.config.maxRetries) {
      console.warn('[EventBroadcaster] Max WebSocket retries reached');
      return;
    }

    this.retryCount++;
    const delay = this.config.retryDelay * Math.pow(1.5, this.retryCount - 1);

    console.debug(`[EventBroadcaster] Retrying WebSocket in ${delay}ms (attempt ${this.retryCount})`);

    setTimeout(() => {
      this.initializeWebSocket();
    }, delay);
  }

  /**
   * Close WebSocket
   */
  private closeWebSocket(): void {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
      this.isConnected = false;
    }
  }

  /**
   * Initialize polling fallback
   */
  private initializePolling(): void {
    console.debug('[EventBroadcaster] Starting polling');
    
    this.pollTimer = setInterval(() => {
      this.poll();
    }, this.config.pollInterval);

    // Don't keep Node.js running just for polling
    if (this.pollTimer.unref) {
      this.pollTimer.unref();
    }

    this.isConnected = true;
    this.retryCount = 0;
  }

  /**
   * Stop polling
   */
  private stopPolling(): void {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    this.isConnected = false;
  }

  /**
   * Poll for new events from server
   * (In real app, would fetch from server/Redis)
   */
  private async poll(): Promise<void> {
    try {
      this.lastPollTimestamp = Date.now();
      
      // TODO: Implement actual polling from server
      // Example:
      // const events = await fetch('/api/sync/events', {
      //   params: { since: this.lastPollTimestamp }
      // })
      // 
      // for (const event of events) {
      //   await syncManager.emitChange(event);
      // }
      
      console.debug('[EventBroadcaster] Poll check completed');
    } catch (error) {
      console.error('[EventBroadcaster] Poll error:', error);
    }
  }
}

/**
 * Global EventBroadcaster instance (singleton)
 */
let globalBroadcaster: EventBroadcaster | null = null;

export function initializeEventBroadcaster(config?: BroadcasterConfig): EventBroadcaster {
  if (!globalBroadcaster) {
    globalBroadcaster = new EventBroadcaster(config);
  }
  return globalBroadcaster;
}

export function getEventBroadcaster(): EventBroadcaster {
  if (!globalBroadcaster) {
    globalBroadcaster = new EventBroadcaster();
  }
  return globalBroadcaster;
}

export function destroyEventBroadcaster(): void {
  if (globalBroadcaster) {
    globalBroadcaster.destroy();
    globalBroadcaster = null;
  }
}
