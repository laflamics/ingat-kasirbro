# Affiliate Redis Keys - Simple Explanation

## Redis Keys yang Di-WRITE oleh App Ini

### 1. **Sign Up** (User baru)

**Write 3 keys:**

#### Key 1: `license:han@gmail.com`
```json
{
  "code": "han@gmail.com",
  "type": "trial",
  "status": "trial",
  "ownerEmail": "han@gmail.com",
  "ownerName": "Han",
  "affiliateCode": "NOXTIZ2024",
  "createdAt": "2026-01-30...",
  "expiresAt": "2026-02-06..."
}
```

#### Key 2: `user_account:han@gmail.com`
```json
{
  "ownerEmail": "han@gmail.com",
  "licenseCode": "han@gmail.com",
  "licenseStatus": "trial",
  "firstSeenAt": "2026-01-30...",
  "lastSeenAt": "2026-01-30...",
  "totalLogins": 1
}
```

#### Key 3: `noxtiz_affiliate_code:NOXTIZ2024`
```json
{
  "code": "NOXTIZ2024",
  "licenses": [
    {
      "email": "han@gmail.com",
      "outletName": "Han's Cafe",
      "address": "Jl. Sudirman No. 123, Jakarta"
    }
  ],
  "usedCount": 1,
  "createdAt": "2026-01-30...",
  "active": true
}
```

---

### 2. **Login** (User login lagi)

**Update 1 key:**

#### Key: `user_account:han@gmail.com`
```json
{
  "lastSeenAt": "2026-01-31...",    // Updated
  "lastLoginAt": "2026-01-31...",   // Updated
  "totalLogins": 2                   // Increment
}
```

---

### 3. **License Update** (Status berubah: trial → active, expired, dll)

**Update 2 keys:**

#### Key 1: `license:han@gmail.com`
```json
{
  "status": "active",               // Changed from "trial"
  "type": "monthly",                // Changed from "trial"
  "updatedAt": "2026-02-06..."      // Updated
}
```

#### Key 2: `noxtiz_affiliate_code:NOXTIZ2024`
```json
{
  "licenses": ["han@gmail.com"],    // Still tracked
  "usedCount": 1
}
```

---

## Summary

**App ini WRITE ke 3 key patterns:**

1. **`license:<email>`** - License record user
   - Write saat: Sign up, License update
   - Contains: affiliateCode field

2. **`user_account:<email>`** - User activity tracking
   - Write saat: Sign up, Login
   - Contains: login stats

3. **`noxtiz_affiliate_code:{CODE}`** - Affiliate tracking
   - Write saat: Sign up (jika ada affiliate code), License update
   - Contains: Array of licenses yang pakai code ini

---

## Data Structure: `noxtiz_affiliate_code:{CODE}`

```json
{
  "code": "NOXTIZ2024",
  "affiliateEmail": "affiliate@noxtiz.com",  // Optional (dari app sebelah)
  "licenses": [
    {
      "email": "han@gmail.com",
      "outletName": "Han's Cafe",
      "address": "Jl. Sudirman No. 123, Jakarta"
    },
    {
      "email": "john@example.com",
      "outletName": "John's Restaurant",
      "address": "Jl. Thamrin No. 456, Bandung"
    }
  ],
  "usedCount": 2,
  "createdAt": "2026-01-30T10:00:00.000Z",
  "expiresAt": "2027-01-30T10:00:00.000Z",   // Optional (dari app sebelah)
  "active": true
}
```

---

## Behavior

### Saat Sign Up dengan Affiliate Code:
1. Create `license:<email>` dengan `affiliateCode` field
2. Create `user_account:<email>`
3. **Update `noxtiz_affiliate_code:{CODE}`:**
   - Jika key belum ada → create baru
   - Jika key sudah ada → append object `{email, outletName, address}` ke array `licenses`
   - Increment `usedCount`

### Saat License Update (trial → active, expired, dll):
1. Update `license:<email>` dengan status baru
2. **Update `noxtiz_affiliate_code:{CODE}`:**
   - Update object di array `licenses` (email, outletName, address tetap sama)
   - Tidak perlu increment `usedCount` (sudah dihitung saat signup)

### Saat Login:
1. Update `user_account:<email>` (lastSeenAt, totalLogins)
2. **TIDAK update affiliate code** (tidak perlu)

---

## Query dari App Sebelah

### Get all users from specific affiliate:
```javascript
const affiliateData = await redis.get('noxtiz_affiliate_code:NOXTIZ2024');
// affiliateData.licenses = [
//   { email: "han@gmail.com", outletName: "Han's Cafe", address: "..." },
//   { email: "john@example.com", outletName: "John's Restaurant", address: "..." }
// ]

// Get details for each user
for (const license of affiliateData.licenses) {
  const licenseDetail = await redis.get(`license:${license.email}`);
  console.log({
    email: license.email,
    outlet: license.outletName,
    address: license.address,
    status: licenseDetail.status,
    type: licenseDetail.type
  });
}
```

### Get all affiliate codes:
```javascript
const keys = await redis.keys('noxtiz_affiliate_code:*');
// keys = ["noxtiz_affiliate_code:NOXTIZ2024", "noxtiz_affiliate_code:PARTNER2024", ...]

for (const key of keys) {
  const data = await redis.get(key);
  console.log(`${data.code}: ${data.usedCount} users`);
}
```

---

## Implementation

**File:** `src/lib/licenseStore.ts`

**Function:** `updateAffiliateCodeRecord(affiliateCode, licenseCode)`

**Called by:**
- `saveLicenseRecord()` - Setiap kali license di-save (signup atau update)

**Logic:**
```typescript
// Get existing affiliate code record
const existing = await redis.get(`noxtiz_affiliate_code:${code}`);

if (existing) {
  // Update: add/update license in array
  const existingIndex = existing.licenses.findIndex(l => l.email === licenseCode);
  
  if (existingIndex >= 0) {
    // Update existing
    existing.licenses[existingIndex] = {
      email: licenseCode,
      outletName,
      address
    };
  } else {
    // Add new
    existing.licenses.push({
      email: licenseCode,
      outletName,
      address
    });
  }
  existing.usedCount = existing.licenses.length;
} else {
  // Create new
  const record = {
    code: affiliateCode,
    licenses: [{
      email: licenseCode,
      outletName,
      address
    }],
    usedCount: 1,
    createdAt: new Date().toISOString(),
    active: true
  };
}

await redis.set(`noxtiz_affiliate_code:${code}`, record);
```

---

**Status:** ✅ IMPLEMENTED
**Last Updated:** 2026-01-30
