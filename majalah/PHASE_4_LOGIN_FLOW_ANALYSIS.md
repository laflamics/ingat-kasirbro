# Phase 4: Login Flow Analysis & Design

## Current State

### What's Already There
The Login.tsx already has some branch logic:
```typescript
// Check branches assigned to user
const { getUserBranches } = useStore.getState();
const branches = await getUserBranches(user.id);

// All users (including owner) start at POS
if (branches && branches.length === 1) {
  // Single branch: auto-redirect to POS with branch selected
  const { setCurrentBranch } = useStore.getState();
  setCurrentBranch(branches[0].id);
  navigate('/pos', { state: { branchId: branches[0].id } });
} else if (branches && branches.length > 1) {
  // Multiple branches: redirect to branch selection
  navigate('/branch-selection');
} else {
  // No branches: redirect to POS (default behavior)
  navigate('/pos');
}
```

### What's Missing
1. **User.branchId field**: Currently optional (`branchId?: string`)
2. **Branch selection page**: `/branch-selection` route doesn't exist
3. **Error handling**: What if user has no branches assigned?
4. **Owner behavior**: Should owner auto-select first branch or see all?

---

## Proposed Login Flow (Phase 4)

### Scenario 1: User with Single Branch (Cashier/Manager)
```
1. User logs in with email/password
2. System fetches user from storage
3. Check: Does user have assignedBranchId?
   YES → Go to step 5
   NO → Go to step 4
4. Fetch user's branches from Branches table
   - If 1 branch: Use that branch
   - If >1 branch: Show branch selection page
   - If 0 branches: Show error "Anda tidak memiliki cabang yang di-assign"
5. setCurrentBranch(assignedBranchId)
6. Redirect to /pos
7. All data loads filtered by branch
```

### Scenario 2: Owner with Multiple Branches
```
1. Owner logs in
2. System fetches owner from storage
3. Check: Does owner have assignedBranchId?
   YES → Go to step 5
   NO → Go to step 4
4. Fetch owner's branches (all branches they own)
   - If 1 branch: Use that branch
   - If >1 branch: Show branch selection page
   - If 0 branches: Show error "Anda belum membuat cabang"
5. setCurrentBranch(selectedBranchId)
6. Redirect to /dashboard or /pos
7. All data loads filtered by branch
```

### Scenario 3: User with No Branches
```
1. User logs in
2. System fetches user
3. Check branches
4. No branches found
5. Show error: "Anda tidak memiliki cabang yang di-assign. Hubungi admin."
6. Stay on login page
```

---

## Implementation Strategy

### Option A: Use User.branchId (Simpler)
**Pros:**
- Simple: Just check user.branchId on login
- Fast: No extra database query
- Clear: User assigned to ONE branch

**Cons:**
- Owner can only access one branch at a time
- Need to update User model

**Flow:**
```typescript
const user = await login(email, password);
if (!user.branchId) {
  throw new Error('User tidak memiliki cabang yang di-assign');
}
setCurrentBranch(user.branchId);
navigate('/pos');
```

### Option B: Use Branches Table (More Flexible)
**Pros:**
- Flexible: User can have multiple branches
- Future-proof: Can support multi-branch users
- Owner can switch between branches

**Cons:**
- Extra query: Need to fetch branches
- More complex: Need branch selection page
- Slower: Additional database call

**Flow:**
```typescript
const user = await login(email, password);
const branches = await getUserBranches(user.id);

if (branches.length === 0) {
  throw new Error('User tidak memiliki cabang yang di-assign');
}

if (branches.length === 1) {
  setCurrentBranch(branches[0].id);
  navigate('/pos');
} else {
  // Show branch selection page
  navigate('/branch-selection', { state: { branches } });
}
```

---

## My Recommendation: **Option B** (Current Implementation)

**Why?**
1. Already partially implemented in Login.tsx
2. More flexible for future multi-branch users
3. Owner can switch branches without re-login
4. Aligns with your requirement: "owner pun dia pilih branch dlu"

---

## What Needs to Be Done

### 1. Update User Model (Optional but Recommended)
Add `assignedBranchId` field to User:
```typescript
interface User {
  // ... existing fields
  assignedBranchId?: string; // Primary branch (for quick access)
  // ... rest
}
```

**Why?** For future optimization - can auto-select primary branch if user has many.

### 2. Create Branch Selection Page
**File**: `src/pages/BranchSelection.tsx`

