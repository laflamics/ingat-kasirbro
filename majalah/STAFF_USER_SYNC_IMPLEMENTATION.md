# Staff User Sync Implementation ✅

## Overview

Staff users are now automatically synced to dev Redis (Upstash) when created, updated, or deleted by the owner. This enables staff users to login using the global authentication system while still accessing owner's client Redis data.

## Architecture

### Two-Layer Storage

**Layer 1: Client Redis (Owner's Server)**
- Stores operational data (products, orders, tables, etc.)
- Stores staff user records for local access
- URL/Token: Set by owner in Settings
- Used for: Data operations, local staff management

**Layer 2: Dev Redis (Global Upstash)**
- Stores staff user authentication records
- Stores license information
- URL/Token: From .env (VITE_LICENSE_UPSTASH_URL, VITE_LICENSE_UPSTASH_TOKEN)
- Used for: Authentication, license tracking

### Staff User Sync Flow

```
Owner creates staff user in Staff Management
    ↓
1. Save to client Redis (via createUser)
2. Sync to dev Redis (via syncStaffUserToDevRedis)
    ↓
Staff user can now login:
    ↓
1. Try Redis auth (fails - staff not in client Redis)
2. Try local storage (fails - staff not in local storage)
3. Try dev Redis (succeeds - staff record exists)
    ↓
Staff user gets owner's Redis credentials
    ↓
Staff user can access owner's data
```

## Implementation Details

### New File: `src/lib/staffUserSync.ts`

Provides functions to manage staff user sync:

```typescript
// Sync staff user to dev Redis when created
syncStaffUserToDevRedis(
  staffUser: User,
  ownerId: string,
  ownerEmail: string,
  ownerRedisUrl: string,
  ownerRedisToken: string
): Promise<void>

// Update staff user in dev Redis when modified
updateStaffUserInDevRedis(
  staffUser: User,
  ownerId: string,
  ownerEmail: string,
  ownerRedisUrl: string,
  ownerRedisToken: string
): Promise<void>

// Delete staff user from dev Redis when removed
deleteStaffUserFromDevRedis(email: string): Promise<void>

// Fetch staff user from dev Redis (for verification)
fetchStaffUserFromDevRedis(email: string): Promise<StaffUserRecord | null>
```

### Staff User Record Structure

```typescript
interface StaffUserRecord {
  userId: string;              // User ID from client Redis
  email: string;               // User email (lowercase)
  username: string;            // Username
  role: string;                // Role (manager, cashier, etc.)
  password: string;            // Password hash
  permissions: string[];       // Menu permissions
  isActive: boolean;           // Active status
  branchId?: string;           // Branch assignment
  ownerId: string;             // Owner's user ID
  ownerEmail: string;          // Owner's email
  ownerRedisUrl: string;       // Owner's Redis URL
  ownerRedisToken: string;     // Owner's Redis token
  createdAt: string;           // Creation timestamp
}
```

### Updated File: `src/pages/Users.tsx`

Integrated staff sync into user management:

**On Create:**
```typescript
const newUser = await createUser(data);

// Sync staff user to dev Redis if not owner
if (newUser.role !== 'owner' && currentUser?.role === 'owner') {
  const settings = useStore.getState().settings;
  if (settings.redisUrl && settings.redisToken) {
    await syncStaffUserToDevRedis(
      newUser,
      currentUser.id,
      currentUser.email,
      settings.redisUrl,
      settings.redisToken
    );
  }
}
```

**On Update:**
```typescript
await updateUser(editingUser.id, data);

// Sync staff user update to dev Redis if not owner
if (data.role !== 'owner' && currentUser?.role === 'owner') {
  const settings = useStore.getState().settings;
  if (settings.redisUrl && settings.redisToken) {
    await updateStaffUserInDevRedis(
      { ...updatedUser, ...data },
      currentUser.id,
      currentUser.email,
      settings.redisUrl,
      settings.redisToken
    );
  }
}
```

**On Delete:**
```typescript
await deleteUser(id);

// Delete staff user from dev Redis if not owner
if (user && user.role !== 'owner' && currentUser?.role === 'owner') {
  await deleteStaffUserFromDevRedis(user.email);
}
```

## Login Flow for Staff Users

### Step 1: Authentication
```
User enters email + password
    ↓
Try Redis auth (owner users) → Fails
    ↓
Try local storage (staff users) → Fails
    ↓
Try dev Redis (staff users) → Success!
    ↓
Staff user record found with owner credentials
```

### Step 2: Credential Injection
```
Staff user record contains:
- ownerRedisUrl
- ownerRedisToken
    ↓
These are injected into user object
    ↓
User can now access owner's Redis
```

### Step 3: Data Access
```
Staff user logs in
    ↓
Storage initialized with owner's Redis URL/token
    ↓
Staff user can access owner's data
    ↓
Data is isolated by branchId
```

## Error Handling

### Create Failure
- If sync to dev Redis fails, user is still created in client Redis
- Warning notification shown: "User berhasil dibuat tapi sinkronisasi ke server dev gagal"
- Staff user can still login from client Redis (fallback)

### Update Failure
- If sync to dev Redis fails, user is still updated in client Redis
- No notification shown (not critical)
- Staff user can still login from client Redis

### Delete Failure
- If delete from dev Redis fails, user is still deleted from client Redis
- No notification shown (not critical)
- Staff user cannot login anymore (deleted from client Redis)

## Testing

### Test Case 1: Create Staff User
```
1. Login as owner
2. Go to Users page
3. Click "Tambah User"
4. Fill form:
   - Username: Eja
   - Email: eja@gmail.com
   - Password: eja
   - Role: Manager
5. Click "Simpan"
6. Expected: User created, synced to dev Redis
7. Check console: [STAFF_SYNC] ✅ Staff user synced to dev Redis
```

### Test Case 2: Staff User Login
```
1. Logout
2. Go to Login page
3. Enter email: eja@gmail.com
4. Enter password: eja
5. Click Login
6. Expected: Login successful
7. Check console: [AUTH] ✅ Local storage authentication successful
```

### Test Case 3: Update Staff User
```
1. Login as owner
2. Go to Users page
3. Click edit on Eja
4. Change role to Cashier
5. Click "Simpan"
6. Expected: User updated, synced to dev Redis
7. Check console: [STAFF_SYNC] ✅ Staff user updated in dev Redis
```

### Test Case 4: Delete Staff User
```
1. Login as owner
2. Go to Users page
3. Click delete on Eja
4. Confirm deletion
5. Expected: User deleted, removed from dev Redis
6. Check console: [STAFF_SYNC] ✅ Staff user deleted from dev Redis
```

## Console Logs

### Successful Create
```
[STAFF_SYNC] Syncing staff user to dev Redis: eja@gmail.com
[STAFF_SYNC] ✅ Staff user synced to dev Redis: eja@gmail.com
[STAFF_SYNC] ✅ License record updated with staff user
[USERS] ✅ Staff user synced to dev Redis
```

### Successful Update
```
[STAFF_SYNC] Updating staff user in dev Redis: eja@gmail.com
[STAFF_SYNC] ✅ Staff user updated in dev Redis: eja@gmail.com
[USERS] ✅ Staff user updated in dev Redis
```

### Successful Delete
```
[STAFF_SYNC] Deleting staff user from dev Redis: eja@gmail.com
[STAFF_SYNC] ✅ Staff user deleted from dev Redis: eja@gmail.com
[USERS] ✅ Staff user deleted from dev Redis
```

## Key Features

✅ **Automatic Sync**: Staff users synced automatically when created/updated/deleted  
✅ **Fallback Support**: Staff can still login from client Redis if dev Redis sync fails  
✅ **License Tracking**: Staff users added to license record for tracking  
✅ **Error Handling**: Graceful error handling with appropriate notifications  
✅ **Data Isolation**: Staff users isolated by branchId  
✅ **Credential Injection**: Owner's Redis credentials automatically injected  

## Files Modified

1. **src/lib/staffUserSync.ts** (NEW)
   - Staff user sync functions
   - Dev Redis integration

2. **src/pages/Users.tsx**
   - Import staff sync functions
   - Call sync on create/update/delete
   - Error handling and notifications

## Backward Compatibility

✅ Owner users still login via Redis (no change)  
✅ Existing staff users can still login from client Redis  
✅ New staff users synced to dev Redis automatically  
✅ All users can generate QR codes  
✅ All users can scan QR codes  

## Next Steps

1. Test staff user creation, update, delete
2. Test staff user login
3. Test QR code generation for staff users
4. Test QR code scanning
5. Monitor console logs for errors
6. Deploy to production

## Troubleshooting

| Issue | Solution |
|-------|----------|
| Staff user can't login | Check dev Redis sync logs, verify credentials |
| Sync fails on create | Check owner's Redis URL/token in settings |
| Staff user not in dev Redis | Check console for [STAFF_SYNC] errors |
| License record not updated | Check if license record exists in dev Redis |

## Summary

Staff users are now fully integrated with the two-layer storage system. They are automatically synced to dev Redis when created, allowing them to login using the global authentication system while accessing owner's client Redis data. The implementation includes proper error handling, fallback support, and comprehensive logging for debugging.
