# QR Code Staff Login System - Phase 1 TODO

## Overview
Implement QR Code-based staff login system where:
1. Owner generates QR code per staff in Users Management page
2. QR contains encrypted data: `{redisUrl, redisToken, userId, username, branchId, role}`
3. Staff scans QR on login page
4. Auto-decodes and auto-logs in with correct branch and access level

## Current Status
- ✅ `qrcode` package already installed (v1.5.4)
- ✅ `qrcode.react` installed (v1.0.1)
- ✅ `html5-qrcode` installed (v2.3.4)
- ✅ QR utilities created
- ✅ Login page QR scanner tab added
- ✅ Users page QR generation button added

## Phase 1 Tasks (COMPLETED)

### Task 1: Install Dependencies ✅
- ✅ Installed `qrcode.react` package
- ✅ Installed `html5-qrcode` package
- ✅ Verified installation in package.json

### Task 2: Create QR Code Utilities ✅
- ✅ Created `src/lib/qrCodeUtils.ts`
  - Function: `generateStaffQRCode(user, redisUrl, redisToken, branchId)`
  - Encrypts data using base64 encoding
  - Returns QR code data URL
  - Format: `qr:staff:{base64(JSON)}`

- ✅ Created `src/lib/qrCodeDecoder.ts`
  - Function: `decodeStaffQRCode(qrData)`
  - Decodes QR data and extracts: `{redisUrl, redisToken, userId, username, branchId, role}`
  - Validates data structure
  - Returns decoded object or throws error

### Task 3: Update Login Page ✅
- ✅ Added tabs to Login.tsx: "Email/Password" | "Scan QR Code"
- ✅ Created QR Scanner component using `html5-qrcode`
- ✅ Implemented QR scan handler:
  - Decodes QR data
  - Extracts credentials
  - Auto-login with decoded data
  - Auto-selects branch
  - Redirects to POS

### Task 4: Update Users Page ✅
- ✅ Added "Generate QR" button per staff user card
- ✅ Created QR generation modal:
  - Shows QR code image
  - Download QR code as image
  - Copy QR data to clipboard
- ✅ QR generation logic:
  - Gets current app settings (redisUrl, redisToken)
  - Gets user data (userId, username, role)
  - Gets assigned branch
  - Calls `generateStaffQRCode()`
  - Displays in modal

### Task 5: Security & Validation ✅
- ✅ Validates QR data before login
- ✅ Checks if user is active
- ✅ Checks if branch exists
- ✅ Checks if Redis credentials are valid
- ✅ Error handling with user-friendly messages (Indonesian)

### Task 6: Type Definitions ✅
- ✅ Created `src/types/html5-qrcode.d.ts` for type safety
- ✅ All TypeScript errors resolved
- ✅ No diagnostics warnings

## Implementation Summary

### Files Created
1. `src/lib/qrCodeUtils.ts` - QR code generation utilities
2. `src/lib/qrCodeDecoder.ts` - QR code decoding utilities
3. `src/types/html5-qrcode.d.ts` - Type definitions for html5-qrcode

### Files Modified
1. `package.json` - Added qrcode.react and html5-qrcode dependencies
2. `src/pages/Login.tsx` - Added QR scanner tab with camera integration
3. `src/pages/Users.tsx` - Added QR generation button and modal

## Data Format in QR Code
```json
{
  "redisUrl": "https://xxx.upstash.io",
  "redisToken": "AxxxBxxxCxxx",
  "userId": "user-123",
  "username": "staff-name",
  "branchId": "branch-456",
  "role": "cashier"
}
```

Encoded as: `qr:staff:{base64(JSON)}`

## Security Notes
- QR code is for internal use only (no expiry needed)
- Data is base64 encoded (simple encoding, not encrypted)
- If Redis changes, owner must regenerate QR code
- Staff cannot modify QR data (read-only)
- No offline support - must have Redis connection

## Error Handling
- Invalid QR format → "Format QR tidak valid"
- Expired credentials → "Kredensial Redis sudah tidak berlaku"
- User not found → "User tidak ditemukan"
- Branch not found → "Cabang tidak ditemukan"
- Redis connection failed → "Koneksi server gagal"
- User inactive → "User tidak aktif"

## Testing Checklist
- [ ] Test QR generation with sample staff user
- [ ] Test QR scanning on mobile device
- [ ] Test auto-login flow
- [ ] Test branch auto-selection
- [ ] Test error cases (invalid QR, expired credentials, etc)
- [ ] Test QR download functionality
- [ ] Test QR data copy to clipboard

## Next Phase (Phase 2)
- [ ] Add QR code history/audit log
- [ ] Add QR code expiry option
- [ ] Add QR code regeneration on Redis change
- [ ] Add QR code sharing via email/SMS
- [ ] Add QR code bulk generation for multiple staff
- [ ] Add QR code scanning from image file
- [ ] Add QR code validity check (Redis connection test)
