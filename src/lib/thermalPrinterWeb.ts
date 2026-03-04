import type { ThermalPrinterPlugin, BluetoothDevice, PrintOptions, PrintWithLogoOptions } from './thermalPrinterPlugin';

export class ThermalPrinterWeb implements ThermalPrinterPlugin {
  async checkPermissions(): Promise<{ granted: boolean }> {
    console.log('ThermalPrinter web: checkPermissions not implemented');
    return { granted: false };
  }

  async requestPermissions(): Promise<{ granted: boolean }> {
    console.log('ThermalPrinter web: requestPermissions not implemented');
    return { granted: false };
  }

  async listBluetoothDevices(): Promise<{ devices: BluetoothDevice[] }> {
    console.log('ThermalPrinter web: listBluetoothDevices not implemented');
    return { devices: [] };
  }

  async printReceipt(options: PrintOptions): Promise<{ success: boolean; message: string }> {
    console.log('ThermalPrinter web: printReceipt not implemented', options);
    return { success: false, message: 'Not available on web' };
  }

  async printReceiptWithLogo(options: PrintWithLogoOptions): Promise<{ success: boolean; message: string }> {
    console.log('ThermalPrinter web: printReceiptWithLogo not implemented', options);
    return { success: false, message: 'Not available on web' };
  }
}
