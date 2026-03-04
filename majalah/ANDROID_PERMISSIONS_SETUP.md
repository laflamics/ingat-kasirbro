# Android Permissions Setup Guide

## Overview
APK memerlukan beberapa permissions untuk fitur-fitur penting:
- **Camera** - Untuk QR code scanning
- **Bluetooth** - Untuk thermal printer
- **Storage** - Untuk save PDF/Excel export

## Permissions Added

### AndroidManifest.xml
```xml
<uses-permission android:name="android.permission.INTERNET"/>
<uses-permission android:name="android.permission.BLUETOOTH" />
<uses-permission android:name="android.permission.BLUETOOTH_ADMIN" />
<uses-permission android:name="android.permission.BLUETOOTH_CONNECT" />
<uses-permission android:name="android.permission.BLUETOOTH_SCAN" />
<uses-permission android:name="android.permission.CAMERA" />
<uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" />
<uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" />
<uses-permission android:name="android.permission.MANAGE_EXTERNAL_STORAGE" />
```

### capacitor.config.ts
```typescript
plugins: {
  Camera: {
    permissions: ['camera'],
  },
  Filesystem: {
    permissions: ['read', 'write'],
  },
}
```

## Runtime Permissions (Android 6+)

### Permission Manager
File: `src/lib/permissionManager.ts`

Provides utility functions:
- `requestCameraPermission()` - Request camera access
- `requestStoragePermission()` - Request storage access
- `requestAllPermissions()` - Request all permissions
- `checkCameraPermission()` - Check if camera permission granted
- `checkStoragePermission()` - Check if storage permission granted
- `saveFileToStorage()` - Save file to device storage

### Usage Examples

#### Camera Permission (QR Scanning)
```typescript
import { requestCameraPermission } from '@/lib/permissionManager';

const granted = await requestCameraPermission();
if (granted) {
  // Initialize QR scanner
} else {
  // Show error message
}
```

#### Storage Permission (Export)
```typescript
import { requestStoragePermission } from '@/lib/permissionManager';

const granted = await requestStoragePermission();
if (granted) {
  // Export to Excel/PDF
} else {
  // Show error message
}
```

#### Save File
```typescript
import { saveFileToStorage } from '@/lib/permissionManager';

const uri = await saveFileToStorage(
  'report.xlsx',
  excelBlob,
  'DOWNLOADS'
);
```

## Implementation in Pages

### Login.tsx (Camera Permission)
- Requests camera permission when QR tab is selected
- Shows error if permission denied
- Falls back to email login

### Reports.tsx (Storage Permission)
- Requests storage permission before export
- Shows alert if permission denied
- Supports Excel export to Downloads folder

## Permission Behavior by Android Version

### Android 5 (API 21)
- Permissions granted at install time
- No runtime permission dialog

### Android 6-10 (API 23-29)
- Runtime permissions required
- Dialog shown when permission requested
- User can grant/deny

### Android 11+ (API 30+)
- `MANAGE_EXTERNAL_STORAGE` required for broad file access
- Scoped storage enforced
- Files saved to app-specific directory or Downloads

## Testing Permissions

### Check Permission Status
```bash
adb shell pm list permissions -g
```

### Grant Permission
```bash
adb shell pm grant com.catatanharianku.pos android.permission.CAMERA
adb shell pm grant com.catatanharianku.pos android.permission.WRITE_EXTERNAL_STORAGE
```

### Revoke Permission
```bash
adb shell pm revoke com.catatanharianku.pos android.permission.CAMERA
```

### View Permission Requests
```bash
adb logcat | grep -i permission
```

## Troubleshooting

### Camera Permission Denied
1. Go to Settings > Apps > Ingat Kasir > Permissions
2. Enable Camera permission
3. Restart app

### Storage Permission Denied
1. Go to Settings > Apps > Ingat Kasir > Permissions
2. Enable Storage permission
3. Restart app

### Files Not Saving
- Check if storage permission is granted
- Check if device has enough storage space
- Check Downloads folder for saved files

### QR Scanner Not Working
- Check if camera permission is granted
- Check if device has camera hardware
- Try switching to email login

## Files Modified

1. `DantSu-ESCPOS-ThermalPrinter-Android/app/src/main/AndroidManifest.xml` - Added permissions
2. `capacitor.config.ts` - Added plugin configuration
3. `src/lib/permissionManager.ts` - NEW utility functions
4. `src/pages/Login.tsx` - Added camera permission request
5. `src/pages/Reports.tsx` - Added storage permission request

## Next Steps

1. Rebuild APK: `npm run build:android`
2. Install on device
3. Test each feature:
   - QR scanning (camera permission)
   - Excel export (storage permission)
   - Bluetooth printer (already configured)
4. Monitor logs for permission errors

## References

- [Android Permissions Documentation](https://developer.android.com/guide/topics/permissions/overview)
- [Capacitor Permissions Plugin](https://capacitorjs.com/docs/apis/permissions)
- [Android Runtime Permissions](https://developer.android.com/training/permissions/requesting)
