# Staff User Sync - Quick Reference

## What Changed

Staff users are now automatically synced to dev Redis when created/updated/deleted.

## Files

- **NEW**: `src/lib/staffUserSync.ts` - Staff sync functions
- **UPDATED**: `src/pages/Users.tsx` - Integrated staff sync

## How It Works

1. Owner creates staff user in Users page
2. User saved to client Redis
3. Staff sync triggered automatically
4. User synced to dev Redis with owner credentials
5. Staff user can now login via dev Redis

## Staff User Login

```
Email + Password
    ↓
Try dev Redis (succeeds)
    ↓
Get owner's Redis credentials
    ↓
Access owner's data
```

## Console Logs

**Create:**
```
[STAFF_SYNC] ✅ Staff user synced to dev Redis
```

**Update:**
```
[STAFF_SYNC] ✅ Staff user updated in dev Redis
```

**Delete:**
```
[STAFF_SYNC] ✅ Staff user deleted from dev Redis
```

## Error Handling

- Create fails: User still created, warning shown
- Update fails: User still updated, silent
- Delete fails: User still deleted, silent

## Testing

1. Create staff user → Check console logs
2. Login as staff user → Should succeed
3. Update staff user → Check console logs
4. Delete staff user → Check console logs
5. Generate QR code → Should work
6. Scan QR code → Should login

## Key Points

✅ Automatic sync on create/update/delete
✅ Fallback to client Redis if dev Redis fails
✅ Owner credentials injected automatically
✅ Data isolated by branchId
✅ No TypeScript errors
✅ Backward compatible
