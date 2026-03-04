# version.json - Server Update Configuration

## Purpose
This file tells the Ingat Kasir app about available updates. Upload this to your server at:
```
https://noxtiz.com/apk/version.json
```

## File Structure

```json
{
  "version": "1.0.1",           // App version (semver: x.y.z)
  "versionCode": 2,             // Build number (increment each release)
  "releaseDate": "2026-01-31",  // Release date (YYYY-MM-DD)
  "forceUpdate": false,         // true = users MUST update
  "downloadUrl": "https://noxtiz.com/apk/noxtiz-pos.apk",  // APK download URL
  "changelog": [                // List of changes (shown to users)
    "✨ New feature description",
    "🔧 Bug fix description",
    "⚡ Performance improvement"
  ]
}
```

## Field Descriptions

### version (required)
- Format: `"x.y.z"` (semantic versioning)
- Example: `"1.0.1"`
- Rules:
  - Must be higher than current app version to trigger update
  - Use dots to separate numbers
  - No "v" prefix

### versionCode (required)
- Format: Integer number
- Example: `2`
- Rules:
  - Increment by 1 for each release
  - Never decrease or reuse
  - Used for Android version comparison

### releaseDate (required)
- Format: `"YYYY-MM-DD"`
- Example: `"2026-01-31"`
- Shown to users in update dialog

### forceUpdate (required)
- Format: `true` or `false`
- Default: `false`
- When `true`:
  - Users cannot close update dialog
  - Users MUST download and install update
  - Use for critical security updates or breaking changes

### downloadUrl (required)
- Format: Full HTTPS URL
- Example: `"https://noxtiz.com/apk/noxtiz-pos.apk"`
- Must point to valid APK file
- Must be accessible without authentication

### changelog (optional)
- Format: Array of strings
- Example: `["Feature 1", "Bug fix 2"]`
- Shown to users in update dialog
- Recommended: Use emoji for visual clarity
  - ✨ New feature
  - 🔧 Bug fix
  - ⚡ Performance
  - 🎨 UI/UX
  - 🔒 Security

## Usage Examples

### Regular Update (Optional)
```json
{
  "version": "1.0.1",
  "versionCode": 2,
  "releaseDate": "2026-01-31",
  "forceUpdate": false,
  "downloadUrl": "https://noxtiz.com/apk/noxtiz-pos.apk",
  "changelog": [
    "✨ Added cost price field for products",
    "🔧 Fixed Bluetooth printer connection",
    "⚡ Improved dashboard loading speed"
  ]
}
```

### Critical Update (Forced)
```json
{
  "version": "1.1.0",
  "versionCode": 3,
  "releaseDate": "2026-02-01",
  "forceUpdate": true,
  "downloadUrl": "https://noxtiz.com/apk/noxtiz-pos.apk",
  "changelog": [
    "🔒 CRITICAL: Security vulnerability fixed",
    "⚠️ This update is required to continue using the app"
  ]
}
```

### Major Update
```json
{
  "version": "2.0.0",
  "versionCode": 10,
  "releaseDate": "2026-03-01",
  "forceUpdate": false,
  "downloadUrl": "https://noxtiz.com/apk/noxtiz-pos.apk",
  "changelog": [
    "✨ Complete UI redesign",
    "✨ Multi-branch support",
    "✨ Advanced reporting",
    "⚡ 50% faster performance",
    "🔧 100+ bug fixes"
  ]
}
```

## Deployment Steps

1. **Update package.json**
   ```bash
   # Edit version in package.json
   nano package.json
   ```

2. **Build APK**
   ```bash
   npm run build:android
   ```

3. **Upload APK to server**
   ```bash
   scp android/app/build/outputs/apk/release/app-release.apk \
     user@noxtiz.com:/var/www/noxtiz.com/apk/noxtiz-pos.apk
   ```

4. **Update this file**
   ```bash
   # Edit version.json with new version info
   nano version.json
   ```

5. **Upload version.json to server**
   ```bash
   scp version.json user@noxtiz.com:/var/www/noxtiz.com/apk/version.json
   ```

6. **Verify deployment**
   ```bash
   curl https://noxtiz.com/apk/version.json
   ```

## Testing

### Test Update Available
1. Set version in this file higher than app version
2. Open app
3. Update dialog should appear

### Test Force Update
1. Set `forceUpdate: true`
2. Open app
3. Dialog should not have close button
4. Only "Update Now" button visible

### Test Changelog
1. Add multiple items to changelog
2. Open app
3. All items should be visible in dialog

## Troubleshooting

### Update Not Showing
- Check version number is higher than current app version
- Verify file is accessible at correct URL
- Check app last checked for update (24 hour interval)
- Try manual check in Settings

### Download Failed
- Verify APK URL is correct and accessible
- Check APK file is not corrupted
- Verify server has enough bandwidth
- Check file permissions on server

### JSON Parse Error
- Validate JSON syntax at jsonlint.com
- Check for missing commas or quotes
- Verify no trailing commas
- Use proper UTF-8 encoding

## Server Requirements

### CORS Headers
Server must allow cross-origin requests:
```
Access-Control-Allow-Origin: *
Access-Control-Allow-Methods: GET, OPTIONS
```

### Cache Control
Prevent caching to ensure latest version:
```
Cache-Control: no-cache, must-revalidate
```

### MIME Types
Ensure correct content types:
```
application/json for .json
application/vnd.android.package-archive for .apk
```

## Security Considerations

1. **HTTPS Only** - Always use HTTPS URLs
2. **File Integrity** - Consider adding SHA256 hash for APK verification
3. **Access Control** - Protect server from unauthorized file uploads
4. **Backup** - Keep backup of previous versions
5. **Monitoring** - Monitor download counts and errors

## Version History

Keep track of all releases in a separate file:

```markdown
# Version History

## v1.0.1 (2026-01-31)
- Added cost price field
- Fixed Bluetooth printer
- Downloads: 150

## v1.0.0 (2026-01-24)
- Initial release
- Downloads: 500
```

## Support

For issues or questions:
- Check documentation: majalah/AUTO_UPDATE_SYSTEM.md
- Deployment guide: majalah/UPDATE_DEPLOYMENT_GUIDE.md
- Contact: support@noxtiz.com

## Related Files

- `src/lib/appUpdater.ts` - Update checking logic
- `src/components/UpdateChecker.tsx` - Auto-check component
- `src/pages/Settings.tsx` - Manual check UI
- `majalah/AUTO_UPDATE_SYSTEM.md` - Full documentation
- `majalah/UPDATE_DEPLOYMENT_GUIDE.md` - Deployment guide
