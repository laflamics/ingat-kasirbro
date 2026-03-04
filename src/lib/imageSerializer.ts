/**
 * imageSerializer - Image conversion utilities
 * 
 * - File ↔ Base64 conversion
 * - Image format handling
 * - Compression for thumbnails
 * - In-memory caching
 */

export interface SerializationOptions {
  quality?: number; // 0.1-1.0, default 0.8
  maxWidth?: number;
  maxHeight?: number;
  format?: 'jpeg' | 'png' | 'webp'; // default: auto-detect from mime
}

class ImageSerializationCache {
  private cache: Map<string, string> = new Map();
  private timestamps: Map<string, number> = new Map();
  private readonly maxCacheSize = 100; // number of items
  private readonly cacheTTL = 3600000; // 1 hour

  get(key: string): string | undefined {
    const timestamp = this.timestamps.get(key);
    if (!timestamp || Date.now() - timestamp > this.cacheTTL) {
      this.cache.delete(key);
      this.timestamps.delete(key);
      return undefined;
    }
    return this.cache.get(key);
  }

  set(key: string, value: string): void {
    // Evict oldest if full
    if (this.cache.size >= this.maxCacheSize) {
      let oldestKey: string | null = null;
      let oldestTime = Infinity;

      for (const [k, t] of this.timestamps.entries()) {
        if (t < oldestTime) {
          oldestTime = t;
          oldestKey = k;
        }
      }

      if (oldestKey) {
        this.cache.delete(oldestKey);
        this.timestamps.delete(oldestKey);
      }
    }

    this.cache.set(key, value);
    this.timestamps.set(key, Date.now());
  }

  clear(): void {
    this.cache.clear();
    this.timestamps.clear();
  }

  getStats(): { size: number; maxSize: number } {
    return { size: this.cache.size, maxSize: this.maxCacheSize };
  }
}

const serializationCache = new ImageSerializationCache();

/**
 * Convert File/Blob to Base64 string
 */
export async function fileToBase64(
  file: File | Blob,
  options?: SerializationOptions
): Promise<string> {
  try {
    // Check cache
    const cacheKey = `file-to-base64-${file.size}-${file.type}`;
    const cached = serializationCache.get(cacheKey);
    if (cached) {
      return cached;
    }

    let dataToEncode = file;

    // Resize if options provided
    if (options?.maxWidth || options?.maxHeight) {
      dataToEncode = await resizeImage(
        file,
        options.maxWidth || 0,
        options.maxHeight || 0,
        options.quality || 0.8,
        options.format
      );
    }

    // Convert to Base64
    return new Promise((resolve, reject) => {
      const reader = new FileReader();

      reader.onload = () => {
        const result = reader.result as string;
        serializationCache.set(cacheKey, result);
        resolve(result);
      };

      reader.onerror = () => {
        reject(new Error('Failed to read file'));
      };

      reader.readAsDataURL(dataToEncode);
    });
  } catch (error) {
    throw new Error(`Failed to convert file to Base64: ${error}`);
  }
}

/**
 * Convert Base64 string to Blob
 */
export function base64ToBlob(base64: string, mimeType: string = 'image/jpeg'): Blob {
  try {
    // Extract data from data URL if needed
    let data = base64;
    if (base64.startsWith('data:')) {
      const matches = base64.match(/^data:([^;]+);base64,(.+)$/);
      if (!matches) {
        throw new Error('Invalid Base64 data URL format');
      }
      mimeType = matches[1];
      data = matches[2];
    }

    // Decode Base64
    const binaryString = atob(data);
    const bytes = new Uint8Array(binaryString.length);

    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }

    return new Blob([bytes], { type: mimeType });
  } catch (error) {
    throw new Error(`Failed to convert Base64 to Blob: ${error}`);
  }
}

/**
 * Convert Base64 to File
 */
export function base64ToFile(
  base64: string,
  fileName: string = 'image.jpg',
  mimeType: string = 'image/jpeg'
): File {
  const blob = base64ToBlob(base64, mimeType);
  return new File([blob], fileName, { type: mimeType });
}

/**
 * Get MIME type from Base64 data URL
 */
export function getMimeTypeFromBase64(base64: string): string {
  const match = base64.match(/^data:([^;]+);base64,/);
  return match ? match[1] : 'image/jpeg';
}

/**
 * Compress and resize image
 */
