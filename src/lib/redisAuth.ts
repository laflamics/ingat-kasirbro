// Redis-first authentication
// Auth WAJIB via Upstash Redis terpusat - NO FALLBACK
import { fetchUserAccountRecord, fetchLicenseRecord } from './licenseStore';

// Helper: Get owner's license for staff users
const getOwnerLicense = async (ownerId: string) => {
  try {
    console.log('[AUTH] Fetching owner license for ownerId:', ownerId);
    const licenseRecord = await fetchLicenseRecord(ownerId);
    if (licenseRecord) {
      return {
        licenseCode: licenseRecord.code,
        licenseStatus: licenseRecord.status === 'unused' ? 'trial' : licenseRecord.status as 'trial' | 'active' | 'expired' | 'revoked',
        licenseExpiresAt: licenseRecord.expiresAt,
        licenseData: {
          licenseCode: licenseRecord.code,
          licenseToken: licenseRecord.code,
          licenseType: licenseRecord.type,
          licenseStatus: licenseRecord.status === 'unused' ? 'trial' : licenseRecord.status as 'trial' | 'active' | 'expired' | 'revoked',
          licenseExpiresAt: licenseRecord.expiresAt,
          licenseDeviceId: licenseRecord.deviceId,
          licenseMessage: licenseRecord.status === 'active' 
            ? 'Lisensi aktif.' 
            : licenseRecord.status === 'trial'
            ? 'Trial aktif.'
            : 'Lisensi tidak aktif.',
          licensePendingSync: false,
          licenseLastSyncedAt: new Date().toISOString(),
        }
      };
    }
  } catch (error) {
    console.warn('[AUTH] Failed to fetch owner license:', error);
  }
  return null;
};

export const authenticateWithRedis = async (email: string) => {
  const emailLower = email.toLowerCase().trim();
  
  console.log('[AUTH] Authenticating owner with Redis (email only):', emailLower);
  
  try {
    // Method 1: Try to find by email directly (new key format)
    console.log('[AUTH] Searching user account by email...');
    const userAccount = await fetchUserAccountRecord(emailLower);
    
    if (userAccount && userAccount.ownerEmail?.toLowerCase() === emailLower) {
      console.log('[AUTH] ✅ Found user account:', emailLower);
      
      // Return user data from user account record
      return {
        id: `redis-${userAccount.deviceId}`,
        username: userAccount.ownerName || 'owner',
        email: userAccount.ownerEmail!,
        password: '', // Redis auth doesn't need password
        role: 'owner' as const,
        permissions: [
          '/dashboard',
          '/pos',
          '/products',
          '/inventory',
          '/tables',
          '/orders',
          '/customers',
          '/activity-logs',
          '/users',
          '/seed',
          '/database',
          '/settings',
        ],
        isActive: true,
        name: userAccount.ownerName || userAccount.ownerEmail!,
        phone: userAccount.ownerPhone,
        licenseCode: userAccount.licenseCode,
        licenseStatus: userAccount.licenseStatus,
        licenseExpiresAt: userAccount.licenseExpiresAt,
        createdAt: userAccount.firstSeenAt,
        // Add missing User properties
        ownerRedisUrl: undefined,
        ownerRedisToken: undefined,
        // License data for settings
        licenseData: {
          licenseCode: userAccount.licenseCode,
          licenseToken: userAccount.licenseCode,
          licenseType: userAccount.licenseType,
          licenseStatus: userAccount.licenseStatus,
          licenseExpiresAt: userAccount.licenseExpiresAt,
          licenseDeviceId: userAccount.deviceId,
          licenseMessage: userAccount.licenseStatus === 'active' 
            ? 'Lisensi aktif.' 
            : userAccount.licenseStatus === 'trial'
            ? 'Trial aktif.'
            : 'Lisensi tidak aktif.',
          licensePendingSync: false,
          licenseLastSyncedAt: new Date().toISOString(),
        }
      };
    }
    
    // Method 2: Try license record directly (email as license code)
    console.log('[AUTH] User account not found, searching license record...');
    const licenseRecord = await fetchLicenseRecord(emailLower);
    
    if (licenseRecord && licenseRecord.ownerEmail?.toLowerCase() === emailLower) {
      console.log('[AUTH] ✅ Found license record:', emailLower);
      
      // Return user data from license record
      return {
        id: `redis-${licenseRecord.deviceId || Date.now()}`,
        username: licenseRecord.ownerName || 'owner',
        email: licenseRecord.ownerEmail!,
        password: '', // Redis auth doesn't need password
        role: 'owner' as const,
        permissions: [
          '/dashboard',
          '/pos',
          '/products',
          '/inventory',
          '/tables',
          '/orders',
          '/customers',
          '/activity-logs',
          '/users',
          '/seed',
          '/database',
          '/settings',
        ],
        isActive: true,
        name: licenseRecord.ownerName || licenseRecord.ownerEmail!,
        phone: licenseRecord.ownerPhone,
        licenseCode: licenseRecord.code,
        licenseStatus: licenseRecord.status === 'unused' ? 'trial' : licenseRecord.status as 'trial' | 'active' | 'expired' | 'revoked',
        licenseExpiresAt: licenseRecord.expiresAt,
        createdAt: licenseRecord.createdAt,
        // Add missing User properties
        ownerRedisUrl: undefined,
        ownerRedisToken: undefined,
        // License data for settings
        licenseData: {
          licenseCode: licenseRecord.code,
          licenseToken: licenseRecord.code,
          licenseType: licenseRecord.type,
          licenseStatus: licenseRecord.status === 'unused' ? 'trial' : licenseRecord.status as 'trial' | 'active' | 'expired' | 'revoked',
          licenseExpiresAt: licenseRecord.expiresAt,
          licenseDeviceId: licenseRecord.deviceId,
          licenseMessage: licenseRecord.status === 'active' 
            ? 'Lisensi aktif.' 
            : licenseRecord.status === 'trial'
            ? 'Trial aktif.'
            : 'Lisensi tidak aktif.',
          licensePendingSync: false,
          licenseLastSyncedAt: new Date().toISOString(),
        }
      };
    }
    
    // User not found in Redis
    console.log('[AUTH] ❌ Owner not found in Redis:', emailLower);
    return null;
    
  } catch (error) {
    console.error('[AUTH] ❌ Redis authentication error:', error);
    // Return null instead of throwing - let caller handle fallback to staff auth
    console.log('[AUTH] Falling back to staff authentication...');
    return null;
  }
};

// Helper: Check and inherit license for staff users
export const inheritOwnerLicense = async (user: any) => {
  if (!user) return user;
  
  // If user is staff (not owner) and has ownerId, inherit owner's license
  if (user.role !== 'owner' && user.ownerId) {
    console.log('[AUTH] Staff user detected, inheriting owner license:', user.ownerId);
    const ownerLicense = await getOwnerLicense(user.ownerId);
    
    if (ownerLicense) {
      return {
        ...user,
        licenseCode: ownerLicense.licenseCode,
        licenseStatus: ownerLicense.licenseStatus,
        licenseExpiresAt: ownerLicense.licenseExpiresAt,
        licenseData: ownerLicense.licenseData,
      };
    } else {
      console.warn('[AUTH] Could not fetch owner license, using user license as-is');
    }
  }
  
  return user;
};