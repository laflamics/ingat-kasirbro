/**
 * Test Affiliate System
 * Verifies affiliate code validation and bonus application
 */

import { Redis } from '@upstash/redis';
import readline from 'readline';

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

function question(query) {
  return new Promise((resolve) => rl.question(query, resolve));
}

async function testAffiliateSystem() {
  console.log('\n🧪 Test Affiliate System\n');
  console.log('='.repeat(50));

  // Get Redis credentials
  const redisUrl = await question('Redis URL (press Enter for default): ');
  const redisToken = await question('Redis Token (press Enter for default): ');

  const finalUrl = redisUrl.trim() || 'https://discrete-bream-33796.upstash.io';
  const finalToken = redisToken.trim() || 'AYQEAAIncDFkNjI4M2ExMTU1NWI0N2ZiYTdhMTViNjg4ZmRhZDdmOHAxMzM3OTY';

  const redis = new Redis({
    url: finalUrl,
    token: finalToken,
  });

  console.log('\n' + '='.repeat(50));
  console.log('Test Menu:');
  console.log('='.repeat(50));
  console.log('1. Create Test Affiliate Code');
  console.log('2. Validate Affiliate Code');
  console.log('3. List All Affiliate Codes');
  console.log('4. Check User Affiliate Usage');
  console.log('5. Exit');
  console.log('='.repeat(50));

  const choice = await question('\nSelect option (1-5): ');

  switch (choice.trim()) {
    case '1':
      await createTestCode(redis);
      break;
    case '2':
      await validateCode(redis);
      break;
    case '3':
      await listAllCodes(redis);
      break;
    case '4':
      await checkUserUsage(redis);
      break;
    case '5':
      console.log('\n👋 Goodbye!\n');
      rl.close();
      return;
    default:
      console.log('\n❌ Invalid option\n');
  }

  rl.close();
}

async function createTestCode(redis) {
  console.log('\n📝 Create Test Affiliate Code\n');
  console.log('='.repeat(50));

  const code = await question('Affiliate Code (uppercase): ');
  const email = await question('Affiliate Email: ');
  const users = await question('Bonus Users (default: 100): ');
  const branches = await question('Bonus Branches (default: 5): ');

  const codeKey = `noxtiz_affiliate_code:${code.toUpperCase()}`;

  // Check if exists
  const existing = await redis.get(codeKey);
  if (existing) {
    console.log('\n❌ Code already exists!\n');
    return;
  }

  const affiliateData = {
    code: code.toUpperCase(),
    affiliateEmail: email.trim(),
    bonusUsers: parseInt(users) || 100,
    bonusBranches: parseInt(branches) || 5,
    usedCount: 0,
    createdAt: new Date().toISOString(),
    active: true,
  };

  await redis.set(codeKey, affiliateData);

  console.log('\n✅ Test Code Created!\n');
  console.log('Code Details:');
  console.log(`  Code: ${affiliateData.code}`);
  console.log(`  Email: ${affiliateData.affiliateEmail}`);
  console.log(`  Bonus: ${affiliateData.bonusUsers} users + ${affiliateData.bonusBranches} branches`);
  console.log(`  Redis Key: ${codeKey}\n`);
}

async function validateCode(redis) {
  console.log('\n🔍 Validate Affiliate Code\n');
  console.log('='.repeat(50));

  const code = await question('Enter code to validate: ');
  const codeKey = `noxtiz_affiliate_code:${code.toUpperCase()}`;

  const affiliateData = await redis.get(codeKey);

  if (!affiliateData) {
    console.log('\n❌ Code not found!\n');
    return;
  }

  console.log('\n✅ Code Valid!\n');
  console.log('Code Details:');
  console.log(`  Code: ${affiliateData.code}`);
  console.log(`  Affiliate: ${affiliateData.affiliateEmail}`);
  console.log(`  Bonus: ${affiliateData.bonusUsers} users + ${affiliateData.bonusBranches} branches`);
  console.log(`  Used: ${affiliateData.usedCount} times`);
  console.log(`  Active: ${affiliateData.active ? 'Yes' : 'No'}`);
  console.log(`  Created: ${new Date(affiliateData.createdAt).toLocaleString()}\n`);
}

async function listAllCodes(redis) {
  console.log('\n📋 All Affiliate Codes\n');
  console.log('='.repeat(50));

  const keys = await redis.keys('noxtiz_affiliate_code:*');

  if (keys.length === 0) {
    console.log('\n⚠️  No affiliate codes found\n');
    return;
  }

  console.log(`\nFound ${keys.length} code(s):\n`);

  for (const key of keys) {
    const data = await redis.get(key);
    if (data) {
      console.log(`Code: ${data.code}`);
      console.log(`  Affiliate: ${data.affiliateEmail}`);
      console.log(`  Bonus: ${data.bonusUsers} users + ${data.bonusBranches} branches`);
      console.log(`  Used: ${data.usedCount} times`);
      console.log(`  Active: ${data.active ? 'Yes' : 'No'}`);
      console.log('');
    }
  }
}

async function checkUserUsage(redis) {
  console.log('\n👤 Check User Affiliate Usage\n');
  console.log('='.repeat(50));

  const email = await question('User Email: ');
  const usageKey = `noxtiz_affiliate_usage:${email.trim()}`;

  const usage = await redis.get(usageKey);

  if (!usage) {
    console.log('\n⚠️  User has not used any affiliate code\n');
    return;
  }

  console.log('\n✅ User has used affiliate code!\n');
  console.log('Usage Details:');
  console.log(`  User: ${usage.userEmail}`);
  console.log(`  Code: ${usage.affiliateCode}`);
  console.log(`  Affiliate: ${usage.affiliateEmail}`);
  console.log(`  Bonus: ${usage.bonusUsers} users + ${usage.bonusBranches} branches`);
  console.log(`  Used At: ${new Date(usage.usedAt).toLocaleString()}\n`);
}

// Run test
testAffiliateSystem().catch(console.error);
