export interface DecodedStaffQRData {
  redisUrl: string;
  redisToken: string;
  userId: string;
  username: string;
  branchId: string;
  role: string;
}

/**
 * Decode QR code data for staff login
 * Expected format: qr:staff:{base64(JSON)}
 */
export function decodeStaffQRCode(qrData: string): DecodedStaffQRData {
  try {
    console.log('[QR_DECODE] Decoding QR data, length:', qrData.length);

    // Validate format
    if (!qrData.startsWith('qr:staff:')) {
      console.error('[QR_DECODE] ❌ Invalid QR format, expected qr:staff: prefix');
      console.error('[QR_DECODE] Got:', qrData.substring(0, 50));
      throw new Error('Format QR tidak valid. Pastikan QR code dari sistem Ingat Kasir.');
    }

    // Extract base64 data
    const base64Data = qrData.substring('qr:staff:'.length);
    console.log('[QR_DECODE] Base64 data length:', base64Data.length);

    // Validate base64 format
    if (!base64Data || base64Data.length === 0) {
      console.error('[QR_DECODE] ❌ Empty base64 data');
      throw new Error('QR code kosong atau rusak.');
    }

    // Decode base64
    let jsonString: string;
    try {
      // Use browser-compatible decoding
      jsonString = decodeURIComponent(atob(base64Data).split('').map((c) => {
        return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
      }).join(''));
    } catch (err) {
      console.error('[QR_DECODE] ❌ Failed to decode base64:', err);
      throw new Error('QR code rusak atau tidak valid. Coba scan ulang.');
    }

    console.log('[QR_DECODE] Decoded JSON length:', jsonString.length);

    // Parse JSON
    let qrPayload: any;
    try {
      qrPayload = JSON.parse(jsonString);
    } catch (err) {
      console.error('[QR_DECODE] ❌ Failed to parse JSON:', err);
      console.error('[QR_DECODE] JSON string:', jsonString.substring(0, 100));
      throw new Error('Data QR code tidak valid atau rusak.');
    }

    // Validate required fields
    const requiredFields = ['redisUrl', 'redisToken', 'userId', 'username', 'branchId', 'role'];
    const missingFields = requiredFields.filter(field => !qrPayload[field]);
    
    if (missingFields.length > 0) {
      console.error(`[QR_DECODE] ❌ Missing required fields:`, missingFields);
      throw new Error(`Data QR code tidak lengkap (${missingFields.join(', ')} hilang).`);
    }

    const decodedData: DecodedStaffQRData = {
      redisUrl: qrPayload.redisUrl,
      redisToken: qrPayload.redisToken,
      userId: qrPayload.userId,
      username: qrPayload.username,
      branchId: qrPayload.branchId,
      role: qrPayload.role,
    };

    console.log('[QR_DECODE] ✅ QR code decoded successfully');
    console.log('[QR_DECODE] User:', decodedData.username, 'Branch:', decodedData.branchId);

    return decodedData;
  } catch (error) {
    console.error('[QR_DECODE] ❌ Decode error:', error);
    throw error;
  }
}

/**
 * Validate decoded QR data
 */
export function validateDecodedQRData(data: DecodedStaffQRData): boolean {
  try {
    // Check if all required fields are non-empty strings
    if (
      !data.redisUrl ||
      !data.redisToken ||
      !data.userId ||
      !data.username ||
      !data.branchId ||
      !data.role
    ) {
      console.error('[QR_VALIDATE] ❌ Missing required fields');
      return false;
    }

    // Check if redisUrl is valid URL
    try {
      new URL(data.redisUrl);
    } catch (err) {
      console.error('[QR_VALIDATE] ❌ Invalid Redis URL:', err);
      return false;
    }

    // Check if redisToken is not empty
    if (data.redisToken.length < 10) {
      console.error('[QR_VALIDATE] ❌ Invalid Redis token');
      return false;
    }

    console.log('[QR_VALIDATE] ✅ QR data is valid');
    return true;
  } catch (error) {
    console.error('[QR_VALIDATE] ❌ Validation error:', error);
    return false;
  }
}
