# Owner Analytics - Batch Sync Architecture

> For: Developer/Owner pulling aggregated data
> Updated: January 24, 2026
> Strategy: Batch POST 1x per period (efficient!)

---

## **CONCEPT**

```
CUSTOMER DEVICES (Branch Stores)
├─ Device 1: Store branch-1 data
├─ Device 2: Store branch-2 data
└─ Device 3: Store branch-3 data
    │
    └─ BATCH AGGREGATION (hourly/daily)
       │
       ├─ All orders from all branches
       ├─ Revenue totals
       ├─ Product sales
       ├─ Category breakdown
       ├─ Payment methods
       ├─ Inventory snapshot
       └─ Staff activity
           │
           └─ 1 JSON STRING
              │
              └─ POST to OWNER'S UPSTASH REDIS
                 (single call, efficient!)
                    │
                    └─ OWNER'S REDIS (.env)
                       └─ Owner fetch anytime
                          (via separate app/script)
```

---

## **NO EVENTS NEEDED** ✅

Instead of:
```
❌ Event 1: order created
❌ Event 2: inventory updated
❌ Event 3: payment processed
❌ Event 4: discount applied
= Many events, many API calls
```

Use:
```
✅ Batch job runs: every 1 hour
✅ Collects ALL data from 1 period
✅ Creates 1 JSON string
✅ POST once to owner Redis
= Single call per batch!
```

---

## **DATA BATCHING STRUCTURE**

```typescript
interface AnalyticsBatch {
  // Metadata
  timestamp: string; // ISO format
  batchId: string; // unique ID
  batchPeriod: 'hourly' | 'daily'; // when batched
  
  // Device Info
  deviceId: string;
  appVersion: string;
  
  // Branches Data
  branches: {
    branchId: string;
    branchName: string;
    
    // Orders in this period
    orders: {
      orderId: string;
      timestamp: number;
      items: number; // item count
      subtotal: number;
      tax: number;
      discount: number;
      total: number;
      paymentMethod: 'cash' | 'card' | 'split';
      cashierId: string;
    }[];
    
    // Summary for this branch
    summary: {
      totalOrders: number;
      totalRevenue: number;
      avgOrderValue: number;
      discountTotal: number;
      
      // By category
      revenueByCategory: {
        categoryId: string;
        categoryName: string;
        revenue: number;
        items: number;
      }[];
      
      // By payment
      revenueByPayment: {
        method: 'cash' | 'card' | 'split';
        amount: number;
        transactions: number;
      }[];
      
      // Top products
      topProducts: {
        productId: string;
        productName: string;
        quantity: number;
        revenue: number;
      }[];
    };
  }[];
  
  // Grand totals (all branches)
  totals: {
    allBranchesRevenue: number;
    allBranchesOrders: number;
    allBranchesAvgOrder: number;
  };
}
```

---

## **OWNER'S REDIS STRUCTURE** 🔑

```typescript
// In owner's .env
OWNER_UPSTASH_REDIS_URL=https://xxx.upstash.io
OWNER_UPSTASH_REDIS_TOKEN=AROU...

// Keys stored:
owner:analytics:daily:{date}           // Daily batch
owner:analytics:hourly:{date}:{hour}   // Hourly batch (optional)
owner:analytics:latest                 // Latest batch
owner:analytics:batch-ids              // All batch IDs (for audit)

// Content: The full AnalyticsBatch JSON string
```

---

## **IMPLEMENTATION - STEP BY STEP** 🛠️

### **PHASE 1: Create Batch Generator (Device Side)**

#### **1.1 Create `src/lib/batchAnalytics.ts`**

