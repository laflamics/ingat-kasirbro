import QRCode from 'qrcode';

export interface StaffQRData {
  redisUrl: string;
  redisToken: string;
  userId: string;
  username: string;
  branchId: string;
  role: string;
}

/**
 * Generate QR code for staff login
 * Encodes: {redisUrl, redisToken, userId, username, branchId, role}
 * Format: qr:staff:{base64(JSON)}
 */
export async function generateStaffQRCode(
  user: any,
  redisUrl: string,
  redisToken: string,
  branchId: string
): Promise<string> {
  try {
    console.log('[QR] Generating staff QR code for user:', user.username);

    const qrData: StaffQRData = {
      redisUrl,
      redisToken,
      userId: user.id,
      username: user.username,
      branchId,
      role: user.role,
    };

    // Encode as base64 using btoa (browser-compatible)
    const jsonString = JSON.stringify(qrData);
    console.log('[QR] JSON data length:', jsonString.length);
    
    const base64Data = btoa(unescape(encodeURIComponent(jsonString)));
    const qrContent = `qr:staff:${base64Data}`;

    console.log('[QR] QR content length:', qrContent.length);
    console.log('[QR] QR content preview:', qrContent.substring(0, 50) + '...');

    // Generate QR code as data URL
    // Use M error correction (medium) instead of H for better scanability
    const qrCodeDataUrl = await QRCode.toDataURL(qrContent, {
      errorCorrectionLevel: 'M',
      type: 'image/png',
      margin: 2,
      width: 400,
      color: {
        dark: '#000000',
        light: '#FFFFFF',
      },
    });

    console.log('[QR] ✅ QR code generated successfully');
    return qrCodeDataUrl;
  } catch (error) {
    console.error('[QR] ❌ Failed to generate QR code:', error);
    throw new Error('Gagal membuat QR code. Coba lagi.');
  }
}

/**
 * Generate QR code as PNG blob (for download)
 */
export async function generateStaffQRCodeBlob(
  user: any,
  redisUrl: string,
  redisToken: string,
  branchId: string
): Promise<Blob> {
  try {
    const qrData: StaffQRData = {
      redisUrl,
      redisToken,
      userId: user.id,
      username: user.username,
      branchId,
      role: user.role,
    };

    const jsonString = JSON.stringify(qrData);
    const base64Data = btoa(unescape(encodeURIComponent(jsonString)));
    const qrContent = `qr:staff:${base64Data}`;

    const dataUrl = await QRCode.toDataURL(qrContent, {
      errorCorrectionLevel: 'M',
      type: 'image/png',
      margin: 2,
      width: 400,
      color: {
        dark: '#000000',
        light: '#FFFFFF',
      },
    });

    const response = await fetch(dataUrl);
    const blob = await response.blob();
    return blob;
  } catch (error) {
    console.error('[QR] ❌ Failed to generate QR code blob:', error);
    throw new Error('Gagal membuat QR code. Coba lagi.');
  }
}

/**
 * Download QR code as PNG file
 */
export async function downloadStaffQRCode(
  user: any,
  redisUrl: string,
  redisToken: string,
  branchId: string
): Promise<void> {
  try {
    const blob = await generateStaffQRCodeBlob(user, redisUrl, redisToken, branchId);
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `qr-${user.username}-${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    console.log('[QR] ✅ QR code downloaded');
  } catch (error) {
    console.error('[QR] ❌ Failed to download QR code:', error);
    throw error;
  }
}
