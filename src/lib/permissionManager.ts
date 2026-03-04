import { Capacitor } from '@capacitor/core';

// Lazy load Capacitor plugins to avoid import errors in browser
let Camera: any = null;
let Filesystem: any = null;
let Directory: any = null;

// Initialize plugins asynchronously
async function initializePlugins() {
  if (Capacitor.isNativePlatform()) {
    try {
      if (!Camera) {
        const cameraModule = await import('@capacitor/camera');
        Camera = cameraModule.Camera;
      }
      if (!Filesystem) {
        const filesystemModule = await import('@capacitor/filesystem');
        Filesystem = filesystemModule.Filesystem;
        Directory = filesystemModule.Directory;
      }
    } catch (error) {
      console.warn('[PERMISSION] Capacitor plugins not available:', error);
    }
  }
}

// Initialize on module load
initializePlugins().catch(err => console.warn('[PERMISSION] Failed to initialize plugins:', err));

/**
 * Request camera permission untuk QR scanning
 */
export async function requestCameraPermission(): Promise<boolean> {
  try {
    if (!Capacitor.isNativePlatform()) {
      console.log('[PERMISSION] Not native platform, camera permission not needed');
      return true;
    }

    if (!Camera) {
      console.warn('[PERMISSION] Camera plugin not available');
      return true;
    }

    console.log('[PERMISSION] Requesting camera permission...');
    const permission = await Camera.requestPermissions();
    
    if (permission.camera === 'granted' || permission.camera === 'prompt') {
      console.log('[PERMISSION] ✅ Camera permission granted');
      return true;
    } else {
      console.warn('[PERMISSION] ❌ Camera permission denied');
      return false;
    }
  } catch (error) {
    console.error('[PERMISSION] ❌ Failed to request camera permission:', error);
    return false;
  }
}

/**
 * Request file storage permission untuk save PDF/Excel
 */
export async function requestStoragePermission(): Promise<boolean> {
  try {
    if (!Capacitor.isNativePlatform()) {
      console.log('[PERMISSION] Not native platform, storage permission not needed');
      return true;
    }

    // Ensure plugins are initialized
    if (!Filesystem) {
      console.log('[PERMISSION] Initializing Filesystem plugin...');
      const filesystemModule = await import('@capacitor/filesystem');
      Filesystem = filesystemModule.Filesystem;
    }

    console.log('[PERMISSION] Requesting storage permission...');
    
    // For Android 11+, we need MANAGE_EXTERNAL_STORAGE
    // For Android 6-10, we need READ/WRITE_EXTERNAL_STORAGE
    const permission = await Filesystem.requestPermissions();
    
    if (permission.publicStorage === 'granted' || permission.publicStorage === 'prompt') {
      console.log('[PERMISSION] ✅ Storage permission granted');
      return true;
    } else {
      console.warn('[PERMISSION] ❌ Storage permission denied');
      return false;
    }
  } catch (error) {
    console.error('[PERMISSION] ❌ Failed to request storage permission:', error);
    return false;
  }
}

/**
 * Request all required permissions
 */
export async function requestAllPermissions(): Promise<{
  camera: boolean;
  storage: boolean;
}> {
  console.log('[PERMISSION] Requesting all permissions...');
  
  const [cameraGranted, storageGranted] = await Promise.all([
    requestCameraPermission(),
    requestStoragePermission(),
  ]);

  return {
    camera: cameraGranted,
    storage: storageGranted,
  };
}

/**
 * Check if camera permission is granted
 */
export async function checkCameraPermission(): Promise<boolean> {
  try {
    if (!Capacitor.isNativePlatform()) {
      return true;
    }

    if (!Camera) {
      return true;
    }

    const permission = await Camera.checkPermissions();
    return permission.camera === 'granted';
  } catch (error) {
    console.error('[PERMISSION] ❌ Failed to check camera permission:', error);
    return false;
  }
}

/**
 * Check if storage permission is granted
 */
export async function checkStoragePermission(): Promise<boolean> {
  try {
    if (!Capacitor.isNativePlatform()) {
      return true;
    }

    // Ensure plugins are initialized
    if (!Filesystem) {
      console.log('[PERMISSION] Initializing Filesystem plugin...');
      const filesystemModule = await import('@capacitor/filesystem');
      Filesystem = filesystemModule.Filesystem;
    }

    const permission = await Filesystem.checkPermissions();
    return permission.publicStorage === 'granted';
  } catch (error) {
    console.error('[PERMISSION] ❌ Failed to check storage permission:', error);
    return false;
  }
}

/**
 * Save file to device storage
 */
export async function saveFileToStorage(
  filename: string,
  data: string | Blob,
  directory: 'DOCUMENTS' | 'DOWNLOADS' = 'DOWNLOADS'
): Promise<string> {
  try {
    if (!Capacitor.isNativePlatform()) {
      // Browser: use download
      const blob = data instanceof Blob ? data : new Blob([data], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      console.log('[PERMISSION] ✅ File downloaded:', filename);
      return filename;
    }

    // Ensure plugins are initialized
    if (!Filesystem || !Directory) {
      console.log('[PERMISSION] Initializing Filesystem plugin...');
      const filesystemModule = await import('@capacitor/filesystem');
      Filesystem = filesystemModule.Filesystem;
      Directory = filesystemModule.Directory;
    }

    // Check permission first
    const hasPermission = await checkStoragePermission();
    if (!hasPermission) {
      console.log('[PERMISSION] Storage permission not granted, requesting...');
      const granted = await requestStoragePermission();
      if (!granted) {
        throw new Error('Storage permission denied');
      }
    }

    // Convert Blob to base64 if needed
    let base64Data: string;
    if (data instanceof Blob) {
      base64Data = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const result = reader.result as string;
          resolve(result.split(',')[1]); // Remove data:...;base64, prefix
        };
        reader.onerror = reject;
        reader.readAsDataURL(data);
      });
    } else {
      base64Data = btoa(unescape(encodeURIComponent(data)));
    }

    const dirMap: Record<string, any> = {
      DOCUMENTS: Directory.Documents,
      DOWNLOADS: Directory.Downloads,
    };

    console.log('[PERMISSION] Writing file to', directory, ':', filename);
    const result = await Filesystem.writeFile({
      path: filename,
      data: base64Data,
      directory: dirMap[directory],
      recursive: true,
    });

    console.log('[PERMISSION] ✅ File saved:', result.uri);
    return result.uri;
  } catch (error) {
    console.error('[PERMISSION] ❌ Failed to save file:', error);
    throw error;
  }
}
