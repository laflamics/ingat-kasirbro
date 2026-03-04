# QR Code Staff Login - Testing Guide

## Quick Start

### Prerequisites
- App running with Redis configured
- At least one staff user created
- Mobile device or desktop with camera

---

## Test Scenario 1: Generate QR Code

### Steps
1. Go to **Users** page
2. Find a staff user (e.g., "cashier1")
3. Click the **QR Code button** (icon with QR symbol)
4. Wait for QR code to generate
5. You should see:
   - QR code image displayed
   - "Unduh" (Download) button
   - "Salin Data" (Copy Data) button

### Expected Results
✅ QR code displays correctly  
✅ Download button works  
✅ Copy button works  
✅ No errors in console  

### Troubleshooting
- **"Pengaturan aplikasi tidak ditemukan"** → App settings not saved, go to Settings page first
- **"Redis URL atau token tidak ditemukan"** → Redis not configured, go to Server Management
- **"Cabang user tidak ditemukan"** → User not assigned to branch, edit user and assign branch

---

## Test Scenario 2: Download QR Code

### Steps
1. Generate QR code (see Test Scenario 1)
2. Click **"Unduh"** button
3. QR code PNG file should download
4. File name format: `qr-{username}-{timestamp}.png`

### Expected Results
✅ File downloads successfully  
✅ File is valid PNG image  
✅ File can be opened in image viewer  
✅ QR code is readable  

### Troubleshooting
- **Download doesn't start** → Check browser download settings
- **File is corrupted** → Try again, may be temporary issue
- **File name is wrong** → Check browser console for errors

---

## Test Scenario 3: Copy QR Data

### Steps
1. Generate QR code (see Test Scenario 1)
2. Click **"Salin Data"** button
3. You should see success notification: "Data QR code telah disalin ke clipboard"
4. Paste in text editor (Ctrl+V or Cmd+V)
5. You should see: `qr:staff:{base64_data}`

### Expected Results
✅ Success notification appears  
✅ Data copied to clipboard  
✅ Data starts with `qr:staff:`  
✅ Data is valid base64  

### Troubleshooting
- **Notification doesn't appear** → Check browser console for errors
- **Data not copied** → Try again, may be temporary issue
- **Data format is wrong** → Check app settings, Redis URL/token may be invalid

---

## Test Scenario 4: Scan QR Code (Desktop)

### Prerequisites
- Desktop with camera
- QR code printed or displayed on another device

### Steps
1. Go to **Login** page
2. Click **"Scan QR"** tab
3. Allow camera access when prompted
4. Point camera at QR code
5. Wait for scan to complete
6. Should auto-login and redirect to POS

### Expected Results
✅ Camera opens successfully  
✅ QR code is detected  
✅ Auto-login works  
✅ Redirects to POS page  
✅ Correct branch is selected  

### Troubleshooting
- **"Gagal membuka kamera"** → Camera permission denied, allow in browser settings
- **QR code not detected** → Ensure good lighting, steady camera, QR code is clear
- **Login fails** → Check console for error message
- **Wrong branch selected** → Check QR code data, may be corrupted

---

## Test Scenario 5: Scan QR Code (Mobile)

### Prerequisites
- Mobile device with camera
- QR code printed or displayed on another device
- HTTPS connection (required for camera access)

### Steps
1. Open app on mobile device
2. Go to **Login** page
3. Click **"Scan QR"** tab
4. Allow camera access when prompted
5. Point camera at QR code
6. Wait for scan to complete
7. Should auto-login and redirect to POS

### Expected Results
✅ Camera opens successfully  
✅ QR code is detected  
✅ Auto-login works  
✅ Redirects to POS page  
✅ Correct branch is selected  

### Troubleshooting
- **"Gagal membuka kamera"** → Camera permission denied, allow in app settings
- **QR code not detected** → Ensure good lighting, steady camera, QR code is clear
- **Login fails** → Check console for error message
- **Wrong branch selected** → Check QR code data, may be corrupted

---

## Test Scenario 6: Invalid QR Code

### Steps
1. Go to **Login** page
2. Click **"Scan QR"** tab
3. Scan an invalid QR code (e.g., from a product)
4. Should show error message

