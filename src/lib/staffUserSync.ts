/**
 * STAFF USER SYNC - Sync staff users to dev Redis (Upstash)
 * 
 * When owner creates a staff user:
 * 1. Staff data is saved to client Redis (owner's server)
 * 2. Staff data is ALSO synced to dev Redis (global Upstash) for authentication
 * 
 * This allows staff users to login using dev Redis credentials
 * and then access owner's client Redis data
 */

import type { User } from '@/types';
import { fetchLicenseRecord, saveLicenseRecord } from './licenseStore';

const UPSTASH_URL =
  (import.meta as any).env?.VITE_LICENSE_UPSTASH_URL ||
  (import.meta as any).env?.VITE_UPSTASH_REDIS_REST_URL;
const UPSTASH_TOKEN =
  (import.meta as any).env?.VITE_LICENSE_UPSTASH_TOKEN ||
  (import.meta as any).env?.VITE_UPSTASH_REDIS_REST_TOKEN;

const executeCommand = async (...args: (string | number)[]) => {
  if (!UPSTASH_URL || !UPSTASH_TOKEN) {
    throw new Error('Upstash credentials not configured');
  }

  const command = args.map((arg) => String(arg));

  try {
    const res = await fetch(UPSTASH_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${UPSTASH_TOKEN}`,
      },
      body: JSON.stringify(command),
    });

    if (!res.ok) {
      const errorText = await res.text();
      throw new Error(`Upstash API error (${res.status}): ${errorText}`);
    }

    const data = await res.json();
    if (data.error) {
      throw new Error(
        typeof data.error === 'string' ? data.error : JSON.stringify(data.error)
      );
    }
    return data.result as string | null;
  } catch (error) {
    console.error('[STAFF_SYNC] Execute command failed:', error);
    throw error;
  }
};

const buildStaffUserKey = (email: string) => `staff_user:${email.toLowerCase()}`;

export interface StaffUserRecord {
  userId: string;
  email: string;
  username: string;
  role: string;
  password: string;
  permissions: string[];
  isActive: boolean;
  branchId?: string;
  ownerId: string;
  ownerEmail: string;
  ownerRedisUrl: string;
  ownerRedisToken: string;
  createdAt: string;
}

/**
 * Sync staff user to dev Redis
 * Called when owner creates a new staff user
 */
export const syncStaffUserToDevRedis = async (
  staffUser: User,
  ownerId: string,
  ownerEmail: string,
  ownerRedisUrl: string,
  ownerRedisToken: string
): Promise<void> => {
  try {
    console.log('[STAFF_SYNC] Syncing staff user to dev Redis:', staffUser.email);

    // Validate required fields
    if (!staffUser.email || !staffUser.password) {
      throw new Error('Staff user email and password are required');
    }

    if (!ownerRedisUrl || !ownerRedisToken) {
      throw new Error('Owner Redis credentials are required');
    }

    // Create staff user record
    const staffUserRecord: StaffUserRecord = {
      userId: staffUser.id,
      email: staffUser.email.toLowerCase(),
      username: staffUser.username,
      role: staffUser.role,
      password: staffUser.password,
      permissions: staffUser.permissions || [],
      isActive: staffUser.isActive,
      branchId: staffUser.branchId,
      ownerId,
      ownerEmail: ownerEmail.toLowerCase(),
      ownerRedisUrl,
      ownerRedisToken,
      createdAt: staffUser.createdAt || new Date().toISOString(),
    };

    // Save to dev Redis
    const key = buildStaffUserKey(staffUser.email);
    await executeCommand('SET', key, JSON.stringify(staffUserRecord));
    console.log('[STAFF_SYNC] ✅ Staff user synced to dev Redis:', staffUser.email);

    // Also update the license record to include staff user
    try {
      const licenseRecord = await fetchLicenseRecord(ownerEmail);
      if (licenseRecord) {
        // Add staff user to license record
        if (!licenseRecord.staff) {
          licenseRecord.staff = [];
        }

        // Check if staff user already exists
        const existingIndex = licenseRecord.staff.findIndex(
          (s) => s.userId === staffUser.id
        );

        if (existingIndex >= 0) {
          // Update existing staff user
          licenseRecord.staff[existingIndex] = {
            userId: staffUser.id,
            role: staffUser.role,
            name: staffUser.username,
            username: staffUser.username,
          };
        } else {
          // Add new staff user
          licenseRecord.staff.push({
            userId: staffUser.id,
            role: staffUser.role,
            name: staffUser.username,
            username: staffUser.username,
          });
        }

        // Save updated license record
        await saveLicenseRecord(licenseRecord);
        console.log('[STAFF_SYNC] ✅ License record updated with staff user');
      }
    } catch (error) {
      console.warn('[STAFF_SYNC] Failed to update license record:', error);
      // Don't throw - staff user sync is more important than license update
    }
  } catch (error) {
    console.error('[STAFF_SYNC] ❌ Failed to sync staff user:', error);
    throw error;
  }
};

/**
 * Fetch staff user from dev Redis
 * Used during login to verify staff user credentials
 */
export const fetchStaffUserFromDevRedis = async (
  email: string
): Promise<StaffUserRecord | null> => {
  try {
    const key = buildStaffUserKey(email);
    const raw = await executeCommand('GET', key);
    if (!raw) return null;
    return JSON.parse(raw) as StaffUserRecord;
  } catch (error) {
    console.error('[STAFF_SYNC] Failed to fetch staff user:', error);
    return null;
  }
};

/**
 * Delete staff user from dev Redis
 * Called when owner deletes a staff user
 */
export const deleteStaffUserFromDevRedis = async (email: string): Promise<void> => {
  try {
    console.log('[STAFF_SYNC] Deleting staff user from dev Redis:', email);
    const key = buildStaffUserKey(email);
    await executeCommand('DEL', key);
    console.log('[STAFF_SYNC] ✅ Staff user deleted from dev Redis:', email);
  } catch (error) {
    console.error('[STAFF_SYNC] Failed to delete staff user:', error);
    throw error;
  }
};

/**
 * Update staff user in dev Redis
 * Called when owner updates a staff user
 */
export const updateStaffUserInDevRedis = async (
  staffUser: User,
  ownerId: string,
  ownerEmail: string,
  ownerRedisUrl: string,
  ownerRedisToken: string
): Promise<void> => {
  try {
    console.log('[STAFF_SYNC] Updating staff user in dev Redis:', staffUser.email);

    // Fetch existing record
    const existingRecord = await fetchStaffUserFromDevRedis(staffUser.email);
    if (!existingRecord) {
      console.warn('[STAFF_SYNC] Staff user not found in dev Redis, creating new one');
      return syncStaffUserToDevRedis(
        staffUser,
        ownerId,
        ownerEmail,
        ownerRedisUrl,
        ownerRedisToken
      );
    }

    // Update record
    const updatedRecord: StaffUserRecord = {
      ...existingRecord,
      username: staffUser.username,
      role: staffUser.role,
      password: staffUser.password || '',
      permissions: staffUser.permissions || [],
      isActive: staffUser.isActive,
    };
    
    // Update branchId if provided
    if (staffUser.branchId) {
      updatedRecord.branchId = staffUser.branchId;
    }

    // Save to dev Redis
    const key = buildStaffUserKey(staffUser.email);
    await executeCommand('SET', key, JSON.stringify(updatedRecord));
    console.log('[STAFF_SYNC] ✅ Staff user updated in dev Redis:', staffUser.email);
  } catch (error) {
    console.error('[STAFF_SYNC] Failed to update staff user:', error);
    throw error;
  }
};
