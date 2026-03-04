# Android APK Testing Checklist

## Pre-Build Checklist

### Dependencies
- [x] @capacitor/camera@7 installed
- [x] @capacitor/filesystem@7 installed
- [x] @capacitor/core@7 installed
- [x] All other dependencies up to date

### Configuration Files
- [x] capacitor.config.ts configured with plugins
- [x] AndroidManifest.xml has all permissions
- [x] network_security_config.xml created
- [x] .env has UPSTASH_REDIS credentials

### Code Quality
- [x] No TypeScript errors
- [x] No console errors in dev
- [x] All imports resolved
- [x] permissionManager.ts handles null plugins

---

## Build Steps

### 1. Clean Build
```bash
# Remove old builds
rm -rf android/app/build
rm -rf dist

# Install dependencies
npm install

# Build web assets
npm run build
```

### 2. Sync Capacitor
```bash
npx cap sync android
```

### 3. Build APK
```bash
npm run build:android
# or
cd android && ./gradlew assembleRelease
```

### 4. Install APK
```bash
adb install -r android/app/build/outputs/apk/release/app-release.apk
```

---

## Feature Testing Checklist

### 1. Authentication & Login
- [ ] App starts without crash
- [ ] Login page loads
- [ ] Email/password login works
- [ ] QR code tab appears
- [ ] Camera permission dialog shows
- [ ] QR scanning works (if camera granted)
- [ ] QR code decoding works
- [ ] Staff login via QR works
- [ ] Error messages show in Indonesian

**Test Commands:**
```bash
adb logcat | grep -E "LOGIN|AUTH|QR"
```

### 2. Redis Connection
- [ ] App connects to Upstash Redis
- [ ] Retry logic works (test with offline mode)
- [ ] Connection timeout handled gracefully
- [ ] Error message shows if Redis unavailable
- [ ] Data syncs from Redis

**Test Commands:**
```bash
adb logcat | grep -E "RedisStorage|Redis connection"
```

### 3. QR Code Features
- [ ] Generate QR code for staff (Users page)
- [ ] QR code displays correctly
- [ ] Download QR code works
- [ ] QR code saved to Downloads folder
- [ ] Copy QR code to clipboard works

**Test Commands:**
```bash
adb logcat | grep -E "QR|USERS_QR"
```

### 4. Camera Permission
- [ ] Camera permission requested on QR tab
- [ ] Permission dialog shows
- [ ] Grant permission works
- [ ] Deny permission shows error
- [ ] Camera access works after grant
- [ ] Can switch back to email login

**Test Commands:**
```bash
adb shell pm grant com.catatanharianku.pos android.permission.CAMERA
adb shell pm revoke com.catatanharianku.pos android.permission.CAMERA
```

### 5. Storage Permission
- [ ] Storage permission requested on export
- [ ] Permission dialog shows
- [ ] Grant permission works
- [ ] Deny permission shows error
- [ ] Files save to Downloads folder

**Test Commands:**
```bash
adb shell pm grant com.catatanharianku.pos android.permission.WRITE_EXTERNAL_STORAGE
adb shell pm revoke com.catatanharianku.pos android.permission.WRITE_EXTERNAL_STORAGE
adb shell ls -la /sdcard/Download/
```

### 6. Excel Export
- [ ] Reports page loads
- [ ] Export button appears
- [ ] Storage permission requested
- [ ] Excel file generated
- [ ] File saved to Downloads
- [ ] File can be opened in Excel app
- [ ] Data is correct

**Test Commands:**
```bash
adb logcat | grep -E "Export|PERMISSION"
adb pull /sdcard/Download/report.xlsx
```

### 7. PDF Export
- [ ] ClosingReport page loads
- [ ] Export PDF button works
- [ ] Storage permission requested
- [ ] PDF file generated
- [ ] File saved to Downloads
- [ ] PDF can be opened in PDF viewer
- [ ] Content is correct

**Test Commands:**
```bash
adb pull /sdcard/Download/report.pdf
```

### 8. Bluetooth Printer
- [ ] Settings page loads
- [ ] Scan Bluetooth button works
- [ ] Bluetooth devices list shows
- [ ] Can select printer
- [ ] Printer connects
- [ ] Print test works
- [ ] Receipt prints correctly

**Test Commands:**
```bash
adb logcat | grep -E "Bluetooth|PRINTER"
```

### 9. POS Features
- [ ] Dashboard loads
- [ ] Products list shows
- [ ] Can add to cart
- [ ] Cart updates correctly
- [ ] Checkout works
- [ ] Payment methods work
- [ ] Receipt prints/saves
- [ ] Order saved to Redis

**Test Commands:**
```bash
adb logcat | grep -E "POS|Order|Payment"
```

### 10. Data Management
- [ ] Products CRUD works
- [ ] Categories CRUD works
- [ ] Users CRUD works
- [ ] Orders list shows
- [ ] Inventory updates
- [ ] Activity logs recorded
- [ ] Data persists after restart

**Test Commands:**
```bash
adb logcat | grep -E "STORAGE|CREATE|UPDATE|DELETE"
```

### 11. Network Handling
- [ ] Works with WiFi
- [ ] Works with mobile data
- [ ] Handles offline gracefully
- [ ] Reconnects when online
- [ ] Retry logic works
- [ ] Timeout handled

**Test Commands:**
```bash
# Enable airplane mode
adb shell settings put global airplane_mode_on 1

# Disable airplane mode
adb shell settings put global airplane_mode_on 0
```

