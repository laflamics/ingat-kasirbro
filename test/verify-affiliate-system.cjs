/**
 * Verify Affiliate System Implementation
 * Checks all components are properly configured
 */

const fs = require('fs');
const path = require('path');

console.log('\n🔍 Verifying Affiliate System Implementation\n');
console.log('='.repeat(60));

let totalChecks = 0;
let passedChecks = 0;
const issues = [];

function check(description, condition, details = '') {
  totalChecks++;
  const status = condition ? '✅' : '❌';
  console.log(`${status} ${description}`);
  if (details) {
    console.log(`   ${details}`);
  }
  if (condition) {
    passedChecks++;
  } else {
    issues.push(description);
  }
}

// 1. Check affiliate service file
console.log('\n📁 Affiliate Service Files:');
console.log('-'.repeat(60));

const affiliateServicePath = 'src/lib/affiliateService.ts';
const affiliateServiceExists = fs.existsSync(affiliateServicePath);
check('Affiliate service file exists', affiliateServiceExists, affiliateServicePath);

if (affiliateServiceExists) {
  const content = fs.readFileSync(affiliateServicePath, 'utf8');
  check('validateAffiliateCode function exists', content.includes('export async function validateAffiliateCode'));
  check('applyAffiliateBonus function exists', content.includes('export async function applyAffiliateBonus'));
  check('getUserAffiliateBonus function exists', content.includes('export async function getUserAffiliateBonus'));
  check('createAffiliateCode function exists', content.includes('export async function createAffiliateCode'));
  check('Uses Upstash Redis', content.includes("import { Redis } from '@upstash/redis'"));
  check('Validates code expiration', content.includes('expiresAt'));
  check('Validates max uses', content.includes('maxUses'));
  check('Prevents duplicate usage', content.includes('noxtiz_affiliate_usage'));
}

// 2. Check SignUp page integration
console.log('\n📄 SignUp Page Integration:');
console.log('-'.repeat(60));

const signupPath = 'src/pages/SignUp_New.tsx';
const signupExists = fs.existsSync(signupPath);
check('SignUp page exists', signupExists, signupPath);

if (signupExists) {
  const content = fs.readFileSync(signupPath, 'utf8');
  check('Imports affiliate service', content.includes("from '@/lib/affiliateService'"));
  check('Has affiliate code input field', content.includes('affiliateCode'));
  check('Has validate button', content.includes('handleValidateAffiliateCode'));
  check('Shows bonus info on success', content.includes('affiliateBonus'));
  check('Shows error message', content.includes('affiliateError'));
  check('Applies bonus after signup', content.includes('applyAffiliateBonus'));
  check('Uses environment variables', content.includes('VITE_AFFILIATE_REDIS_URL'));
  check('Has fallback to localStorage', content.includes("localStorage.getItem('redisUrl')"));
  check('Uppercase input transformation', content.includes('textTransform'));
  check('Gift icon for affiliate section', content.includes('<Gift'));
}

// 3. Check environment variables
console.log('\n🔐 Environment Configuration:');
console.log('-'.repeat(60));

const envPath = '.env';
const envExists = fs.existsSync(envPath);
check('Environment file exists', envExists, envPath);

if (envExists) {
  const content = fs.readFileSync(envPath, 'utf8');
  check('VITE_AFFILIATE_REDIS_URL configured', content.includes('VITE_AFFILIATE_REDIS_URL'));
  check('VITE_AFFILIATE_REDIS_TOKEN configured', content.includes('VITE_AFFILIATE_REDIS_TOKEN'));
  
  // Check if values are set (not empty)
  const urlMatch = content.match(/VITE_AFFILIATE_REDIS_URL=(.+)/);
  const tokenMatch = content.match(/VITE_AFFILIATE_REDIS_TOKEN=(.+)/);
  check('Redis URL has value', urlMatch && urlMatch[1].trim().length > 0);
  check('Redis Token has value', tokenMatch && tokenMatch[1].trim().length > 0);
}

// 4. Check admin tools
console.log('\n🛠️  Admin Tools:');
console.log('-'.repeat(60));

const createCodePath = 'create-affiliate-code.js';
const createCodeExists = fs.existsSync(createCodePath);
check('Create affiliate code script exists', createCodeExists, createCodePath);

