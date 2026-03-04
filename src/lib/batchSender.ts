/**
 * Batch Analytics Sender
 * POSTs analytics batches to owner's personal Upstash Redis
 * 
 * Uses same pattern as license sync (licenseStore.ts)
 * Upstash REST API with Bearer token authentication
 * 
 * Environment variables needed:
 * - OWNER_UPSTASH_URL: Owner's Upstash Redis URL
 * - OWNER_UPSTASH_TOKEN: Owner's Upstash Redis Bearer Token
 */

import { AnalyticsBatch, validateBatch } from './batchAnalytics';

// ========== ENVIRONMENT CONFIG ==========
const OWNER_UPSTASH_URL = (import.meta as any).env?.VITE_OWNER_UPSTASH_URL || '';
const OWNER_UPSTASH_TOKEN = (import.meta as any).env?.VITE_OWNER_UPSTASH_TOKEN || '';

export interface SendBatchResponse {
  success: boolean;
  batchId: string;
  key: string;
  result?: string;
  error?: string;
  timestamp: string;
}

/**
 * Execute Redis command via Upstash REST API
 * 
 * Same pattern as licenseStore.ts executeCommand()
 * 
 * @param args - Redis command arguments (e.g., ['SET', 'key', 'value'])
 * @returns Result from Upstash
 * @throws Error if command fails
 */
