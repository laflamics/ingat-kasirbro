# Update Deployment Guide - Ingat Kasir

## Quick Reference untuk Deploy Update Baru

### Step-by-Step Deployment

#### 1. Update Version di package.json
```bash
# Edit package.json
nano package.json

# Ubah version (contoh: 1.0.0 → 1.0.1)
{
  "version": "1.0.1"
}
```

#### 2. Build APK
```bash
# Build Android APK
npm run build:android

# APK location:
# android/app/build/outputs/apk/release/app-release.apk
```

#### 3. Upload APK ke Server
```bash
# Upload via SCP/FTP ke:
# https://noxtiz.com/apk/noxtiz-pos.apk

# Contoh dengan SCP:
scp android/app/build/outputs/apk/release/app-release.apk \
  user@noxtiz.com:/var/www/noxtiz.com/apk/noxtiz-pos.apk
```

#### 4. Update version.json di Server
```bash
# Create/edit version.json
nano version.json
```

```json
{
  "version": "1.0.1",
  "versionCode": 2,
  "releaseDate": "2026-01-31",
  "forceUpdate": false,
  "downloadUrl": "https://noxtiz.com/apk/noxtiz-pos.apk",
  "changelog": [
    "Deskripsi perubahan 1",
    "Deskripsi perubahan 2",
    "Bug fixes dan improvements"
  ]
}
```

```bash
# Upload ke server:
# https://noxtiz.com/apk/version.json

# Contoh dengan SCP:
scp version.json user@noxtiz.com:/var/www/noxtiz.com/apk/version.json
```

#### 5. Verify Deployment
```bash
# Test version.json accessible
curl https://noxtiz.com/apk/version.json

# Test APK accessible
curl -I https://noxtiz.com/apk/noxtiz-pos.apk
```

#### 6. Test Update Flow
1. Install app versi lama di device
2. Buka app → Modal update muncul
3. Klik "Update Sekarang"
4. Download dan install APK
5. Verify app versi baru

---

## Version Numbering

### Semantic Versioning (x.y.z)
- **x (Major)** - Breaking changes, major features
- **y (Minor)** - New features, backward compatible
- **z (Patch)** - Bug fixes, small improvements

### Examples:
- `1.0.0` → `1.0.1` - Bug fixes
- `1.0.1` → `1.1.0` - New feature (Harga Beli)
- `1.1.0` → `2.0.0` - Major redesign

### Version Code
Increment setiap release (tidak reset):
- Version 1.0.0 → versionCode: 1
- Version 1.0.1 → versionCode: 2
- Version 1.1.0 → versionCode: 3
- Version 2.0.0 → versionCode: 4

---

## Force Update Guidelines

### When to Use Force Update?
✅ **Use force update when:**
- Critical security vulnerability
- Breaking API changes
- Database schema changes
- License system changes
- Major bug that breaks core functionality

❌ **Don't use force update for:**
- Minor bug fixes
- UI improvements
- New optional features
- Performance improvements

### How to Enable Force Update
```json
{
  "version": "1.0.1",
  "forceUpdate": true,  // ← Set to true
  "changelog": [
    "⚠️ CRITICAL: Security update wajib diinstall"
  ]
}
```

---

## Changelog Best Practices

### Good Changelog Examples
```json
{
  "changelog": [
    "✨ Tambah fitur Harga Beli untuk tracking profit",
    "🔧 Fix bug Bluetooth printer tidak connect",
    "⚡ Improve performance loading produk",
    "🎨 Update UI dashboard lebih modern",
    "🔒 Security update untuk license system"
  ]
}
```

### Emoji Guide
- ✨ New feature
- 🔧 Bug fix
- ⚡ Performance
- 🎨 UI/UX
- 🔒 Security
- 📝 Documentation
- ♻️ Refactor
- ⚠️ Critical/Warning

---

## Server Configuration

### Nginx Config
```nginx
# /etc/nginx/sites-available/noxtiz.com

server {
    listen 443 ssl;
    server_name noxtiz.com;
    
    # APK directory
    location /apk/ {
        alias /var/www/noxtiz.com/apk/;
        
        # CORS headers
        add_header Access-Control-Allow-Origin *;
        add_header Access-Control-Allow-Methods "GET, OPTIONS";
        
        # Cache control
        add_header Cache-Control "no-cache, must-revalidate";
        
        # APK mime type
        types {
            application/vnd.android.package-archive apk;
            application/json json;
        }
    }
}
```

