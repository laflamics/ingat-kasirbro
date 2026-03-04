import { ElectronStorage } from './electron';
import { RedisStorage } from './redis';
import type { IStorage } from './base';
import type { AppSettings } from '@/types';

let storageInstance: IStorage | null = null;

export async function initializeStorage(settings?: AppSettings): Promise<IStorage> {
  if (storageInstance) return storageInstance;

  const isElectron = typeof window !== 'undefined' && window.electronAPI?.storage;
  const shouldUseRedis = settings?.storageType === 'redis' && settings.redisUrl && settings.redisToken;

  console.log('[STORAGE] Initializing storage:', { 
    storageType: settings?.storageType, 
    isElectron, 
    shouldUseRedis 
  });

  if (shouldUseRedis) {
    console.log('[STORAGE] Using Redis storage');
    try {
      storageInstance = new RedisStorage(settings!.redisUrl!, settings!.redisToken!);
      await storageInstance.initialize();
      console.log('[STORAGE] ✅ Redis storage initialized successfully');
      return storageInstance;
    } catch (err) {
      console.error('[STORAGE] ❌ Redis initialization failed:', err);
      // CRITICAL: Do NOT fallback to local storage when Redis is configured
      throw new Error('Redis connection failed. Please check your Redis URL and token.');
    }
  } else if (isElectron) {
    console.log('[STORAGE] Using Electron storage');
    storageInstance = new ElectronStorage();
  } else {
    console.log('[STORAGE] Using LocalStorage (web)');
    const { LocalStorage } = await import('./local');
    storageInstance = new LocalStorage();
  }

  await storageInstance.initialize();
  return storageInstance;
}

export function getStorage(): IStorage {
  if (!storageInstance) {
    throw new Error('Storage not initialized. Call initializeStorage first.');
  }
  return storageInstance;
}

export function resetStorage(): void {
  storageInstance = null;
}

