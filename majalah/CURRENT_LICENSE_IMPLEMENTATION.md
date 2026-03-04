# Current License Implementation - Analysis

> January 24, 2026
> How license POST works currently

---

## **CURRENT ARCHITECTURE** 🏗️

```
TWO SEPARATE REDIS INSTANCES:

1. GLOBAL LICENSE REDIS (Your Upstash)
   ├─ URL: VITE_LICENSE_UPSTASH_URL
   ├─ Token: VITE_LICENSE_UPSTASH_TOKEN
   ├─ Purpose: License tracking + account metadata
   ├─ Keys: license:email, user_account:deviceId
   └─ Accessed: Always (regardless of storage type)

2. USER/BRANCH REDIS (Customer's Upstash)
   ├─ URL: settings.redisUrl (from user input)
   ├─ Token: settings.redisToken (from user input)
   ├─ Purpose: POS data (orders, products, users)
   ├─ Keys: orders, products, users, etc
   └─ Accessed: Only if storage type = 'redis'
```

---

## **LICENSE FLOW - STEP BY STEP** 📊

### **SIGN UP:**

```
User clicks "Daftar"
    ↓
createUser() in store
    ├─ Save to Local Storage or Redis User (for AUTH)
    └─ POST to Global License Redis:
       └─ POST /global-redis with:
          {
            "SET": "user_account:{deviceId}",
            "value": {
              deviceId: "abc123",
              accountId: "user-1",
              ownerEmail: "user@email.com",
              ownerName: "John Doe",
              ownerPhone: "+6281234567",
              staff: [],
              licenseCode: null,
              licenseStatus: "trial",  // Auto-trial 7 days
              licenseType: "trial",
              licenseExpiresAt: "2026-02-01T00:00:00Z",
              firstSeenAt: "2026-01-24T10:00:00Z",
              lastSeenAt: "2026-01-24T10:00:00Z",
              lastLoginAt: "2026-01-24T10:00:00Z",
              totalLogins: 1
            }
          }

RESULT:
✅ Account created in Local/User Redis (AUTH)
✅ License data sent to Global Redis (TRACKING)
✅ Trial license auto-activated (7 days)
```

### **LOGIN:**

```
User clicks "Masuk"
    ↓
login() in store
    ├─ Load users from Local/User Redis (AUTH)
    ├─ Verify email + password
    ├─ Set currentUser
    │
    └─ POST to Global License Redis:
       └─ POST /global-redis with:
          {
            "SET": "user_account:{deviceId}",
            "value": {
              deviceId: "abc123",
              lastSeenAt: "2026-01-24T11:00:00Z",    // Updated
              lastLoginAt: "2026-01-24T11:00:00Z",   // Updated
              totalLogins: 2,                         // Updated
              licenseExpiresAt: "2026-02-01T00:00:00Z"
            }
          }

RESULT:
✅ User logged in locally
✅ License status updated in Global Redis
✅ Last login tracked
✅ Total logins incremented
```

---

## **LICENSE RECORD STRUCTURE** 📋

### **In Global License Redis:**

```typescript
// Key: license:{licenseCode}
// Example: license:user@email.com

{
  code: "user@email.com",                 // License code
  type: "trial" | "monthly" | "lifetime", // Plan type
  status: "trial" | "active" | "expired" | "revoked",
  durationDays: 7,                        // Days valid
  createdAt: "2026-01-24T10:00:00Z",
  updatedAt: "2026-01-24T10:00:00Z",
  expiresAt: "2026-02-01T00:00:00Z",      // When expires
  activatedAt: "2026-01-24T10:00:00Z",    // When activated
  lastSyncedAt: "2026-01-24T10:00:00Z",   // Last check
  
  deviceId: "abc123",                     // Device identifier
  accountName: "My Coffee Shop",
  outletName: "Downtown Branch",
  ownerName: "John Doe",
  ownerEmail: "john@email.com",
  ownerPhone: "+6281234567",
  softwareName: "Noxtiz Culinary Lab",
  
  staff: [
    { userId: "u1", role: "cashier", name: "Adi", username: "adi123" },
    { userId: "u2", role: "manager", name: "Siti", username: "siti456" }
  ],
  notes: "Trial auto-generated"
}
```

