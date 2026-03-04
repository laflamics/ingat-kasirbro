import { Redis } from '@upstash/redis';

/**
 * Affiliate Service
 * Handles affiliate code validation and bonus application
 */

export interface AffiliateCode {
  code: string;
  affiliateEmail: string;
  bonusUsers: number;
  bonusBranches: number;
  maxUses?: number;
  usedCount: number;
  createdAt: string;
  expiresAt?: string;
  active: boolean;
}

export interface AffiliateUsage {
  userEmail: string;
  affiliateCode: string;
  affiliateEmail: string;
  bonusUsers: number;
  bonusBranches: number;
  usedAt: string;
}

/**
 * Validate affiliate code and get bonus info
 */
export async function validateAffiliateCode(
  code: string,
  redisUrl: string,
  redisToken: string
): Promise<{ valid: boolean; bonus?: { users: number; branches: number }; error?: string }> {
  try {
    if (!code || code.trim() === '') {
      return { valid: false, error: 'Kode affiliate kosong' };
    }

    const redis = new Redis({
      url: redisUrl,
      token: redisToken,
    });

    // Get affiliate code data
    const codeKey = `noxtiz_affiliate_code:${code.toUpperCase()}`;
    const affiliateData = await redis.get<AffiliateCode>(codeKey);

    if (!affiliateData) {
      return { valid: false, error: 'Kode affiliate tidak valid' };
    }

    // Check if code is active
    if (!affiliateData.active) {
      return { valid: false, error: 'Kode affiliate sudah tidak aktif' };
    }

    // Check expiration
    if (affiliateData.expiresAt) {
      const expiryDate = new Date(affiliateData.expiresAt);
      if (expiryDate < new Date()) {
        return { valid: false, error: 'Kode affiliate sudah kadaluarsa' };
      }
    }

    // Check max uses
    if (affiliateData.maxUses && affiliateData.usedCount >= affiliateData.maxUses) {
      return { valid: false, error: 'Kode affiliate sudah mencapai batas penggunaan' };
    }

    return {
      valid: true,
      bonus: {
        users: affiliateData.bonusUsers,
        branches: affiliateData.bonusBranches,
      },
    };
  } catch (error) {
    console.error('Affiliate validation error:', error);
    return { valid: false, error: 'Gagal memvalidasi kode affiliate' };
  }
}

/**
 * Apply affiliate bonus to user
 */
export async function applyAffiliateBonus(
  userEmail: string,
  affiliateCode: string,
  redisUrl: string,
  redisToken: string
): Promise<{ success: boolean; bonus?: { users: number; branches: number }; error?: string }> {
  try {
    const redis = new Redis({
      url: redisUrl,
      token: redisToken,
    });

    // Get affiliate code data
    const codeKey = `noxtiz_affiliate_code:${affiliateCode.toUpperCase()}`;
    const affiliateData = await redis.get<AffiliateCode>(codeKey);

    if (!affiliateData) {
      return { success: false, error: 'Kode affiliate tidak ditemukan' };
    }

    // Check if user already used this code
    const usageKey = `noxtiz_affiliate_usage:${userEmail}`;
    const existingUsage = await redis.get<AffiliateUsage>(usageKey);

    if (existingUsage) {
      return { success: false, error: 'Anda sudah menggunakan kode affiliate sebelumnya' };
    }

    // Record usage
    const usage: AffiliateUsage = {
      userEmail,
      affiliateCode: affiliateCode.toUpperCase(),
      affiliateEmail: affiliateData.affiliateEmail,
      bonusUsers: affiliateData.bonusUsers,
      bonusBranches: affiliateData.bonusBranches,
      usedAt: new Date().toISOString(),
    };

    await redis.set(usageKey, usage);

    // Increment usage count
    await redis.set(codeKey, {
      ...affiliateData,
      usedCount: affiliateData.usedCount + 1,
    });

    // Log affiliate usage for tracking
    const logKey = `noxtiz_affiliate_log:${affiliateCode.toUpperCase()}:${Date.now()}`;
    await redis.set(logKey, {
      userEmail,
      usedAt: new Date().toISOString(),
    });

    return {
      success: true,
      bonus: {
        users: affiliateData.bonusUsers,
        branches: affiliateData.bonusBranches,
      },
    };
  } catch (error) {
    console.error('Apply affiliate bonus error:', error);
    return { success: false, error: 'Gagal menerapkan bonus affiliate' };
  }
}

/**
 * Get user's affiliate bonus (if any)
 */
export async function getUserAffiliateBonus(
  userEmail: string,
  redisUrl: string,
  redisToken: string
): Promise<{ users: number; branches: number } | null> {
  try {
    const redis = new Redis({
      url: redisUrl,
      token: redisToken,
    });

    const usageKey = `noxtiz_affiliate_usage:${userEmail}`;
    const usage = await redis.get<AffiliateUsage>(usageKey);

    if (!usage) {
      return null;
    }

    return {
      users: usage.bonusUsers,
      branches: usage.bonusBranches,
    };
  } catch (error) {
    console.error('Get affiliate bonus error:', error);
    return null;
  }
}

/**
 * Create affiliate code (admin function)
 */
export async function createAffiliateCode(
  code: string,
  affiliateEmail: string,
  bonusUsers: number,
  bonusBranches: number,
  redisUrl: string,
  redisToken: string,
  options?: {
    maxUses?: number;
    expiresAt?: string;
  }
): Promise<{ success: boolean; error?: string }> {
  try {
    const redis = new Redis({
      url: redisUrl,
      token: redisToken,
    });

    const codeKey = `noxtiz_affiliate_code:${code.toUpperCase()}`;
    
    // Check if code already exists
    const existing = await redis.get(codeKey);
    if (existing) {
      return { success: false, error: 'Kode affiliate sudah ada' };
    }

    const affiliateData: AffiliateCode = {
      code: code.toUpperCase(),
      affiliateEmail,
      bonusUsers,
      bonusBranches,
      maxUses: options?.maxUses,
      usedCount: 0,
      createdAt: new Date().toISOString(),
      expiresAt: options?.expiresAt,
      active: true,
    };

    await redis.set(codeKey, affiliateData);

    return { success: true };
  } catch (error) {
    console.error('Create affiliate code error:', error);
    return { success: false, error: 'Gagal membuat kode affiliate' };
  }
}
