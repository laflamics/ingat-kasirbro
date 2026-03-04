#!/usr/bin/env node

/**
 * Automated verification script for Android features
 * Checks if all required files and functions exist
 */

const fs = require('fs');
const path = require('path');

console.log('🔍 Verifying Android Features Implementation...\n');

let passed = 0;
let failed = 0;

function check(description, condition) {
  if (condition) {
    console.log(`✅ ${description}`);
    passed++;
  } else {
    console.log(`❌ ${description}`);
    failed++;
  }
}

function fileExists(filePath) {
  return fs.existsSync(path.join(__dirname, filePath));
}

function fileContains(filePath, searchString) {
  if (!fileExists(filePath)) return false;
  const content = fs.readFileSync(path.join(__dirname, filePath), 'utf8');
  return content.includes(searchString);
}

// 1. Check required files exist
console.log('📁 Checking Required Files:\n');
check('fileDownload.ts exists', fileExists('src/lib/fileDownload.ts'));
check('platformUtils.ts exists', fileExists('src/lib/platformUtils.ts'));
check('ThermalPrinterPlugin.java exists', fileExists('android/app/src/main/java/com/catatanharianku/pos/ThermalPrinterPlugin.java'));
check('thermalPrinterPlugin.ts exists', fileExists('src/lib/thermalPrinterPlugin.ts'));
check('thermalPrinterWeb.ts exists', fileExists('src/lib/thermalPrinterWeb.ts'));

// 2. Check fileDownload.ts functions
console.log('\n📦 Checking fileDownload.ts Functions:\n');
check('downloadFile function exists', fileContains('src/lib/fileDownload.ts', 'export async function downloadFile'));
check('downloadPDF function exists', fileContains('src/lib/fileDownload.ts', 'export async function downloadPDF'));
check('downloadText function exists', fileContains('src/lib/fileDownload.ts', 'export async function downloadText'));
check('downloadJSON function exists', fileContains('src/lib/fileDownload.ts', 'export async function downloadJSON'));
check('downloadCSV function exists', fileContains('src/lib/fileDownload.ts', 'export async function downloadCSV'));
check('downloadImage function exists', fileContains('src/lib/fileDownload.ts', 'export async function downloadImage'));
check('Uses Capacitor.isNativePlatform()', fileContains('src/lib/fileDownload.ts', 'Capacitor.isNativePlatform()'));
check('Uses Filesystem.writeFile', fileContains('src/lib/fileDownload.ts', 'Filesystem.writeFile'));

// 3. Check platformUtils.ts functions
console.log('\n🔧 Checking platformUtils.ts Functions:\n');
check('isAndroid function exists', fileContains('src/lib/platformUtils.ts', 'export function isAndroid'));
check('isIOS function exists', fileContains('src/lib/platformUtils.ts', 'export function isIOS'));
check('isWeb function exists', fileContains('src/lib/platformUtils.ts', 'export function isWeb'));
check('isNative function exists', fileContains('src/lib/platformUtils.ts', 'export function isNative'));
check('isPrintAvailable function exists', fileContains('src/lib/platformUtils.ts', 'export function isPrintAvailable'));
check('isThermalPrinterSupported function exists', fileContains('src/lib/platformUtils.ts', 'export function isThermalPrinterSupported'));

// 4. Check Dashboard.tsx updates
console.log('\n📊 Checking Dashboard.tsx Updates:\n');
check('Imports isPrintAvailable', fileContains('src/pages/Dashboard.tsx', 'import { isPrintAvailable }'));
check('Uses isPrintAvailable() check', fileContains('src/pages/Dashboard.tsx', 'isPrintAvailable()'));
check('handleSavePDF is async', fileContains('src/pages/Dashboard.tsx', 'const handleSavePDF = async'));
check('Uses Capacitor.isNativePlatform', fileContains('src/pages/Dashboard.tsx', 'Capacitor.isNativePlatform()'));

// 5. Check Orders.tsx updates
console.log('\n📋 Checking Orders.tsx Updates:\n');
check('Imports isPrintAvailable', fileContains('src/pages/Orders.tsx', 'import { isPrintAvailable }'));
check('Uses isPrintAvailable() check', fileContains('src/pages/Orders.tsx', 'isPrintAvailable()'));

// 6. Check ClosingReport.tsx updates
console.log('\n📄 Checking ClosingReport.tsx Updates:\n');
check('Uses downloadText', fileContains('src/pages/ClosingReport.tsx', 'downloadText'));
check('Uses getDownloadMessage', fileContains('src/pages/ClosingReport.tsx', 'getDownloadMessage'));
check('handleDownload is async', fileContains('src/pages/ClosingReport.tsx', 'const handleDownload = async'));