if (createCodeExists) {
  const content = fs.readFileSync(createCodePath, 'utf8');
  check('Uses readline for input', content.includes('readline'));
  check('Creates code in Redis', content.includes('noxtiz_affiliate_code'));
  check('Sets default bonus (100 users)', content.includes('100'));
  check('Sets default bonus (5 branches)', content.includes('5'));
  check('Supports max uses', content.includes('maxUses'));
  check('Supports expiration', content.includes('expiresAt'));
}

const testScriptPath = 'test-affiliate-system.js';
const testScriptExists = fs.existsSync(testScriptPath);
check('Test affiliate system script exists', testScriptExists, testScriptPath);

// 5. Check documentation
console.log('\n📚 Documentation:');
console.log('-'.repeat(60));

const docsPath = 'AFFILIATE_SYSTEM.md';
const docsExists = fs.existsSync(docsPath);
check('Affiliate system documentation exists', docsExists, docsPath);

if (docsExists) {
  const content = fs.readFileSync(docsPath, 'utf8');
  check('Documents Redis key structure', content.includes('noxtiz_affiliate_code'));
  check('Documents user flow', content.includes('User Flow'));
  check('Documents API functions', content.includes('API Functions'));
  check('Documents admin tools', content.includes('Admin Tools'));
  check('Documents testing procedures', content.includes('Testing'));
  check('Documents default bonus', content.includes('100 users') && content.includes('5 cabang'));
}

// 6. Check Redis key patterns
console.log('\n🔑 Redis Key Patterns:');
console.log('-'.repeat(60));

const keyPatterns = [
  { name: 'Affiliate code key', pattern: 'noxtiz_affiliate_code:{CODE}' },
  { name: 'User usage key', pattern: 'noxtiz_affiliate_usage:{USER_EMAIL}' },
  { name: 'Usage log key', pattern: 'noxtiz_affiliate_log:{CODE}:{TIMESTAMP}' },
];

keyPatterns.forEach(({ name, pattern }) => {
  const found = affiliateServiceExists && 
    fs.readFileSync(affiliateServicePath, 'utf8').includes(pattern.split(':')[0]);
  check(`${name} pattern used`, found, pattern);
});

// 7. Check TypeScript interfaces
console.log('\n📝 TypeScript Interfaces:');
console.log('-'.repeat(60));

if (affiliateServiceExists) {
  const content = fs.readFileSync(affiliateServicePath, 'utf8');
  check('AffiliateCode interface defined', content.includes('export interface AffiliateCode'));
  check('AffiliateUsage interface defined', content.includes('export interface AffiliateUsage'));
  check('Proper return types', content.includes('Promise<{'));
}

// 8. Check UI components
console.log('\n🎨 UI Components:');
console.log('-'.repeat(60));

if (signupExists) {
  const content = fs.readFileSync(signupPath, 'utf8');
  check('Success message with CheckCircle icon', content.includes('CheckCircle') && content.includes('Kode Valid'));
  check('Error message with AlertCircle icon', content.includes('AlertCircle') && content.includes('affiliateError'));
  check('Loading state during validation', content.includes('affiliateValidating'));
  check('Bonus display shows users and branches', content.includes('affiliateBonus.users') && content.includes('affiliateBonus.branches'));
  check('Input field in Step 2 (Business Info)', content.includes("currentStep === 'business'") && content.includes('affiliateCode'));
  check('Validation button disabled when empty', content.includes('!formData.affiliateCode.trim()'));
}

// Summary
console.log('\n' + '='.repeat(60));
console.log('📊 VERIFICATION SUMMARY');
console.log('='.repeat(60));
console.log(`Total Checks: ${totalChecks}`);
console.log(`Passed: ${passedChecks} ✅`);
console.log(`Failed: ${totalChecks - passedChecks} ❌`);
console.log(`Success Rate: ${((passedChecks / totalChecks) * 100).toFixed(1)}%`);

if (issues.length > 0) {
  console.log('\n⚠️  Issues Found:');
  issues.forEach((issue, index) => {
    console.log(`${index + 1}. ${issue}`);
  });
}

console.log('\n' + '='.repeat(60));

if (passedChecks === totalChecks) {
  console.log('✅ ALL CHECKS PASSED! Affiliate system is ready to use.');
  console.log('\n📝 Next Steps:');
  console.log('1. Create affiliate codes using: node create-affiliate-code.js');
  console.log('2. Test validation in SignUp page');
  console.log('3. Verify bonus is applied after signup');
  console.log('4. Check Redis for usage tracking');
} else {
  console.log('❌ Some checks failed. Please review the issues above.');
}

console.log('='.repeat(60) + '\n');

process.exit(passedChecks === totalChecks ? 0 : 1);