const executeOwnerCommand = async (
  ...args: (string | number | object)[]
): Promise<any> => {
  if (!OWNER_UPSTASH_URL) {
    throw new Error('OWNER_UPSTASH_URL not configured');
  }
  if (!OWNER_UPSTASH_TOKEN) {
    throw new Error('OWNER_UPSTASH_TOKEN not configured');
  }

  // Convert arguments to strings, handle objects
  const command = args.map((arg) => {
    if (typeof arg === 'object') {
      return JSON.stringify(arg);
    }
    return String(arg);
  });

  try {
    const response = await fetch(OWNER_UPSTASH_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${OWNER_UPSTASH_TOKEN}`,
      },
      body: JSON.stringify(command),
    });

    const data = await response.json();

    if (data.error) {
      throw new Error(`Upstash error: ${data.error}`);
    }

    return data.result;
  } catch (error) {
    console.error('Owner Redis command failed:', error);
    throw error;
  }
};

/**
 * Save analytics batch to owner's Redis
 * 
 * Key format: owner:analytics:daily:batch-{batchId}
 * TTL: 7776000 seconds (90 days)
 * 
 * @param batch - AnalyticsBatch to save
 * @returns SendBatchResponse with result
 */
export const saveBatchToOwnerRedis = async (
  batch: AnalyticsBatch
): Promise<SendBatchResponse> => {
  try {
    // Validate batch before sending
    validateBatch(batch);

    const key = `owner:analytics:daily:batch-${batch.id}`;
    const ttl = 7776000; // 90 days in seconds

    // SET key value EX ttl
    const result = await executeOwnerCommand(
      'SET',
      key,
      batch, // Will be stringified by executeOwnerCommand
      'EX',
      ttl
    );

    return {
      success: true,
      batchId: batch.id,
      key,
      result: String(result),
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    console.error('Failed to save batch to owner Redis:', errorMsg);

    return {
      success: false,
      batchId: batch.id,
      key: `owner:analytics:daily:batch-${batch.id}`,
      error: errorMsg,
      timestamp: new Date().toISOString(),
    };
  }
};

/**
 * Retrieve batch from owner's Redis
 * 
 * @param batchId - Batch ID to retrieve
 * @returns Parsed batch or null if not found
 */
export const getBatchFromOwnerRedis = async (batchId: string): Promise<AnalyticsBatch | null> => {
  try {
    const key = `owner:analytics:daily:batch-${batchId}`;
    const result = await executeOwnerCommand('GET', key);

    if (!result) {
      return null;
    }

    // Result from Upstash is a string, need to parse
    const parsed = typeof result === 'string' ? JSON.parse(result) : result;
    return parsed as AnalyticsBatch;
  } catch (error) {
    console.error('Failed to retrieve batch from owner Redis:', error);
    return null;
  }
};

/**
 * Get all batches for owner between date range
 * 
 * Uses pattern matching to find all batches
 * Format: owner:analytics:daily:batch-*
 * 
 * @param dateFrom - Start date (YYYYMMDD format, e.g. "20260101")
 * @param dateTo - End date (YYYYMMDD format, e.g. "20260131")
 * @returns Array of batch IDs matching pattern
 */
export const getBatchKeysInRange = async (
  dateFrom: string,
  dateTo: string
): Promise<string[]> => {
  try {
    // SCAN keys matching pattern
    const pattern = `owner:analytics:daily:batch-*`;
    const result = await executeOwnerCommand('KEYS', pattern);

    if (!result || !Array.isArray(result)) {
      return [];
    }

    // Filter by date range
    // Key format: owner:analytics:daily:batch-batch-{deviceId}-{YYYYMMDD}
    return result.filter((key: string) => {
      // Extract date from key
      const matches = key.match(/batch-\d+-(\d{8})$/);
      if (!matches) return false;

      const batchDate = matches[1];
      return batchDate >= dateFrom && batchDate <= dateTo;
    });
  } catch (error) {
    console.error('Failed to get batch keys:', error);
    return [];
  }
};

/**
 * Delete batch from owner's Redis (cleanup)
 * 
 * @param batchId - Batch ID to delete
 * @returns true if deleted, false if error
 */
export const deleteBatchFromOwnerRedis = async (batchId: string): Promise<boolean> => {
  try {
    const key = `owner:analytics:daily:batch-${batchId}`;
    const result = await executeOwnerCommand('DEL', key);
    return result > 0; // DEL returns number of keys deleted
  } catch (error) {
    console.error('Failed to delete batch:', error);
    return false;
  }
};

/**
 * Test connection to owner's Redis
 * 
 * @returns true if connection successful
 */
export const testOwnerRedisConnection = async (): Promise<boolean> => {
  try {
    if (!OWNER_UPSTASH_URL || !OWNER_UPSTASH_TOKEN) {
      console.error('Owner Redis credentials not configured');
      return false;
    }

    // Send PING command
    const result = await executeOwnerCommand('PING');
    return result === 'PONG';
  } catch (error) {
    console.error('Owner Redis connection test failed:', error);
    return false;
  }
};

/**
 * Get statistics about owner's analytics batches
 * 
 * @returns Stats object with batch count, total records, etc
 */
export const getOwnerBatchStats = async () => {
  try {
    const pattern = `owner:analytics:daily:batch-*`;
    const keys = await executeOwnerCommand('KEYS', pattern);

    if (!keys || !Array.isArray(keys)) {
      return {
        totalBatches: 0,
        oldestBatch: null,
        newestBatch: null,
      };
    }

    // Get info from each batch
    const batches = [];
    for (const key of keys) {
      try {
        const result = await executeOwnerCommand('GET', key);
        if (result) {
          const batch = typeof result === 'string' ? JSON.parse(result) : result;
          batches.push({
            key,
            date: batch.metrics?.date,
            revenue: batch.metrics?.totalRevenue,
            orders: batch.metrics?.totalOrders,
          });
        }
      } catch (e) {
        // Skip bad batches
      }
    }

    // Sort by date
    batches.sort((a, b) => (a.date || '').localeCompare(b.date || ''));

    return {
      totalBatches: keys.length,
      oldestBatch: batches[0] || null,
      newestBatch: batches[batches.length - 1] || null,
      batches,
    };
  } catch (error) {
    console.error('Failed to get batch stats:', error);
    return {
      totalBatches: 0,
      oldestBatch: null,
      newestBatch: null,
      error: error instanceof Error ? error.message : String(error),
    };
  }
};

export default {
  executeOwnerCommand,
  saveBatchToOwnerRedis,
  getBatchFromOwnerRedis,
  getBatchKeysInRange,
  deleteBatchFromOwnerRedis,
  testOwnerRedisConnection,
  getOwnerBatchStats,
};
