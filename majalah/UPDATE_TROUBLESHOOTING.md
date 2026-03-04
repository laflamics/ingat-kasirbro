# Update System Troubleshooting Guide

## Error: "Failed to fetch" / "Tidak bisa connect ke server"

### Penyebab Umum

#### 1. File version.json Belum Di-Upload
**Gejala:**
- Error "Failed to fetch"
- HTTP 404 Not Found

**Solusi:**
```bash
# 1. Buat file version.json
cat > version.json << 'EOF'
{
  "version": "1.0.1",
  "versionCode": 2,
  "releaseDate": "2026-01-31",
  "forceUpdate": false,
  "downloadUrl": "https://noxtiz.com/apk/noxtiz-pos.apk",
  "changelog": [
    "✨ Update pertama",
    "🔧 Bug fixes"
  ]
}
EOF

# 2. Upload ke server
scp version.json user@noxtiz.com:/var/www/noxtiz.com/apk/version.json

# 3. Verify accessible
curl https://noxtiz.com/apk/version.json
```

#### 2. CORS Issue
**Gejala:**
- Error "CORS policy"
- Error "Access-Control-Allow-Origin"

**Solusi Nginx:**
```nginx
# /etc/nginx/sites-available/noxtiz.com

location /apk/ {
    alias /var/www/noxtiz.com/apk/;
    
    # CORS headers
    add_header Access-Control-Allow-Origin *;
    add_header Access-Control-Allow-Methods "GET, OPTIONS";
    add_header Access-Control-Allow-Headers "Accept, Content-Type";
    
    # Handle preflight
    if ($request_method = 'OPTIONS') {
        add_header Access-Control-Allow-Origin *;
        add_header Access-Control-Allow-Methods "GET, OPTIONS";
        add_header Access-Control-Max-Age 1728000;
        add_header Content-Type 'text/plain charset=UTF-8';
        add_header Content-Length 0;
        return 204;
    }
}
```

**Solusi Apache:**
```apache
# /etc/apache2/sites-available/noxtiz.com.conf

<Directory /var/www/noxtiz.com/apk>
    Header set Access-Control-Allow-Origin "*"
    Header set Access-Control-Allow-Methods "GET, OPTIONS"
    Header set Access-Control-Allow-Headers "Accept, Content-Type"
</Directory>
```

**Test CORS:**
```bash
curl -I -X OPTIONS https://noxtiz.com/apk/version.json \
  -H "Origin: capacitor://localhost" \
  -H "Access-Control-Request-Method: GET"
```

#### 3. HTTPS Issue
**Gejala:**
- Error "Mixed content"
- Error "SSL certificate"

**Solusi:**
```bash
# Pastikan SSL certificate valid
openssl s_client -connect noxtiz.com:443 -servername noxtiz.com

# Install Let's Encrypt jika belum
sudo certbot --nginx -d noxtiz.com

# Atau untuk Apache
sudo certbot --apache -d noxtiz.com
```

#### 4. Network Issue
**Gejala:**
- Error "Network request failed"
- Timeout

**Solusi:**
```bash
# Test dari device
# 1. Buka browser di Android
# 2. Akses: https://noxtiz.com/apk/version.json
# 3. Harus bisa download/view JSON

# Test dari PC
curl -v https://noxtiz.com/apk/version.json

# Check DNS
nslookup noxtiz.com

# Check firewall
sudo ufw status
```

#### 5. File Permission Issue
**Gejala:**
- HTTP 403 Forbidden

**Solusi:**
```bash
# Set correct permissions
sudo chown -R www-data:www-data /var/www/noxtiz.com/apk/
sudo chmod 644 /var/www/noxtiz.com/apk/version.json
sudo chmod 644 /var/www/noxtiz.com/apk/noxtiz-pos.apk
sudo chmod 755 /var/www/noxtiz.com/apk/

# Verify
ls -la /var/www/noxtiz.com/apk/
```

---

## Testing Mode

### Enable Test Mode (Development)

Untuk testing tanpa server, edit `src/lib/appUpdater.ts`:

```typescript
// Set to true untuk testing
const TEST_MODE = true;
```

Ini akan:
- Skip fetch ke server
- Return mock data
- Simulate network delay
- Test UI tanpa server

**Jangan lupa set ke `false` untuk production!**

---

## Verification Checklist

### Server Setup
- [ ] File version.json exists di server
- [ ] File accessible via HTTPS
- [ ] CORS headers configured
- [ ] SSL certificate valid
- [ ] File permissions correct (644)
- [ ] Directory permissions correct (755)

### Network
- [ ] Server reachable from internet
- [ ] DNS resolves correctly
- [ ] Firewall allows HTTPS (port 443)
- [ ] No proxy blocking requests

### File Content
- [ ] JSON syntax valid
- [ ] All required fields present
- [ ] Version number correct format
- [ ] Download URL correct