```typescript
import { Redis } from '@upstash/redis';

export class BatchAnalytics {
  private redis: Redis; // customer's branch Redis
  
  constructor(redisUrl: string, redisToken: string) {
    this.redis = new Redis({
      url: redisUrl,
      token: redisToken,
    });
  }

  /**
   * Generate analytics batch from stored data
   * Runs hourly/daily as scheduled job
   */
  async generateBatch(period: 'hourly' | 'daily', branchId: string) {
    // Get all orders from this period
    const orders = await this.getOrdersInPeriod(branchId, period);
    
    // Calculate summaries
    const summary = this.calculateSummary(orders);
    
    // Create batch object
    const batch: AnalyticsBatch = {
      timestamp: new Date().toISOString(),
      batchId: `batch-${Date.now()}`,
      batchPeriod: period,
      deviceId: await this.getDeviceId(),
      appVersion: '1.0.0',
      branches: [{
        branchId,
        branchName: await this.getBranchName(branchId),
        orders,
        summary,
      }],
      totals: summary, // same structure for single branch
    };
    
    return batch;
  }

  /**
   * Get orders from storage within period
   */
  private async getOrdersInPeriod(branchId: string, period: 'hourly' | 'daily') {
    // Get from local Redis/store
    const allOrders = await this.redis.hgetall(`orders:${branchId}`);
    
    // Filter by date/time
    const now = new Date();
    let startTime = new Date();
    
    if (period === 'hourly') {
      startTime.setHours(now.getHours(), 0, 0, 0);
    } else {
      startTime.setHours(0, 0, 0, 0);
    }
    
    return Object.values(allOrders).filter(order => 
      new Date(order.timestamp) >= startTime
    );
  }

  /**
   * Calculate summary statistics
   */
  private calculateSummary(orders: Order[]) {
    return {
      totalOrders: orders.length,
      totalRevenue: orders.reduce((sum, o) => sum + o.total, 0),
      avgOrderValue: orders.length > 0 
        ? orders.reduce((sum, o) => sum + o.total, 0) / orders.length 
        : 0,
      discountTotal: orders.reduce((sum, o) => sum + o.discount, 0),
      
      revenueByCategory: this.groupByCategory(orders),
      revenueByPayment: this.groupByPayment(orders),
      topProducts: this.getTopProducts(orders),
    };
  }

  private groupByCategory(orders: Order[]) {
    const grouped: Record<string, any> = {};
    
    orders.forEach(order => {
      order.items.forEach(item => {
        const key = item.categoryId;
        if (!grouped[key]) {
          grouped[key] = {
            categoryId: item.categoryId,
            categoryName: item.categoryName,
            revenue: 0,
            items: 0,
          };
        }
        grouped[key].revenue += item.subtotal;
        grouped[key].items += item.quantity;
      });
    });
    
    return Object.values(grouped);
  }

  private groupByPayment(orders: Order[]) {
    const grouped: Record<string, any> = {
      cash: { method: 'cash', amount: 0, transactions: 0 },
      card: { method: 'card', amount: 0, transactions: 0 },
      split: { method: 'split', amount: 0, transactions: 0 },
    };
    
    orders.forEach(order => {
      const method = order.paymentMethod;
      grouped[method].amount += order.total;
      grouped[method].transactions += 1;
    });
    
    return Object.values(grouped).filter(g => g.transactions > 0);
  }

  private getTopProducts(orders: Order[], limit = 5) {
    const productMap: Record<string, any> = {};
    
    orders.forEach(order => {
      order.items.forEach(item => {
        if (!productMap[item.productId]) {
          productMap[item.productId] = {
            productId: item.productId,
            productName: item.productName,
            quantity: 0,
            revenue: 0,
          };
        }
        productMap[item.productId].quantity += item.quantity;
        productMap[item.productId].revenue += item.subtotal;
      });
    });
    
    return Object.values(productMap)
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, limit);
  }
}
```

---

### **PHASE 2: Send Batch to Owner's Redis**

#### **2.1 Create `src/lib/batchSender.ts`**

```typescript
import { Redis } from '@upstash/redis';

export class BatchSender {
  private batchAnalytics: BatchAnalytics;
  private ownerRedis: Redis;
  
  constructor(
    customerRedisUrl: string,
    customerRedisToken: string,
    ownerRedisUrl: string,
    ownerRedisToken: string
  ) {
    this.batchAnalytics = new BatchAnalytics(customerRedisUrl, customerRedisToken);
    this.ownerRedis = new Redis({
      url: ownerRedisUrl,
      token: ownerRedisToken,
    });
  }

  /**
   * Generate batch and send to owner's Redis (1 POST call!)
   */
  async sendBatchToOwner(branchId: string, period: 'hourly' | 'daily') {
    try {
      // 1. Generate batch
      const batch = await this.batchAnalytics.generateBatch(period, branchId);
      
      // 2. Convert to JSON string (single payload)
      const batchJson = JSON.stringify(batch);
      
      // 3. Send to owner's Redis - SINGLE CALL!
      const key = `owner:analytics:${period}:${batch.batchId}`;
      await this.ownerRedis.set(key, batchJson, {
        ex: 90 * 24 * 60 * 60, // Keep 90 days
      });
      
      // 4. Also update "latest" pointer
      await this.ownerRedis.set(
        `owner:analytics:latest:${branchId}`,
        batchJson,
        { ex: 90 * 24 * 60 * 60 }
      );
      
      // 5. Add to audit log
      await this.ownerRedis.lpush(
        `owner:analytics:batch-ids`,
        batch.batchId
      );
      
      console.log(`✅ Batch sent to owner Redis: ${key}`);
      return batch;
      
    } catch (error) {
      console.error('❌ Failed to send batch:', error);
      throw error;
    }
  }

  /**
   * Schedule batch sending (hourly or daily)
   */
  scheduleAutoSync(branchId: string, period: 'hourly' | 'daily' = 'daily') {
    const intervalMs = period === 'hourly' ? 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
    
    setInterval(() => {
      this.sendBatchToOwner(branchId, period).catch(error => {
        console.error('Scheduled batch send failed:', error);
      });
    }, intervalMs);
  }
}
```

