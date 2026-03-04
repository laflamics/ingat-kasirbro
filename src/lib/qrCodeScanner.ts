import { SetupQRData } from './qrCodeGenerator';

/**
 * Scanned QR code result after parsing
 */
export interface ScannedQRResult {
  success: boolean;
  data?: SetupQRData;
  error?: string;
  parsedAt: number;
}

/**
 * Scanned QR validation result
 */
export interface QRValidationResult {
  isValid: boolean;
  isExpired: boolean;
  hasRequiredFields: boolean;
  errors: string[];
}

/**
 * Parse raw QR code data (JSON string) into SetupQRData
 * @param {string} qrDataStr - Raw QR data as JSON string
 * @returns {ScannedQRResult} Parsed data or error
 */
export function parseQRData(qrDataStr: string): ScannedQRResult {
  try {
    // Parse JSON
    const data = JSON.parse(qrDataStr);

    // Validate that it contains required fields
    if (!data.setupCode || !data.redisUrl || !data.redisToken || !data.branchId || !data.expiresAt) {
      return {
        success: false,
        error: 'QR data missing required fields',
        parsedAt: Date.now(),
      };
    }

    // Return parsed data
    return {
      success: true,
      data: {
        setupCode: data.setupCode,
        redisUrl: data.redisUrl,
        redisToken: data.redisToken,
        branchId: data.branchId,
        expiresAt: data.expiresAt,
      },
      parsedAt: Date.now(),
    };
  } catch (error) {
    return {
      success: false,
      error: `Failed to parse QR data: ${error instanceof Error ? error.message : 'Unknown error'}`,
      parsedAt: Date.now(),
    };
  }
}

/**
 * Validate parsed QR setup data
 * Checks for expiration, required fields, and data integrity
 * @param {SetupQRData} data - Setup data to validate
 * @returns {QRValidationResult} Validation result with errors
 */
export function validateSetupQRData(data: SetupQRData): QRValidationResult {
  const errors: string[] = [];

  // Check required fields
  if (!data.setupCode) errors.push('Setup code is missing');
  if (!data.redisUrl) errors.push('Redis URL is missing');
  if (!data.redisToken) errors.push('Redis token is missing');
  if (!data.branchId) errors.push('Branch ID is missing');
  if (data.expiresAt === undefined) errors.push('Expiration time is missing');

  const hasRequiredFields = errors.length === 0;

  // Check expiration
  const isExpired = data.expiresAt <= Date.now();
  if (isExpired) {
    errors.push('Setup code has expired');
  }

  // Validate setup code format (8 alphanumeric characters)
  if (data.setupCode && !/^[A-Z0-9]{8}$/.test(data.setupCode)) {
    errors.push('Setup code format is invalid (expected: 8 alphanumeric uppercase)');
  }

  // Validate Redis URL format
  if (data.redisUrl && !isValidRedisUrl(data.redisUrl)) {
    errors.push('Redis URL format is invalid');
  }

  // Validate branch ID (should not be empty)
  if (data.branchId && data.branchId.trim() === '') {
    errors.push('Branch ID cannot be empty');
  }

  return {
    isValid: errors.length === 0,
    isExpired,
    hasRequiredFields,
    errors,
  };
}

/**
 * Validate Redis URL format
 * Supports: redis://, https://, http:// protocols
 * @param {string} url - URL to validate
 * @returns {boolean} True if valid URL format
 */
export function isValidRedisUrl(url: string): boolean {
  try {
    const urlObj = new URL(url);
    return ['redis:', 'https:', 'http:'].includes(urlObj.protocol);
  } catch {
    return false;
  }
}

/**
 * Scan and parse QR code data with full validation
 * This is the main function to use for scanning
 * @param {string} qrDataStr - Raw QR data as JSON string
 * @returns {ScannedQRResult} Complete result with data and validation
 */
export function scanQRCode(qrDataStr: string): ScannedQRResult {
  // Parse the QR data
  const parseResult = parseQRData(qrDataStr);

  if (!parseResult.success) {
    return parseResult;
  }

  // Validate the parsed data
  const validation = validateSetupQRData(parseResult.data!);

  if (!validation.isValid) {
    return {
      success: false,
      error: `QR data validation failed: ${validation.errors.join(', ')}`,
      parsedAt: Date.now(),
    };
  }

  return parseResult;
}

/**
 * Save scanned QR data to localStorage
 * Stores Redis configuration for automatic setup
 * @param {SetupQRData} data - Setup data to save
 * @returns {boolean} True if saved successfully
 */
