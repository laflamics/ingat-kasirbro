/**
 * App Update Checker
 * Checks for new version from server and prompts user to update
 */

import { Capacitor } from '@capacitor/core';

const UPDATE_CHECK_URL = 'https://www.noxtiz.com/apk/version.json';
const APK_DOWNLOAD_URL = 'https://www.noxtiz.com/apk/noxtiz-pos.apk';

// Test mode - set to true untuk testing tanpa server
const TEST_MODE = false;

// Mock data untuk testing
const MOCK_VERSION_INFO: VersionInfo = {
  version: '1.0.1',
  versionCode: 2,
  releaseDate: '2026-01-31',
  forceUpdate: false,
  downloadUrl: 'https://noxtiz.com/apk/noxtiz-pos.apk',
  changelog: [
    '✨ Test update feature',
    '🔧 Bug fixes',
    '⚡ Performance improvements',
  ],
};

export interface VersionInfo {
  version: string;
  versionCode: number;
  releaseDate: string;
  forceUpdate: boolean;
  downloadUrl: string;
  changelog?: string[];
}

/**
 * Get current app version from package.json
 */
export const getCurrentVersion = (): string => {
  // Read from package.json via import.meta.env or fallback
  // In production build, this should be injected by build process
  return import.meta.env.VITE_APP_VERSION || '1.0.0';
};

/**
 * Check if update is available
 */
export const checkForUpdate = async (): Promise<{
  hasUpdate: boolean;
  versionInfo?: VersionInfo;
  error?: string;
}> => {
  try {
    // Only check on Android
    if (Capacitor.getPlatform() !== 'android') {
      return { hasUpdate: false };
    }

    // Test mode - return mock data
    if (TEST_MODE) {
      console.log('[AppUpdater] TEST MODE - Using mock data');
      await new Promise(resolve => setTimeout(resolve, 1000)); // Simulate network delay
      const currentVersion = getCurrentVersion();
      const hasUpdate = compareVersions(MOCK_VERSION_INFO.version, currentVersion) > 0;
      return {
        hasUpdate,
        versionInfo: hasUpdate ? MOCK_VERSION_INFO : undefined,
      };
    }

    const response = await fetch(UPDATE_CHECK_URL, {
      cache: 'no-cache',
      headers: {
        'Accept': 'application/json',
      },
    });

    if (!response.ok) {
      if (response.status === 404) {
        throw new Error('File version.json belum ada di server. Upload dulu ke https://noxtiz.com/apk/version.json');
      } else if (response.status === 403) {
        throw new Error('Akses ditolak. Cek CORS settings di server.');
      } else {
        throw new Error(`Server error: ${response.status} ${response.statusText}`);
      }
    }

    const versionInfo: VersionInfo = await response.json();
    const currentVersion = getCurrentVersion();

    // Compare versions
    const hasUpdate = compareVersions(versionInfo.version, currentVersion) > 0;

    return {
      hasUpdate,
      versionInfo: hasUpdate ? versionInfo : undefined,
    };
  } catch (error) {
    console.error('[AppUpdater] Check failed:', error);
    
    // Better error messages
    let errorMessage = 'Unknown error';
    if (error instanceof TypeError && error.message.includes('fetch')) {
      errorMessage = 'Tidak bisa connect ke server. Pastikan:\n1. Ada koneksi internet\n2. File version.json sudah di-upload ke server\n3. Server support HTTPS dan CORS';
    } else if (error instanceof Error) {
      errorMessage = error.message;
    }
    
    return {
      hasUpdate: false,
      error: errorMessage,
    };
  }
};

/**
 * Compare version strings (semver)
 * Returns: 1 if v1 > v2, -1 if v1 < v2, 0 if equal
 */
const compareVersions = (v1: string, v2: string): number => {
  const parts1 = v1.split('.').map(Number);
  const parts2 = v2.split('.').map(Number);

  for (let i = 0; i < Math.max(parts1.length, parts2.length); i++) {
    const part1 = parts1[i] || 0;
    const part2 = parts2[i] || 0;

    if (part1 > part2) return 1;
    if (part1 < part2) return -1;
  }

  return 0;
};

/**
 * Download and install APK
 */
export const downloadAndInstallAPK = async (url: string = APK_DOWNLOAD_URL) => {
  try {
    // Open download URL in browser
    // Android will handle the APK installation
    window.open(url, '_system');
  } catch (error) {
    console.error('[AppUpdater] Download failed:', error);
    throw error;
  }
};

/**
 * Get last update check timestamp
 */
export const getLastUpdateCheck = (): number => {
  const timestamp = localStorage.getItem('lastUpdateCheck');
  return timestamp ? parseInt(timestamp) : 0;
};

/**
 * Set last update check timestamp
 */
export const setLastUpdateCheck = () => {
  localStorage.setItem('lastUpdateCheck', Date.now().toString());
};

/**
 * Check if should check for update (once per day)
 */
export const shouldCheckForUpdate = (): boolean => {
  const lastCheck = getLastUpdateCheck();
  const oneDayMs = 24 * 60 * 60 * 1000;
  return Date.now() - lastCheck > oneDayMs;
};
