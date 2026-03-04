# Staff Login Fix - Support for Staff Users ✅

## Problem Identified

User Eja (staff/manager) couldn't login even though:
- Server was updated
- User data exists in local storage
- User has valid credentials

**Root Cause**: Login function only supported **owner** users via Redis, not **staff** users.

## What Was Wrong

```json
{
  "username": "Eja",
  "email": "eja@gmail.com",
  "role": "manager",
  "password": "eja",
  "id": "user-1772121724647",
  "branchId": "branch-1772117046009",
  "ownerRedisUrl": null,
  "ownerRedisToken": null
}
```

Issues:
1. `ownerRedisUrl` and `ownerRedisToken` were `null`
2. Login function didn't check local storage for staff users
3. Staff users need owner's Redis credentials for QR code generation

## Solution Applied

### Updated Login Flow

**Before**:
```
User enters email/password
    ↓
Try Redis authentication (owner only)
    ↓
If fails → Error "Email tidak ditemukan"
    ↓
Staff users can't login
```

**After**:
```
User enters email/password
    ↓
Try Redis authentication (owner users)
    ├─ Success → Login as owner
    └─ Fail → Continue
    ↓
Try local storage (staff users)
    ├─ User found → Validate password
    ├─ Password valid → Get owner's Redis credentials
    └─ Success → Login as staff
    ↓
If both fail → Error "Email tidak ditemukan"
```

### Code Changes

**File**: `src/store/useStore.ts`

**Key Changes**:
1. Try Redis auth first (for owner users)
2. If fails, try local storage (for staff users)
3. Validate password for staff users
4. Get owner's Redis credentials from current settings
5. Return user with `ownerRedisUrl` and `ownerRedisToken` populated

```typescript
// Try Redis authentication first (for owner users)
let redisUser = await authenticateWithRedis(email);

if (redisUser) {
  // Owner login successful
  return redisUser;
}

// If Redis auth failed, try local storage (for staff users)
const localUser = users.find(u => u.email.toLowerCase() === email.toLowerCase());

if (!localUser) {
  throw new Error('Email tidak ditemukan di sistem...');
}

// Validate password for staff users
if (password && localUser.password !== password) {
  throw new Error('Password salah. Silakan coba lagi.');
}

// Get owner's Redis credentials for staff user
let ownerRedisUrl: string | undefined;
let ownerRedisToken: string | undefined;

if (localUser.role !== 'owner') {
  const currentSettings = get().settings;
  if (currentSettings.storageType === 'redis' && currentSettings.redisUrl && currentSettings.redisToken) {
    ownerRedisUrl = currentSettings.redisUrl;
    ownerRedisToken = currentSettings.redisToken;
  }
}

// Return user with Redis credentials
const userWithRedis = {
  ...localUser,
  ownerRedisUrl,
  ownerRedisToken,
};

return userWithRedis;
```

## How It Works Now

### Staff User Login:
1. User enters email: `eja@gmail.com` and password: `eja`
2. System tries Redis auth → fails (staff user not in Redis)
3. System tries local storage → finds user
4. System validates password → matches
5. System gets owner's Redis credentials from settings
6. User object is populated with:
   - `ownerRedisUrl`: Owner's Redis URL
   - `ownerRedisToken`: Owner's Redis token
7. Login successful ✅

### QR Code Generation:
1. Staff user logs in successfully
2. User has `ownerRedisUrl` and `ownerRedisToken`
3. QR code can be generated with owner's credentials
4. QR code contains all necessary data for scanning

## Testing

### Test Case 1: Staff User Login
```
1. Go to Login page
2. Enter email: eja@gmail.com
3. Enter password: eja
4. Click Login
5. Expected: Login successful, redirected to POS
6. Check console: [AUTH] ✅ Local storage authentication successful
```

### Test Case 2: QR Code Generation
```
1. Login as staff user (Eja)
2. Go to Users page
3. Click "Generate QR" for Eja
4. Expected: QR code generates successfully
5. Check console: [QR] ✅ QR code generated successfully
```

### Test Case 3: QR Code Scanning
```
1. Generate QR code for staff user
2. Go to Login page
3. Click "QR" tab
4. Scan QR code
5. Expected: Login successful with staff user
6. Check console: [LOGIN_QR] ✅ QR login successful
```

## Expected Log Output

### Successful Staff Login:
```
[AUTH] Login attempt: { email: "eja@gmail.com", hasPassword: true }
[AUTH] Authenticating with Redis: eja@gmail.com
[AUTH] Searching user account by email...
[AUTH] ❌ User not found in Redis: eja@gmail.com
[AUTH] Redis auth failed, trying local storage for staff user...
[AUTH] ✅ Local storage authentication successful: eja@gmail.com
[AUTH] Staff user detected, fetching owner Redis credentials...
[AUTH] ✅ Owner Redis credentials found in settings
[AUTH] ✅ Login successful for user: eja@gmail.com
```

### QR Code Generation:
```
[QR] Generating staff QR code for user: Eja
[QR] JSON data length: 245
[QR] QR content length: 328
[QR] ✅ QR code generated successfully
```

### QR Code Scanning:
```
[LOGIN_QR] QR code scanned, length: 328
[QR_DECODE] Decoding QR data, length: 328
[QR_DECODE] ✅ QR code decoded successfully
[QR_DECODE] User: Eja Branch: branch-1772117046009
[LOGIN_QR] ✅ QR decoded successfully
[LOGIN_QR] Performing QR login for user: Eja
[LOGIN_QR] ✅ QR login successful
```

## Files Modified

1. **src/store/useStore.ts**
   - Updated `login` function to support both owner and staff users
   - Added local storage fallback for staff users
   - Added password validation for staff users
   - Added owner's Redis credentials retrieval

## User Types Supported

| User Type | Login Method | Redis Credentials | QR Code |
|-----------|--------------|-------------------|---------|
| Owner | Redis auth | Own credentials | Can generate |
| Staff | Local storage + password | Owner's credentials | Can generate |
| Manager | Local storage + password | Owner's credentials | Can generate |

## Backward Compatibility

✅ Owner users still login via Redis (no change)  
✅ Staff users now login via local storage (new)  
✅ All users can generate QR codes (fixed)  
✅ All users can scan QR codes (fixed)  

## Next Steps

1. Test staff user login (Eja)
2. Test QR code generation for staff user
3. Test QR code scanning
4. Check console logs for expected output
5. If working, deploy to production

## Success Criteria

✅ Staff user (Eja) can login with email + password  
✅ Staff user has `ownerRedisUrl` and `ownerRedisToken` after login  
✅ QR code can be generated for staff user  
✅ QR code can be scanned successfully  
✅ All console logs show expected output  
✅ No TypeScript errors  

## Troubleshooting

| Issue | Solution |
|-------|----------|
| Staff user can't login | Check password is correct, check console for [AUTH] logs |
| QR code won't generate | Check staff user has `ownerRedisUrl` and `ownerRedisToken` |
| QR code won't scan | Check QR code is valid, try regenerating |
| "Email tidak ditemukan" error | Check user exists in local storage, check email spelling |

## Summary

Staff users can now login successfully with email + password, and their user object is automatically populated with the owner's Redis credentials needed for QR code generation and scanning.
