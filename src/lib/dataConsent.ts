/**
 * Data Consent Utilities
 * Handles encryption/decryption of sensitive data and consent validation
 */

import crypto from 'crypto';

const ENCRYPTION_KEY = process.env.VITE_ENCRYPTION_KEY || 'default-key-please-set-env';
const ALGORITHM = 'aes-256-cbc';

export class DataConsent {
  /**
   * Encrypt Redis token for storage
   */
  static encryptRedisToken(token: string): string {
    try {
      const iv = crypto.randomBytes(16);
      const key = crypto.createHash('sha256').update(ENCRYPTION_KEY).digest();
      const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

      let encrypted = cipher.update(token, 'utf-8', 'hex');
      encrypted += cipher.final('hex');

      return `${iv.toString('hex')}:${encrypted}`;
    } catch (error) {
      console.error('[DataConsent] Encryption error:', error);
      // Fallback: return base64 encoded (not truly encrypted)
      return Buffer.from(token).toString('base64');
    }
  }

  /**
   * Decrypt Redis token
   */
  static decryptRedisToken(encrypted: string): string {
    try {
      // Check if it's our encrypted format
      if (!encrypted.includes(':')) {
        // Try base64 decoding for backwards compatibility
        return Buffer.from(encrypted, 'base64').toString('utf-8');
      }

      const [ivHex, encryptedText] = encrypted.split(':');
      const iv = Buffer.from(ivHex, 'hex');
      const key = crypto.createHash('sha256').update(ENCRYPTION_KEY).digest();
      const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);

      let decrypted = decipher.update(encryptedText, 'hex', 'utf-8');
      decrypted += decipher.final('utf-8');

      return decrypted;
    } catch (error) {
      console.error('[DataConsent] Decryption error:', error);
      return '';
    }
  }

  /**
   * Validate user consent
   */
  static validateUserConsent(user: {
    termsAccepted?: boolean;
    analyticsConsent?: boolean;
    [key: string]: any;
  }): {
    valid: boolean;
    errors: string[];
  } {
    const errors: string[] = [];

    // Check required consents
    if (!user.termsAccepted) {
      errors.push('Terms & Conditions not accepted');
    }

    // Analytics consent is optional but should be tracked
    if (user.analyticsConsent === undefined) {
      errors.push('Analytics consent status not set');
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  /**
   * Log consent change to audit trail
   */
  static logConsentChange(
    userId: string,
    type: 'terms' | 'analytics' | 'owner-analytics',
    accepted: boolean,
    timestamp: number = Date.now()
  ): void {
    try {
      const logKey = `audit:consent:${userId}`;
      const existingLogs = JSON.parse(localStorage.getItem(logKey) || '[]');

      const entry = {
        type,
        accepted,
        timestamp,
        timestampISO: new Date(timestamp).toISOString(),
        userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'server',
      };

      existingLogs.push(entry);
      const recentLogs = existingLogs.slice(-50); // Keep last 50

      localStorage.setItem(logKey, JSON.stringify(recentLogs));
      console.log(
        `[DataConsent] Audit logged: ${userId} ${type}=${accepted}`
      );
    } catch (error) {
      console.error('[DataConsent] Audit logging error:', error);
    }
  }

  /**
   * Get audit trail for user
   */
  static getAuditTrail(userId: string): Array<{
    type: string;
    accepted: boolean;
    timestamp: string;
  }> {
    try {
      const logKey = `audit:consent:${userId}`;
      const logs = JSON.parse(localStorage.getItem(logKey) || '[]');
      return logs.map((log: any) => ({
        type: log.type,
        accepted: log.accepted,
        timestamp: log.timestampISO,
      }));
    } catch (error) {
      console.error('[DataConsent] Error retrieving audit trail:', error);
      return [];
    }
  }

  /**
   * Mask sensitive data for display
   */
  static maskRedisUrl(url: string): string {
    if (!url) return '';
    try {
      const urlObj = new URL(url);
      const protocol = urlObj.protocol;
      const hostname = urlObj.hostname;
      const port = urlObj.port ? `:${urlObj.port}` : '';
      return `${protocol}//${hostname}${port}/***`;
    } catch {
      // Return first 20 chars + asterisks
      return `${url.substring(0, 20)}***`;
    }
  }

  /**
   * Mask Redis token for display
   */
  static maskRedisToken(token: string): string {
    if (!token || token.length < 8) return '***';
    return `${token.substring(0, 4)}...${token.substring(token.length - 4)}`;
  }

  /**
   * Validate Redis credentials format
   */
  static validateRedisCredentials(
    url: string,
    token: string
  ): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!url) {
      errors.push('Redis URL is required');
    } else if (!url.startsWith('http')) {
      errors.push('Redis URL must start with http:// or https://');
    }

    if (!token) {
      errors.push('Redis token is required');
    } else if (token.length < 20) {
      errors.push('Redis token appears too short (< 20 chars)');
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }
}

export default DataConsent;
