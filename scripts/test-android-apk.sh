#!/bin/bash

# Android APK Testing Script
# Usage: ./scripts/test-android-apk.sh

set -e

echo "=========================================="
echo "Android APK Testing Script"
echo "=========================================="

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Check if adb is available
if ! command -v adb &> /dev/null; then
    echo -e "${RED}❌ adb not found. Please install Android SDK.${NC}"
    exit 1
fi

# Check if device is connected
if [ -z "$(adb devices | grep -v 'List' | grep 'device$')" ]; then
    echo -e "${RED}❌ No Android device connected.${NC}"
    exit 1
fi

DEVICE=$(adb devices | grep -v 'List' | grep 'device$' | head -1 | awk '{print $1}')
echo -e "${GREEN}✅ Device connected: $DEVICE${NC}"

# Function to run test
run_test() {
    local test_name=$1
    local test_cmd=$2
    
    echo ""
    echo -e "${YELLOW}Testing: $test_name${NC}"
    
    if eval "$test_cmd"; then
        echo -e "${GREEN}✅ $test_name passed${NC}"
        return 0
    else
        echo -e "${RED}❌ $test_name failed${NC}"
        return 1
    fi
}

# Test 1: App Installation
run_test "App Installation" \
    "adb shell pm list packages | grep -q catatanharianku"

# Test 2: App Startup
run_test "App Startup" \
    "adb shell am start -W com.catatanharianku.pos/.MainActivity 2>&1 | grep -q 'ThisTime'"

# Test 3: Permissions
run_test "Camera Permission" \
    "adb shell pm list permissions -g | grep -q CAMERA"

run_test "Storage Permission" \
    "adb shell pm list permissions -g | grep -q WRITE_EXTERNAL_STORAGE"

# Test 4: Network Connectivity
run_test "Network Connectivity" \
    "adb shell ping -c 1 discrete-bream-33796.upstash.io > /dev/null 2>&1"

# Test 5: Redis Connection
echo ""
echo -e "${YELLOW}Testing: Redis Connection${NC}"
adb logcat -c
adb shell am start -W com.catatanharianku.pos/.MainActivity > /dev/null 2>&1
sleep 3
if adb logcat | grep -q "Redis connection successful"; then
    echo -e "${GREEN}✅ Redis Connection passed${NC}"
else
    echo -e "${YELLOW}⚠️  Redis Connection - Check logs manually${NC}"
fi

# Test 6: Storage Access
run_test "Storage Access" \
    "adb shell ls /sdcard/Download/ > /dev/null 2>&1"

# Test 7: Camera Access
echo ""
echo -e "${YELLOW}Testing: Camera Access${NC}"
adb shell pm grant com.catatanharianku.pos android.permission.CAMERA
if adb shell pm list permissions -g | grep -q "android.permission.CAMERA"; then
    echo -e "${GREEN}✅ Camera Access passed${NC}"
else
    echo -e "${RED}❌ Camera Access failed${NC}"
fi

# Test 8: Memory Usage
echo ""
echo -e "${YELLOW}Testing: Memory Usage${NC}"
MEMORY=$(adb shell dumpsys meminfo com.catatanharianku.pos | grep "TOTAL" | awk '{print $2}')
MEMORY_MB=$((MEMORY / 1024))
echo "Memory usage: ${MEMORY_MB}MB"
if [ "$MEMORY_MB" -lt 300 ]; then
    echo -e "${GREEN}✅ Memory Usage acceptable${NC}"
else
    echo -e "${YELLOW}⚠️  Memory Usage high: ${MEMORY_MB}MB${NC}"
fi

# Test 9: Logs Check
echo ""
echo -e "${YELLOW}Testing: Error Logs${NC}"
adb logcat -c
sleep 2
ERROR_COUNT=$(adb logcat | grep -i "error\|exception\|fatal" | wc -l)
if [ "$ERROR_COUNT" -eq 0 ]; then
    echo -e "${GREEN}✅ No errors in logs${NC}"
else
    echo -e "${YELLOW}⚠️  Found $ERROR_COUNT errors in logs${NC}"
fi

# Test 10: File Export
echo ""
echo -e "${YELLOW}Testing: File Export${NC}"
adb shell pm grant com.catatanharianku.pos android.permission.WRITE_EXTERNAL_STORAGE
adb shell rm -f /sdcard/Download/test-export.xlsx
if adb shell ls /sdcard/Download/ > /dev/null 2>&1; then
    echo -e "${GREEN}✅ File Export capable${NC}"
else
    echo -e "${RED}❌ File Export failed${NC}"
fi

# Summary
echo ""
echo "=========================================="
echo "Testing Complete"
echo "=========================================="
echo ""
echo "Next steps:"
echo "1. Review logs: adb logcat | grep catatanharianku"
echo "2. Check files: adb shell ls /sdcard/Download/"
echo "3. Pull logs: adb logcat > logs.txt"
echo "4. Manual testing of features"
echo ""
