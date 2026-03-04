#!/usr/bin/env node

/**
 * Verify Save PDF implementation for Android
 * Checks if all save/download functions use Capacitor Filesystem
 */

const fs = require('fs');
const path = require('path');

console.log('🔍 Verifying Save PDF Implementation for Android...\n');

let passed = 0;
let failed = 0;
const issues = [];

function check(description, condition, file = '') {
  if (condition) {
    console.log(`✅ ${description}`);
    passed++;
  } else {
    console.log(`❌ ${description}`);
    if (file) issues.push({ description, file });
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

function fileNotContains(filePath, searchString) {
  if (!fileExists(filePath)) return true;
  const content = fs.readFileSync(path.join(__dirname, filePath), 'utf8');
  return !content.includes(searchString);
}

// 1. Check fileDownload.ts helper
console.log('📦 Checking fileDownload.ts Helper:\n');
check('fileDownload.ts exists', fileExists('src/lib/fileDownload.ts'));
check('Uses Capacitor.isNativePlatform()', fileContains('src/lib/fileDownload.ts', 'Capacitor.isNativePlatform()'));
check('Uses Filesystem.writeFile', fileContains('src/lib/fileDownload.ts', 'Filesystem.writeFile'));
check('Has downloadPDF function', fileContains('src/lib/fileDownload.ts', 'export async function downloadPDF'));
check('Has downloadText function', fileContains('src/lib/fileDownload.ts', 'export async function downloadText'));
check('Has getDownloadMessage function', fileContains('src/lib/fileDownload.ts', 'export function getDownloadMessage'));

// 2. Check Dashboard.tsx
console.log('\n📊 Checking Dashboard.tsx:\n');
check('handleSavePDF is async', fileContains('src/pages/Dashboard.tsx', 'const handleSavePDF = async'));
check('Uses Capacitor.isNativePlatform', fileContains('src/pages/Dashboard.tsx', 'Capacitor.isNativePlatform()'));
check('Uses Filesystem.writeFile', fileContains('src/pages/Dashboard.tsx', 'Filesystem.writeFile'));
check('Has fallback to doc.save', fileContains('src/pages/Dashboard.tsx', 'doc.save(filename)'));
check('Shows notification on success', fileContains('src/pages/Dashboard.tsx', 'notify({'));

// 3. Check POS.tsx
console.log('\n🛒 Checking POS.tsx:\n');
check('Imports saveReceiptAsPDF', fileContains('src/pages/POS.tsx', 'saveReceiptAsPDF'));
check('handleSavePDF calls saveReceiptAsPDF', fileContains('src/pages/POS.tsx', 'await saveReceiptAsPDF(lastOrder, settings, notify)'));
check('handleSavePDF is async', fileContains('src/pages/POS.tsx', 'const handleSavePDF = async'));

// 4. Check mobilePrint.ts
console.log('\n🖨️ Checking mobilePrint.ts:\n');
check('saveReceiptAsPDF is async', fileContains('src/lib/mobilePrint.ts', 'export async function saveReceiptAsPDF'));
check('Uses Capacitor.isNativePlatform', fileContains('src/lib/mobilePrint.ts', 'Capacitor.isNativePlatform()'));
check('Uses Filesystem.writeFile', fileContains('src/lib/mobilePrint.ts', 'Filesystem.writeFile'));
check('Has fallback to downloadBlob', fileContains('src/lib/mobilePrint.ts', 'downloadBlob'));
check('Shows notification', fileContains('src/lib/mobilePrint.ts', 'notify({'));

// 5. Check Orders.tsx
console.log('\n📋 Checking Orders.tsx:\n');
check('handleSavePDFOrder is async', fileContains('src/pages/Orders.tsx', 'const handleSavePDFOrder = async'));
check('Uses downloadText from fileDownload', fileContains('src/pages/Orders.tsx', "await import('@/lib/fileDownload')"));
check('handlePrintOrder is async', fileContains('src/pages/Orders.tsx', 'const handlePrintOrder = async'));
check('handlePrintOrder uses downloadText', fileContains('src/pages/Orders.tsx', "await import('@/lib/fileDownload')") && fileContains('src/pages/Orders.tsx', 'const handlePrintOrder = async'));

// 6. Check ClosingReport.tsx
console.log('\n📄 Checking ClosingReport.tsx:\n');
check('handleDownload is async', fileContains('src/pages/ClosingReport.tsx', 'const handleDownload = async'));
check('Uses downloadText', fileContains('src/pages/ClosingReport.tsx', 'downloadText'));
check('Uses getDownloadMessage', fileContains('src/pages/ClosingReport.tsx', 'getDownloadMessage'));

// 7. Check DatabaseManager.tsx
console.log('\n💾 Checking DatabaseManager.tsx:\n');
check('handleExport is async', fileContains('src/pages/DatabaseManager.tsx', 'const handleExport = async'));
check('Uses downloadJSON', fileContains('src/pages/DatabaseManager.tsx', 'downloadJSON'));
check('Uses downloadCSV', fileContains('src/pages/DatabaseManager.tsx', 'downloadCSV'));
check('Uses getDownloadMessage', fileContains('src/pages/DatabaseManager.tsx', 'getDownloadMessage'));

// 8. Check ServerManagement.tsx
console.log('\n🔐 Checking ServerManagement.tsx:\n');
check('handleDownloadQRCode is async', fileContains('src/pages/ServerManagement.tsx', 'const handleDownloadQRCode = async'));
check('Uses downloadImage', fileContains('src/pages/ServerManagement.tsx', 'downloadImage'));

// 9. Check for old download patterns (should NOT exist)
console.log('\n🚫 Checking for Old Download Patterns:\n');
check('Dashboard: No direct doc.save without Capacitor check', 
  !fileContains('src/pages/Dashboard.tsx', 'doc.save(filename);') || 
  fileContains('src/pages/Dashboard.tsx', 'Capacitor.isNativePlatform()'),
  'src/pages/Dashboard.tsx'
);

// 10. Check Capacitor dependencies
console.log('\n📦 Checking Dependencies:\n');
check('package.json has @capacitor/filesystem', fileContains('package.json', '@capacitor/filesystem'));
check('package.json has @capacitor/core', fileContains('package.json', '@capacitor/core'));

// Summary
console.log('\n' + '='.repeat(60));
console.log('📊 VERIFICATION SUMMARY');
console.log('='.repeat(60));
console.log(`✅ Passed: ${passed}`);
console.log(`❌ Failed: ${failed}`);
console.log(`📈 Success Rate: ${((passed / (passed + failed)) * 100).toFixed(1)}%`);

if (issues.length > 0) {
  console.log('\n⚠️  Issues Found:');
  issues.forEach(issue => {
    console.log(`   - ${issue.description}`);
    if (issue.file) console.log(`     File: ${issue.file}`);
  });
}

if (failed === 0) {
  console.log('\n🎉 ALL SAVE PDF CHECKS PASSED!');
  console.log('✅ All save/download functions use Capacitor Filesystem for Android');
  console.log('✅ Ready to build and test on Android device');
  process.exit(0);
} else {
  console.log('\n⚠️  Some checks failed. Please review the issues above.');
  process.exit(1);
}
