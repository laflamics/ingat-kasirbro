# Multi-Branch Data Isolation Architecture Plan

## Current State Analysis

### ✅ What's Already Working
1. **Branch Management**: Branches page exists with CRUD operations
2. **Branch Selection**: Layout has branch dropdown selector
3. **Auth Separation**: Auth via Upstash Redis (centralized, no fallback)
4. **Storage Separation**: Local vs Redis per user choice
5. **Branch Field in Models**: Products, Orders, ActivityLogs have optional `branchId` field

### ❌ What's Missing (The Problem)
1. **No Data Filtering by Branch**: When user selects Branch A, they still see ALL products/orders/categories from ALL branches
2. **No Branch Enforcement**: Products created in Branch A are visible in Branch B
3. **No Branch Isolation**: Data operations don't filter by `currentBranch`
4. **No Branch Validation**: No check that user can only access their assigned branch data
5. **No Branch Sync**: Multi-branch sync events not properly isolated

---

## The Architecture We Need

### Level 1: Data Model Enhancement
```
Current:
- Product { id, name, price, branchId? }  ← branchId is OPTIONAL
- Order { id, items, branchId? }          ← branchId is OPTIONAL
- Category { id, name }                   ← NO branchId at all

Needed:
- Product { id, name, price, branchId }   ← branchId is REQUIRED
- Order { id, items, branchId }           ← branchId is REQUIRED
- Category { id, name, branchId }         ← branchId is REQUIRED
- User { id, username, branchId? }        ← Can be assigned to specific branch
```

### Level 2: Storage Layer (Redis & Local)
```
Current Redis Keys:
- products:all
- orders:all
- categories:all

Needed Redis Keys (Branch-Isolated):
- products:branch:{branchId}
- orders:branch:{branchId}
- categories:branch:{branchId}
- products:all (for owner/admin cross-branch view)
- orders:all (for owner/admin cross-branch view)
```

### Level 3: Store Layer (useStore.ts)
```
Current:
- loadProducts() → returns ALL products
- createProduct(data) → no branchId enforcement

Needed:
- loadProducts(branchId?) → returns products for current branch only
- createProduct(data) → MUST include branchId = currentBranch
- getProductsByBranch(branchId) → explicit branch query
- getProductsAcrossBranches() → only for owner/admin
```

### Level 4: UI Layer (Pages)
```
Current:
- Products page shows all products
- Orders page shows all orders
- No branch filter visible

Needed:
- Products page filters by currentBranch automatically
- Orders page filters by currentBranch automatically
- Branch selector in header changes what data is shown
- Cannot create product without currentBranch set
```

---

## Implementation Strategy (Step by Step)

### Phase 1: Data Model & Types
**Files to modify:**
- `src/types/index.ts`

**Changes:**
1. Make `branchId` REQUIRED in Product, Order, Category
2. Add validation that branchId must match currentBranch
3. Add type for BranchData (products, orders, categories per branch)

### Phase 2: Storage Layer
**Files to modify:**
- `src/storage/base.ts` (interface)
- `src/storage/local.ts` (LocalStorage implementation)
- `src/storage/redis.ts` (Redis implementation)

**Changes:**
1. Update `getProducts()` to accept optional `branchId` parameter
2. Update `createProduct()` to enforce branchId
3. Update `getOrders()` to accept optional `branchId` parameter
4. Update `getCategories()` to accept optional `branchId` parameter
5. Implement branch-specific key patterns in Redis
6. Add migration logic for existing data (set branchId = null for old data)

### Phase 3: Store Layer (useStore.ts)
**Files to modify:**
- `src/store/useStore.ts`

**Changes:**
1. Update `loadProducts()` to filter by currentBranch
2. Update `loadOrders()` to filter by currentBranch
3. Update `loadCategories()` to filter by currentBranch
4. Add `getProductsAcrossBranches()` for owner/admin
5. Add `getOrdersAcrossBranches()` for owner/admin
6. Add validation in create/update methods to enforce branchId
7. Add branch change handler to reload data when branch changes

### Phase 4: UI Layer (Pages)
**Files to modify:**
- `src/pages/Products.tsx`
- `src/pages/Orders.tsx`
- `src/pages/Inventory.tsx`
- `src/pages/Reports.tsx`
- `src/pages/Dashboard.tsx`
- `src/pages/POS.tsx`
- `src/pages/Tables.tsx`
- `src/pages/Customers.tsx`

**Changes:**
1. Add useEffect to reload data when currentBranch changes
2. Add branch filter UI (optional, for owner/admin)
3. Add validation that currentBranch is set before operations
4. Show current branch in page header
5. Prevent operations if no branch selected

### Phase 5: Sync & Validation
**Files to modify:**
- `src/storage/redis.ts` (sync logic)
- `src/store/useStore.ts` (sync handlers)

**Changes:**
1. Update sync events to include branchId
2. Filter sync events by branch
3. Add branch validation in sync handlers
4. Prevent cross-branch data leakage in sync

---

## Data Flow Example

### Scenario: User switches from Branch A to Branch B

**Current (BROKEN):**
```
1. User clicks Branch B in dropdown
2. setCurrentBranch('branch-b')
3. Products page still shows Branch A products
4. User creates product → goes to Branch A (wrong!)
```

**After Implementation (FIXED):**
```
1. User clicks Branch B in dropdown
2. setCurrentBranch('branch-b')
3. useEffect triggers in Products page
4. loadProducts() called with currentBranch = 'branch-b'
5. Storage queries: products:branch:branch-b
6. Products page shows ONLY Branch B products
7. User creates product → branchId = 'branch-b' (enforced)
```

---

## Key Principles

1. **No Fallback**: If branchId is missing, throw error (don't default to all branches)
2. **Explicit Filtering**: Every data load must specify branch
3. **Enforcement**: branchId must be set before any data operation
4. **Validation**: Check user has access to branch before loading
5. **Consistency**: Same pattern across all data types (products, orders, categories)
6. **Owner Override**: Owner/admin can see all branches (with explicit flag)

---

## Testing Checklist

- [ ] Create product in Branch A, verify not visible in Branch B
- [ ] Create order in Branch A, verify not visible in Branch B
- [ ] Switch branches, verify data changes immediately
- [ ] Owner can see all branches data
- [ ] Manager can only see assigned branch
- [ ] Cashier can only see assigned branch
- [ ] Sync doesn't leak data between branches
- [ ] Reports show correct branch data
- [ ] Dashboard shows correct branch metrics
- [ ] No orphaned data (all records have branchId)

---

## Risk Assessment

**High Risk:**
- Data migration (existing products without branchId)
- Sync conflicts between branches
- Owner/admin cross-branch queries

**Medium Risk:**
- Performance (more filtering queries)
- User experience (branch selection required)

**Low Risk:**
- Type safety (TypeScript will catch issues)
- Auth (already separated)

---

## Recommendation

**Start with Phase 1-2** (data model + storage layer) to establish the foundation.
Then **Phase 3** (store layer) to enforce the rules.
Finally **Phase 4-5** (UI + sync) to complete the implementation.

This ensures data integrity from the ground up, not patching UI later.

---

## Questions to Clarify

1. Should cashier see only their assigned branch or all branches?
2. Should manager see only their assigned branch or all branches?
3. Should owner see all branches by default or need to select?
4. What happens to existing data without branchId? (Set to null? Set to first branch?)
5. Should categories be shared across branches or isolated per branch?
6. Should customers be shared across branches or isolated?
7. Should users be assigned to one branch or multiple branches?