// 7. Check DatabaseManager.tsx updates
console.log('\n💾 Checking DatabaseManager.tsx Updates:\n');
check('Uses downloadJSON', fileContains('src/pages/DatabaseManager.tsx', 'downloadJSON'));
check('Uses downloadCSV', fileContains('src/pages/DatabaseManager.tsx', 'downloadCSV'));
check('Uses getDownloadMessage', fileContains('src/pages/DatabaseManager.tsx', 'getDownloadMessage'));

// 8. Check ServerManagement.tsx updates
console.log('\n🔐 Checking ServerManagement.tsx Updates:\n');
check('Uses downloadImage', fileContains('src/pages/ServerManagement.tsx', 'downloadImage'));
check('handleDownloadQRCode is async', fileContains('src/pages/ServerManagement.tsx', 'const handleDownloadQRCode = async'));

// 9. Check mobilePrint.ts updates
console.log('\n🖨️ Checking mobilePrint.ts Updates:\n');
check('Imports Capacitor', fileContains('src/lib/mobilePrint.ts', 'import { Capacitor }'));
check('Uses Capacitor.isNativePlatform', fileContains('src/lib/mobilePrint.ts', 'Capacitor.isNativePlatform()'));
check('Uses Filesystem.writeFile', fileContains('src/lib/mobilePrint.ts', 'Filesystem.writeFile'));
check('saveReceiptAsPDF is async', fileContains('src/lib/mobilePrint.ts', 'export async function saveReceiptAsPDF'));

// 10. Check ThermalPrinterPlugin.java
console.log('\n🔌 Checking ThermalPrinterPlugin.java:\n');
check('Plugin class exists', fileContains('android/app/src/main/java/com/catatanharianku/pos/ThermalPrinterPlugin.java', 'public class ThermalPrinterPlugin extends Plugin'));
check('checkPermissions method exists', fileContains('android/app/src/main/java/com/catatanharianku/pos/ThermalPrinterPlugin.java', '@PluginMethod\n    public void checkPermissions'));
check('listBluetoothDevices method exists', fileContains('android/app/src/main/java/com/catatanharianku/pos/ThermalPrinterPlugin.java', '@PluginMethod\n    public void listBluetoothDevices'));
check('printReceipt method exists', fileContains('android/app/src/main/java/com/catatanharianku/pos/ThermalPrinterPlugin.java', '@PluginMethod\n    public void printReceipt'));
check('hasRequiredPermissions is public', fileContains('android/app/src/main/java/com/catatanharianku/pos/ThermalPrinterPlugin.java', 'public boolean hasRequiredPermissions()'));

// 11. Check MainActivity.java registration
console.log('\n🏠 Checking MainActivity.java:\n');
check('Registers ThermalPrinterPlugin', fileContains('android/app/src/main/java/com/catatanharianku/pos/MainActivity.java', 'registerPlugin(ThermalPrinterPlugin.class)'));

// 12. Check build.gradle updates
console.log('\n🔨 Checking Gradle Configuration:\n');
check('JitPack repository added', fileContains('android/build.gradle', "maven { url 'https://jitpack.io' }"));
check('Thermal printer library added', fileContains('android/app/build.gradle', "implementation 'com.github.DantSu:ESCPOS-ThermalPrinter-Android:3.3.0'"));

// 13. Check AndroidManifest.xml permissions
console.log('\n📱 Checking AndroidManifest.xml:\n');
check('BLUETOOTH permission exists', fileContains('android/app/src/main/AndroidManifest.xml', 'android.permission.BLUETOOTH'));
check('BLUETOOTH_ADMIN permission exists', fileContains('android/app/src/main/AndroidManifest.xml', 'android.permission.BLUETOOTH_ADMIN'));
check('BLUETOOTH_CONNECT permission exists', fileContains('android/app/src/main/AndroidManifest.xml', 'android.permission.BLUETOOTH_CONNECT'));
check('BLUETOOTH_SCAN permission exists', fileContains('android/app/src/main/AndroidManifest.xml', 'android.permission.BLUETOOTH_SCAN'));

// 14. Check types
console.log('\n📝 Checking TypeScript Types:\n');
check('Order.paymentAmount is number', fileContains('src/types/index.ts', 'paymentAmount?: number') || fileContains('src/types/index.ts', 'paymentAmount: number'));

// Summary
console.log('\n' + '='.repeat(50));
console.log('📊 VERIFICATION SUMMARY');
console.log('='.repeat(50));
console.log(`✅ Passed: ${passed}`);
console.log(`❌ Failed: ${failed}`);
console.log(`📈 Success Rate: ${((passed / (passed + failed)) * 100).toFixed(1)}%`);

if (failed === 0) {
  console.log('\n🎉 ALL CHECKS PASSED! Ready to build and test on Android device.');
  process.exit(0);
} else {
  console.log('\n⚠️  Some checks failed. Please review the issues above.');
  process.exit(1);
}
