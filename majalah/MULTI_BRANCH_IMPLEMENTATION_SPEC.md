# Multi-Branch Data Isolation - Implementation Spec

## Requirements (Confirmed)

1. **User Assignment**: Owner assigns users to specific branches in User Management
   - On login, user automatically goes to their assigned branch
   - User can only see/access their assigned branch data
   
2. **Complete Isolation**: ALL data isolated per branch
   - Products: isolated per branch
   - Orders: isolated per branch
   - Categories: isolated per branch
   - Customers: isolated per branch
   - Even owner must select branch first, then see only that branch's data
   
3. **Existing Data Migration**: Auto-assign to first branch
   - All existing products without branchId → assign to first branch
   - All existing orders without branchId → assign to first branch
   - All existing categories without branchId → assign to first branch
   - All existing customers without branchId → assign to first branch

---

## Implementation Phases

### Phase 1: Data Model Changes
**File**: `src/types/index.ts`

**Changes**:
- Make `branchId` REQUIRED in: Product, Order, Category, Customer
- Add `branchId` to ActivityLog (already has it, just verify)
- Update User model: add `assignedBranchId?: string` (optional, for future multi-branch users)

### Phase 2: Storage Layer - Local Storage
**File**: `src/storage/local.ts`

**Changes**:
- Update `getProducts()` → add `branchId` filter parameter
- Update `createProduct()` → enforce branchId
- Update `getOrders()` → add `branchId` filter parameter
- Update `createOrder()` → enforce branchId
- Update `getCategories()` → add `branchId` filter parameter
- Update `createCategory()` → enforce branchId
- Update `getCustomers()` → add `branchId` filter parameter
- Update `createCustomer()` → enforce branchId
- Add migration function: `migrateDataToBranch(branchId)` for existing data

### Phase 3: Storage Layer - Redis
**File**: `src/storage/redis.ts`

**Changes**:
- Update Redis key patterns:
  - `products:branch:{branchId}` (instead of just `products`)
  - `orders:branch:{branchId}` (instead of just `orders`)
  - `categories:branch:{branchId}` (instead of just `categories`)
  - `customers:branch:{branchId}` (instead of just `customers`)
- Update `getProducts()` → query `products:branch:{branchId}`
- Update `createProduct()` → store in `products:branch:{branchId}`
- Same for orders, categories, customers
- Add migration function: `migrateDataToBranch(branchId)` for existing data

### Phase 4: Store Layer
**File**: `src/store/useStore.ts`

**Changes**:
- Update `loadProducts()` → filter by currentBranch (throw error if no branch)
- Update `loadOrders()` → filter by currentBranch (throw error if no branch)
- Update `loadCategories()` → filter by currentBranch (throw error if no branch)
- Update `loadCustomers()` → filter by currentBranch (throw error if no branch)
- Update `createProduct()` → set branchId = currentBranch
- Update `createOrder()` → set branchId = currentBranch
- Update `createCategory()` → set branchId = currentBranch
- Update `createCustomer()` → set branchId = currentBranch
- Add `setCurrentBranch()` handler → reload all data when branch changes
- Add validation: throw error if currentBranch is null before operations
- Update `initialize()` → auto-set currentBranch from user.assignedBranchId

### Phase 5: UI Layer - Login Flow
**File**: `src/pages/Login.tsx`

**Changes**:
- After successful login, check if user has assignedBranchId
- If yes: auto-set currentBranch = assignedBranchId
- If no: redirect to branch selection page (or show error)
- Load user's branches and set first one as default

### Phase 6: UI Layer - Branch Selection
**File**: `src/components/Layout.tsx`

**Changes**:
- Make branch selector REQUIRED (not optional)
- Show error if no branch selected
- Reload all data when branch changes
- Disable operations if no branch selected

