# Affiliate System Documentation

## Overview
Sistem affiliate code untuk memberikan bonus kepada user baru yang mendaftar menggunakan kode referral.

**Default Bonus:**
- 100 users gratis
- 5 cabang gratis

---

## Redis Key Structure

### 1. Affiliate Code
**Key Pattern:** `noxtiz_affiliate_code:{CODE}`

**Example:** `noxtiz_affiliate_code:NOXTIZ2024`

**Data Structure:**
```json
{
  "code": "NOXTIZ2024",
  "affiliateEmail": "affiliate@noxtiz.com",
  "bonusUsers": 100,
  "bonusBranches": 5,
  "maxUses": 50,
  "usedCount": 0,
  "createdAt": "2026-01-30T10:00:00.000Z",
  "expiresAt": "2027-01-30T10:00:00.000Z",
  "active": true
}
```

### 2. Affiliate Usage (per user)
**Key Pattern:** `noxtiz_affiliate_usage:{USER_EMAIL}`

**Example:** `noxtiz_affiliate_usage:user@example.com`

**Data Structure:**
```json
{
  "userEmail": "user@example.com",
  "affiliateCode": "NOXTIZ2024",
  "affiliateEmail": "affiliate@noxtiz.com",
  "bonusUsers": 100,
  "bonusBranches": 5,
  "usedAt": "2026-01-30T10:30:00.000Z"
}
```

### 3. Affiliate Usage Log
**Key Pattern:** `noxtiz_affiliate_log:{CODE}:{TIMESTAMP}`

**Example:** `noxtiz_affiliate_log:NOXTIZ2024:1706608200000`

**Data Structure:**
```json
{
  "userEmail": "user@example.com",
  "usedAt": "2026-01-30T10:30:00.000Z"
}
```

---

## User Flow

### 1. Sign Up with Affiliate Code

**Steps:**
1. User opens Sign Up page
2. Fills in account info (Step 1)
3. Fills in business info (Step 2)
4. **Enters affiliate code** (optional)
5. Clicks "Validasi" button
6. System validates code from Redis
7. If valid, shows bonus info (100 users + 5 branches)
8. User continues to consent (Step 3)
9. User submits form
10. System creates account
11. System applies affiliate bonus
12. Bonus recorded in Redis

**UI Location:**
- Page: `src/pages/SignUp_New.tsx`
- Step: Business Info (Step 2)
- Position: After "Kota" field, before "Analytics Setup"

**UI Components:**
- Input field (uppercase)
- "Validasi" button
- Success message (green box with checkmark)
- Error message (red box with alert icon)

---

## API Functions

### File: `src/lib/affiliateService.ts`

### 1. validateAffiliateCode()
Validate affiliate code and get bonus info.

**Parameters:**
- `code: string` - Affiliate code
- `redisUrl: string` - Redis URL
- `redisToken: string` - Redis token

**Returns:**
```typescript
{
  valid: boolean;
  bonus?: { users: number; branches: number };
  error?: string;
}
```

**Validation Checks:**
- ✅ Code exists in Redis
- ✅ Code is active
- ✅ Code not expired
- ✅ Max uses not reached

---

### 2. applyAffiliateBonus()
Apply affiliate bonus to user after signup.

**Parameters:**
- `userEmail: string` - User email
- `affiliateCode: string` - Affiliate code
- `redisUrl: string` - Redis URL
- `redisToken: string` - Redis token

**Returns:**
```typescript
{
  success: boolean;
  bonus?: { users: number; branches: number };
  error?: string;
}
```

**Actions:**
- ✅ Record usage in `noxtiz_affiliate_usage:{email}`
- ✅ Increment `usedCount` in affiliate code
- ✅ Create usage log
- ✅ Prevent duplicate usage (one code per user)

---

### 3. getUserAffiliateBonus()
Get user's affiliate bonus (if any).

**Parameters:**
- `userEmail: string` - User email
- `redisUrl: string` - Redis URL
- `redisToken: string` - Redis token

**Returns:**
```typescript
{
  users: number;
  branches: number;
} | null
```

---

### 4. createAffiliateCode()
Create new affiliate code (admin function).

**Parameters:**
- `code: string` - Affiliate code
- `affiliateEmail: string` - Affiliate email
- `bonusUsers: number` - Bonus users
- `bonusBranches: number` - Bonus branches
- `redisUrl: string` - Redis URL
- `redisToken: string` - Redis token
- `options?: { maxUses?: number; expiresAt?: string }`

**Returns:**
```typescript
{
  success: boolean;
  error?: string;
}
```

---

## Admin Tools

### Create Affiliate Code Script

**File:** `create-affiliate-code.js`

**Usage:**
```bash
node create-affiliate-code.js
```

**Interactive Prompts:**
1. Redis URL
2. Redis Token
3. Affiliate Code (uppercase)
4. Affiliate Email
5. Bonus Users (default: 100)
6. Bonus Branches (default: 5)
7. Max Uses (optional)
8. Expires in Days (optional)

