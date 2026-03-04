# Android APK Build Guide

## Prerequisites

### System Requirements
- Node.js 16+ 
- Java JDK 11+
- Android SDK (API 30+)
- Gradle 7.0+
- Git

### Installation
```bash
# macOS
brew install node java android-sdk gradle

# Ubuntu/Debian
sudo apt-get install nodejs openjdk-11-jdk android-sdk gradle

# Windows
# Download from official websites
```

### Environment Setup
```bash
# Set JAVA_HOME
export JAVA_HOME=/path/to/jdk

# Set ANDROID_HOME
export ANDROID_HOME=/path/to/android-sdk

# Add to PATH
export PATH=$PATH:$ANDROID_HOME/tools:$ANDROID_HOME/platform-tools
```

---

## Build Process

### Step 1: Prepare Project
```bash
# Clone repository
git clone <repo-url>
cd noxtizpos

# Install dependencies
npm install

# Verify no TypeScript errors
npm run build

# Check diagnostics
npm run lint
```

### Step 2: Configure Capacitor
```bash
# Install Capacitor CLI
npm install -g @capacitor/cli

# Initialize Capacitor (if not done)
npx cap init

# Add Android platform
npx cap add android

# Sync web assets
npx cap sync android
```

### Step 3: Configure Android
```bash
# Navigate to Android directory
cd android

# Update gradle wrapper (if needed)
./gradlew wrapper --gradle-version 7.6

# Verify Android SDK
./gradlew --version
```

### Step 4: Build APK
```bash
# Debug APK (for testing)
./gradlew assembleDebug

# Release APK (for production)
./gradlew assembleRelease

# Output location
# Debug: app/build/outputs/apk/debug/app-debug.apk
# Release: app/build/outputs/apk/release/app-release.apk
```

### Step 5: Sign APK (Release Only)
```bash
# Create keystore (first time only)
keytool -genkey -v -keystore release.keystore \
  -keyalg RSA -keysize 2048 -validity 10000 \
  -alias release

# Sign APK
jarsigner -verbose -sigalg SHA1withRSA -digestalg SHA1 \
  -keystore release.keystore \
  app/build/outputs/apk/release/app-release-unsigned.apk release

# Align APK
zipalign -v 4 \
  app/build/outputs/apk/release/app-release-unsigned.apk \
  app/build/outputs/apk/release/app-release.apk
```

---

## Installation & Testing

### Install on Device
```bash
# Debug APK
adb install -r app/build/outputs/apk/debug/app-debug.apk

# Release APK
adb install -r app/build/outputs/apk/release/app-release.apk

# Verify installation
adb shell pm list packages | grep catatanharianku
```

### Run Tests
```bash
# Run automated tests
./scripts/test-android-apk.sh

# View logs
adb logcat | grep catatanharianku

# Clear logs
adb logcat -c
```

### Manual Testing
1. Open app on device
2. Test login (email & QR)
3. Test QR scanning
4. Test export features
5. Test Bluetooth printer
6. Test offline mode
7. Check data persistence

---

## Troubleshooting

### Build Errors

#### Error: "Could not find gradle"
```bash
# Solution: Install gradle
brew install gradle

# Or use gradle wrapper
./gradlew --version
```

#### Error: "JAVA_HOME not set"
```bash
# Solution: Set JAVA_HOME
export JAVA_HOME=$(/usr/libexec/java_home)

# Verify
echo $JAVA_HOME
```

#### Error: "Android SDK not found"
```bash
# Solution: Set ANDROID_HOME
export ANDROID_HOME=~/Library/Android/sdk

# Verify
ls $ANDROID_HOME
```

#### Error: "Gradle sync failed"
```bash
# Solution: Clean and rebuild
./gradlew clean
./gradlew build
```

### Runtime Errors

#### App Crashes on Startup
```bash
# Check logs
adb logcat | grep FATAL

# Verify Redis credentials
cat .env | grep UPSTASH

# Rebuild
npm run build:android
```

#### Redis Connection Fails
```bash
# Test network
adb shell ping discrete-bream-33796.upstash.io

# Check credentials
adb logcat | grep RedisStorage

# Verify network_security_config.xml
cat DantSu-ESCPOS-ThermalPrinter-Android/app/src/main/res/xml/network_security_config.xml
```

#### Camera Permission Not Working
```bash
# Grant permission
adb shell pm grant com.catatanharianku.pos android.permission.CAMERA

# Verify
adb shell pm list permissions -g | grep CAMERA

# Check permissionManager.ts
cat src/lib/permissionManager.ts
```

