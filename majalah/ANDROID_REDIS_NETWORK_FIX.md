# Android APK Redis Network Connectivity Fix

## Problem
APK Android gagal fetch konfigurasi Upstash Redis, padahal di `npm run dev` berhasil.

Error: `Failed to fetch configuration from Upstash Redis`

## Root Causes

1. **Network Security Policy (Android 9+)** - Android 9+ memiliki strict network security yang memblokir HTTPS connections ke domain tertentu
2. **Certificate Validation** - APK mungkin tidak trust certificate Upstash
3. **Network Timeout** - Mobile network lebih lambat, perlu retry logic
4. **CORS/Network Restrictions** - ISP atau firewall mobile network bisa memblokir

## Solutions Implemented

### 1. Network Security Config (Android 9+)
File: `DantSu-ESCPOS-ThermalPrinter-Android/app/src/main/res/xml/network_security_config.xml`

```xml
<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
    <domain-config cleartextTrafficPermitted="false">
        <domain includeSubdomains="true">upstash.io</domain>
        <domain includeSubdomains="true">discrete-bream-33796.upstash.io</domain>
    </domain-config>
    <trust-anchors>
        <certificates src="system" />
    </trust-anchors>
</network-security-config>
```

Updated `AndroidManifest.xml` to reference this config:
```xml
android:networkSecurityConfig="@xml/network_security_config"
```

### 2. Retry Logic with Exponential Backoff
Updated `src/storage/redis.ts` initialize() method:
- Retry 3 times dengan delays: 1s, 2s, 4s
- Better error logging untuk debugging
- Graceful failure dengan clear error messages

### 3. Better Error Messages
- Log URL yang digunakan
- Log attempt number
- Log delay sebelum retry
- Clear error message untuk user

## Testing Steps

1. **Build APK baru:**
   ```bash
   npm run build:android
   ```

2. **Install di device:**
   ```bash
   adb install -r android/app/build/outputs/apk/release/app-release.apk
   ```

3. **Check logs:**
   ```bash
   adb logcat | grep -E "RedisStorage|Redis connection"
   ```

4. **Test scenarios:**
   - Offline mode (airplane mode) - should show clear error
   - Slow network (throttle) - should retry and eventually connect
   - Fast network - should connect immediately

## Debugging Tips

### Check Network Connectivity
```bash
adb shell ping -c 4 discrete-bream-33796.upstash.io
```

### Check Certificate
```bash
adb shell openssl s_client -connect discrete-bream-33796.upstash.io:443
```

### View Full Logs
```bash
adb logcat -s "RedisStorage" -v threadtime
```

### Check Network Security Policy
```bash
adb shell cat /data/system/log/network_security_config.log
```

## Alternative Solutions (if still failing)

### 1. Use HTTP Proxy
Jika ISP memblokir HTTPS, bisa setup proxy:
```typescript
const redis = new Redis({
  url: redisUrl,
  token: redisToken,
  httpAgent: new HttpProxyAgent('http://proxy:port'),
  httpsAgent: new HttpsProxyAgent('https://proxy:port'),
});
```

### 2. Use Different Redis Provider
Jika Upstash tidak accessible:
- Redis Cloud
- AWS ElastiCache
- Self-hosted Redis

### 3. Fallback to Local Storage
Jika Redis tidak available, fallback ke local storage:
```typescript
try {
  await redisStorage.initialize();
  useRedis = true;
} catch (error) {
  console.warn('Redis unavailable, using local storage');
  useRedis = false;
}
```

## Files Modified

1. `DantSu-ESCPOS-ThermalPrinter-Android/app/src/main/res/xml/network_security_config.xml` - NEW
2. `DantSu-ESCPOS-ThermalPrinter-Android/app/src/main/AndroidManifest.xml` - UPDATED
3. `src/storage/redis.ts` - UPDATED (retry logic)

## Next Steps

1. Rebuild APK dengan changes ini
2. Test di device dengan berbagai network conditions
3. Monitor logs untuk error patterns
4. Adjust retry delays jika perlu
5. Consider adding user-facing retry UI

## References

- [Android Network Security Configuration](https://developer.android.com/training/articles/security-config)
- [Upstash Redis Documentation](https://upstash.com/docs)
- [Capacitor Network Plugin](https://capacitorjs.com/docs/apis/network)
