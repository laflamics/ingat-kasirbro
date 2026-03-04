import { Capacitor } from '@capacitor/core';

/**
 * Universal file download helper for Android/iOS/Web
 * Automatically uses Capacitor Filesystem on native platforms
 */
export async function downloadFile(
  data: Blob | string,
  filename: string,
  mimeType: string = 'application/octet-stream'
): Promise<{ success: boolean; path?: string; error?: string }> {
  try {
    // Convert string to Blob if needed
    let blob: Blob;
    if (typeof data === 'string') {
      blob = new Blob([data], { type: mimeType });
    } else {
      blob = data;
    }

    // Check if running on native platform (Android/iOS)
    if (Capacitor.isNativePlatform()) {
      try {
        const { Filesystem, Directory } = await import('@capacitor/filesystem');
        
        // Convert blob to base64
        const base64Data = await blobToBase64(blob);
        
        // Save to device Documents folder
        const result = await Filesystem.writeFile({
          path: filename,
          data: base64Data,
          directory: Directory.Documents,
        });
        
        return {
          success: true,
          path: result.uri,
        };
      } catch (fsError) {
        console.error('Filesystem error, falling back to browser download:', fsError);
        // Fallback to browser download
        browserDownload(blob, filename);
        return { success: true };
      }
    } else {
      // Web browser - use normal download
      browserDownload(blob, filename);
      return { success: true };
    }
  } catch (error: any) {
    console.error('Download error:', error);
    return {
      success: false,
      error: error.message || 'Failed to download file',
    };
  }
}

/**
 * Download PDF file (wrapper for downloadFile with PDF mime type)
 */
export async function downloadPDF(
  pdfData: Blob | string,
  filename: string
): Promise<{ success: boolean; path?: string; error?: string }> {
  return downloadFile(pdfData, filename, 'application/pdf');
}

/**
 * Download text file (wrapper for downloadFile with text mime type)
 */
export async function downloadText(
  textData: string,
  filename: string
): Promise<{ success: boolean; path?: string; error?: string }> {
  return downloadFile(textData, filename, 'text/plain');
}

/**
 * Download JSON file (wrapper for downloadFile with JSON mime type)
 */
export async function downloadJSON(
  jsonData: object | string,
  filename: string
): Promise<{ success: boolean; path?: string; error?: string }> {
  const jsonString = typeof jsonData === 'string' ? jsonData : JSON.stringify(jsonData, null, 2);
  return downloadFile(jsonString, filename, 'application/json');
}

/**
 * Download CSV file (wrapper for downloadFile with CSV mime type)
 */
export async function downloadCSV(
  csvData: string,
  filename: string
): Promise<{ success: boolean; path?: string; error?: string }> {
  return downloadFile(csvData, filename, 'text/csv');
}

/**
 * Download image file
 */
export async function downloadImage(
  imageData: Blob | string,
  filename: string,
  imageType: 'png' | 'jpg' | 'jpeg' | 'gif' = 'png'
): Promise<{ success: boolean; path?: string; error?: string }> {
  return downloadFile(imageData, filename, `image/${imageType}`);
}

/**
 * Convert Blob to base64 string
 */
function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result as string;
      // Remove data:mime/type;base64, prefix
      const base64 = result.split(',')[1];
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

/**
 * Browser download using anchor element
 */
function browserDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Get user-friendly message for download result
 */
export function getDownloadMessage(
  result: { success: boolean; path?: string; error?: string },
  filename: string
): { title: string; message: string; type: 'success' | 'error' } {
  if (result.success) {
    if (Capacitor.isNativePlatform()) {
      return {
        title: 'File Tersimpan',
        message: `File disimpan di Documents/${filename}`,
        type: 'success',
      };
    } else {
      return {
        title: 'File Terunduh',
        message: `${filename} berhasil diunduh`,
        type: 'success',
      };
    }
  } else {
    return {
      title: 'Download Gagal',
      message: result.error || 'Gagal mengunduh file',
      type: 'error',
    };
  }
}