#### Storage Permission Not Working
```bash
# Grant permission
adb shell pm grant com.catatanharianku.pos android.permission.WRITE_EXTERNAL_STORAGE

# Verify
adb shell pm list permissions -g | grep WRITE_EXTERNAL_STORAGE

# Check Downloads folder
adb shell ls /sdcard/Download/
```

---

## Build Optimization

### Reduce APK Size
```bash
# Enable minification
# In android/app/build.gradle:
buildTypes {
    release {
        minifyEnabled true
        shrinkResources true
        proguardFiles getDefaultProguardFile('proguard-android-optimize.txt'), 'proguard-rules.pro'
    }
}

# Build
./gradlew assembleRelease
```

### Improve Build Speed
```bash
# Use gradle daemon
export GRADLE_OPTS="-Xmx2048m"

# Parallel builds
./gradlew assembleRelease --parallel

# Incremental builds
./gradlew assembleRelease --incremental
```

### Monitor Build Performance
```bash
# Profile build
./gradlew assembleRelease --profile

# View report
open build/reports/profile/profile-*.html
```

---

## Continuous Integration

### GitHub Actions Example
```yaml
name: Build Android APK

on:
  push:
    branches: [ main ]
  pull_request:
    branches: [ main ]

jobs:
  build:
    runs-on: ubuntu-latest
    
    steps:
    - uses: actions/checkout@v2
    
    - name: Setup Node.js
      uses: actions/setup-node@v2
      with:
        node-version: '16'
    
    - name: Setup Java
      uses: actions/setup-java@v2
      with:
        java-version: '11'
    
    - name: Install dependencies
      run: npm install
    
    - name: Build web
      run: npm run build
    
    - name: Sync Capacitor
      run: npx cap sync android
    
    - name: Build APK
      run: |
        cd android
        ./gradlew assembleRelease
    
    - name: Upload APK
      uses: actions/upload-artifact@v2
      with:
        name: app-release.apk
        path: android/app/build/outputs/apk/release/app-release.apk
```

---

## Release Checklist

- [ ] All features tested
- [ ] No crashes or errors
- [ ] Permissions working
- [ ] Network connectivity verified
- [ ] Data persistence checked
- [ ] Performance acceptable
- [ ] Security reviewed
- [ ] Version bumped
- [ ] Changelog updated
- [ ] APK signed
- [ ] APK tested on multiple devices
- [ ] Ready for release

---

## Version Management

### Update Version
```bash
# In package.json
{
  "version": "1.0.0"
}

# In android/app/build.gradle
android {
    defaultConfig {
        versionCode 1
        versionName "1.0.0"
    }
}

# In capacitor.config.ts
const config: CapacitorConfig = {
  appId: 'com.catatanharianku.pos',
  appName: 'Ingat Kasir',
  webDir: 'dist'
};
```

### Semantic Versioning
- MAJOR: Breaking changes
- MINOR: New features
- PATCH: Bug fixes

Example: 1.2.3
- 1 = MAJOR
- 2 = MINOR
- 3 = PATCH

---

## Distribution

### Google Play Store
1. Create Google Play Developer account
2. Create app listing
3. Upload APK
4. Fill in store listing
5. Submit for review

### Direct Distribution
1. Host APK on server
2. Create download link
3. Share with users
4. Users install via: `adb install app.apk`

### Beta Testing
1. Use Google Play Beta testing
2. Or distribute APK directly to testers
3. Collect feedback
4. Fix issues
5. Release to production

---

## Monitoring & Analytics

### Crash Reporting
```bash
# View crashes
adb logcat | grep FATAL

# Send to Firebase Crashlytics
# (if configured)
```

### Performance Monitoring
```bash
# Monitor memory
adb shell dumpsys meminfo com.catatanharianku.pos

# Monitor CPU
adb shell top -n 1 | grep catatanharianku

# Monitor battery
adb shell dumpsys batterystats
```

### User Analytics
- Track feature usage
- Monitor error rates
- Analyze user behavior
- Collect feedback

---

## Support & Documentation

### Useful Links
- [Capacitor Documentation](https://capacitorjs.com/docs)
- [Android Developer Guide](https://developer.android.com/guide)
- [Gradle Documentation](https://gradle.org/guides)
- [Android Studio](https://developer.android.com/studio)

### Getting Help
1. Check logs: `adb logcat`
2. Search documentation
3. Check GitHub issues
4. Ask in community forums
5. Contact support

---

## Quick Commands Reference

```bash
# Build
npm run build:android

# Install
adb install -r app-release.apk

# Test
./scripts/test-android-apk.sh

# Logs
adb logcat | grep catatanharianku

# Clean
./gradlew clean

# Rebuild
npm run build:android --clean

# Sync
npx cap sync android

# Open Android Studio
npx cap open android
```