### Phase 7: UI Layer - All Data Pages
**Files**: 
- `src/pages/Products.tsx`
- `src/pages/Orders.tsx`
- `src/pages/Inventory.tsx`
- `src/pages/Customers.tsx`
- `src/pages/Reports.tsx`
- `src/pages/Dashboard.tsx`
- `src/pages/POS.tsx`
- `src/pages/Tables.tsx`

**Changes**:
- Add useEffect to reload data when currentBranch changes
- Add validation: show error if no branch selected
- Add branch info in page header
- Prevent operations if no branch selected

### Phase 8: Migration & Cleanup
**File**: `src/lib/branchMigration.ts` (new file)

**Changes**:
- Create migration function to handle existing data
- For each user: get their first branch
- For each product/order/category/customer without branchId: assign to first branch
- Run migration on app initialization (one-time)

---

## Execution Order

1. **Phase 1**: Update types (safe, no logic changes)
2. **Phase 2 & 3**: Update storage layers (foundation)
3. **Phase 4**: Update store (enforce rules)
4. **Phase 5**: Update login flow (auto-assign branch)
5. **Phase 6 & 7**: Update UI (show branch requirement)
6. **Phase 8**: Run migration (data cleanup)

---

## Key Implementation Details

### Auto-Assign Branch on Login
```typescript
// In Login.tsx after successful auth
const user = await authenticate(email, password);
const userBranches = await getUserBranches(user.id);
if (userBranches.length === 0) {
  throw new Error('User tidak memiliki branch yang di-assign');
}
const assignedBranch = userBranches[0]; // First branch
setCurrentBranch(assignedBranch.id);
```

### Enforce branchId in Create Operations
```typescript
// In useStore.ts
createProduct: async (product) => {
  if (!get().currentBranch) {
    throw new Error('Pilih cabang terlebih dahulu');
  }
  const productWithBranch = {
    ...product,
    branchId: get().currentBranch, // ENFORCE
  };
  return storage.createProduct(productWithBranch);
}
```

### Filter by Branch in Load Operations
```typescript
// In useStore.ts
loadProducts: async () => {
  if (!get().currentBranch) {
    throw new Error('Pilih cabang terlebih dahulu');
  }
  const products = await storage.getProducts(get().currentBranch);
  set({ products });
}
```

### Reload Data on Branch Change
```typescript
// In useStore.ts
setCurrentBranch: (branchId) => {
  set({ currentBranch: branchId });
  // Reload all data for new branch
  get().loadProducts();
  get().loadOrders();
  get().loadCategories();
  get().loadCustomers();
}
```

---

## Testing Checklist

- [ ] Create product in Branch A, verify not visible in Branch B
- [ ] Create order in Branch A, verify not visible in Branch B
- [ ] Create category in Branch A, verify not visible in Branch B
- [ ] Create customer in Branch A, verify not visible in Branch B
- [ ] Switch branches, verify all data changes immediately
- [ ] Login with user assigned to Branch A, auto-goes to Branch A
- [ ] Cannot create product without branch selected
- [ ] Existing data auto-migrated to first branch
- [ ] Owner can switch branches and see different data
- [ ] Manager can only see assigned branch
- [ ] Cashier can only see assigned branch
- [ ] Reports show correct branch data
- [ ] Dashboard shows correct branch metrics
- [ ] Sync respects branch boundaries

---

## Error Handling

**Errors to throw**:
- "Pilih cabang terlebih dahulu" (Select branch first)
- "User tidak memiliki branch yang di-assign" (User has no assigned branch)
- "Cabang tidak ditemukan" (Branch not found)
- "Anda tidak memiliki akses ke cabang ini" (No access to this branch)

---

## Performance Considerations

- Redis: Use branch-specific keys to avoid loading all data
- Local Storage: Filter in-memory (acceptable for small datasets)
- Sync: Only sync data for current branch
- Queries: Always include branchId filter

---

## Rollback Plan

If something breaks:
1. Keep backup of old data (before migration)
2. Can restore by removing branchId filter temporarily
3. Re-run migration if needed

---

## Status

Ready to start Phase 1 (Type changes).
