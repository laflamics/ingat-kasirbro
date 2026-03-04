# Auth, License & Branch Integration Analysis

## Current Architecture

### 1. Auth Flow (Upstash Redis - Centralized)
```
Login Page
  ↓
authenticateWithRedis(email)
  ↓
Fetch from Upstash Redis:
  - User Account Record (by email)
  - License Record (fallback)
  ↓
Return User object with:
  - id, email, role, permissions
  - licenseCode, licenseStatus, licenseExpiresAt
  - licenseData (for settings)
  ↓
setCurrentUser(user)
  ↓
Persist to localStorage
```

**Key Points:**
- ✅ Auth is WAJIB via Upstash Redis (no fallback to local)
- ✅ License data comes from Redis
- ✅ User object includes license info
- ✅ No password needed (Redis-based auth)

### 2. License Flow
```
User logs in
  ↓
licenseData extracted from Redis
  ↓
persistLicenseSettings(licenseData)
  ↓
Update app settings with:
  - licenseCode
  - licenseStatus
  - licenseExpiresAt
  - licenseMessage
  ↓
LicenseOverlay checks status
  ↓
Show warning if expired/trial
```

**Key Points:**
- ✅ License synced from Redis on login
- ✅ License status checked in LicenseOverlay component
- ✅ User can't use app if license expired

### 3. Branch Assignment (NEW)
```
User logs in
  ↓
User object loaded from Redis
  ↓
Check: Does user have branches?
  ↓
If 1 branch: Auto-select
If >1 branch: Show selection page
If 0 branches: Show error
  ↓
setCurrentBranch(branchId)
  ↓
All data loads filtered by branch
```

---

## The Problem: How Do They Connect?

### Current State
1. **Auth**: User authenticated via Redis ✅
2. **License**: License loaded from Redis ✅
3. **Branch**: Branch assignment... WHERE?

### Questions
1. **Where is branch assignment stored?**
   - Option A: In User object (Redis)
   - Option B: In separate Branches table (local/Redis)
   - Option C: In User model (local storage)

2. **Who assigns branches to users?**
   - Owner in "Users" page?
   - Owner in "Branches" page?
   - Admin?

3. **Can user have multiple branches?**
   - Yes (current implementation)
   - No (simpler)

4. **Is branch assignment part of license?**
   - Yes (license includes branch limit)
   - No (separate from license)

---

## Proposed Solution: Hybrid Approach

### Architecture
```
┌─────────────────────────────────────────────────────────┐
│                  UPSTASH REDIS (Auth)                   │
│  - User Account Record (email, name, phone)             │
│  - License Record (code, status, expiry)                │
│  - NO branch data (too complex for Redis)               │
└─────────────────────────────────────────────────────────┘
                         │
                         ▼
┌─────────────────────────────────────────────────────────┐
│              LOCAL/REDIS STORAGE (Data)                 │
│  - Branches table (id, name, location, ownerId)         │
│  - User-Branch mapping (userId, branchId)               │
│  - Products, Orders, Categories (per branch)            │
└─────────────────────────────────────────────────────────┘
```

### Login Flow (Integrated)
```
1. User enters email/password
2. authenticateWithRedis(email)
   - Fetch user from Upstash Redis
   - Fetch license from Upstash Redis
   - Return user object with license data
3. setCurrentUser(user)
   - Persist to localStorage
   - Sync license settings
4. Check branches
   - Query Branches table (local/Redis storage)
   - Filter by userId
5. Branch selection
   - If 1 branch: Auto-select
   - If >1 branch: Show selection page
   - If 0 branches: Show error
6. setCurrentBranch(branchId)
   - Auto-reload all data
   - User sees branch-specific data
```

---

## Implementation Strategy

### Step 1: Keep Auth & License as-is ✅
- Auth via Upstash Redis (no changes)
- License via Upstash Redis (no changes)
- User object includes license data (no changes)

### Step 2: Add Branch Assignment
**Where to store?**
- **Branches table**: Already exists (id, name, location, ownerId, managers)
- **User-Branch mapping**: Need to add

**How to assign?**
- Owner goes to "Users" page
- Click on user
- Select branches to assign
- Save

**How to query?**
```typescript
const branches = await getUserBranches(userId);
// Returns: Branch[] for this user
```

### Step 3: Update Login Flow
```typescript
// After authenticateWithRedis
const user = await login(email);
setCurrentUser(user);

// NEW: Check branches
const branches = await getUserBranches(user.id);

if (branches.length === 0) {
  throw new Error('User tidak memiliki cabang yang di-assign');
}

if (branches.length === 1) {
  setCurrentBranch(branches[0].id);
  navigate('/pos');
} else {
  navigate('/branch-selection', { state: { branches } });
}
```