```typescript
// Key: user_account:{deviceId}
// Example: user_account:abc123

{
  deviceId: "abc123",
  accountId: "user-1",
  outletName: "My Coffee Shop",
  ownerName: "John Doe",
  ownerPhone: "+6281234567",
  ownerEmail: "john@email.com",
  softwareName: "Noxtiz Culinary Lab",
  
  staff: [
    { userId: "u1", role: "cashier", name: "Adi", username: "adi123" }
  ],
  
  licenseCode: "user@email.com",
  licenseStatus: "trial",
  licenseType: "trial",
  licenseExpiresAt: "2026-02-01T00:00:00Z",
  
  firstSeenAt: "2026-01-24T10:00:00Z",
  lastSeenAt: "2026-01-24T11:00:00Z",
  lastLoginAt: "2026-01-24T11:00:00Z",
  totalLogins: 2
}
```

---

## **CURRENT POST FLOW** 📤

### **Function: `syncUserLicenseToUpstash()`**

Located in: `src/lib/licenseStore.ts`

```typescript
syncUserLicenseToUpstash({
  deviceId: "abc123",
  accountId: "user-1",
  outletName: "My Cafe",
  ownerName: "John",
  ownerEmail: "john@email.com",
  ownerPhone: "+62812345",
  staff: [{userId: "u1", role: "cashier", name: "Adi"}],
  licenseCode: undefined,        // None if trial
  licenseStatus: "trial",
  licenseType: "trial",
  licenseExpiresAt: "2026-02-01T..."
})
```

### **What Happens Inside:**

```
1. Execute Redis command via Upstash REST API
   ├─ Method: POST
   ├─ URL: VITE_LICENSE_UPSTASH_URL
   ├─ Headers:
   │  ├─ Content-Type: application/json
   │  └─ Authorization: Bearer {VITE_LICENSE_UPSTASH_TOKEN}
   │
   └─ Body: JSON command
      ├─ ["SET", "user_account:abc123", "{...json...}"]
      └─ OR ["GET", "user_account:abc123"]
      └─ OR ["SET", "license:email@domain.com", "{...json...}"]

2. First Time Setup (No existing record):
   ├─ Check if user_account:deviceId exists
   ├─ If NOT:
   │  ├─ Create trial license record
   │  │  └─ Key: license:{ownerEmail.toLowerCase()}
   │  │  └─ Duration: 7 days
   │  │  └─ Status: "trial"
   │  │
   │  └─ Create user account record
   │     └─ Key: user_account:{deviceId}
   │     └─ Link to trial license
   │
   └─ Return: { isNew: true, licenseCode: "email", expiresAt: "..." }

3. Subsequent Logins (Record exists):
   ├─ Check if user_account:deviceId exists
   ├─ If YES:
   │  ├─ Get existing license record
   │  ├─ Check if expired
   │  ├─ Update:
   │  │  ├─ lastSeenAt: now
   │  │  ├─ lastLoginAt: now
   │  │  └─ totalLogins: +1
   │  │
   │  └─ Save updated user account record
   │
   └─ Return: { isNew: false, licenseStatus: "...", licenseExpiresAt: "..." }
```

---

## **REDIS REST API FORMAT** 🔗

Upstash provides REST API instead of direct Redis connection:

### **Example Requests:**

**SET Command:**
```bash
curl -X POST https://xxx.upstash.io \
  -H "Authorization: Bearer token..." \
  -H "Content-Type: application/json" \
  -d '["SET", "license:user@email.com", "{\"code\":\"user@email.com\",...}"]'
```

**GET Command:**
```bash
curl -X POST https://xxx.upstash.io \
  -H "Authorization: Bearer token..." \
  -H "Content-Type: application/json" \
  -d '["GET", "license:user@email.com"]'
```

**Response Format:**
```json
{
  "result": "{\"code\":\"user@email.com\",...}"
}
```

---

## **CURRENT FLOW - COMPLETE** 🔄

