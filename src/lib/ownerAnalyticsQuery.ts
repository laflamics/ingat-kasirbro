/**
 * Owner Analytics Query Service
 * Allows owner to retrieve and analyze analytics batches from their personal Upstash Redis
 * 
 * Used by owner dashboard/reporting tools to:
 * - Query historical analytics
 * - Generate reports
 * - Analyze trends
 */

import type { AnalyticsBatch } from './batchAnalytics';

/**
 * Initialize query service with owner's Redis credentials
 * 
 * Can be called from owner's separate analytics dashboard app
 */
export interface OwnerAnalyticsConfig {
  redisUrl: string;
  redisToken: string;
}

export class OwnerAnalyticsQueryService {
  private redisUrl: string;
  private redisToken: string;

  constructor(config: OwnerAnalyticsConfig) {
    this.redisUrl = config.redisUrl;
    this.redisToken = config.redisToken;

    if (!this.redisUrl) throw new Error('Redis URL is required');
    if (!this.redisToken) throw new Error('Redis token is required');
  }

  /**
   * Execute Redis command via Upstash REST API
   */
  private async executeCommand(...args: (string | number | object)[]): Promise<any> {
    const command = args.map((arg) => {
      if (typeof arg === 'object') {
        return JSON.stringify(arg);
      }
      return String(arg);
    });

    const response = await fetch(this.redisUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.redisToken}`,
      },
      body: JSON.stringify(command),
    });

    const data = await response.json();
    if (data.error) {
      throw new Error(`Redis error: ${data.error}`);
    }
    return data.result;
  }

  /**
   * Test connection to owner's Redis
   */
  async testConnection(): Promise<boolean> {
    try {
      const result = await this.executeCommand('PING');
      return result === 'PONG';
    } catch (error) {
      console.error('Connection test failed:', error);
      return false;
    }
  }

  /**
   * Get batch by ID
   */
  async getBatch(batchId: string): Promise<AnalyticsBatch | null> {
    try {
      const key = `owner:analytics:daily:batch-${batchId}`;
      const result = await this.executeCommand('GET', key);

      if (!result) return null;

      const parsed = typeof result === 'string' ? JSON.parse(result) : result;
      return parsed as AnalyticsBatch;
    } catch (error) {
      console.error('Failed to get batch:', error);
      return null;
    }
  }

  /**
   * Get all batches for a date range
   * 
   * @param dateFrom - Start date (YYYY-MM-DD or YYYYMMDD)
   * @param dateTo - End date (YYYY-MM-DD or YYYYMMDD)
   * @returns Array of batches in date range
   */
  async getBatchesInRange(dateFrom: string, dateTo: string): Promise<AnalyticsBatch[]> {
    try {
      // Normalize dates to YYYYMMDD format
      const from = dateFrom.replace(/-/g, '');
      const to = dateTo.replace(/-/g, '');

      // Get all batch keys
      const keys = await this.executeCommand('KEYS', 'owner:analytics:daily:batch-*');

      if (!keys || !Array.isArray(keys)) {
        return [];
      }

      // Filter by date range
      const matchingKeys = keys.filter((key: string) => {
        const matches = key.match(/batch-\d+-(\d{8})$/);
        if (!matches) return false;

        const batchDate = matches[1];
        return batchDate >= from && batchDate <= to;
      });

      // Fetch all batches
      const batches: AnalyticsBatch[] = [];
      for (const key of matchingKeys) {
        try {
          const result = await this.executeCommand('GET', key);
          if (result) {
            const batch = typeof result === 'string' ? JSON.parse(result) : result;
            batches.push(batch as AnalyticsBatch);
          }
        } catch (e) {
          console.warn(`Failed to fetch batch from key ${key}:`, e);
        }
      }

      // Sort by date descending (newest first)
      batches.sort((a, b) => {
        const dateA = a.metrics?.date || '';
        const dateB = b.metrics?.date || '';
        return dateB.localeCompare(dateA);
      });

      return batches;
    } catch (error) {
      console.error('Failed to get batches in range:', error);
      return [];
    }
  }

  /**
   * Get latest batch
   */
  async getLatestBatch(): Promise<AnalyticsBatch | null> {
    try {
      const keys = await this.executeCommand('KEYS', 'owner:analytics:daily:batch-*');

      if (!keys || !Array.isArray(keys) || keys.length === 0) {
        return null;
      }

      // Sort keys by date descending
      const sortedKeys = keys
        .filter((key: string) => key.includes('batch-'))
        .sort()
        .reverse();

      if (sortedKeys.length === 0) return null;

      const latestKey = sortedKeys[0];
      const result = await this.executeCommand('GET', latestKey);

      if (!result) return null;

      const parsed = typeof result === 'string' ? JSON.parse(result) : result;
      return parsed as AnalyticsBatch;
    } catch (error) {
      console.error('Failed to get latest batch:', error);
      return null;
    }
  }

  /**
   * Get aggregated metrics across multiple batches
   * 
   * @param dateFrom - Start date
   * @param dateTo - End date
   * @returns Aggregated metrics
   */
  async getAggregatedMetrics(dateFrom: string, dateTo: string) {
    const batches = await this.getBatchesInRange(dateFrom, dateTo);

    if (batches.length === 0) {
      return null;
    }

    const aggregated = {
      dateRange: {
        from: dateFrom,
        to: dateTo,
        days: batches.length,
      },
      totalOrders: 0,
      totalRevenue: 0,
      totalItems: 0,
      avgOrderValue: 0,
      totalUsers: new Set<string>(),
      productMetrics: {} as Record<string, any>,
      paymentMethodTotals: {} as Record<string, any>,
      topProductsByRevenue: [] as any[],
      dates: [] as string[],
    };

    // Aggregate metrics
    batches.forEach((batch) => {
      const { metrics } = batch;

      aggregated.totalOrders += metrics.totalOrders;
      aggregated.totalRevenue += metrics.totalRevenue;
      aggregated.totalItems += metrics.totalItems;
      aggregated.dates.push(metrics.date);

      // Track top products
      metrics.topProductsByRevenue.forEach((product) => {
        if (!aggregated.productMetrics[product.productId]) {
          aggregated.productMetrics[product.productId] = {
            name: product.productName,
            totalRevenue: 0,
            totalQuantity: 0,
          };
        }
        aggregated.productMetrics[product.productId].totalRevenue += product.revenue;
        aggregated.productMetrics[product.productId].totalQuantity += product.quantity;
      });

      // Track payment methods
      Object.entries(metrics.paymentMethods).forEach(([method, data]: any) => {
        if (!aggregated.paymentMethodTotals[method]) {
          aggregated.paymentMethodTotals[method] = { count: 0, amount: 0 };
        }
        aggregated.paymentMethodTotals[method].count += data.count;
        aggregated.paymentMethodTotals[method].amount += data.amount;
      });
    });

    // Calculate averages
    aggregated.avgOrderValue =
      aggregated.totalOrders > 0 ? aggregated.totalRevenue / aggregated.totalOrders : 0;

    // Get top 10 products by revenue
    aggregated.topProductsByRevenue = Object.entries(aggregated.productMetrics)
      .map(([productId, metrics]: any) => ({
        productId,
        ...metrics,
      }))
      .sort((a, b) => b.totalRevenue - a.totalRevenue)
      .slice(0, 10);

    return aggregated;
  }

  /**
   * Get batch count
   */
  async getBatchCount(): Promise<number> {
    try {
      const keys = await this.executeCommand('KEYS', 'owner:analytics:daily:batch-*');
      return Array.isArray(keys) ? keys.length : 0;
    } catch (error) {
      console.error('Failed to get batch count:', error);
      return 0;
    }
  }

  /**
   * Delete batch (cleanup)
   */
  async deleteBatch(batchId: string): Promise<boolean> {
    try {
      const key = `owner:analytics:daily:batch-${batchId}`;
      const result = await this.executeCommand('DEL', key);
      return result > 0;
    } catch (error) {
      console.error('Failed to delete batch:', error);
      return false;
    }
  }

  /**
   * Get Redis statistics
   */
  async getRedisStats() {
    try {
      const keys = await this.executeCommand('KEYS', 'owner:analytics:daily:batch-*');
      const batchCount = Array.isArray(keys) ? keys.length : 0;

      // Calculate total storage
      let totalSize = 0;
      if (Array.isArray(keys)) {
        for (const key of keys) {
          try {
            const size = await this.executeCommand('STRLEN', key);
            totalSize += size || 0;
          } catch (e) {
            // Skip individual size checks if they fail
          }
        }
      }

      return {
        batchCount,
        totalSizeBytes: totalSize,
        totalSizeMB: Math.round((totalSize / 1024 / 1024) * 100) / 100,
      };
    } catch (error) {
      console.error('Failed to get Redis stats:', error);
      return {
        batchCount: 0,
        totalSizeBytes: 0,
        totalSizeMB: 0,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }
}

/**
 * Utility function to create query service from environment variables
 * 
 * Used in owner dashboard apps
 * 
 * @example
 * const service = createQueryService();
 * const batches = await service.getBatchesInRange('2026-01-01', '2026-01-31');
 */
export const createQueryService = (
  redisUrl?: string,
  redisToken?: string
): OwnerAnalyticsQueryService => {
  const url = redisUrl || (import.meta as any).env?.VITE_OWNER_UPSTASH_URL;
  const token = redisToken || (import.meta as any).env?.VITE_OWNER_UPSTASH_TOKEN;

  if (!url || !token) {
    throw new Error('Owner Redis credentials not configured (VITE_OWNER_UPSTASH_URL, VITE_OWNER_UPSTASH_TOKEN)');
  }

  return new OwnerAnalyticsQueryService({
    redisUrl: url,
    redisToken: token,
  });
};

export default {
  OwnerAnalyticsQueryService,
  createQueryService,
};