---

### **PHASE 3: Integrate into useStore**

#### **3.1 Update `src/store/useStore.ts`**

```typescript
import { BatchSender } from '@/lib/batchSender';

export const useStore = create((set, get) => {
  let batchSender: BatchSender | null = null;

  return {
    // ... existing fields ...
    
    /**
     * Initialize batch sender after user logs in
     * Runs once, automatically syncs daily/hourly
     */
    initializeBatchSync: async (
      ownerRedisUrl: string,
      ownerRedisToken: string,
      branchId: string
    ) => {
      try {
        const { storage } = get();
        if (!storage || !storage.redis) {
          console.warn('Redis not configured for batch sync');
          return;
        }
        
        // Create batch sender instance
        batchSender = new BatchSender(
          storage.redis.url,
          storage.redis.token,
          ownerRedisUrl,
          ownerRedisToken
        );
        
        // Schedule auto-sync (daily by default)
        batchSender.scheduleAutoSync(branchId, 'daily');
        
        // Also send initial batch
        await batchSender.sendBatchToOwner(branchId, 'daily');
        
        console.log('✅ Batch sync initialized');
      } catch (error) {
        console.error('Failed to initialize batch sync:', error);
      }
    },

    /**
     * Manual batch sync (useful for testing)
     */
    syncBatchNow: async (branchId: string) => {
      if (!batchSender) {
        console.error('Batch sender not initialized');
        return;
      }
      return batchSender.sendBatchToOwner(branchId, 'daily');
    },
  };
});
```

---

### **PHASE 4: Setup in Device on Login**

#### **4.1 Update `src/pages/Login.tsx`**

```typescript
const handleLogin = async (e: React.FormEvent) => {
  e.preventDefault();
  setError('');
  setIsLoading(true);

  try {
    const user = await login(email, password);
    if (user) {
      setCurrentUser(user);
      
      // If this device connects to owner analytics
      const ownerRedisUrl = localStorage.getItem('ownerRedisUrl');
      const ownerRedisToken = localStorage.getItem('ownerRedisToken');
      
      if (ownerRedisUrl && ownerRedisToken) {
        // Initialize batch sync automatically
        await initializeBatchSync(
          ownerRedisUrl,
          ownerRedisToken,
          user.branchId || 'branch-1'
        );
        console.log('✅ Analytics batch sync started');
      }
      
      navigate('/pos');
    }
  } catch (err) {
    setError(err instanceof Error ? err.message : 'Login failed');
  } finally {
    setIsLoading(false);
  }
};
```

---

## **OWNER SIDE - FETCHING DATA** 🖥️

Owner bisa fetch data dari Redis mereka pake app terpisah:

### **Example: Node.js Script untuk Owner**

```typescript
// owner-analytics-fetch.js
import { Redis } from '@upstash/redis';

const ownerRedis = new Redis({
  url: process.env.OWNER_UPSTASH_REDIS_URL,
  token: process.env.OWNER_UPSTASH_REDIS_TOKEN,
});

// Fetch latest analytics
async function getLatestAnalytics(branchId: string) {
  const batch = await ownerRedis.get(`owner:analytics:latest:${branchId}`);
  return JSON.parse(batch);
}

// Fetch today's analytics
async function getTodayAnalytics(branchId: string) {
  const today = new Date().toISOString().split('T')[0];
  const batch = await ownerRedis.get(`owner:analytics:daily:${today}:${branchId}`);
  return JSON.parse(batch);
}

// Fetch all batches (last 7 days)
async function getLast7Days(branchId: string) {
  const batches = [];
  for (let i = 0; i < 7; i++) {
    const date = new Date();
    date.setDate(date.getDate() - i);
    const dateStr = date.toISOString().split('T')[0];
    
    // Get all batches for this date
    const keys = await ownerRedis.keys(`owner:analytics:daily:*:${branchId}`);
    for (const key of keys) {
      const batch = await ownerRedis.get(key);
      batches.push(JSON.parse(batch));
    }
  }
  return batches;
}

// Example usage
(async () => {
  const latest = await getLatestAnalytics('branch-1');
  console.log('Latest Analytics:', JSON.stringify(latest, null, 2));
  
  const today = await getTodayAnalytics('branch-1');
  console.log('Today Revenue:', today.totals.allBranchesRevenue);
})();
```

