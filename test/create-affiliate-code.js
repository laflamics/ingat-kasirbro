#!/usr/bin/env node

/**
 * Create Affiliate Code
 * Admin tool to create affiliate codes in Redis
 * 
 * Usage:
 * node create-affiliate-code.js CODE AFFILIATE_EMAIL BONUS_USERS BONUS_BRANCHES [MAX_USES] [EXPIRES_DAYS]
 * 
 * Example:
 * node create-affiliate-code.js NOXTIZ2024 affiliate@noxtiz.com 100 5 50 365
 */

const { Redis } = require('@upstash/redis');
const readline = require('readline');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

function question(query) {
  return new Promise(resolve => rl.question(query, resolve));
}

async function createAffiliateCode() {
  console.log('🎁 Create Affiliate Code\n');
  console.log('='.repeat(50));

  try {
    // Get Redis credentials
    const redisUrl = await question('Redis URL: ');
    const redisToken = await question('Redis Token: ');

    if (!redisUrl || !redisToken) {
      console.error('❌ Redis credentials required!');
      rl.close();
      return;
    }

    const redis = new Redis({
      url: redisUrl.trim(),
      token: redisToken.trim(),
    });

    console.log('\n' + '='.repeat(50));
    console.log('Affiliate Code Details:');
    console.log('='.repeat(50) + '\n');

    // Get code details
    const code = await question('Affiliate Code (uppercase): ');
    const affiliateEmail = await question('Affiliate Email: ');
    const bonusUsers = await question('Bonus Users (default: 100): ') || '100';
    const bonusBranches = await question('Bonus Branches (default: 5): ') || '5';
    const maxUses = await question('Max Uses (optional, press Enter to skip): ');
    const expiresDays = await question('Expires in Days (optional, press Enter to skip): ');

    if (!code || !affiliateEmail) {
      console.error('\n❌ Code and email are required!');
      rl.close();
      return;
    }

    // Prepare affiliate data
    const codeKey = `noxtiz_affiliate_code:${code.toUpperCase().trim()}`;
    
    // Check if code already exists
    const existing = await redis.get(codeKey);
    if (existing) {
      console.error(`\n❌ Code "${code.toUpperCase()}" already exists!`);
      rl.close();
      return;
    }

    const affiliateData = {
      code: code.toUpperCase().trim(),
      affiliateEmail: affiliateEmail.trim(),
      bonusUsers: parseInt(bonusUsers) || 100,
      bonusBranches: parseInt(bonusBranches) || 5,
      maxUses: maxUses ? parseInt(maxUses) : undefined,
      usedCount: 0,
      createdAt: new Date().toISOString(),
      expiresAt: expiresDays ? new Date(Date.now() + parseInt(expiresDays) * 24 * 60 * 60 * 1000).toISOString() : undefined,
      active: true,
    };

    // Save to Redis
    await redis.set(codeKey, affiliateData);

    console.log('\n' + '='.repeat(50));
    console.log('✅ Affiliate Code Created Successfully!');
    console.log('='.repeat(50));
    console.log('\nCode Details:');
    console.log(`  Code: ${affiliateData.code}`);
    console.log(`  Affiliate Email: ${affiliateData.affiliateEmail}`);
    console.log(`  Bonus Users: ${affiliateData.bonusUsers}`);
    console.log(`  Bonus Branches: ${affiliateData.bonusBranches}`);
    if (affiliateData.maxUses) {
      console.log(`  Max Uses: ${affiliateData.maxUses}`);
    }
    if (affiliateData.expiresAt) {
      console.log(`  Expires: ${new Date(affiliateData.expiresAt).toLocaleDateString()}`);
    }
    console.log(`  Created: ${new Date(affiliateData.createdAt).toLocaleString()}`);
    console.log('\nRedis Key: ' + codeKey);
    console.log('\n✨ Users can now use this code during signup!');

  } catch (error) {
    console.error('\n❌ Error:', error.message);
  } finally {
    rl.close();
  }
}

// Run
createAffiliateCode();
