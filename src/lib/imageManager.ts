/**
 * ImageManager - Smart Image Handling
 * 
 * Strategy: Hybrid Local + Base64
 * - Small images (<500KB): Base64 in Redis (syncs automatically)
 * - Large images (>500KB): Local file + URL reference
 * - Automatic size detection & routing
 * - Transparent to components
 * 
 * Redis Keys:
 * - image:products:{branchId}:{productId}:meta - Image metadata
 * - image:products:{branchId}:{productId}:data - Base64 data (if small)
 */

import type { SyncEvent } from '@/types';
import { getSyncManager } from './syncManager';

export interface ImageMetadata {
  id: string;
  productId: string;
  branchId: string;
  fileName: string;
  mimeType: string;
  size: number; // bytes
  uploadedAt: string;
  uploadedBy: string;
  storageType: 'base64' | 'local'; // where it's stored
  url?: string; // for local images: http://localhost:5001/images/...
  thumbnail?: string; // small Base64 thumbnail
  isDefault?: boolean;
}

export interface ImageManagerConfig {
  maxLocalFileSize: number; // bytes, default: 524288 (500KB)
  baseImageUrl: string; // default: http://localhost:5001/images
  localImagePath: string; // default: /data/images
  enableThumbnails: boolean; // default: true
  thumbnailSize: number; // default: 200px
  supportedFormats: string[]; // default: ['jpg', 'png', 'jpeg', 'webp']
  enableAutoCleanup: boolean; // default: true
  cleanupInterval: number; // default: 86400000 (24 hours)
}

export class ImageManager {
  private config: ImageManagerConfig;
  private cache: Map<string, ImageMetadata> = new Map();
  private cleanupTimer: NodeJS.Timeout | null = null;
  private pendingUploads: Map<string, Promise<ImageMetadata>> = new Map();

  constructor(config: Partial<ImageManagerConfig> = {}) {
    this.config = {
      maxLocalFileSize: config.maxLocalFileSize ?? 524288, // 500KB
      baseImageUrl: config.baseImageUrl ?? 'http://localhost:5001/images',
      localImagePath: config.localImagePath ?? '/data/images',
      enableThumbnails: config.enableThumbnails ?? true,
      thumbnailSize: config.thumbnailSize ?? 200,
      supportedFormats: config.supportedFormats ?? ['jpg', 'png', 'jpeg', 'webp'],
      enableAutoCleanup: config.enableAutoCleanup ?? true,
      cleanupInterval: config.cleanupInterval ?? 86400000, // 24 hours
    };

    if (this.config.enableAutoCleanup) {
      this.startAutoCleanup();
    }
  }

  /**
   * Upload product image with automatic routing
   * @param file - File or Blob
   * @param branchId - Branch ID
   * @param productId - Product ID
   * @param userId - User uploading the image
   * @returns Image metadata
   */
  async uploadProductImage(
    file: File | Blob,
    branchId: string,
    productId: string,
    userId: string
  ): Promise<ImageMetadata> {
    const pendingKey = `${branchId}:${productId}`;
    
    try {
      // Check for duplicates in pending
      if (this.pendingUploads.has(pendingKey)) {
        return this.pendingUploads.get(pendingKey)!;
      }

      // Create promise for deduplication
      const uploadPromise = this.performUpload(file, branchId, productId, userId);
      this.pendingUploads.set(pendingKey, uploadPromise);

      const metadata = await uploadPromise;
      
      // Emit sync event
      await this.emitImageChangeEvent(
        'create',
        branchId,
        productId,
        userId,
        metadata
      );

      // Cache it
      this.cache.set(this.getCacheKey(branchId, productId), metadata);

      return metadata;
    } catch (error) {
      console.error('[ImageManager] uploadProductImage error:', error);
      throw error;
    } finally {
      this.pendingUploads.delete(pendingKey);
    }
  }

  /**
   * Get image URL or Base64 data
   * @param productId - Product ID
   * @param branchId - Branch ID
   * @returns URL (for local) or Base64 string (for embedded)
   */
  async getImageUrl(productId: string, branchId: string): Promise<string | null> {
    try {
      // Check cache first
      const cacheKey = this.getCacheKey(branchId, productId);
      let metadata = this.cache.get(cacheKey);

      if (!metadata) {
        // TODO: Load from Redis
        // metadata = await redis.get(`image:products:${branchId}:${productId}:meta`);
        return null;
      }

      if (metadata.storageType === 'local' && metadata.url) {
        return metadata.url;
      }

      if (metadata.storageType === 'base64') {
        // TODO: Load Base64 from Redis
        // const base64Data = await redis.get(`image:products:${branchId}:${productId}:data`);
        // return base64Data;
        return null;
      }

      return null;
    } catch (error) {
      console.error('[ImageManager] getImageUrl error:', error);
      return null;
    }
  }

  /**
   * Get image metadata
   */
  async getImageMetadata(productId: string, branchId: string): Promise<ImageMetadata | null> {
    const cacheKey = this.getCacheKey(branchId, productId);
    return this.cache.get(cacheKey) || null;
  }

  /**
   * Delete image
   */
  async deleteImage(productId: string, branchId: string, userId: string): Promise<void> {
    try {
      const cacheKey = this.getCacheKey(branchId, productId);
      const metadata = this.cache.get(cacheKey);

      if (!metadata) {
        return;
      }

      // TODO: Delete from storage
      // if (metadata.storageType === 'local') {
      //   await fs.unlink(metadata.url);
      // } else if (metadata.storageType === 'base64') {
      //   await redis.del(`image:products:${branchId}:${productId}:data`);
      // }

      // Remove from cache
      this.cache.delete(cacheKey);

      // Emit sync event
      await this.emitImageChangeEvent('delete', branchId, productId, userId, null);
    } catch (error) {
      console.error('[ImageManager] deleteImage error:', error);
      throw error;
    }
  }