### Expected Results
✅ Error message appears: "Format QR tidak valid..."  
✅ Scanner continues running  
✅ Can retry with valid QR code  

### Troubleshooting
- **No error message** → Check console for errors
- **Scanner stops** → Refresh page and try again

---

## Test Scenario 7: Corrupted QR Code

### Steps
1. Generate QR code
2. Manually edit the QR data (remove some characters)
3. Generate new QR code from edited data
4. Try to scan the corrupted QR code

### Expected Results
✅ Error message appears: "QR code rusak atau tidak valid"  
✅ Scanner continues running  
✅ Can retry with valid QR code  

### Troubleshooting
- **No error message** → Check console for errors
- **Scanner stops** → Refresh page and try again

---

## Test Scenario 8: Missing Redis Configuration

### Steps
1. Clear Redis configuration from app settings
2. Try to generate QR code
3. Should show error message

### Expected Results
✅ Error message appears: "Redis URL atau token tidak ditemukan..."  
✅ User is guided to setup server  

### Troubleshooting
- **No error message** → Check console for errors
- **App crashes** → Refresh page and check settings

---

## Test Scenario 9: Multi-Branch User

### Steps
1. Create a user assigned to multiple branches
2. Generate QR code for this user
3. QR code should contain only one branch (the primary one)
4. Scan QR code
5. Should login to the branch in QR code

### Expected Results
✅ QR code generated successfully  
✅ QR code contains correct branch  
✅ Login works with correct branch  

### Notes
- Multi-branch users need separate QR codes for each branch
- Owner can generate multiple QR codes per user

---

## Test Scenario 10: Permission Levels

### Steps
1. Create staff user with limited permissions
2. Generate QR code
3. Scan QR code
4. Verify user can only access assigned menus

### Expected Results
✅ User logs in successfully  
✅ User can only see assigned menus  
✅ User cannot access restricted menus  

### Troubleshooting
- **User can access all menus** → Check user permissions in Users page
- **User cannot access any menus** → Check user permissions, may be too restrictive

---

## Performance Testing

### QR Generation Time
- Expected: 100-200ms
- Test: Generate 10 QR codes, measure average time

### QR Scanning Time
- Expected: 50-100ms
- Test: Scan 10 QR codes, measure average time

### Login Time
- Expected: 100-200ms
- Test: Login 10 times via QR, measure average time

---

## Browser Compatibility Testing

### Desktop Browsers
- [ ] Chrome (latest)
- [ ] Firefox (latest)
- [ ] Safari (latest)
- [ ] Edge (latest)

### Mobile Browsers
- [ ] Chrome Mobile (latest)
- [ ] Safari iOS (latest)
- [ ] Firefox Mobile (latest)
- [ ] Samsung Internet (latest)

### Test Steps
1. Generate QR code
2. Scan QR code
3. Verify login works
4. Check console for errors

---

## Regression Testing

### Existing Features
- [ ] Email/password login still works
- [ ] Branch selection still works
- [ ] User permissions still work
- [ ] Activity logging still works
- [ ] Data isolation still works

### Test Steps
1. Login with email/password
2. Verify all features work
3. Verify no new errors in console

---

## Bug Report Template

```
Title: [QR Code] Brief description

Environment:
- Browser: Chrome 120
- Device: Desktop/Mobile
- OS: Windows/macOS/iOS/Android

Steps to Reproduce:
1. ...
2. ...
3. ...

Expected Result:
...

Actual Result:
...

Console Errors:
...

Screenshots:
[Attach if applicable]
```

---

## Success Criteria

✅ All test scenarios pass  
✅ No console errors  
✅ No TypeScript errors  
✅ QR code generation works  
✅ QR code scanning works  
✅ Auto-login works  
✅ Branch auto-selection works  
✅ Error handling works  
✅ Mobile compatibility verified  
✅ Browser compatibility verified  

---

## Sign-Off

- [ ] All tests passed
- [ ] No critical bugs found
- [ ] Ready for Phase 2
- [ ] Tester: _______________
- [ ] Date: _______________