---

## **EFFICIENCY COMPARISON** 📊

### **Event-Based (Many Calls):**
```
Device posts order          → API call 1
System triggers event       → Broadcast
Owner polls for changes     → API call 2
Owner fetches products      → API call 3
Owner fetches inventory     → API call 4
...
= 10-20 calls per day per device!
```

### **Batch-Based (Minimal Calls):**
```
Device posts order          → Normal operation (saved locally)
Batch job runs (daily)      → Aggregates all data
Device sends 1 batch        → API call 1
Owner fetches from Redis    → Query (not API call)
...
= 1 POST per day per device!
```

**Result: 90-95% REDUCTION in API calls!** ✅

---

## **REDIS STORAGE EFFICIENT** 💾

```
OLD:
analytics:event:order:1    ← Single order
analytics:event:order:2    ← Single order
analytics:event:product:1  ← Product update
...
= Hundreds of keys!

NEW:
owner:analytics:daily:batch-1704067200    ← ALL data for day 1
owner:analytics:daily:batch-1704153600    ← ALL data for day 2
owner:analytics:daily:batch-1704240000    ← ALL data for day 3
...
= Few keys, all data compressed!
```

---

## **SETUP CHECKLIST** ✅

### **For Device Setup:**
- [ ] Store owner's Redis URL in localStorage
- [ ] Store owner's Redis Token in localStorage (encrypted?)
- [ ] Initialize batch sender on login
- [ ] Schedule daily batch at 00:00 (or hourly)

### **For Owner Setup:**
- [ ] Store own Upstash Redis URL in .env
- [ ] Store own Upstash Redis Token in .env
- [ ] Create script to fetch analytics
- [ ] Setup external dashboard/reporting app

### **Testing:**
- [ ] Create test order on device
- [ ] Manually trigger batch sync
- [ ] Check owner's Redis for batch data
- [ ] Verify data completeness

---

## **EXAMPLE OWNER SETUP** 🔧

```bash
# .env for owner
OWNER_UPSTASH_REDIS_URL=https://just-feline-6702.upstash.io
OWNER_UPSTASH_REDIS_TOKEN=ARouAAImc_jc_...

# Device needs to know owner's credentials (passed via QR code or manual entry)
# Store in device's localStorage:
ownerRedisUrl: https://just-feline-6702.upstash.io
ownerRedisToken: ARouAAImc_jc_...
```

---

## **DATA FLOW DIAGRAM**

```
DAY 1 - 00:00:00
├─ Batch job runs on device
├─ Collects: 50 orders, 100 products sold, Rp 1.5M revenue
├─ Creates 1 JSON batch
├─ POST to owner's Redis → 1 API CALL ✅
└─ Owner's Redis has:
   owner:analytics:daily:batch-1704067200
   {
     timestamp: "2026-01-24T00:00:00Z",
     branches: [
       {
         branchId: "branch-1",
         orders: [...],
         summary: {
           totalRevenue: 1500000,
           totalOrders: 50,
           ...
         }
       }
     ]
   }

DAY 1 - 08:00:00
├─ Owner wants analytics
├─ Query owner's Redis
├─ Get batch data → 0 API CALLS ✅ (just Redis query)
├─ Parse JSON
└─ Display in dashboard
```

---

## **TOTAL EFFICIENCY GAIN**

| Metric | Event-Based | Batch-Based | Savings |
|--------|------------|------------|---------|
| Calls/Day (1 device) | 20+ | 1 | 95% ⬇️ |
| Calls/Day (3 devices) | 60+ | 3 | 95% ⬇️ |
| Storage (Redis) | 500+ keys | 30 keys | 94% ⬇️ |
| Owner latency | Real-time | 1 hour lag | ✅ Acceptable |
| Simplicity | Complex | Simple | ✅ Much easier |

---

**Status:** Ready for implementation
**Complexity:** Medium (straightforward)
**Time:** 20-30 hours
**Result:** Highly efficient analytics collection!

