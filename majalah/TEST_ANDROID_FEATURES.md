# Test Android Features - Checklist

## Prerequisites
1. ✅ Build APK berhasil (no compile errors)
2. ✅ Install APK di Android device
3. ✅ Pair Bluetooth thermal printer (optional, untuk test print)

## Test Checklist

### 1. Platform Detection ✓
**File:** `src/lib/platformUtils.ts`

**Test di Android:**
```javascript
// Buka Chrome DevTools di Android (chrome://inspect)
import { isAndroid, isPrintAvailable, isThermalPrinterSupported } from '@/lib/platformUtils';

console.log('Is Android:', isAndroid()); // Should be TRUE
console.log('Print Available:', isPrintAvailable()); // Should be FALSE
console.log('Thermal Printer Supported:', isThermalPrinterSupported()); // Should be TRUE
```

**Expected Result:**
- ✅ `isAndroid()` returns `true`
- ✅ `isPrintAvailable()` returns `false`
- ✅ `isThermalPrinterSupported()` returns `true`

---

### 2. Print Button Hidden on Android ✓
**Files:** `src/pages/Dashboard.tsx`, `src/pages/Orders.tsx`

**Test Steps:**
1. Buka app di Android
2. Go to Dashboard
3. Check tombol di top-right

**Expected Result:**
- ✅ Tombol "Print" TIDAK MUNCUL
- ✅ Tombol "Save PDF" MUNCUL
- ✅ No console errors

**Test di Web Browser:**
1. Buka app di Chrome desktop
2. Go to Dashboard
3. Check tombol di top-right

**Expected Result:**
- ✅ Tombol "Print" MUNCUL
- ✅ Tombol "Save PDF" MUNCUL

---

### 3. Save PDF Works on Android ✓
**File:** `src/pages/Dashboard.tsx`

**Test Steps:**
1. Buka Dashboard di Android
2. Pilih periode (Today/Yesterday/This Month)
3. Klik "Save PDF"
4. Check notification

**Expected Result:**
- ✅ Notification muncul: "PDF Tersimpan"
- ✅ Message: "File disimpan di Documents/dashboard-report-..."
- ✅ No errors in console

**Verify File:**
1. Buka File Manager
2. Go to Documents folder
3. Cari file `dashboard-report-*.pdf`

**Expected Result:**
- ✅ File exists
- ✅ File bisa dibuka
- ✅ Content correct (ada data dashboard)

---

### 4. Download Closing Report ✓
**File:** `src/pages/ClosingReport.tsx`

**Test Steps:**
1. Buka Closing Report
2. Pilih tanggal
3. Klik "Download"
4. Check notification

**Expected Result:**
- ✅ Notification: "File Tersimpan"
- ✅ File di Documents: `closing-report-*.txt`
- ✅ File bisa dibuka dan dibaca

---

### 5. Export Database (JSON/CSV) ✓
**File:** `src/pages/DatabaseManager.tsx`

**Test Steps - JSON:**
1. Buka Database Manager
2. Klik "Export JSON"
3. Check notification

**Expected Result:**
- ✅ Notification: "File Tersimpan"
- ✅ File di Documents: `noxtiz-backup-*.json`
- ✅ File valid JSON

**Test Steps - CSV:**
1. Select table (e.g., Products)
2. Klik "Export CSV"
3. Check notification

**Expected Result:**
- ✅ Notification: "File Tersimpan"
- ✅ File di Documents: `products-*.csv`
- ✅ File valid CSV

---

### 6. Download QR Code ✓
**File:** `src/pages/ServerManagement.tsx`

**Test Steps:**
1. Buka Server Management
2. Generate QR Code
3. Klik "Download" pada QR code
4. Check notification

**Expected Result:**
- ✅ Notification: "File Tersimpan"
- ✅ File di Documents: `qr-code-*.png`
- ✅ Image bisa dibuka
- ✅ QR code scannable

---

### 7. Save Receipt (Mobile Print) ✓
**File:** `src/lib/mobilePrint.ts`

**Test Steps:**
1. Buat order di POS
2. Complete payment
3. Di receipt modal, klik "Simpan"
4. Check notification

**Expected Result:**
- ✅ Notification: "Berhasil"
- ✅ Message: "Struk disimpan di Documents/..."
- ✅ File di Documents: `struk-*.png`
- ✅ Image contains receipt

---

### 8. Thermal Printer (Bluetooth) ✓
**File:** `src/lib/mobilePrint.ts`, `ThermalPrinterPlugin.java`

**Prerequisites:**
- Bluetooth printer paired
- Printer ON

**Test Steps:**
1. Buat order di POS
2. Complete payment
3. Klik "Print via Bluetooth" (jika ada)
4. Check printer

**Expected Result:**
- ✅ Permission dialog muncul (first time)
- ✅ Printer prints receipt
- ✅ Receipt format correct
- ✅ No errors

**If No Printer:**
- ✅ Error message clear: "No paired Bluetooth printer found"

---

### 9. File Download Helper ✓
**File:** `src/lib/fileDownload.ts`

**Test in Console:**
```javascript
import { downloadText, downloadJSON, downloadCSV, downloadImage } from '@/lib/fileDownload';

// Test text download
await downloadText('Hello World', 'test.txt');

// Test JSON download
await downloadJSON({ test: 'data' }, 'test.json');

// Test CSV download
await downloadCSV('name,age\nJohn,30', 'test.csv');
```

**Expected Result:**
- ✅ All files saved to Documents
- ✅ No errors
- ✅ Files readable

---

## Common Issues & Solutions

### Issue: "Permission Denied"
**Solution:**
1. Go to Settings > Apps > [App Name] > Permissions
2. Enable "Files and media" or "Storage"
3. Restart app

### Issue: "File not found in Documents"
**Solution:**
1. Check `/storage/emulated/0/Documents/`
2. Some devices: Check Downloads folder
3. Use File Manager app to search by filename

### Issue: "Bluetooth printer not found"
**Solution:**
1. Go to Settings > Bluetooth
2. Pair printer first
3. Make sure printer is ON
4. Restart app

### Issue: "Print button still visible on Android"
**Solution:**
1. Clear app cache
2. Rebuild APK: `npm run build && npx cap sync android`
3. Reinstall app

### Issue: "PDF/File corrupted"
**Solution:**
1. Check file size (should be > 0 bytes)
2. Try different file viewer app
3. Check console for errors during save

---

## Performance Test

### File Size Limits
- ✅ Small files (< 1MB): Should work instantly
- ✅ Medium files (1-5MB): Should work within 2-3 seconds
- ⚠️ Large files (> 5MB): May take longer, show loading indicator

### Memory Usage
- ✅ No memory leaks after multiple downloads
- ✅ App doesn't crash after 10+ file operations
- ✅ Files cleanup properly (no temp files left)

---

## Final Checklist

Before marking as DONE:
- [ ] All 9 tests passed
- [ ] No console errors
- [ ] Files saved correctly
- [ ] Notifications work
- [ ] Print button hidden on Android
- [ ] Thermal printer works (if available)
- [ ] Performance acceptable
- [ ] No crashes

---

## Test Results

**Date:** _____________
**Tester:** _____________
**Device:** _____________
**Android Version:** _____________

**Overall Status:** ⬜ PASS / ⬜ FAIL

**Notes:**
_____________________________________________
_____________________________________________
_____________________________________________
