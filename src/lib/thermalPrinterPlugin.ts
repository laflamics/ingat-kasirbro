import { registerPlugin } from '@capacitor/core';

export interface ThermalPrinterPlugin {
  checkPermissions(): Promise<{ granted: boolean }>;
  requestPermissions(): Promise<{ granted: boolean }>;
  listBluetoothDevices(): Promise<{ devices: BluetoothDevice[] }>;
  printReceipt(options: PrintOptions): Promise<{ success: boolean; message: string }>;
  printReceiptWithLogo(options: PrintWithLogoOptions): Promise<{ success: boolean; message: string }>;
}

export interface BluetoothDevice {
  name: string;
  address: string;
}

export interface PrintOptions {
  formattedText: string;
  deviceAddress?: string;
}

export interface PrintWithLogoOptions extends PrintOptions {
  logoBase64?: string;
}

const ThermalPrinter = registerPlugin<ThermalPrinterPlugin>('ThermalPrinter', {
  web: () => import('./thermalPrinterWeb').then(m => new m.ThermalPrinterWeb()),
});

export default ThermalPrinter;