### Apache Config
```apache
# /etc/apache2/sites-available/noxtiz.com.conf

<VirtualHost *:443>
    ServerName noxtiz.com
    
    <Directory /var/www/noxtiz.com/apk>
        # CORS headers
        Header set Access-Control-Allow-Origin "*"
        Header set Access-Control-Allow-Methods "GET, OPTIONS"
        
        # Cache control
        Header set Cache-Control "no-cache, must-revalidate"
        
        # APK mime type
        AddType application/vnd.android.package-archive .apk
        AddType application/json .json
    </Directory>
</VirtualHost>
```

---

## Rollback Procedure

### If Update Has Critical Bug

#### 1. Quick Rollback
```bash
# Revert version.json to previous version
cp version.json.backup version.json
scp version.json user@noxtiz.com:/var/www/noxtiz.com/apk/version.json

# Or manually edit:
{
  "version": "1.0.0",  // ← Back to previous version
  "forceUpdate": false
}
```

#### 2. Upload Previous APK
```bash
# Upload previous working APK
scp app-release-1.0.0.apk \
  user@noxtiz.com:/var/www/noxtiz.com/apk/noxtiz-pos.apk
```

#### 3. Notify Users
- Post announcement di app
- Send notification
- Update changelog dengan info rollback

---

## Monitoring

### Check Update Adoption
```bash
# Check version.json access logs
tail -f /var/log/nginx/access.log | grep version.json

# Check APK download count
grep "noxtiz-pos.apk" /var/log/nginx/access.log | wc -l
```

### Track User Versions
- Add analytics event saat app start
- Track current version di Redis
- Monitor update success rate

---

## Troubleshooting

### Users Not Seeing Update
1. Check version.json accessible
2. Verify version number higher than current
3. Check user's last update check time (24 hour interval)
4. Ask user to manually check in Settings

### Download Failed
1. Check APK file size (max ~50MB recommended)
2. Verify APK not corrupted
3. Check server bandwidth
4. Test download from different network

### Installation Failed
1. Verify APK signature matches
2. Check "Unknown Sources" enabled
3. Verify sufficient storage space
4. Check Android version compatibility

---

## Checklist Template

### Pre-Release Checklist
- [ ] Update version in package.json
- [ ] Update changelog
- [ ] Test build locally
- [ ] Run all tests
- [ ] Test on real device
- [ ] Backup current APK
- [ ] Backup version.json

### Deployment Checklist
- [ ] Build APK
- [ ] Upload APK to server
- [ ] Update version.json
- [ ] Verify files accessible
- [ ] Test update flow
- [ ] Monitor first 10 downloads
- [ ] Check for error reports

### Post-Release Checklist
- [ ] Monitor crash reports
- [ ] Check update adoption rate
- [ ] Respond to user feedback
- [ ] Document known issues
- [ ] Plan next release

---

## Emergency Contacts

### Server Issues
- Hosting provider support
- Server admin contact
- Backup server URL

### App Issues
- Developer contact
- QA team
- User support team

---

## Version History Template

Keep track of all releases:

```markdown
# Version History

## v1.0.1 (2026-01-31)
- Added: Harga Beli field for products
- Fixed: Bluetooth printer connection
- Improved: Dashboard performance
- Downloads: 150
- Issues: None

## v1.0.0 (2026-01-24)
- Initial release
- Downloads: 500
- Issues: Bluetooth printer bug
```

---

## Quick Commands Reference

```bash
# Build APK
npm run build:android

# Find APK
find android -name "*.apk"

# Check APK size
ls -lh android/app/build/outputs/apk/release/app-release.apk

# Upload to server
scp app-release.apk user@server:/path/to/apk/

# Test version.json
curl https://noxtiz.com/apk/version.json | jq

# Test APK download
curl -I https://noxtiz.com/apk/noxtiz-pos.apk
```

---

## Summary

**Deployment Flow:**
1. Update package.json version
2. Build APK
3. Upload APK to server
4. Update version.json
5. Verify and test

**Remember:**
- Always backup before deploy
- Test on real device first
- Monitor after release
- Be ready to rollback
- Keep version history

**Server URLs:**
- Version: https://noxtiz.com/apk/version.json
- APK: https://noxtiz.com/apk/noxtiz-pos.apk