### Test Commands
```bash
# 1. Test file exists
curl -I https://noxtiz.com/apk/version.json

# 2. Test content
curl https://noxtiz.com/apk/version.json | jq

# 3. Test CORS
curl -I -X OPTIONS https://noxtiz.com/apk/version.json \
  -H "Origin: capacitor://localhost"

# 4. Test from Android browser
# Open: https://noxtiz.com/apk/version.json

# 5. Test APK download
curl -I https://noxtiz.com/apk/noxtiz-pos.apk
```

---

## Common Error Messages

### "Failed to fetch version info"
**Cause:** Generic fetch error
**Fix:** Check network, server, CORS

### "File version.json belum ada di server"
**Cause:** HTTP 404
**Fix:** Upload version.json

### "Akses ditolak. Cek CORS settings"
**Cause:** HTTP 403 or CORS
**Fix:** Configure CORS headers

### "Server error: 500"
**Cause:** Server internal error
**Fix:** Check server logs

### "Tidak bisa connect ke server"
**Cause:** Network/DNS issue
**Fix:** Check internet, DNS, firewall

---

## Debug Steps

### 1. Check Browser Console
```javascript
// Open Chrome DevTools on Android
// chrome://inspect

// Check console for errors
console.log('Testing update check...');
```

### 2. Check Network Tab
- Open DevTools Network tab
- Click "Cek Update Sekarang"
- Check request to version.json
- Look for:
  - Status code (should be 200)
  - Response headers (CORS)
  - Response body (JSON)

### 3. Check Server Logs
```bash
# Nginx access log
tail -f /var/log/nginx/access.log | grep version.json

# Nginx error log
tail -f /var/log/nginx/error.log

# Apache access log
tail -f /var/log/apache2/access.log | grep version.json

# Apache error log
tail -f /var/log/apache2/error.log
```

### 4. Test with curl
```bash
# Basic test
curl https://noxtiz.com/apk/version.json

# Verbose test
curl -v https://noxtiz.com/apk/version.json

# Test CORS
curl -H "Origin: capacitor://localhost" \
     -H "Access-Control-Request-Method: GET" \
     -X OPTIONS \
     https://noxtiz.com/apk/version.json -v
```

---

## Quick Fix Script

```bash
#!/bin/bash
# fix-update-server.sh

echo "=== Fixing Update Server Setup ==="

# 1. Create directory
sudo mkdir -p /var/www/noxtiz.com/apk/
echo "✓ Directory created"

# 2. Set permissions
sudo chown -R www-data:www-data /var/www/noxtiz.com/apk/
sudo chmod 755 /var/www/noxtiz.com/apk/
echo "✓ Permissions set"

# 3. Create version.json
cat > /tmp/version.json << 'EOF'
{
  "version": "1.0.1",
  "versionCode": 2,
  "releaseDate": "2026-01-31",
  "forceUpdate": false,
  "downloadUrl": "https://noxtiz.com/apk/noxtiz-pos.apk",
  "changelog": [
    "✨ Initial update system",
    "🔧 Bug fixes"
  ]
}
EOF
sudo mv /tmp/version.json /var/www/noxtiz.com/apk/version.json
sudo chmod 644 /var/www/noxtiz.com/apk/version.json
echo "✓ version.json created"

# 4. Test
echo ""
echo "=== Testing ==="
curl -I https://noxtiz.com/apk/version.json
echo ""
echo "✓ Done! Test URL in browser:"
echo "  https://noxtiz.com/apk/version.json"
```

---

## Contact Support

Jika masih error setelah troubleshooting:

1. **Collect Info:**
   - Error message lengkap
   - Screenshot error
   - Server logs
   - Network tab screenshot

2. **Test Commands:**
   ```bash
   # Run these and save output
   curl -v https://noxtiz.com/apk/version.json
   nslookup noxtiz.com
   ping noxtiz.com
   ```

3. **Contact:**
   - Email: support@noxtiz.com
   - Include: Error info, test results, logs

---

## Prevention

### Regular Checks
```bash
# Add to crontab for monitoring
*/5 * * * * curl -s https://noxtiz.com/apk/version.json > /dev/null || echo "Update server down!" | mail -s "Alert" admin@noxtiz.com
```

### Backup
```bash
# Backup version.json before changes
cp version.json version.json.backup.$(date +%Y%m%d)
```

### Monitoring
- Setup uptime monitoring (UptimeRobot, Pingdom)
- Monitor server logs
- Track download counts
- Alert on errors

---

## Summary

**Most Common Issues:**
1. ❌ File not uploaded → Upload version.json
2. ❌ CORS not configured → Add CORS headers
3. ❌ Wrong permissions → chmod 644
4. ❌ No HTTPS → Install SSL certificate
5. ❌ Network issue → Check firewall/DNS

**Quick Test:**
```bash
curl https://noxtiz.com/apk/version.json
```

Should return JSON. If not, follow troubleshooting steps above.
