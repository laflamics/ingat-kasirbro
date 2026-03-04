# Affiliate Tracking Implementation

## Overview
Sistem tracking affiliate code yang sederhana - semua user mendapat 100 users + 5 cabang by default (permanent feature). Kode affiliate hanya untuk tracking referral, bukan untuk validasi atau bonus tambahan.

---

## How It Works

### 1. **User Sign Up**
- User mengisi form signup (Step 1: Account, Step 2: Business Info, Step 3: Consent)
- Di Step 2, ada input field optional untuk "Kode Affiliate"
- User bisa masukkan kode atau skip (optional)
- **TIDAK ADA VALIDASI** - kode langsung disimpan tanpa check ke Redis

### 2. **Affiliate Code Storage**
Kode affiliate disimpan di 2 tempat:

#### A. User Data (Local/Redis User)
```typescript
{
  username: "john",
  email: "john@example.com",
  affiliateCode: "NOXTIZ2024", // Optional field
  ...
}
```

#### B. License Record (Global Redis - Upstash)
```json
{
  "code": "john@example.com",
  "type": "trial",
  "status": "trial",
  "durationDays": 7,
  "createdAt": "2026-01-30T10:00:00.000Z",
  "updatedAt": "2026-01-30T10:00:00.000Z",
  "expiresAt": "2026-02-06T10:00:00.000Z",
  "deviceId": "device-123",
  "ownerEmail": "john@example.com",
  "ownerName": "John Doe",
  "ownerPhone": "+62812345678",
  "outletName": "John's Cafe",
  "softwareName": "Catatan Harianku",
  "affiliateCode": "NOXTIZ2024",
  "staff": [...]
}
```

---

## Redis Key Structure

### License Record
**Key:** `license:<email>`

**Example:** `license:john@example.com`

**Data:**
```json
{
  "code": "john@example.com",
  "type": "trial",
  "status": "trial",
  "durationDays": 7,
  "createdAt": "2026-01-30T10:00:00.000Z",
  "updatedAt": "2026-01-30T10:00:00.000Z",
  "expiresAt": "2026-02-06T10:00:00.000Z",
  "deviceId": "device-abc123",
  "accountName": "John's Cafe",
  "outletName": "John's Cafe",
  "ownerName": "John Doe",
  "ownerEmail": "john@example.com",
  "ownerPhone": "+62812345678",
  "softwareName": "Catatan Harianku",
  "affiliateCode": "NOXTIZ2024",
  "staff": [
    {
      "userId": "user-123",
      "role": "owner",
      "name": "John Doe",
      "username": "john"
    }
  ]
}
```

---

## Tracking Affiliate Usage

### Query Users by Affiliate Code

**Using Upstash Redis CLI:**
```bash
# Get all license keys
KEYS license:*

# Get specific license
GET license:john@example.com

# Parse JSON to check affiliateCode
```

**Using Upstash REST API:**
```javascript
const UPSTASH_URL = 'https://discrete-bream-33796.upstash.io';
const UPSTASH_TOKEN = 'your-token';

// Get all licenses
const response = await fetch(UPSTASH_URL, {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${UPSTASH_TOKEN}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify(['KEYS', 'license:*'])
});

const keys = await response.json();

// Get each license and filter by affiliateCode
for (const key of keys.result) {
  const licenseResponse = await fetch(UPSTASH_URL, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${UPSTASH_TOKEN}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(['GET', key])
  });
  
  const license = JSON.parse(licenseResponse.result);
  if (license.affiliateCode === 'NOXTIZ2024') {
    console.log('User with affiliate code:', license.ownerEmail);
  }
}
```

---

## Code Flow

### 1. SignUp Page (`src/pages/SignUp_New.tsx`)
```typescript
// User fills form
const [formData, setFormData] = useState({
  username: '',
  email: '',
  password: '',
  affiliateCode: '', // Optional
  ...
});

// On submit
const handleSubmit = async (e) => {
  // Create user with affiliate code
  const userData = {
    username: formData.username,
    email: formData.email,
    password: formData.password,
    affiliateCode: formData.affiliateCode.toUpperCase(), // Stored in user data
    ...
  };
  
  await createUser(userData);
};
```

### 2. Create User (`src/store/useStore.ts`)
```typescript
createUser: async (user) => {
  // 1. Save user to storage (local or Redis User)
  const newUser = await storage.createUser(user);
  
  // 2. Sync to Global Redis (License Server)
  await syncUserLicenseToUpstash({
    deviceId: device.deviceId,
    ownerEmail: newUser.email,
    ownerName: newUser.username,
    affiliateCode: newUser.affiliateCode, // Pass to license record
    ...
  });
};
```