**Example Session:**
```
🎁 Create Affiliate Code

==================================================
Redis URL: https://your-redis.upstash.io
Redis Token: your-token-here

==================================================
Affiliate Code Details:
==================================================

Affiliate Code (uppercase): NOXTIZ2024
Affiliate Email: affiliate@noxtiz.com
Bonus Users (default: 100): 100
Bonus Branches (default: 5): 5
Max Uses (optional, press Enter to skip): 50
Expires in Days (optional, press Enter to skip): 365

==================================================
✅ Affiliate Code Created Successfully!
==================================================

Code Details:
  Code: NOXTIZ2024
  Affiliate Email: affiliate@noxtiz.com
  Bonus Users: 100
  Bonus Branches: 5
  Max Uses: 50
  Expires: 1/30/2027
  Created: 1/30/2026, 10:00:00 AM

Redis Key: noxtiz_affiliate_code:NOXTIZ2024

✨ Users can now use this code during signup!
```

---

## Testing

### Test Affiliate Code Creation

```bash
# Install dependencies if needed
npm install @upstash/redis

# Run script
node create-affiliate-code.js
```

### Test Validation (Manual)

1. Create affiliate code using script
2. Open Sign Up page
3. Fill in account info
4. Fill in business info
5. Enter affiliate code
6. Click "Validasi"
7. Should show: "Kode Valid! Bonus: 100 users + 5 cabang"

### Test Invalid Code

1. Enter random code (e.g., "INVALID123")
2. Click "Validasi"
3. Should show error: "Kode affiliate tidak valid"

### Test Duplicate Usage

1. Sign up with affiliate code
2. Try to sign up again with same email
3. Should prevent duplicate usage

---

## Integration with License System

The affiliate bonus should be integrated with the license system:

**When user signs up with affiliate code:**
1. User gets standard trial (e.g., 30 days)
2. **PLUS** affiliate bonus:
   - +100 users quota
   - +5 branches quota

**Implementation:**
```typescript
// In license activation or user creation
const affiliateBonus = await getUserAffiliateBonus(userEmail, redisUrl, redisToken);

if (affiliateBonus) {
  license.maxUsers += affiliateBonus.users; // +100
  license.maxBranches += affiliateBonus.branches; // +5
}
```

---

## Security Considerations

### 1. Code Validation
- ✅ Validate on server-side (Redis)
- ✅ Check expiration date
- ✅ Check max uses
- ✅ Check active status

### 2. Duplicate Prevention
- ✅ One code per user email
- ✅ Track usage in Redis
- ✅ Increment usage count

### 3. Rate Limiting
- ⚠️ Consider adding rate limiting for validation requests
- ⚠️ Prevent brute force code guessing

---

## Monitoring & Analytics

### Track Affiliate Performance

**Query all codes:**
```javascript
// Get all affiliate codes
const keys = await redis.keys('noxtiz_affiliate_code:*');
```

**Get usage stats:**
```javascript
const code = await redis.get('noxtiz_affiliate_code:NOXTIZ2024');
console.log(`Used: ${code.usedCount} / ${code.maxUses || '∞'}`);
```

**Get all users who used a code:**
```javascript
const logs = await redis.keys('noxtiz_affiliate_log:NOXTIZ2024:*');
```

---

## Future Enhancements

### 1. Admin Dashboard
- [ ] View all affiliate codes
- [ ] View usage statistics
- [ ] Deactivate codes
- [ ] Edit code settings

### 2. Affiliate Portal
- [ ] Affiliates can view their stats
- [ ] Track conversions
- [ ] Generate reports

### 3. Variable Bonuses
- [ ] Different bonus amounts per code
- [ ] Tiered bonuses (e.g., first 10 users get 200 users)
- [ ] Time-limited promotions

### 4. Referral Tracking
- [ ] Track who referred whom
- [ ] Reward affiliates for successful referrals
- [ ] Commission system

---

## Example Codes

### Standard Affiliate
```json
{
  "code": "NOXTIZ2024",
  "bonusUsers": 100,
  "bonusBranches": 5,
  "maxUses": 50
}
```

### VIP Affiliate
```json
{
  "code": "NOXTIZ_VIP",
  "bonusUsers": 200,
  "bonusBranches": 10,
  "maxUses": 20
}
```

### Limited Time Promo
```json
{
  "code": "NEWYEAR2024",
  "bonusUsers": 150,
  "bonusBranches": 7,
  "maxUses": 100,
  "expiresAt": "2024-02-01T00:00:00.000Z"
}
```

---

## Support

### Common Issues

**Q: Code not validating?**
A: Check Redis credentials in localStorage

**Q: Bonus not applied?**
A: Check console for errors, verify Redis connection

**Q: User used code twice?**
A: System prevents this - check `noxtiz_affiliate_usage:{email}`

**Q: How to deactivate a code?**
A: Set `active: false` in Redis

---

**Status:** ✅ IMPLEMENTED
**Last Updated:** 2026-01-30
**Version:** 1.0.0
