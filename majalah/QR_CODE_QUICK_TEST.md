# QR Code Quick Test Guide

## What Was Fixed

✅ QR codes now easier to scan (error correction M instead of H)  
✅ QR codes larger (400x400 instead of 300x300)  
✅ Better decoding (browser-compatible instead of Buffer)  
✅ Faster scanning (FPS 15 instead of 10)  

## Quick Test (5 minutes)

### 1. Generate QR Code
```
1. npm run dev
2. Go to Users page
3. Click "Generate QR" for any staff user
4. Check console: should see [QR] logs
5. QR code should display clearly
```

### 2. Scan QR Code
```
1. Go to Login page
2. Click "QR" tab
3. Point camera at QR code
4. Should scan within 2-3 seconds
5. Check console: should see [LOGIN_QR] and [QR_DECODE] logs
6. Should login successfully
```

### 3. Check Logs
```
Open browser console (F12)
Filter for: [QR], [QR_DECODE], [LOGIN_QR]

Should see:
✅ [QR] Generating staff QR code
✅ [QR] ✅ QR code generated successfully
✅ [LOGIN_QR] QR code scanned
✅ [QR_DECODE] ✅ QR code decoded successfully
✅ [LOGIN_QR] ✅ QR login successful
```

## Expected Results

| Test | Before | After |
|------|--------|-------|
| Scan detection | Slow (10 FPS) | Fast (15 FPS) |
| QR size | 300x300 | 400x400 |
| Error correction | High (H) | Medium (M) |
| Decoding | Buffer (fails) | atob (works) |
| "No multiformat" error | Yes | No |
| "Invalid QR" error | Yes | No |

## Troubleshooting

| Issue | Solution |
|-------|----------|
| Still can't scan | Check lighting, try closer to camera |
| "No multiformat" error | Refresh page, try again |
| "Invalid QR" error | Regenerate QR code |
| Camera not working | Check permissions, refresh page |

## Files Changed

- `src/lib/qrCodeUtils.ts` - Better QR generation
- `src/lib/qrCodeDecoder.ts` - Better QR decoding
- `src/pages/Login.tsx` - Better QR scanning

## Next Steps

1. Test QR generation
2. Test QR scanning
3. Check console logs
4. If working, deploy to production
5. If issues, check troubleshooting section

---

**Status**: Ready to test ✅  
**All TypeScript errors**: Fixed ✅  
**All logging**: Implemented ✅
