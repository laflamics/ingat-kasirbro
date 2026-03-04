# Staff User Sync - Testing Guide

## Quick Start

### Prerequisites
- Owner account with Redis configured
- Access to Users page
- Browser console open (F12)

## Test Scenarios

### Scenario 1: Create New Staff User

**Steps:**
1. Login as owner
2. Navigate to Users page
3. Click "Tambah User" button
4. Fill in the form:
   ```
   Username: TestStaff
   Email: teststaff@example.com
   Password: testpass123
   Role: Manager
   Branch: (select your branch)
   ```
5. Click "Simpan"

**Expected Results:**
- User appears in the users list
- Console shows:
  ```
  [STAFF_SYNC] Syncing staff user to dev Redis: teststaff@example.com
  [STAFF_SYNC] ✅ Staff user synced to dev Redis: teststaff@example.com
  [STAFF_SYNC] ✅ License record updated with staff user
  [USERS] ✅ Staff user synced to dev Redis
  ```
- No error notifications

**Verification:**
- Staff user can be seen in the users list
- Staff user has correct role and permissions

---

### Scenario 2: Staff User Login

**Steps:**
1. Logout from owner account
2. Go to Login page
3. Enter credentials:
   ```
   Email: teststaff@example.com
   Password: testpass123
   ```
4. Click "Login"

**Expected Results:**
- Login successful
- Redirected to POS or dashboard
- Console shows:
  ```
  [AUTH] Login attempt: { email: "teststaff@example.com", hasPassword: true }
  [AUTH] Authenticating with Redis: teststaff@example.com
  [AUTH] ✅ Local storage authentication successful: teststaff@example.com
  [AUTH] Staff user detected, fetching owner Redis credentials...
  [AUTH] ✅ Owner Redis credentials found in settings
  [AUTH] ✅ Login successful for user: teststaff@example.com
  ```

**Verification:**
- Staff user is logged in
- Can access assigned menu items
- Cannot access restricted menu items

---

### Scenario 3: Update Staff User

**Steps:**
1. Login as owner
2. Go to Users page
3. Find the staff user (TestStaff)
4. Click edit icon
5. Change role to "Cashier"
6. Click "Simpan"

**Expected Results:**
- User is updated
- Console shows:
  ```
  [STAFF_SYNC] Updating staff user in dev Redis: teststaff@example.com
  [STAFF_SYNC] ✅ Staff user updated in dev Redis: teststaff@example.com
  [USERS] ✅ Staff user updated in dev Redis
  ```
- No error notifications

**Verification:**
- Staff user role changed to Cashier
- Permissions updated accordingly

---

### Scenario 4: Delete Staff User

**Steps:**
1. Login as owner
2. Go to Users page
3. Find the staff user (TestStaff)
4. Click delete icon
5. Confirm deletion

**Expected Results:**
- User is deleted from list
- Console shows:
  ```
  [STAFF_SYNC] Deleting staff user from dev Redis: teststaff@example.com
  [STAFF_SYNC] ✅ Staff user deleted from dev Redis: teststaff@example.com
  [USERS] ✅ Staff user deleted from dev Redis
  ```
- No error notifications

**Verification:**
- Staff user no longer appears in users list
- Staff user cannot login anymore

---

### Scenario 5: QR Code Generation for Staff User

**Steps:**
1. Login as owner
2. Go to Users page
3. Find the staff user
4. Click "Generate QR" button
5. QR code modal appears

**Expected Results:**
- QR code generates successfully
- Console shows:
  ```
  [QR] Generating staff QR code for user: TestStaff
  [QR] ✅ QR code generated successfully
  ```
- QR code is visible and scannable

**Verification:**
- QR code displays correctly
- QR code can be downloaded

---

### Scenario 6: QR Code Scanning for Staff User

**Steps:**
1. Generate QR code for staff user (from Scenario 5)
2. Logout
3. Go to Login page
4. Click "QR" tab
5. Scan the QR code

**Expected Results:**
- QR code scanned successfully
- Staff user logged in
- Console shows:
  ```
  [LOGIN_QR] QR code scanned, length: XXX
  [QR_DECODE] Decoding QR data, length: XXX
  [QR_DECODE] ✅ QR code decoded successfully
  [LOGIN_QR] ✅ QR decoded successfully
  [LOGIN_QR] Performing QR login for user: TestStaff
  [LOGIN_QR] ✅ QR login successful
  ```

**Verification:**
- Staff user logged in via QR code
- Can access assigned menu items

---

## Error Scenarios

### Error 1: Missing Owner Redis Credentials

**Trigger:**
1. Create staff user without owner Redis configured

**Expected Behavior:**
- User created in client Redis
- Warning notification: "User berhasil dibuat tapi sinkronisasi ke server dev gagal"
- Console shows:
  ```
  [USERS] Failed to sync staff user to dev Redis: Owner Redis credentials not found in settings
  ```

**Recovery:**
- Configure owner Redis in Settings
- Staff user can still login from client Redis

---

### Error 2: Network Error During Sync

**Trigger:**
1. Create staff user with network disconnected

**Expected Behavior:**
- User created in client Redis
- Warning notification shown
- Console shows network error

**Recovery:**
- Reconnect network
- Manually retry sync (if available)
- Staff user can still login from client Redis

---

## Verification Checklist

- [ ] Staff user created successfully
- [ ] Staff user synced to dev Redis
- [ ] Staff user can login with email/password
- [ ] Staff user receives owner's Redis credentials
- [ ] Staff user can access assigned menu items
- [ ] Staff user cannot access restricted menu items
- [ ] Staff user role can be updated
- [ ] Staff user can be deleted
- [ ] QR code generates for staff user
- [ ] QR code can be scanned for login
- [ ] Console logs show expected messages
- [ ] No TypeScript errors
- [ ] No runtime errors

## Console Log Reference

### Success Logs
```
[STAFF_SYNC] ✅ Staff user synced to dev Redis
[STAFF_SYNC] ✅ Staff user updated in dev Redis
[STAFF_SYNC] ✅ Staff user deleted from dev Redis
[USERS] ✅ Staff user synced to dev Redis
[USERS] ✅ Staff user updated in dev Redis
[USERS] ✅ Staff user deleted from dev Redis
[AUTH] ✅ Local storage authentication successful
[AUTH] ✅ Owner Redis credentials found in settings
```

### Warning Logs
```
[STAFF_SYNC] Failed to sync staff user to dev Redis
[USERS] Failed to sync staff user to dev Redis
[AUTH] Owner Redis credentials not found in settings
```

### Error Logs
```
[STAFF_SYNC] ❌ Failed to sync staff user
[USERS] Failed to sync staff user to dev Redis
```

## Performance Notes

- Staff user sync is asynchronous (doesn't block UI)
- Sync typically completes in < 1 second
- If sync fails, user is still created (graceful degradation)
- Multiple staff users can be created without performance impact

## Next Steps

1. Run through all test scenarios
2. Check console logs for expected messages
3. Verify staff users can login and access data
4. Test QR code generation and scanning
5. Report any issues or unexpected behavior
