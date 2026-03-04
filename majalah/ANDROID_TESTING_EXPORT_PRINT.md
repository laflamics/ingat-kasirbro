# Android Testing Guide - Export & Print Functions

## Prerequisites

- Android device with API level 23+ (Android 6.0+)
- USB cable for ADB connection
- Bluetooth thermal printer (for print testing)
- APK built with latest fixes

## Step 1: Build APK with Latest Fixes

```bash
# Clean build
cd android
./gradlew clean

# Build release APK
./gradlew assembleRelease

# APK location: android/app/build/outputs/apk/release/app-release.apk
```

## Step 2: Install APK on Device

```bash
# Connect device via USB
adb devices

# Install APK
adb install -r android/app/build/outputs/apk/release/app-release.apk

# Verify installation
adb shell pm list packages | grep catatanharianku
```

## Step 3: Test Excel Export

### Test Case 1: First Export (Permission Request)
1. Open app
2. Navigate to **Reports** page
3. Select **"Daftar Produk"** report
4. Click **"Excel"** button
5. **Expected**: Permission dialog appears
6. Grant permission
7. **Expected**: File saved notification appears
8. **Verify**: File exists in Downloads folder

### Test Case 2: Verify File Content
```bash
# List files in Downloads
adb shell ls -la /storage/emulated/0/Download/

# Pull file to computer
adb pull /storage/emulated/0/Download/Daftar_Produk_*.xlsx ./

# Open file in Excel/Sheets to verify content
```

### Test Case 3: Export Different Reports
- [ ] Daftar Produk
- [ ] Daftar Kategori
- [ ] Pesanan Penjualan
- [ ] Penjualan Per Kategori
- [ ] Stok Barang
- [ ] Performa Karyawan

### Test Case 4: Permission Denial
1. Go to Settings > Apps > Ingat Kasir > Permissions
2. Deny "Storage" permission
3. Try to export
4. **Expected**: Error message "Silakan aktifkan izin penyimpanan..."
5. Grant permission again
6. Export should work

## Step 4: Test Print Functionality

### Prerequisites for Print Testing
1. Pair Bluetooth thermal printer with Android device
2. Ensure printer is powered on and discoverable

### Test Case 1: Print Receipt
1. Open app
2. Navigate to **POS** page
3. Add products to cart
4. Complete order
5. Click **Print** button
6. **Expected**: Bluetooth permission dialog (first time)
7. Grant permission
8. **Expected**: Receipt prints to thermal printer
9. **Verify**: Receipt contains order details, items, total

### Test Case 2: Print Without Bluetooth
1. Disable Bluetooth on device
2. Try to print
3. **Expected**: Error message "Thermal printer hanya tersedia di Android"

### Test Case 3: Print with Different Orders
- [ ] Simple order (1-2 items)
- [ ] Complex order (10+ items)
- [ ] Order with discount
- [ ] Order with tax
- [ ] Order with notes on items

## Step 5: Monitor Logs

### Real-time Logging
```bash
# Start logcat in new terminal
adb logcat

# In another terminal, trigger export
# Watch for [EXCEL], [PERMISSION], [PRINT] prefixes
```

### Filter Specific Logs
```bash
# Export logs only
adb logcat | grep EXCEL

# Permission logs only
adb logcat | grep PERMISSION

# Print logs only
adb logcat | grep PRINT

# All app logs
adb logcat | grep "catatanharianku\|EXCEL\|PERMISSION\|PRINT"
```

### Save Logs to File
```bash
# Capture logs while testing
adb logcat > android_logs.txt

# Later, search for errors
grep "ERROR\|❌" android_logs.txt
```

## Step 6: Troubleshooting

### Issue: "Storage permission denied"
**Solution**:
1. Go to Settings > Apps > Ingat Kasir > Permissions
2. Enable "Storage" permission
3. Try export again

### Issue: File not appearing in Downloads
**Solution**:
1. Check logcat for errors: `adb logcat | grep EXCEL`
2. Verify storage permission is granted
3. Check if file was saved to Documents instead: `adb shell ls -la /storage/emulated/0/Documents/`
4. Try pulling file: `adb pull /storage/emulated/0/Download/ ./`

### Issue: Print not working
**Solution**:
1. Verify Bluetooth is enabled: `adb shell settings get global bluetooth_on`
2. Check paired devices: `adb shell settings get secure bluetooth_devices`
3. Verify Bluetooth permission is granted
4. Check logcat for print errors: `adb logcat | grep PRINT`
5. Restart printer and try again

### Issue: App crashes on export
**Solution**:
1. Check logcat for crash: `adb logcat | grep "FATAL\|Exception"`
2. Verify Capacitor plugins are installed: `npm list @capacitor/filesystem`
3. Rebuild APK: `npm run build:android:gradle`
4. Clear app data: `adb shell pm clear com.catatanharianku.pos`
5. Reinstall APK

## Step 7: Performance Testing

### Test Large Exports
1. Create 100+ orders in database
2. Export "Pesanan Penjualan" report
3. **Expected**: Export completes in < 5 seconds
4. **Verify**: File size is reasonable (< 10MB)

### Test Multiple Exports
1. Export 5 different reports in sequence
2. **Expected**: All files saved successfully
3. **Verify**: No memory leaks or crashes

## Step 8: Edge Cases

### Test Case 1: Export with No Data
1. Create new branch with no products
2. Try to export "Daftar Produk"
3. **Expected**: Empty Excel file created
4. **Verify**: File has headers but no data rows

### Test Case 2: Export with Special Characters
1. Create product with name: "Kopi Arabika™ - Rp 50.000"
2. Export product list
3. **Expected**: Special characters preserved in Excel
4. **Verify**: File opens correctly in Excel

### Test Case 3: Print with Long Item Names
1. Create order with item: "Kopi Arabika Premium Blend Espresso Lungo"
2. Print receipt
3. **Expected**: Text wraps correctly on receipt
4. **Verify**: All text is readable

## Success Criteria

✅ **Export Testing**:
- [ ] Files save to Downloads folder
- [ ] Files can be opened in Excel/Sheets
- [ ] Content is correct and complete
- [ ] Permission dialog appears on first use
- [ ] Error handling works for denied permissions
- [ ] Multiple exports work without issues

✅ **Print Testing**:
- [ ] Receipt prints to Bluetooth printer
- [ ] Receipt format is correct
- [ ] All order details are included
- [ ] Permission dialog appears on first use
- [ ] Error handling works when printer unavailable

✅ **Logging**:
- [ ] [EXCEL] logs show export progress
- [ ] [PERMISSION] logs show permission requests
- [ ] [PRINT] logs show print progress
- [ ] No ERROR or ❌ messages in logs

## Final Verification

After all tests pass:

1. **Document Results**:
   - Create test report with screenshots
   - Note any issues found and fixed
   - Record performance metrics

2. **Commit Changes**:
   ```bash
   git add -A
   git commit -m "fix: Android export and print functionality

   - Enhanced Excel export with better logging
   - Fixed permission manager plugin initialization
   - Added notification hook to Reports page
   - Tested on Android device with success"
   ```

3. **Update Version**:
   - Increment version in `package.json`
   - Update `version.json` for auto-update system

4. **Deploy**:
   - Upload APK to distribution channel
   - Notify users of new version