export async function resizeImage(
  file: File | Blob,
  maxWidth: number,
  maxHeight: number,
  quality: number = 0.8,
  format?: 'jpeg' | 'png' | 'webp'
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (event) => {
      try {
        const img = new Image();

        img.onload = () => {
          // Create canvas
          const canvas = document.createElement('canvas');
          let { width, height } = img;

          // Calculate new dimensions
          if (width > maxWidth || height > maxHeight) {
            const aspectRatio = width / height;

            if (width > height) {
              width = maxWidth;
              height = Math.round(width / aspectRatio);
            } else {
              height = maxHeight;
              width = Math.round(height * aspectRatio);
            }
          }

          canvas.width = width;
          canvas.height = height;

          // Draw and compress
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            throw new Error('Failed to get canvas context');
          }

          ctx.drawImage(img, 0, 0, width, height);

          // Determine format
          const mimeType = format
            ? `image/${format}`
            : file.type || 'image/jpeg';

          // Convert to Blob
          canvas.toBlob(
            (blob) => {
              if (!blob) {
                reject(new Error('Failed to create blob from canvas'));
              } else {
                resolve(blob);
              }
            },
            mimeType,
            quality
          );
        };

        img.onerror = () => {
          reject(new Error('Failed to load image'));
        };

        img.src = event.target?.result as string;
      } catch (error) {
        reject(error);
      }
    };

    reader.onerror = () => {
      reject(new Error('Failed to read file'));
    };

    reader.readAsDataURL(file);
  });
}

/**
 * Generate thumbnail from Base64
 */
export async function generateThumbnailFromBase64(
  base64: string,
  size: number = 200,
  format?: 'jpeg' | 'png' | 'webp'
): Promise<string> {
  try {
    const cacheKey = `thumbnail-${base64.substring(0, 50)}-${size}`;
    const cached = serializationCache.get(cacheKey);
    if (cached) {
      return cached;
    }

    // Convert to Blob first
    const blob = base64ToBlob(base64);

    // Resize
    const resized = await resizeImage(blob, size, size, 0.7, format);

    // Convert back to Base64
    const result = await fileToBase64(resized);
    serializationCache.set(cacheKey, result);

    return result;
  } catch (error) {
    throw new Error(`Failed to generate thumbnail: ${error}`);
  }
}

/**
 * Generate thumbnail from File
 */
export async function generateThumbnailFromFile(
  file: File | Blob,
  size: number = 200,
  format?: 'jpeg' | 'png' | 'webp'
): Promise<string> {
  try {
    const cacheKey = `thumbnail-file-${file.size}-${file.type}-${size}`;
    const cached = serializationCache.get(cacheKey);
    if (cached) {
      return cached;
    }

    // Resize
    const resized = await resizeImage(file, size, size, 0.7, format);

    // Convert to Base64
    const result = await fileToBase64(resized);
    serializationCache.set(cacheKey, result);

    return result;
  } catch (error) {
    throw new Error(`Failed to generate thumbnail: ${error}`);
  }
}

/**
 * Generate local image file path
 */
export function generateLocalImagePath(
  branchId: string,
  productId: string,
  ext: string
): string {
  // Path format: /data/images/{branchId}/{productId}.{ext}
  const cleanExt = ext.replace(/^\./g, '').toLowerCase();
  return `/data/images/${branchId}/${productId}.${cleanExt}`;
}

/**
 * Validate image file
 */
export function validateImageFile(
  file: File | Blob,
  options: {
    maxSize?: number; // bytes
    allowedFormats?: string[]; // e.g., ['jpg', 'png', 'webp']
  } = {}
): { valid: boolean; error?: string } {
  const maxSize = options.maxSize || 50 * 1024 * 1024; // 50MB default
  const allowedFormats = options.allowedFormats || ['jpg', 'jpeg', 'png', 'webp'];

  // Check size
  if (file.size > maxSize) {
    return {
      valid: false,
      error: `File size (${formatBytes(file.size)}) exceeds limit (${formatBytes(maxSize)})`,
    };
  }

  // Check MIME type
  if (!file.type.startsWith('image/')) {
    return {
      valid: false,
      error: `Invalid file type: ${file.type}`,
    };
  }

  // Check format
  const fileName = (file as File).name || '';
  const ext = fileName.split('.').pop()?.toLowerCase() || '';
  if (ext && !allowedFormats.includes(ext)) {
    return {
      valid: false,
      error: `Format .${ext} not allowed. Supported: ${allowedFormats.join(', ')}`,
    };
  }

  return { valid: true };
}

/**
 * Format bytes to human-readable string
 */
export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 Bytes';

  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));

  return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
}

/**
 * Get serialization cache statistics
 */
export function getSerializationCacheStats(): { size: number; maxSize: number } {
  return serializationCache.getStats();
}

/**
 * Clear serialization cache
 */
export function clearSerializationCache(): void {
  serializationCache.clear();
}