  /**
   * Update image (same as delete + upload)
   */
  async updateImage(
    file: File | Blob,
    branchId: string,
    productId: string,
    userId: string
  ): Promise<ImageMetadata> {
    // Delete old image
    await this.deleteImage(productId, branchId, userId);

    // Upload new one
    return this.uploadProductImage(file, branchId, productId, userId);
  }

  /**
   * Get storage statistics
   */
  getStats(): {
    cachedImages: number;
    totalCacheSize: number;
    base64Images: number;
    localImages: number;
  } {
    let totalSize = 0;
    let base64Count = 0;
    let localCount = 0;

    for (const metadata of this.cache.values()) {
      totalSize += metadata.size;
      if (metadata.storageType === 'base64') {
        base64Count++;
      } else {
        localCount++;
      }
    }

    return {
      cachedImages: this.cache.size,
      totalCacheSize: totalSize,
      base64Images: base64Count,
      localImages: localCount,
    };
  }

  /**
   * Clear cache (but not stored images)
   */
  clearCache(): void {
    this.cache.clear();
  }

  /**
   * Destroy and cleanup
   */
  destroy(): void {
    this.stopAutoCleanup();
    this.cache.clear();
    this.pendingUploads.clear();
  }

  // ============ PRIVATE METHODS ============

  private async performUpload(
    file: File | Blob,
    branchId: string,
    productId: string,
    userId: string
  ): Promise<ImageMetadata> {
    // Get file info
    const fileName = (file as File).name || `image-${Date.now()}`;
    const mimeType = file.type || 'image/jpeg';
    const fileSize = file.size;

    // Validate
    this.validateImage(fileName, mimeType, fileSize);

    // Create metadata
    const metadata: ImageMetadata = {
      id: `img-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      productId,
      branchId,
      fileName,
      mimeType,
      size: fileSize,
      uploadedAt: new Date().toISOString(),
      uploadedBy: userId,
      storageType: fileSize > this.config.maxLocalFileSize ? 'local' : 'base64',
    };

    // Generate URL for local storage
    if (metadata.storageType === 'local') {
      const ext = this.getFileExtension(fileName);
      metadata.url = `${this.config.baseImageUrl}/${branchId}/${productId}.${ext}`;
    }

    // TODO: Store based on type
    // if (metadata.storageType === 'base64') {
    //   const base64 = await fileToBase64(file);
    //   await redis.set(`image:products:${branchId}:${productId}:data`, base64);
    //   if (this.config.enableThumbnails) {
    //     metadata.thumbnail = await generateThumbnail(base64, 200);
    //   }
    // } else {
    //   await saveToLocalFile(file, `${branchId}/${productId}`);
    //   if (this.config.enableThumbnails) {
    //     metadata.thumbnail = await generateThumbnail(file, 200);
    //   }
    // }

    // Store metadata
    // await redis.set(
    //   `image:products:${branchId}:${productId}:meta`,
    //   JSON.stringify(metadata)
    // );

    return metadata;
  }

  private validateImage(fileName: string, mimeType: string, fileSize: number): void {
    // Check size
    const maxSize = 50 * 1024 * 1024; // 50MB max
    if (fileSize > maxSize) {
      throw new Error(`Image too large: ${fileSize} bytes (max ${maxSize})`);
    }

    // Check mime type
    if (!mimeType.startsWith('image/')) {
      throw new Error(`Invalid file type: ${mimeType}`);
    }

    // Check extension
    const ext = this.getFileExtension(fileName);
    if (!this.config.supportedFormats.includes(ext.toLowerCase())) {
      throw new Error(
        `Unsupported format: ${ext} (supported: ${this.config.supportedFormats.join(', ')})`
      );
    }
  }

  private getFileExtension(fileName: string): string {
    return fileName.split('.').pop() || 'jpg';
  }

  private getCacheKey(branchId: string, productId: string): string {
    return `${branchId}:${productId}`;
  }

  private async emitImageChangeEvent(
    type: 'create' | 'update' | 'delete',
    branchId: string,
    productId: string,
    userId: string,
    metadata: ImageMetadata | null
  ): Promise<void> {
    const syncEvent: SyncEvent = {
      id: `sync-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      type,
      entity: 'product', // Image is part of product
      branchId,
      entityId: productId,
      timestamp: Date.now(),
      userId,
      data: metadata || { productId, deleted: true },
    };

    const syncManager = getSyncManager();
    await syncManager.emitChange(syncEvent);
  }

  private startAutoCleanup(): void {
    this.cleanupTimer = setInterval(() => {
      this.cleanup();
    }, this.config.cleanupInterval);

    if (this.cleanupTimer.unref) {
      this.cleanupTimer.unref();
    }
  }

  private stopAutoCleanup(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = null;
    }
  }

  private cleanup(): void {
    // TODO: Implement cleanup logic
    // - Remove images older than 30 days (configurable)
    // - Free up disk space if needed
    // - Log cleanup operations
    console.debug('[ImageManager] Cleanup cycle completed');
  }
}

/**
 * Global ImageManager instance
 */
let globalImageManager: ImageManager | null = null;

export function initializeImageManager(config?: Partial<ImageManagerConfig>): ImageManager {
  if (!globalImageManager) {
    globalImageManager = new ImageManager(config);
  }
  return globalImageManager;
}

export function getImageManager(): ImageManager {
  if (!globalImageManager) {
    globalImageManager = new ImageManager();
  }
  return globalImageManager;
}

export function destroyImageManager(): void {
  if (globalImageManager) {
    globalImageManager.destroy();
    globalImageManager = null;
  }
}
