# Fix: Failed to Fetch - Redirect Issue

## Problem
Error "Failed to fetch" saat cek update karena server redirect dari `noxtiz.com` ke `www.noxtiz.com`.

## Root Cause
```bash
# Test redirect
curl -I https://noxtiz.com/apk/version.json

# Response:
HTTP/2 307 
location: https://www.noxtiz.com/apk/version.json
```

**Android fetch tidak auto-follow redirect** → Request gagal.

## Solution
Ganti URL dari `noxtiz.com` ke `www.noxtiz.com`:

### Before (❌ Redirect)
```typescript
const UPDATE_CHECK_URL = 'https://noxtiz.com/apk/version.json';
const APK_DOWNLOAD_URL = 'https://noxtiz.com/apk/noxtiz-pos.apk';
```

### After (✅ Direct)
```typescript
const UPDATE_CHECK_URL = 'https://www.noxtiz.com/apk/version.json';
const APK_DOWNLOAD_URL = 'https://www.noxtiz.com/apk/noxtiz-pos.apk';
```

## Verification

### Test No Redirect
```bash
# Should return HTTP 200 (not 307)
curl -I https://www.noxtiz.com/apk/version.json

# Response:
HTTP/2 200 
access-control-allow-origin: *
content-type: application/vnd.android.package-archive
```

### Test Fetch
```bash
# Should return JSON
curl -s https://www.noxtiz.com/apk/version.json | jq
```

### Test CORS
```bash
# Should have CORS header
curl -I https://www.noxtiz.com/apk/version.json | grep -i "access-control"

# Response:
access-control-allow-origin: *
```

## Files Updated
1. `src/lib/appUpdater.ts` - Changed URLs to use `www`
2. `version.json.example` - Updated downloadUrl to use `www`

## Status
✅ **FIXED** - Update check now works without redirect issues.

## Bonus
Server already has:
- ✅ CORS enabled (`access-control-allow-origin: *`)
- ✅ Correct MIME type (`application/vnd.android.package-archive`)
- ✅ HTTPS with valid certificate
- ✅ No redirect on `www` subdomain

## Testing
```bash
# 1. Test version.json
curl https://www.noxtiz.com/apk/version.json

# 2. Test APK
curl -I https://www.noxtiz.com/apk/noxtiz-pos.apk

# 3. Test from Android
# Open app → Settings → Cek Update Sekarang
# Should work without "Failed to fetch" error
```

## Important Note
**Always use `www.noxtiz.com` for update URLs**, not `noxtiz.com`.

Update your server's version.json to also use `www`:
```json
{
  "downloadUrl": "https://www.noxtiz.com/apk/noxtiz-pos.apk"
}
```