### 3. Sync to License Server (`src/lib/licenseStore.ts`)
```typescript
export const syncUserLicenseToUpstash = async (payload) => {
  // Create trial license with affiliate code
  const trialLicense: LicenseRecord = {
    code: payload.ownerEmail,
    type: 'trial',
    status: 'trial',
    durationDays: 7,
    ownerEmail: payload.ownerEmail,
    affiliateCode: payload.affiliateCode, // Saved to Redis
    ...
  };
  
  await saveLicenseRecord(trialLicense);
};
```

---

## Benefits

### 1. **Simple Tracking**
- No validation needed
- No external API calls
- Just store and query

### 2. **Flexible Reporting**
- Query by affiliate code
- Count users per code
- Track conversion rates

### 3. **No Blocking**
- Signup always succeeds
- Affiliate code is optional
- No dependencies on external services

---

## Example Queries

### Count Users by Affiliate Code
```javascript
// Pseudo-code
const licenses = await getAllLicenses();
const affiliateStats = {};

licenses.forEach(license => {
  if (license.affiliateCode) {
    affiliateStats[license.affiliateCode] = 
      (affiliateStats[license.affiliateCode] || 0) + 1;
  }
});

console.log(affiliateStats);
// Output: { "NOXTIZ2024": 15, "PARTNER2024": 8, ... }
```

### Get All Users from Specific Affiliate
```javascript
const licenses = await getAllLicenses();
const usersFromAffiliate = licenses
  .filter(l => l.affiliateCode === 'NOXTIZ2024')
  .map(l => ({
    email: l.ownerEmail,
    name: l.ownerName,
    outlet: l.outletName,
    createdAt: l.createdAt
  }));

console.log(usersFromAffiliate);
```

---

## UI/UX

### Signup Form - Step 2 (Business Info)

```
┌─────────────────────────────────────────┐
│  🎁 Kode Affiliate (Optional)           │
│                                         │
│  Punya kode affiliate? Dapatkan bonus   │
│  100 users + 5 cabang gratis!           │
│                                         │
│  ┌───────────────────────────────────┐  │
│  │ NOXTIZ2024                        │  │
│  └───────────────────────────────────┘  │
│                                         │
│  * Semua user mendapat 100 users +      │
│    5 cabang gratis. Kode affiliate      │
│    hanya untuk tracking referral.       │
└─────────────────────────────────────────┘
```

**Features:**
- ✅ Input field (uppercase auto-transform)
- ✅ Optional (can be empty)
- ✅ No validation button
- ✅ No success/error messages
- ✅ Clear disclaimer text

---

## Files Modified

1. **`src/pages/SignUp_New.tsx`**
   - Simplified affiliate code input (no validation)
   - Removed validation button and messages
   - Added disclaimer text

2. **`src/lib/licenseStore.ts`**
   - Added `affiliateCode` field to `LicenseRecord` type
   - Added `affiliateCode` parameter to `syncUserLicenseToUpstash`
   - Save affiliate code to license record

3. **`src/store/useStore.ts`**
   - Pass `affiliateCode` from user data to license sync

4. **`src/vite-env.d.ts`**
   - Added TypeScript definitions for Vite env variables

---

## Testing

### 1. Test Signup with Affiliate Code
```bash
# 1. Open app
# 2. Go to Sign Up
# 3. Fill Step 1 (Account)
# 4. Fill Step 2 (Business Info)
# 5. Enter affiliate code: "NOXTIZ2024"
# 6. Complete Step 3 (Consent)
# 7. Submit
```

### 2. Verify in Redis
```bash
# Using Upstash CLI or REST API
GET license:user@example.com

# Should return JSON with:
# "affiliateCode": "NOXTIZ2024"
```

### 3. Test Without Affiliate Code
```bash
# Same steps but skip affiliate code input
# Should work normally, affiliateCode will be undefined/null
```

---

## Future Enhancements

### 1. Analytics Dashboard
- [ ] Show affiliate code statistics
- [ ] Count users per code
- [ ] Track conversion rates
- [ ] Revenue per affiliate

### 2. Affiliate Portal
- [ ] Affiliates can view their stats
- [ ] Generate custom codes
- [ ] Track earnings/commissions

### 3. Advanced Tracking
- [ ] Track user activity per affiliate
- [ ] Retention rates by affiliate
- [ ] Lifetime value per affiliate

---

## Important Notes

1. **No Validation** - Kode affiliate tidak divalidasi, langsung disimpan
2. **Optional Field** - User bisa skip, tidak wajib
3. **Uppercase** - Kode otomatis diubah ke uppercase
4. **Permanent Feature** - 100 users + 5 cabang adalah fitur permanent, bukan bonus
5. **Tracking Only** - Kode affiliate hanya untuk tracking referral

---

**Status:** ✅ IMPLEMENTED
**Last Updated:** 2026-01-30
**Version:** 2.0.0 (Simplified)