**Features:**
- Show list of user's branches
- Allow selection
- Auto-redirect to /pos after selection
- Show error if no branches

**UI:**
```
┌─────────────────────────────────┐
│   Pilih Cabang Anda             │
├─────────────────────────────────┤
│ ☐ Cabang Jakarta Pusat          │
│ ☐ Cabang Jakarta Selatan        │
│ ☐ Cabang Bandung                │
├─────────────────────────────────┤
│        [Lanjutkan]              │
└─────────────────────────────────┘
```

### 3. Update Login.tsx
**Changes:**
- After successful login, check branches
- If 1 branch: auto-select and go to /pos
- If >1 branch: go to /branch-selection
- If 0 branches: show error

**Code:**
```typescript
const user = await login(email, password);
setCurrentUser(user);

const { getUserBranches, setCurrentBranch } = useStore.getState();
const branches = await getUserBranches(user.id);

if (!branches || branches.length === 0) {
  throw new Error('[LOGIN] User tidak memiliki cabang yang di-assign');
}

if (branches.length === 1) {
  setCurrentBranch(branches[0].id);
  navigate('/pos');
} else {
  navigate('/branch-selection', { state: { branches } });
}
```

### 4. Add Route in App.tsx
```typescript
<Route
  path="/branch-selection"
  element={<BranchSelection />}
/>
```

### 5. Update Layout.tsx
**Changes:**
- Make branch selector REQUIRED (not optional)
- Show error if no branch selected
- Disable operations if no branch selected

---

## Error Scenarios

### Error 1: User has no branches
```
Message: "Anda tidak memiliki cabang yang di-assign. Hubungi admin."
Action: Stay on login page, show error
```

### Error 2: Branch not found
```
Message: "Cabang tidak ditemukan"
Action: Show error, allow re-selection
```

### Error 3: No branch selected
```
Message: "Pilih cabang terlebih dahulu"
Action: Disable all operations, show error in UI
```

---

## Data Flow Diagram

```
┌──────────────────┐
│  Login Page      │
│  Email/Password  │
└────────┬─────────┘
         │
         ▼
┌──────────────────────────────┐
│  Authenticate User           │
│  (Check email/password)      │
└────────┬─────────────────────┘
         │
         ▼
┌──────────────────────────────┐
│  Fetch User Branches         │
│  (Query Branches table)      │
└────────┬─────────────────────┘
         │
    ┌────┴────┐
    │          │
    ▼          ▼
┌────────┐  ┌──────────────┐
│ 1 Br   │  │ >1 Branches  │
└───┬────┘  └──────┬───────┘
    │              │
    ▼              ▼
┌────────────┐  ┌──────────────────┐
│ Auto-sel   │  │ Branch Selection │
│ Go to /pos │  │ Page             │
└────────────┘  └────────┬─────────┘
                         │
                         ▼
                ┌──────────────────┐
                │ User Selects     │
                │ Branch           │
                └────────┬─────────┘
                         │
                         ▼
                ┌──────────────────┐
                │ setCurrentBranch │
                │ Go to /pos       │
                └────────┬─────────┘
                         │
                         ▼
                ┌──────────────────┐
                │ Load Data for    │
                │ Selected Branch  │
                └──────────────────┘
```

---

## Questions to Clarify

1. **Should owner see all branches or only assigned ones?**
   - Current: All branches they own
   - Alternative: Only branches with `ownerId = user.id`

2. **Should we add `assignedBranchId` to User model?**
   - Current: No (use Branches table)
   - Alternative: Yes (for optimization)

3. **What if user is assigned to branch but branch is deleted?**
   - Current: Show error
   - Alternative: Auto-assign to another branch

4. **Should branch selection be sticky (remember last selection)?**
   - Current: No (select every login)
   - Alternative: Yes (remember in localStorage)

---

## Summary

**Phase 4 Implementation:**
1. Create `BranchSelection.tsx` page
2. Update `Login.tsx` to check branches
3. Add route in `App.tsx`
4. Update `Layout.tsx` to require branch
5. Add error handling for all scenarios

**Estimated Time**: 1-2 hours

**Files to Create/Modify:**
- ✅ `src/pages/BranchSelection.tsx` (new)
- ✅ `src/pages/Login.tsx` (modify)
- ✅ `src/App.tsx` (modify)
- ✅ `src/components/Layout.tsx` (modify)

---

**Ready to implement?**
