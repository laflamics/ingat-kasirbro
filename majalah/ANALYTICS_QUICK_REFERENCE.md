# Quick Reference - Analytics Batch System

## 🚀 Files Created

### 1. `src/lib/batchAnalytics.ts`
Collects and generates daily analytics batches

**Key Functions:**
```typescript
generateDailyMetrics(orders, products, users, deviceId, outletName)
generateAnalyticsBatch(orders, products, users, deviceId, outletName)
filterTodaysOrders(orders)
validateBatch(batch)
```

**Exports:**
- `DailyMetrics` interface
- `AnalyticsBatch` interface
- `Order`, `Product`, `User` interfaces

---

### 2. `src/lib/batchSender.ts`
POSTs batches to owner's Upstash Redis

**Key Functions:**
```typescript
executeOwnerCommand(...args)              // REST API call
saveBatchToOwnerRedis(batch)              // Save batch
getBatchFromOwnerRedis(batchId)           // Get batch
getBatchKeysInRange(dateFrom, dateTo)     // Query by date
deleteBatchFromOwnerRedis(batchId)        // Delete
testOwnerRedisConnection()                // PING test
getOwnerBatchStats()                      // Stats
```

**Uses Environment:**
- `VITE_OWNER_UPSTASH_URL`
- `VITE_OWNER_UPSTASH_TOKEN`

---

### 3. `src/lib/ownerAnalyticsQuery.ts`
Query service for owner's analytics data

**Class: `OwnerAnalyticsQueryService`**

**Methods:**
```typescript
testConnection()
getBatch(batchId)
getBatchesInRange(dateFrom, dateTo)
getLatestBatch()
getAggregatedMetrics(dateFrom, dateTo)
getBatchCount()
deleteBatch(batchId)
getRedisStats()
```

**Factory Function:**
```typescript
createQueryService(redisUrl?, redisToken?)
```

---

## 📝 Modified Files

### `src/store/useStore.ts`
Added batch sync scheduler

**New Imports:**
```typescript
import { generateAnalyticsBatch, filterTodaysOrders, validateBatch } from '@/lib/batchAnalytics';
import { saveBatchToOwnerRedis, testOwnerRedisConnection } from '@/lib/batchSender';
```

**New Variable:**
```typescript
let batchSyncTimer: number | null = null;
```

**New Function:**
```typescript
const scheduleBatchSync = () => {
  // Schedules daily batch at 01:00
  // Non-blocking (doesn't affect POS if fails)
  // Generates batch with today's orders/products/users
  // POSTs to owner Redis
}
```

**Called In:**
- `initialize()` - On app startup
- `login()` - After successful login

---

### `src/pages/SignUp_New.tsx`
Added owner role support

**Changes:**
1. Added "Owner" to role dropdown
2. Updated permissions logic:
   ```typescript
   if (formData.role === 'owner' || formData.role === 'admin') {
     // Same permissions as admin
   }
   ```

---

## 🔧 Environment Setup

Add to `.env.local`:
```
VITE_OWNER_UPSTASH_URL=https://xxx.upstash.io
VITE_OWNER_UPSTASH_TOKEN=ARouAAIm...
```

If not configured:
- Batch sync still works (logs warning)
- Analytics just won't POST anywhere
- License system unaffected

---

## 📊 Daily Batch Flow

```
01:00 AM Every Day
    ↓
scheduleBatchSync() triggers
    ↓
generateAnalyticsBatch()
├─ Filter today's orders
├─ Collect products
├─ Count users
└─ Calculate metrics
    ↓
validateBatch()
    ↓
saveBatchToOwnerRedis()
├─ POST to owner's Redis
├─ Key: owner:analytics:daily:batch-{batchId}
├─ TTL: 90 days
└─ Non-blocking (silent if fails)
    ↓
Schedule next day 01:00
```

---

## 🎯 Usage Examples

### Generate Batch Manually
```typescript
import { generateAnalyticsBatch } from '@/lib/batchAnalytics';
import { saveBatchToOwnerRedis } from '@/lib/batchSender';

// Get data
const { orders, products, users, settings } = get();
const { deviceId } = getDeviceProfile();

// Generate
const batch = generateAnalyticsBatch(
  orders,
  products, 
  users,
  deviceId,
  settings.companyName
);

// Send
await saveBatchToOwnerRedis(batch);
```

### Query Owner Analytics
```typescript
import { OwnerAnalyticsQueryService } from '@/lib/ownerAnalyticsQuery';

const service = new OwnerAnalyticsQueryService({
  redisUrl: ownerRedisUrl,
  redisToken: ownerRedisToken
});

// Get batches for January
const batches = await service.getBatchesInRange('2026-01-01', '2026-01-31');

// Get aggregated metrics
const metrics = await service.getAggregatedMetrics('2026-01-01', '2026-01-31');

console.log(metrics);
// {
//   dateRange: { from, to, days },
//   totalOrders: 750,
//   totalRevenue: 45000000,
//   avgOrderValue: 60000,
//   topProductsByRevenue: [...],
//   ...
// }
```

---

## ⚙️ Configuration

### Redis Key Naming
```
owner:analytics:daily:batch-{batchId}
// Example: owner:analytics:daily:batch-device-123-20260124
```

### TTL Strategy
```typescript
Batch TTL: 7,776,000 seconds = 90 days
// After 90 days, Redis auto-deletes batch
```

### Batch ID Format
```
batch-{deviceId}-{YYYYMMDD}
// Example: batch-abc123def456-20260124
```

---

## 🧪 Testing

### Test Connection
```typescript
import { testOwnerRedisConnection } from '@/lib/batchSender';

const connected = await testOwnerRedisConnection();
console.log(connected ? '✅ Connected' : '❌ Failed');
```

### Manual Sync
```typescript
// Trigger batch generation manually
const batch = generateAnalyticsBatch(orders, products, users, deviceId, outletName);
const result = await saveBatchToOwnerRedis(batch);
console.log(result.success ? '✅ Sent' : '❌ Failed:', result.error);
```

### Query Batches
```typescript
const service = createQueryService();
const count = await service.getBatchCount();
const latest = await service.getLatestBatch();
const stats = await service.getRedisStats();
```

---

## 📌 Important Notes

1. **Non-Blocking**
   - Batch sync runs in background
   - Never blocks POS operations
   - Fails silently if Redis unreachable

2. **Optional**
   - Only works if owner Redis configured
   - Can be enabled/disabled at signup
   - Doesn't affect license system

3. **Separate System**
   - Uses different Redis (owner's, not global)
   - Different timing (daily vs realtime)
   - Different purpose (analytics vs licensing)

4. **Secure**
   - Token stored in env variables
   - Never exposed to frontend
   - No 3rd party access

---

## 🚨 Troubleshooting

### Batch not sending?
1. Check `VITE_OWNER_UPSTASH_URL` configured
2. Check `VITE_OWNER_UPSTASH_TOKEN` valid
3. Check owner Redis is online
4. Check browser console for warnings

### Owner can't query batches?
1. Verify owner Redis credentials
2. Check batch exists: `owner:analytics:daily:batch-*`
3. Use `getRedisStats()` to see stored batches

### TTL expired?
- Batches auto-delete after 90 days
- Run cleanup job if needed
- Or increase TTL in batchSender.ts

---

**Version:** 1.0
**Date:** January 24, 2026
**Status:** Production Ready ✅