### 12. Performance
- [ ] App doesn't crash on large data
- [ ] Scrolling is smooth
- [ ] No memory leaks
- [ ] Battery usage reasonable
- [ ] App responsive

**Test Commands:**
```bash
adb shell dumpsys meminfo com.catatanharianku.pos
adb shell top -n 1 | grep catatanharianku
```

### 13. UI/UX
- [ ] All text in Indonesian
- [ ] Buttons responsive
- [ ] Forms validate correctly
- [ ] Error messages clear
- [ ] Loading indicators show
- [ ] No layout issues
- [ ] Keyboard works

### 14. Security
- [ ] Redis credentials not exposed
- [ ] Passwords not logged
- [ ] Session timeout works
- [ ] Logout clears data
- [ ] No sensitive data in logs

**Test Commands:**
```bash
adb logcat | grep -i "password\|token\|secret"
```

---

## Debugging Commands

### View Logs
```bash
# All logs
adb logcat

# Filter by app
adb logcat | grep catatanharianku

# Filter by tag
adb logcat | grep -E "TAG1|TAG2|TAG3"

# Save logs to file
adb logcat > logs.txt

# Clear logs
adb logcat -c
```

### Check Permissions
```bash
# List all permissions
adb shell pm list permissions -g

# Check specific permission
adb shell pm list permissions | grep CAMERA

# Grant permission
adb shell pm grant com.catatanharianku.pos android.permission.CAMERA

# Revoke permission
adb shell pm revoke com.catatanharianku.pos android.permission.CAMERA
```

### File System
```bash
# List Downloads
adb shell ls -la /sdcard/Download/

# Pull file
adb pull /sdcard/Download/file.xlsx

# Push file
adb push file.xlsx /sdcard/Download/

# Remove file
adb shell rm /sdcard/Download/file.xlsx
```

### Network
```bash
# Test connectivity
adb shell ping -c 4 discrete-bream-33796.upstash.io

# Check DNS
adb shell getprop net.dns1

# View network info
adb shell ifconfig
```

### App Info
```bash
# Get app version
adb shell dumpsys package com.catatanharianku.pos | grep versionName

# Get app size
adb shell du -sh /data/app/com.catatanharianku.pos*

# Get app info
adb shell pm dump com.catatanharianku.pos
```

---

## Common Issues & Solutions

### Issue: App Crashes on Startup
**Solution:**
1. Check logs: `adb logcat | grep FATAL`
2. Verify Redis credentials in .env
3. Check AndroidManifest.xml permissions
4. Rebuild: `npm run build:android`

### Issue: Redis Connection Fails
**Solution:**
1. Check network: `adb shell ping discrete-bream-33796.upstash.io`
2. Verify credentials in .env
3. Check network_security_config.xml
4. Enable retry logic in logs

### Issue: Camera Permission Not Working
**Solution:**
1. Grant permission: `adb shell pm grant ... CAMERA`
2. Check permissionManager.ts
3. Verify AndroidManifest.xml has CAMERA permission
4. Restart app

### Issue: Files Not Saving
**Solution:**
1. Grant storage permission: `adb shell pm grant ... WRITE_EXTERNAL_STORAGE`
2. Check Downloads folder: `adb shell ls /sdcard/Download/`
3. Verify storage permission in permissionManager.ts
4. Check device storage space

### Issue: QR Code Not Scanning
**Solution:**
1. Grant camera permission
2. Check camera hardware: `adb shell getprop ro.hardware.camera`
3. Test with different QR codes
4. Check logs for camera errors

### Issue: Bluetooth Not Connecting
**Solution:**
1. Enable Bluetooth on device
2. Pair printer first
3. Check Bluetooth permissions
4. Verify printer is in range
5. Check logs for Bluetooth errors

---

## Performance Benchmarks

### Target Metrics
- App startup: < 3 seconds
- Login: < 2 seconds
- Data load: < 1 second
- Export: < 5 seconds
- Memory usage: < 200MB
- Battery drain: < 5% per hour

### Measurement
```bash
# Measure startup time
adb shell am start -W com.catatanharianku.pos/.MainActivity

# Monitor memory
adb shell dumpsys meminfo com.catatanharianku.pos

# Monitor CPU
adb shell top -n 1 | grep catatanharianku
```

---

## Sign-Off Checklist

- [ ] All features tested
- [ ] No crashes
- [ ] No errors in logs
- [ ] Permissions working
- [ ] Network working
- [ ] Data persisting
- [ ] Performance acceptable
- [ ] UI responsive
- [ ] Ready for release

---

## Release Notes Template

```
Version: 1.0.0
Build Date: [DATE]
Android Version: 6.0+

Features:
- QR code staff login
- Excel/PDF export
- Bluetooth thermal printer
- Redis data sync
- Multi-branch support

Fixes:
- Network connectivity issues
- Permission handling
- Data isolation

Known Issues:
- [List any known issues]

Installation:
adb install -r app-release.apk
```

---

## Post-Release Monitoring

### Daily Checks
- [ ] No crash reports
- [ ] User feedback positive
- [ ] Performance stable
- [ ] No security issues

### Weekly Checks
- [ ] Review logs
- [ ] Check error rates
- [ ] Monitor performance
- [ ] Update documentation

### Monthly Checks
- [ ] Performance analysis
- [ ] Security audit
- [ ] User feedback review
- [ ] Plan improvements