### Step 4: Update User Management Page
**Add branch assignment UI:**
- Show user list
- For each user: Show assigned branches
- Allow add/remove branches
- Save to Branches table

---

## Data Flow Diagram

```
┌──────────────────────────────────────────────────────────┐
│                    LOGIN PAGE                            │
│              Email: user@example.com                     │
└────────────────────┬─────────────────────────────────────┘
                     │
                     ▼
        ┌────────────────────────────┐
        │ authenticateWithRedis()    │
        │ (Upstash Redis)            │
        └────────────┬───────────────┘
                     │
        ┌────────────┴────────────┐
        ▼                         ▼
   ┌─────────────┐         ┌──────────────┐
   │ User Account│         │ License      │
   │ Record      │         │ Record       │
   └─────────────┘         └──────────────┘
        │                         │
        └────────────┬────────────┘
                     │
                     ▼
        ┌────────────────────────────┐
        │ Return User Object         │
        │ + License Data             │
        └────────────┬───────────────┘
                     │
                     ▼
        ┌────────────────────────────┐
        │ setCurrentUser(user)       │
        │ persistLicenseSettings()   │
        └────────────┬───────────────┘
                     │
                     ▼
        ┌────────────────────────────┐
        │ getUserBranches(userId)    │
        │ (Local/Redis Storage)      │
        └────────────┬───────────────┘
                     │
        ┌────────────┴────────────┐
        │                         │
    ┌───▼────┐            ┌──────▼──────┐
    │ 1 Br   │            │ >1 Branches │
    └───┬────┘            └──────┬──────┘
        │                        │
        ▼                        ▼
   ┌─────────┐         ┌──────────────────┐
   │ Auto-   │         │ Branch Selection │
   │ select  │         │ Page             │
   └────┬────┘         └────────┬─────────┘
        │                       │
        └───────────┬───────────┘
                    │
                    ▼
        ┌────────────────────────────┐
        │ setCurrentBranch(branchId) │
        │ Auto-reload all data       │
        └────────────┬───────────────┘
                     │
                     ▼
        ┌────────────────────────────┐
        │ Navigate to /pos            │
        │ Show branch-specific data   │
        └────────────────────────────┘
```

---

## Key Principles

### Auth (Upstash Redis)
- ✅ WAJIB via Upstash Redis
- ✅ No fallback to local storage
- ✅ Email-based authentication
- ✅ License data included

### License (Upstash Redis)
- ✅ Synced from Redis on login
- ✅ Checked in LicenseOverlay
- ✅ Prevents use if expired
- ✅ Shows trial/active/expired status

### Branch (Local/Redis Storage)
- ✅ Stored in Branches table
- ✅ User-Branch mapping
- ✅ Owner assigns branches to users
- ✅ User selects branch on login
- ✅ All data filtered by branch

---

## Files to Modify

### Phase 4: Login Flow
1. **src/pages/Login.tsx**
   - Add branch checking after auth
   - Add branch selection logic
   - Add error handling

2. **src/pages/BranchSelection.tsx** (new)
   - Show user's branches
   - Allow selection
   - Redirect to /pos

3. **src/App.tsx**
   - Add /branch-selection route

### Phase 5: User Management
1. **src/pages/Users.tsx**
   - Add branch assignment UI
   - Show assigned branches
   - Allow add/remove

2. **src/store/useStore.ts**
   - Add assignBranchToUser()
   - Add removeBranchFromUser()

---

## Summary

**Auth & License**: Keep as-is (Upstash Redis)
**Branch Assignment**: Add to Branches table (local/Redis)
**Login Flow**: Check branches after auth, then select

**Result:**
1. User logs in via Redis ✅
2. License synced from Redis ✅
3. Branches fetched from storage ✅
4. User selects branch ✅
5. All data filtered by branch ✅

---

## Questions to Confirm

1. **Should branch assignment be in User model or separate table?**
   - Current: Separate Branches table (more flexible)
   - Alternative: User.branchId (simpler)

2. **Can user have multiple branches?**
   - Current: Yes (via Branches table)
   - Alternative: No (User.branchId only)

3. **Who assigns branches?**
   - Current: Owner in Users page
   - Alternative: Admin in Branches page

4. **Should license include branch limit?**
   - Current: No (separate)
   - Alternative: Yes (license.maxBranches)

---

**Ready to implement Phase 4?**