export function saveSetupDataToLocalStorage(data: SetupQRData): boolean {
  try {
    // Save individual pieces for security (don't save token together with URL)
    localStorage.setItem('setup:redisUrl', data.redisUrl);
    localStorage.setItem('setup:redisToken', data.redisToken);
    localStorage.setItem('setup:branchId', data.branchId);
    localStorage.setItem('setup:setupCode', data.setupCode);
    localStorage.setItem('setup:expiresAt', data.expiresAt.toString());
    localStorage.setItem('setup:savedAt', Date.now().toString());

    return true;
  } catch (error) {
    console.error('Failed to save setup data to localStorage:', error);
    return false;
  }
}

/**
 * Load setup data from localStorage
 * @returns {SetupQRData | null} Setup data if available and valid
 */
export function loadSetupDataFromLocalStorage(): SetupQRData | null {
  try {
    const redisUrl = localStorage.getItem('setup:redisUrl');
    const redisToken = localStorage.getItem('setup:redisToken');
    const branchId = localStorage.getItem('setup:branchId');
    const setupCode = localStorage.getItem('setup:setupCode');
    const expiresAtStr = localStorage.getItem('setup:expiresAt');

    if (!redisUrl || !redisToken || !branchId || !setupCode || !expiresAtStr) {
      return null;
    }

    const data: SetupQRData = {
      redisUrl,
      redisToken,
      branchId,
      setupCode,
      expiresAt: parseInt(expiresAtStr, 10),
    };

    // Validate before returning
    const validation = validateSetupQRData(data);
    if (!validation.isValid) {
      // Data is invalid (likely expired), clear it
      clearSetupDataFromLocalStorage();
      return null;
    }

    return data;
  } catch (error) {
    console.error('Failed to load setup data from localStorage:', error);
    return null;
  }
}

/**
 * Clear setup data from localStorage
 */
export function clearSetupDataFromLocalStorage(): void {
  try {
    localStorage.removeItem('setup:redisUrl');
    localStorage.removeItem('setup:redisToken');
    localStorage.removeItem('setup:branchId');
    localStorage.removeItem('setup:setupCode');
    localStorage.removeItem('setup:expiresAt');
    localStorage.removeItem('setup:savedAt');
  } catch (error) {
    console.error('Failed to clear setup data from localStorage:', error);
  }
}

/**
 * Get setup data that was previously saved
 * Returns null if not found or expired
 * @returns {SetupQRData | null} Setup data or null
 */
export function getStoredSetupData(): SetupQRData | null {
  return loadSetupDataFromLocalStorage();
}

/**
 * Check if valid setup data exists in localStorage
 * @returns {boolean} True if valid setup data exists
 */
export function hasValidStoredSetupData(): boolean {
  const data = loadSetupDataFromLocalStorage();
  return data !== null;
}

/**
 * Get remaining validity time for stored setup code
 * @returns {object} Object with validity info or null if no stored data
 */
export function getStoredSetupCodeValidity() {
  const data = loadSetupDataFromLocalStorage();
  if (!data) {
    return null;
  }

  const now = Date.now();
  const remaining = Math.max(0, data.expiresAt - now);

  const totalSeconds = Math.floor(remaining / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return {
    hours,
    minutes,
    seconds,
    isExpired: remaining <= 0,
    remainingMs: remaining,
    formattedTime: `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`,
    setupCode: data.setupCode,
    branchId: data.branchId,
  };
}

/**
 * Test Redis connection with setup data
 * @param {SetupQRData} data - Setup data with Redis credentials
 * @returns {Promise<{success: boolean; error?: string}>} Connection result
 */
export async function testSetupConnection(data: SetupQRData): Promise<{ success: boolean; error?: string }> {
  try {
    // Test by calling a simple Redis API endpoint
    const response = await fetch(data.redisUrl, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${data.redisToken}`,
      },
    });

    if (response.ok) {
      return { success: true };
    } else {
      return {
        success: false,
        error: `Redis connection failed: ${response.status} ${response.statusText}`,
      };
    }
  } catch (error) {
    return {
      success: false,
      error: `Redis connection error: ${error instanceof Error ? error.message : 'Unknown error'}`,
    };
  }
}

/**
 * Get QR code scanner statistics and info
 * @returns {object} Stats object
 */
export function getQRCodeScannerInfo() {
  return {
    supportedQRVersion: '1.0',
    requiredFields: ['setupCode', 'redisUrl', 'redisToken', 'branchId', 'expiresAt'],
    setupCodeFormat: 'ALPHANUMERIC_UPPERCASE_8_CHARS',
    maxExpirationHours: 24,
    storagePrefix: 'setup:',
    validationStrict: true,
    version: '1.0',
  };
}
