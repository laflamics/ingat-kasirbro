/**
 * Terms Manager
 * Handles terms & conditions acceptance tracking and management
 */

import { useStore } from '@/store/useStore';

const CURRENT_TERMS_VERSION = '1.0.0';
const TERMS_KEY_PREFIX = 'user:terms-accepted';

export class TermsManager {
  /**
   * Save terms acceptance
   */
  static async saveTermsAcceptance(
    userId: string,
    version: string = CURRENT_TERMS_VERSION,
    timestamp: number = Date.now()
  ): Promise<void> {
    try {
      const store = useStore.getState();
      const key = `${TERMS_KEY_PREFIX}:${userId}`;
      
      const acceptanceData = {
        userId,
        version,
        acceptedAt: timestamp,
        acceptedAtFormatted: new Date(timestamp).toISOString(),
      };

      // Save to localStorage as fallback
      localStorage.setItem(key, JSON.stringify(acceptanceData));

      // Also save to store if available
      if (store.updateUser) {
        store.updateUser(userId, {
          termsAccepted: true,
          termsVersion: version,
          termsAcceptedAt: new Date(timestamp).toISOString(),
        } as any);
      }

      console.log(`[TermsManager] Terms accepted by user ${userId} v${version}`);
    } catch (error) {
      console.error('[TermsManager] Error saving terms acceptance:', error);
      throw error;
    }
  }

  /**
   * Get current terms version
   */
  static getTermsVersion(): string {
    return CURRENT_TERMS_VERSION;
  }

  /**
   * Check if user has accepted terms
   */
  static async checkIfAccepted(userId: string): Promise<boolean> {
    try {
      const key = `${TERMS_KEY_PREFIX}:${userId}`;
      const stored = localStorage.getItem(key);

      if (!stored) {
        return false;
      }

      const data = JSON.parse(stored);
      // Check if version matches current version
      return data.version === CURRENT_TERMS_VERSION;
    } catch (error) {
      console.error('[TermsManager] Error checking terms acceptance:', error);
      return false;
    }
  }

  /**
   * Get acceptance details
   */
  static async getAcceptanceDetails(userId: string): Promise<{
    accepted: boolean;
    version?: string;
    acceptedAt?: string;
  }> {
    try {
      const key = `${TERMS_KEY_PREFIX}:${userId}`;
      const stored = localStorage.getItem(key);

      if (!stored) {
        return { accepted: false };
      }

      const data = JSON.parse(stored);
      return {
        accepted: data.version === CURRENT_TERMS_VERSION,
        version: data.version,
        acceptedAt: data.acceptedAtFormatted,
      };
    } catch (error) {
      console.error('[TermsManager] Error getting acceptance details:', error);
      return { accepted: false };
    }
  }

  /**
   * Log consent change for audit trail
   */
  static async logConsentChange(
    userId: string,
    type: 'terms' | 'analytics',
    accepted: boolean,
    timestamp: number = Date.now()
  ): Promise<void> {
    try {
      const logKey = `user:consent-log:${userId}`;
      const existingLogs = JSON.parse(localStorage.getItem(logKey) || '[]');

      const logEntry = {
        type,
        accepted,
        timestamp,
        timestampFormatted: new Date(timestamp).toISOString(),
      };

      existingLogs.push(logEntry);
      // Keep only last 100 entries
      const recentLogs = existingLogs.slice(-100);
      
      localStorage.setItem(logKey, JSON.stringify(recentLogs));
      console.log(`[TermsManager] Consent change logged: ${type}=${accepted}`);
    } catch (error) {
      console.error('[TermsManager] Error logging consent change:', error);
    }
  }

  /**
   * Get consent history
   */
  static async getConsentHistory(userId: string): Promise<Array<{
    type: string;
    accepted: boolean;
    timestamp: string;
  }>> {
    try {
      const logKey = `user:consent-log:${userId}`;
      const logs = JSON.parse(localStorage.getItem(logKey) || '[]');
      return logs;
    } catch (error) {
      console.error('[TermsManager] Error getting consent history:', error);
      return [];
    }
  }

  /**
   * Reset terms for testing
   */
  static async resetTermsAcceptance(userId: string): Promise<void> {
    try {
      const key = `${TERMS_KEY_PREFIX}:${userId}`;
      localStorage.removeItem(key);
      console.log(`[TermsManager] Terms reset for user ${userId}`);
    } catch (error) {
      console.error('[TermsManager] Error resetting terms:', error);
    }
  }
}

export default TermsManager;
