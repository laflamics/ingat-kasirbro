# Android Export & Print Functions Fix

## Issues Identified & Fixed

### 1. **Excel Export on Android**
**Problem**: Export function wasn't properly handling Android platform detection and file saving.

**Fixes Applied**:
- Enhanced `excelExport.ts` with better logging and error handling
- Added platform detection logging to identify if running on Android
- Added fallback to browser download if Android export fails
- Improved error messages with `[EXCEL]` prefix for debugging

### 2. **Permission Manager Issues**
**Problem**: Capacitor plugins weren't being properly initialized, causing Directory import errors.

**Fixes Applied**:
- Changed from synchronous `require()` to async `import()` for Capacitor plugins
- Added `initializePlugins()` function that runs on module load
- Enhanced `saveFileToStorage()` to ensure plugins are initialized before use
- Added proper error handling and logging for plugin initialization

### 3. **Reports Page Missing Notification Hook**
**Problem**: Reports.tsx wasn't importing `useNotification` hook, causing notify function to be undefined.

**Fixes Applied**:
- Added `useNotification` import from NotificationProvider
- Added `const { notify } = useNotification()` to Reports component
- Now properly displays success/error notifications for export operations

## How Export Works on Android

### Flow:
1. User clicks "Excel" button in Reports page
2. `exportReport()` function is called
3. `requestStoragePermission()` is called to check/request storage permission
4. If permission granted, `ExcelExport.exportProductList()` (or other export function) is called
5. `exportToExcel()` detects platform:
   - **Android**: Uses `saveFileToStorage()` to save to Downloads folder
   - **Browser**: Uses `XLSX.writeFile()` for standard download
6. File is saved to `Downloads/` folder on Android device
7. Success notification is shown to user

### File Locations:
- **Android**: `/storage/emulated/0/Download/` (Downloads folder)
- **Browser**: Browser's default download folder

## How Print Works on Android

### Bluetooth Printer Flow:
1. User clicks print button
2. `printToBluetoothPrinter()` is called
3. Checks if running on Android native platform
4. Requests Bluetooth permissions if needed
5. Generates ESC/POS formatted text using `generateESCPOSFormattedText()`
6. Sends to ThermalPrinter plugin via `ThermalPrinter.printReceipt()`
7. Success notification is shown

### Fallback Options:
- If Bluetooth printer not available: Show error message
- Browser print: Uses `window.print()` for web version

## Testing Checklist

### Excel Export Testing:
- [ ] Build APK: `npm run build:android:gradle`
- [ ] Install on Android device: `adb install -r android/app/build/outputs/apk/release/app-release.apk`
- [ ] Open app and navigate to Reports page
- [ ] Select a report (e.g., "Daftar Produk")
- [ ] Click "Excel" button
- [ ] Check if file appears in Downloads folder
- [ ] Verify file can be opened in Excel/Sheets
- [ ] Check logcat for `[EXCEL]` prefix logs: `adb logcat | grep EXCEL`

### Print Testing:
- [ ] Pair Bluetooth thermal printer with Android device
- [ ] Open app and navigate to POS page
- [ ] Create an order
- [ ] Click print button
- [ ] Verify receipt prints to thermal printer
- [ ] Check logcat for print logs: `adb logcat | grep PRINT`

### Permission Testing:
- [ ] First run should request storage permission
- [ ] Grant permission and verify export works
- [ ] Deny permission and verify error message shown
- [ ] Check logcat for `[PERMISSION]` prefix logs: `adb logcat | grep PERMISSION`

## Debugging Commands

```bash
# View all logs
adb logcat

# Filter for export logs
adb logcat | grep EXCEL

# Filter for permission logs
adb logcat | grep PERMISSION

# Filter for print logs
adb logcat | grep PRINT

# Clear logcat
adb logcat -c

# View file system (if device is rooted)
adb shell ls -la /storage/emulated/0/Download/
```

## Key Files Modified

1. **src/lib/excelExport.ts**
   - Enhanced `exportToExcel()` with better logging
   - Added platform detection and fallback handling

2. **src/lib/permissionManager.ts**
   - Changed plugin initialization to async
   - Enhanced `saveFileToStorage()` with plugin initialization
   - Improved error handling and logging

3. **src/pages/Reports.tsx**
   - Added `useNotification` import
   - Added `notify` hook to component
   - Now properly displays notifications

## Next Steps

1. Rebuild APK with fixes
2. Test export functionality on Android device
3. Test print functionality with Bluetooth printer
4. Verify permissions are being requested correctly
5. Check logcat output for any remaining issues
6. If issues persist, check:
   - Android version (should be 23+)
   - Capacitor version compatibility
   - Bluetooth permissions in AndroidManifest.xml
   - Storage permissions in AndroidManifest.xml