```
┌─────────────────────────────────────────┐
│  User Signs Up / Logs In                │
└────────────────┬────────────────────────┘
                 │
        ┌────────▼────────┐
        │  AUTH Check     │
        │  (Local/Redis)  │
        └────────┬────────┘
                 │
        ┌────────▼─────────────────┐
        │ syncUserLicenseToUpstash  │
        └────────┬─────────────────┘
                 │
        ┌────────▼──────────────────────────┐
        │ POST to Global License Redis      │
        │ (Upstash REST API)                │
        ├───────────────────────────────────┤
        │ Command: SET                      │
        │ Key: user_account:{deviceId}      │
        │ Value: UserAccountRecord (JSON)   │
        └────────┬──────────────────────────┘
                 │
        ┌────────▼────────────────┐
        │ Response: ✅ OK          │
        │ - User logged in        │
        │ - License tracked       │
        │ - Auto-trial 7 days     │
        └─────────────────────────┘
```

---

## **WHAT'S BEING TRACKED** 📊

Every time user logs in or creates account:

✅ **Device Info:**
- Device ID (unique per installation)
- First seen date
- Last seen date

✅ **Account Info:**
- Owner name, email, phone
- Business name, outlet name
- Staff list

✅ **License Info:**
- License code
- License type (trial/monthly/lifetime)
- License status (active/expired/revoked)
- Expiry date
- Auto-trial 7 days on signup

✅ **Usage Info:**
- Last login
- Total login count
- Last sync timestamp

---

## **INTEGRATION WITH ANALYTICS** 🔗

Current license sync can be **combined with new analytics batch:**

```
┌──────────────────────────────────────────┐
│  User Signs Up / Logs In                 │
└────────────────┬─────────────────────────┘
                 │
        ┌────────▼────────┐
        │  AUTH Check     │
        │  (Local/Redis)  │
        └────────┬────────┘
                 │
    ┌────────────┴────────────┐
    │                         │
    ▼                         ▼
┌────────────────────┐   ┌──────────────────────────┐
│ License Sync       │   │ Analytics Setup          │
│ (Global Redis)     │   │ (Owner's Personal Redis) │
│                    │   │                          │
│ syncUserLicense    │   │ initializeBatchSync()    │
│ ToUpstash()        │   │                          │
│                    │   │ - Store owner Redis URL  │
│ ✅ Tracking        │   │ - Schedule daily batch   │
│ ✅ License mgmt    │   │ - Start sync             │
└────────────────────┘   │                          │
                         │ ✅ Analytics collection  │
                         │ ✅ Owner reporting       │
                         └──────────────────────────┘
```

---

## **POTENTIAL IMPROVEMENTS** 💡

### **1. Add Batch Analytics Data to License POST:**

Current:
```typescript
syncUserLicenseToUpstash({
  // ... license data only
})
```

Could be:
```typescript
syncUserLicenseToUpstash({
  // ... license data
  
  // PLUS: Today's analytics
  dailyMetrics: {
    totalOrders: 25,
    totalRevenue: 1500000,
    avgOrderValue: 60000,
    topProduct: "Cappuccino"
  }
})
```

**Benefit:** License Redis also contains business metrics (all-in-one)

---

### **2. Reduce Duplicate POSTs:**

Current:
- 1 POST for license sync
- 1 POST for analytics batch (new)
- = 2 POSTs per day

Could merge into:
- 1 combined POST with both license + analytics
- = 1 POST per day

---

### **3. Error Handling:**

Currently:
```typescript
syncUserLicenseToUpstash({...})
  .catch((err) => {
    console.warn('Sync gagal, akan retry saat online');
  });
```

Could add:
- Retry queue
- Offline sync
- Batch retry when online

---

## **RECOMMENDATION FOR NEW ANALYTICS** 🎯

**Keep current license system as-is**, add analytics as **separate** batch:

```
Reason:
✅ License: Real-time tracking (on every login)
✅ Analytics: Daily batch (01:00 setiap hari)

Both can use same owner's Upstash Redis
But posted at different times
Different purposes
```

---

**Current Status:** ✅ Working
**Recommendation:** Integrate with new analytics (separate batch, not combined)
**Next Step:** Implement OWNER_ANALYTICS_ARCHITECTURE.md

