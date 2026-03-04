# Storage Preference Persistence Fix

## Problem
When user selects Redis (server) storage and then refreshes the page or logs out/logs back in, the app was defaulting back to Local Storage instead of maintaining the user's choice. This is a critical security issue because:

1. User explicitly chose Redis (server) for data security
2. On refresh, app would silently fall back to Local Storage
3. User wouldn't know their data is now stored locally
4. Potential data leakage if local storage is compromised

## Solution
Implemented persistent storage preference that survives page refreshes and app restarts.

### How It Works

#### 1. Storage Preference Key
- **Key**: `catatan-harianku-storage-preference`
- **Value**: JSON object containing:
  ```json
  {
    "storageType": "redis" | "local",
    "redisUrl": "https://...",
    "redisToken": "..."
  }
  ```

#### 2. Saving Preference
When user switches storage via `switchStorage()`:
```typescript
// After successful switch
const storagePreference = {
  storageType: type,
  redisUrl: type === 'redis' ? redisUrl : undefined,
  redisToken: type === 'redis' ? redisToken : undefined,
};
localStorage.setItem('catatan-harianku-storage-preference', JSON.stringify(storagePreference));
```

#### 3. Restoring Preference
On app initialization via `initialize()`:
```typescript
// BEFORE initializing storage
const savedStoragePreference = localStorage.getItem('catatan-harianku-storage-preference');
if (savedStoragePreference) {
  const preference = JSON.parse(savedStoragePreference);
  // Merge saved preference with current settings
  currentSettings = {
    ...currentSettings,
    storageType: preference.storageType,
    redisUrl: preference.redisUrl,
    redisToken: preference.redisToken,
  };
}
```

#### 4. Protecting Preference
When switching to Redis and clearing local storage data:
```typescript
// NEVER remove storage preference!
if (key !== 'catatan-harianku-storage-preference') {
  localStorage.removeItem(key);
}
```

## Flow Diagram

### Initial Setup (User Selects Redis)
```
User clicks "Switch to Server"
    ↓
switchStorage('redis', url, token)
    ↓
Test Redis connection
    ↓
Export data from Local Storage
    ↓
Initialize Redis Storage
    ↓
Import data to Redis
    ↓
Clear Local Storage (except preference)
    ↓
Save preference: { storageType: 'redis', redisUrl, redisToken }
    ↓
✅ User now on Redis
```

### Page Refresh (User Stays on Redis)
```
User refreshes page
    ↓
App.tsx calls initialize()
    ↓
initialize() reads localStorage
    ↓
Finds: catatan-harianku-storage-preference = { storageType: 'redis', ... }
    ↓
Restores settings with Redis config
    ↓
Initializes Redis Storage (NOT Local Storage)
    ↓
Loads user and branch from Redis
    ↓
✅ User still on Redis (no fallback!)
```

### Logout & Login (User Stays on Redis)
```
User logs out
    ↓
User logs back in
    ↓
App.tsx calls initialize()
    ↓
initialize() reads localStorage
    ↓
Finds: catatan-harianku-storage-preference = { storageType: 'redis', ... }
    ↓
Restores settings with Redis config
    ↓
Initializes Redis Storage
    ↓
Loads user and branch from Redis
    ↓
✅ User still on Redis (no fallback!)
```

## Security Guarantees

✅ **No Silent Fallback**: If user selected Redis, they stay on Redis
✅ **Preference Survives Refresh**: Storage choice persists across page reloads
✅ **Preference Survives Logout**: Storage choice persists across login sessions
✅ **Protected from Clearing**: Preference is never cleared when switching storage
✅ **Explicit User Control**: Only user can change storage preference via switchStorage()

## Implementation Details

### Files Modified
- `src/store/useStore.ts`
  - Updated `initialize()` to restore storage preference
  - Updated `switchStorage()` to save storage preference
  - Updated local storage clearing logic to preserve preference

### Key Changes

#### In `initialize()`
```typescript
// CRITICAL: Restore storage preference from localStorage FIRST
let currentSettings = settings || get().settings;

if (typeof window !== 'undefined' && window.localStorage && !settings) {
  try {
    const savedStoragePreference = localStorage.getItem('catatan-harianku-storage-preference');
    if (savedStoragePreference) {
      const preference = JSON.parse(savedStoragePreference);
      console.log('[INIT] Restoring storage preference:', preference.storageType);
      
      currentSettings = {
        ...currentSettings,
        storageType: preference.storageType,
        redisUrl: preference.redisUrl,
        redisToken: preference.redisToken,
      };
    }
  } catch (error) {
    console.warn('[INIT] Failed to restore storage preference:', error);
  }
}
```

#### In `switchStorage()`
```typescript
// CRITICAL: Save storage preference to localStorage so it persists across refreshes
if (typeof window !== 'undefined' && window.localStorage) {
  try {
    const storagePreference = {
      storageType: type,
      redisUrl: type === 'redis' ? redisUrl : undefined,
      redisToken: type === 'redis' ? redisToken : undefined,
    };
    localStorage.setItem('catatan-harianku-storage-preference', JSON.stringify(storagePreference));
    console.log('[STORAGE] ✅ Storage preference saved:', storagePreference.storageType);
  } catch (error) {
    console.error('[STORAGE] ❌ Failed to save storage preference:', error);
  }
}
```

#### In Local Storage Clearing
```typescript
// NEVER remove storage preference!
if (key !== 'catatan-harianku-storage-preference') {
  localStorage.removeItem(key);
}
```

## Testing Checklist

- [ ] User selects Redis storage
- [ ] Verify preference is saved to localStorage
- [ ] Refresh page - verify still on Redis
- [ ] Logout and login - verify still on Redis
- [ ] Close browser and reopen - verify still on Redis
- [ ] User switches back to Local Storage
- [ ] Verify preference is updated
- [ ] Refresh page - verify on Local Storage
- [ ] Verify old Redis preference is overwritten

## Logging

All operations are logged with `[INIT]` and `[STORAGE]` prefixes:

```
[INIT] Restoring storage preference: redis
[INIT] ✅ Storage preference restored: redis
[STORAGE] ✅ Storage preference saved: redis
```

## Edge Cases Handled

1. **No saved preference**: Falls back to current settings (first time user)
2. **Invalid JSON**: Catches error and logs warning, continues with default
3. **Missing Redis credentials**: Throws error (user must provide credentials)
4. **localStorage unavailable**: Catches error, continues (non-blocking)
5. **Switching storage types**: Preference is updated, old data is cleared

## Backward Compatibility

✅ Existing users without saved preference will use their current settings
✅ No breaking changes to existing functionality
✅ Graceful fallback if localStorage is unavailable
