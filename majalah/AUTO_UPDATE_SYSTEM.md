# Auto-Update System - Ingat Kasir

## Overview
Sistem auto-update untuk aplikasi Ingat Kasir yang mendukung platform Android. Sistem ini mengecek versi terbaru dari server dan memungkinkan user untuk download dan install update.

## Architecture

### Components

1. **appUpdater.ts** - Core update logic
   - `checkForUpdate()` - Cek versi terbaru dari server
   - `getCurrentVersion()` - Ambil versi app saat ini dari package.json
   - `downloadAndInstallAPK()` - Download dan install APK
   - `compareVersions()` - Bandingkan versi (semver)
   - `shouldCheckForUpdate()` - Cek apakah sudah waktunya check update (24 jam)

2. **UpdateChecker.tsx** - Auto-check component
   - Mounted di App.tsx
   - Auto-check saat app start (jika sudah 24 jam sejak check terakhir)
   - Tampilkan modal jika ada update
   - Support force update (modal tidak bisa ditutup)

3. **Settings.tsx** - Manual check UI
   - Button "Cek Update Sekarang"
   - Tampilkan status update
   - Tampilkan changelog
   - Button download update

## Server Setup

### 1. Version File (version.json)
Upload file ini ke: `https://noxtiz.com/apk/version.json`

```json
{
  "version": "1.0.1",
  "versionCode": 2,
  "releaseDate": "2026-01-31",
  "forceUpdate": false,
  "downloadUrl": "https://noxtiz.com/apk/noxtiz-pos.apk",
  "changelog": [
    "Tambah fitur Harga Beli untuk tracking profit",
    "Ganti nama app jadi Ingat Kasir",
    "Tambah sistem affiliate tracking",
    "Fix bug Bluetooth printer",
    "Improve performance"
  ]
}
```

**Fields:**
- `version` (string) - Versi app (semver format: x.y.z)
- `versionCode` (number) - Build number (increment setiap release)
- `releaseDate` (string) - Tanggal release (YYYY-MM-DD)
- `forceUpdate` (boolean) - Jika true, user wajib update (modal tidak bisa ditutup)
- `downloadUrl` (string) - URL download APK
- `changelog` (array) - List perubahan di versi ini

### 2. APK File
Upload APK ke: `https://noxtiz.com/apk/noxtiz-pos.apk`

**Important:** Setiap release baru, update kedua file ini:
1. Upload APK baru
2. Update version.json dengan info versi baru

## Version Management

### Current Version
Versi app saat ini diambil dari `package.json`:
```json
{
  "version": "1.0.0"
}
```

Versi ini di-inject ke app saat build via Vite config:
```typescript
// vite.config.ts
define: {
  'import.meta.env.VITE_APP_VERSION': JSON.stringify(packageJson.version),
}
```

### Update Version
Setiap release baru:
1. Update `package.json` version
2. Build APK: `npm run build:android`
3. Upload APK ke server
4. Update `version.json` di server

## Update Flow

### Auto-Check (Background)
1. App start → UpdateChecker component mounted
2. Check `shouldCheckForUpdate()` (24 jam sejak check terakhir?)
3. Jika ya → `checkForUpdate()` fetch version.json
4. Compare dengan current version
5. Jika ada update → Tampilkan modal
6. User klik "Update Sekarang" → Download APK
7. Android handle APK installation

### Manual Check (Settings)
1. User buka Settings
2. Scroll ke section "Update Aplikasi"
3. Klik "Cek Update Sekarang"
4. Tampilkan status checking
5. Jika ada update → Tampilkan info + button download
6. User klik "Download Update" → Download APK
7. Android handle APK installation

## Force Update

Jika `forceUpdate: true` di version.json:
- Modal tidak bisa ditutup (no X button, no "Nanti Saja")
- User wajib download dan install update
- Gunakan untuk critical updates atau breaking changes

## Testing

### Test Update Flow
1. Set current version di package.json: `"version": "1.0.0"`
2. Build app
3. Upload version.json dengan version lebih tinggi: `"version": "1.0.1"`
4. Buka app → Modal update muncul
5. Klik "Update Sekarang" → APK download
6. Install APK

### Test Manual Check
1. Buka Settings
2. Scroll ke "Update Aplikasi"
3. Klik "Cek Update Sekarang"
4. Verify status dan info update

### Test Force Update
1. Set `forceUpdate: true` di version.json
2. Buka app
3. Verify modal tidak bisa ditutup
4. Verify hanya ada button "Update Sekarang"

## Platform Support

### Android (Capacitor)
✅ Fully supported
- Auto-check on app start
- Manual check in Settings
- Download APK via browser
- Android handles installation

### Desktop (Electron)
❌ Not implemented in this update system
- Electron has separate update system (electron-updater)
- Already implemented in Settings.tsx

### iOS
❌ Not supported
- iOS apps must be updated via App Store
- Cannot install APK directly

## Security Considerations

1. **HTTPS Only** - Version check dan download harus via HTTPS
2. **Verify APK** - User harus enable "Install from Unknown Sources"
3. **Server Security** - Pastikan server tidak bisa di-hack untuk inject malicious APK
4. **Version Validation** - App validate version format sebelum compare

## Troubleshooting

### Update Check Failed
- Check internet connection
- Verify server URL accessible
- Check version.json format valid
- Check CORS headers di server

### Download Failed
- Check APK URL accessible
- Verify APK file size tidak terlalu besar
- Check storage permission di Android

### Installation Failed
- Enable "Install from Unknown Sources" di Android settings
- Check APK signature match dengan installed app
- Verify APK tidak corrupt

## Future Improvements

1. **Delta Updates** - Download only changed files (smaller size)
2. **Background Download** - Download di background tanpa block UI
3. **Rollback** - Ability to rollback to previous version
4. **A/B Testing** - Release update to subset of users first
5. **Update History** - Show history of installed updates
6. **Auto-Install** - Auto-install after download (requires root)

## Files Modified

### New Files
- `src/lib/appUpdater.ts` - Core update logic
- `src/components/UpdateChecker.tsx` - Auto-check component
- `version.json.example` - Template for server version file
- `majalah/AUTO_UPDATE_SYSTEM.md` - This documentation

### Modified Files
- `src/App.tsx` - Added UpdateChecker component
- `src/pages/Settings.tsx` - Added manual update check UI
- `vite.config.ts` - Added version injection from package.json
- `src/vite-env.d.ts` - Added VITE_APP_VERSION type

## Summary

✅ Auto-update system implemented for Android
✅ Version read from package.json
✅ Auto-check every 24 hours
✅ Manual check in Settings
✅ Force update support
✅ Changelog display
✅ Download APK via browser

**Next Steps:**
1. Upload version.json to server
2. Upload APK to server
3. Test update flow on real device
4. Monitor update adoption rate
