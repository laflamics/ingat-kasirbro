import { Capacitor } from '@capacitor/core';

/**
 * Check if running on Android
 */
export function isAndroid(): boolean {
  return Capacitor.getPlatform() === 'android';
}

/**
 * Check if running on iOS
 */
export function isIOS(): boolean {
  return Capacitor.getPlatform() === 'ios';
}

/**
 * Check if running on web
 */
export function isWeb(): boolean {
  return Capacitor.getPlatform() === 'web';
}

/**
 * Check if running on native platform (Android or iOS)
 */
export function isNative(): boolean {
  return Capacitor.isNativePlatform();
}

/**
 * Check if browser print is available and reliable
 * Returns false on Android because window.print() doesn't work well
 */
export function isPrintAvailable(): boolean {
  // Print not available on Android
  if (isAndroid()) {
    return false;
  }
  
  // Check if print function exists
  return typeof window.print === 'function';
}

/**
 * Check if device supports thermal printer
 * Currently only Android with Bluetooth
 */
export function isThermalPrinterSupported(): boolean {
  return isAndroid();
}
