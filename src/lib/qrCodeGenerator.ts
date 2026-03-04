import QRCode from 'qrcode';

/**
 * Setup data to embed in QR code
 */
export interface SetupQRData {
  setupCode: string;
  redisUrl: string;
  redisToken: string;
  branchId: string;
  expiresAt: number; // Unix timestamp
}

/**
 * Generated QR code result
 */
export interface GeneratedQRCode {
  setupCode: string;
  dataUrl: string; // Data URL for image display
  expiresAt: number;
  createdAt: number;
}

/**
 * Generate a random 8-character alphanumeric setup code
 * Format: XXXXXXXX (uppercase letters and numbers)
 * @returns {string} Random setup code
 */
export function generateSetupCode(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let code = '';
  for (let i = 0; i < 8; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

/**
 * Generate a QR code with setup data
 * The QR code contains JSON-encoded setup information
 * @param {SetupQRData} data - Setup data to encode
 * @returns {Promise<GeneratedQRCode>} QR code data URL and metadata
 */
export async function generateQRCode(data: SetupQRData): Promise<GeneratedQRCode> {
  try {
    // Validate setup data
    if (!data.setupCode || !data.redisUrl || !data.redisToken || !data.branchId) {
      throw new Error('Missing required setup data fields');
    }

    if (!data.expiresAt || data.expiresAt <= Date.now()) {
      throw new Error('Setup code has expired or invalid expiration time');
    }

    // Create JSON payload
    const payload = JSON.stringify({
      setupCode: data.setupCode,
      redisUrl: data.redisUrl,
      redisToken: data.redisToken,
      branchId: data.branchId,
      expiresAt: data.expiresAt,
      generatedAt: Date.now(),
    });

    // Generate QR code as data URL
    const dataUrl = await QRCode.toDataURL(payload, {
      errorCorrectionLevel: 'H',
      type: 'image/png',
      margin: 1,
      width: 300,
      color: {
        dark: '#000000',
        light: '#FFFFFF',
      },
    } as any);

    return {
      setupCode: data.setupCode,
      dataUrl,
      expiresAt: data.expiresAt,
      createdAt: Date.now(),
    };
  } catch (error) {
    throw new Error(`Failed to generate QR code: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Generate setup QR for a device in a specific branch
 * Combines setup code generation and QR encoding
 * @param {string} branchId - Branch ID
 * @param {string} redisUrl - Redis connection URL
 * @param {string} redisToken - Redis auth token
 * @param {number} expirationHours - Hours until QR expires (default: 24)
 * @returns {Promise<GeneratedQRCode>} Complete QR code with setup code
 */
export async function generateBranchSetupQR(
  branchId: string,
  redisUrl: string,
  redisToken: string,
  expirationHours: number = 24
): Promise<GeneratedQRCode> {
  // Generate setup code
  const setupCode = generateSetupCode();

  // Calculate expiration (24 hours from now by default)
  const expiresAt = Date.now() + expirationHours * 60 * 60 * 1000;

  // Generate QR code
  const qrCode = await generateQRCode({
    setupCode,
    redisUrl,
    redisToken,
    branchId,
    expiresAt,
  });

  return qrCode;
}

/**
 * Validate if a setup code is still valid (not expired)
 * @param {number} expiresAt - Expiration timestamp
 * @returns {boolean} True if still valid
 */
export function isSetupCodeValid(expiresAt: number): boolean {
  return expiresAt > Date.now();
}

/**
 * Get remaining validity time for a setup code
 * @param {number} expiresAt - Expiration timestamp
 * @returns {object} Object with hours, minutes, seconds, isExpired
 */
export function getSetupCodeValidity(expiresAt: number) {
  const now = Date.now();
  const remaining = Math.max(0, expiresAt - now);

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
  };
}

/**
 * Format setup code with hyphens for display
 * Example: ABC123XYZ → ABC-123-XYZ
 * @param {string} code - Setup code
 * @returns {string} Formatted code
 */
export function formatSetupCode(code: string): string {
  if (code.length !== 8) return code;
  return `${code.substring(0, 3)}-${code.substring(3, 6)}-${code.substring(6, 8)}`;
}

/**
 * Parse setup code string (remove hyphens)
 * Example: ABC-123-XYZ → ABC123XYZ
 * @param {string} formattedCode - Formatted code with hyphens
 * @returns {string} Raw setup code
 */
export function parseSetupCode(formattedCode: string): string {
  return formattedCode.replace(/-/g, '').toUpperCase();
}

/**
 * Batch generate multiple QR codes for a branch
 * Useful for printing or sharing multiple setup links
 * @param {string} branchId - Branch ID
 * @param {string} redisUrl - Redis URL
 * @param {string} redisToken - Redis token
 * @param {number} count - Number of QR codes to generate (default: 5)
 * @returns {Promise<GeneratedQRCode[]>} Array of generated QR codes
 */
export async function generateMultipleSetupQRs(
  branchId: string,
  redisUrl: string,
  redisToken: string,
  count: number = 5
): Promise<GeneratedQRCode[]> {
  const qrCodes: GeneratedQRCode[] = [];

  for (let i = 0; i < count; i++) {
    try {
      const qr = await generateBranchSetupQR(branchId, redisUrl, redisToken);
      qrCodes.push(qr);
    } catch (error) {
      console.error(`Failed to generate QR code ${i + 1}:`, error);
    }
  }

  return qrCodes;
}

/**
 * Get QR code generation statistics and info
 * @returns {object} Stats object
 */
export function getQRCodeGeneratorInfo() {
  return {
    codeLength: 8,
    codeFormat: 'ALPHANUMERIC_UPPERCASE',
    defaultExpirationHours: 24,
    qrErrorCorrection: 'H',
    qrSize: 300,
    supportedFormats: ['image/png'],
    version: '1.0',
  };
}
