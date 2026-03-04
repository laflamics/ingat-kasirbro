# Staff License Inheritance Implementation

## ✅ COMPLETED

Staff users now inherit their owner's license. When a staff user logs in, they automatically get the owner's license status.

---

## Changes Made

### 1. User Model Update (`src/types/index.ts`)
Added `ownerId` field to User interface:
```typescript
interface User {
  // ... existing fields
  ownerId?: string; // Link to owner (if staff user) - untuk inherit license
  licenseStatus?: 'trial' | 'active' | 'expired' | 'revoked'; // License status (owner's license or inherited)
  licenseExpiresAt?: string; // License expiry date (owner's license or inherited)
}
```

### 2. Redis Auth Update (`src/lib/redisAuth.ts`)
Added two new functions:

**getOwnerLicense()** - Fetch owner's license from Redis:
```typescript
const getOwnerLicense = async (ownerId: string) => {
  // Fetch owner's license record
  // Return license data
}
```

**inheritOwnerLicense()** - Staff user inherits owner's license:
```typescript
export const inheritOwnerLicense = async (user: any) => {
  if (user.role !== 'owner' && user.ownerId) {
    // Fetch owner's license
    // Return user with owner's license data
  }
  return user;
}
```

### 3. Store Update (`src/store/useStore.ts`)
Updated login method to call inheritOwnerLicense:
```typescript
login: async (email: string, password?: string) => {
  let redisUser = await authenticateWithRedis(email);
  
  if (!redisUser) {
    throw new Error('Email tidak ditemukan...');
  }
  
  // NEW: Inherit owner's license if staff user
  redisUser = await inheritOwnerLicense(redisUser);
  
  set({ currentUser: redisUser });
  await persistLicenseSettings(redisUser.licenseData);
  
  return redisUser;
}
```

### 4. Login Page Update (`src/pages/Login.tsx`)
Added license validation before allowing login:
```typescript
// Check license status BEFORE allowing login
if (user.licenseStatus === 'expired') {
  throw new Error('Lisensi sudah habis. Hubungi owner untuk perpanjangan.');
}

if (user.licenseStatus === 'revoked') {
  throw new Error('Lisensi telah dibatalkan...');
}
```

---

## Login Flow (Updated)

```
1. User enters email
2. authenticateWithRedis(email)
   → Fetch user from Redis
3. inheritOwnerLicense(user)
   → If staff: Fetch owner's license
   → If owner: Use own license
4. Check license status
   → If expired: Error
   → If revoked: Error
   → If active/trial: Continue
5. setCurrentUser(user)
6. Check branches
7. Select branch
8. Load data
```

---

## Scenarios

### Scenario 1: Owner Logs In
```
Owner@example.com logs in
  ↓
authenticateWithRedis()
  → Found in Redis as owner
  → role = 'owner'
  ↓
inheritOwnerLicense()
  → role === 'owner' → Skip
  → Use own license
  ↓
License check
  → status = 'active' ✅
  ↓
Login OK
```

### Scenario 2: Staff Logs In (Owner's License Active)
```
Staff@example.com logs in
  ↓
authenticateWithRedis()
  → Found in Redis as staff
  → role = 'cashier'
  → ownerId = 'owner@example.com'
  ↓
inheritOwnerLicense()
  → role !== 'owner' && ownerId exists
  → Fetch owner's license from Redis
  → licenseStatus = 'active'
  ↓
License check
  → status = 'active' ✅
  ↓
Login OK
```

### Scenario 3: Staff Logs In (Owner's License Expired)
```
Staff@example.com logs in
  ↓
authenticateWithRedis()
  → Found in Redis as staff
  → ownerId = 'owner@example.com'
  ↓
inheritOwnerLicense()
  → Fetch owner's license from Redis
  → licenseStatus = 'expired'
  ↓
License check
  → status = 'expired' ❌
  ↓
Error: "Lisensi sudah habis. Hubungi owner untuk perpanjangan."
  ↓
Login BLOCKED
```

### Scenario 4: Staff Logs In (No Owner License Found)
```
Staff@example.com logs in
  ↓
inheritOwnerLicense()
  → Try to fetch owner's license
  → Not found in Redis
  → Warning logged
  → Use staff's own license (fallback)
  ↓
License check
  → Use staff's license status
  ↓
Continue
```

---

## Key Points

✅ **Staff inherits owner's license** - Same license, same expiry
✅ **License check on login** - Both owner & staff checked
✅ **If owner's license expired** - Staff can't login either
✅ **No separate license per staff** - Simpler, cheaper
✅ **Owner controls everything** - Owner's license = team's license
✅ **Staff doesn't see license details** - Hidden from UI
✅ **Clear error messages** - In Indonesian

---

## Error Messages

**License Expired:**
```
"Lisensi sudah habis. Hubungi owner untuk perpanjangan."
```

**License Revoked:**
```
"Lisensi telah dibatalkan. Hubungi owner untuk informasi lebih lanjut."
```

**User Not Found:**
```
"Email tidak ditemukan di sistem. Silakan hubungi administrator."
```

---

## Files Modified

1. ✅ `src/types/index.ts` - Added ownerId field
2. ✅ `src/lib/redisAuth.ts` - Added license inheritance logic
3. ✅ `src/store/useStore.ts` - Updated login method
4. ✅ `src/pages/Login.tsx` - Added license validation

---

## Testing Checklist

- [ ] Owner logs in with active license → OK
- [ ] Owner logs in with expired license → Error
- [ ] Staff logs in with owner's active license → OK
- [ ] Staff logs in with owner's expired license → Error
- [ ] Staff logs in with owner's revoked license → Error
- [ ] Staff logs in (owner license not found) → Fallback to staff license
- [ ] License check happens before branch selection
- [ ] Error messages are clear and in Indonesian

---

## Next Steps

**Phase 4: Login Flow**
- Create BranchSelection.tsx page
- Add /branch-selection route
- Update Layout.tsx to require branch

**Phase 5: User Management**
- Add branch assignment UI
- Add ownerId assignment UI
- Update Users page

---

## Architecture Summary

```
┌─────────────────────────────────────────────────────────┐
│                  UPSTASH REDIS (Auth)                   │
│  - User Account Record (email, role, ownerId)           │
│  - License Record (code, status, expiry)                │
└─────────────────────────────────────────────────────────┘
                         │
                         ▼
┌─────────────────────────────────────────────────────────┐
│              LOGIN FLOW                                 │
│  1. Authenticate user                                   │
│  2. Inherit owner's license (if staff)                  │
│  3. Check license status                                │
│  4. Check branches                                      │
│  5. Select branch                                       │
│  6. Load data                                           │
└─────────────────────────────────────────────────────────┘
```

---

**Status**: ✅ COMPLETE

Staff users now inherit their owner's license and cannot login if the owner's license is expired or revoked.
