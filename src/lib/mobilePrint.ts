import type { Order, AppSettings } from '@/types';
import html2canvas from 'html2canvas';
import ThermalPrinter from './thermalPrinterPlugin';
import { Capacitor } from '@capacitor/core';

/**
 * Print to Bluetooth thermal printer using ESC/POS library
 */
export async function printToBluetoothPrinter(
  order: Order,
  settings: AppSettings,
  notify: any
): Promise<void> {
  try {
    // Check if running on native Android
    if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') {
      throw new Error('Thermal printer hanya tersedia di Android');
    }

    // Check permissions
    const permissionStatus = await ThermalPrinter.checkPermissions();
    if (!permissionStatus.granted) {
      notify({
        type: 'info',
        title: 'Meminta Izin',
        message: 'Meminta izin Bluetooth...',
      });

      const requestResult = await ThermalPrinter.requestPermissions();
      if (!requestResult.granted) {
        throw new Error('Izin Bluetooth ditolak');
      }
    }

    notify({
      type: 'info',
      title: 'Mencetak',
      message: 'Mengirim ke printer...',
    });

    // Generate formatted text for ESC/POS printer
    const formattedText = generateESCPOSFormattedText(order, settings);

    // Get logo if available
    let logoBase64: string | undefined;
    const logoElement = document.querySelector('[data-receipt-logo]') as HTMLImageElement;
    if (logoElement && logoElement.src) {
      logoBase64 = logoElement.src;
    }

    // Print with or without logo
    if (logoBase64) {
      await ThermalPrinter.printReceiptWithLogo({
        formattedText,
        logoBase64,
      });
    } else {
      await ThermalPrinter.printReceipt({
        formattedText,
      });
    }

    notify({
      type: 'success',
      title: 'Berhasil',
      message: 'Struk berhasil dicetak',
    });
  } catch (error: any) {
    console.error('Bluetooth print error:', error);
    
    notify({
      type: 'error',
      title: 'Gagal Mencetak',
      message: error.message || 'Gagal mencetak via Bluetooth',
    });
    
    throw error;
  }
}

/**
 * List available Bluetooth printers
 */
export async function listBluetoothPrinters(): Promise<Array<{ name: string; address: string }>> {
  try {
    if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') {
      return [];
    }

    const result = await ThermalPrinter.listBluetoothDevices();
    return result.devices;
  } catch (error) {
    console.error('Error listing Bluetooth printers:', error);
    return [];
  }
}

/**
 * Generate ESC/POS formatted text for thermal printer
 * Uses the library's text formatting syntax
 */
function generateESCPOSFormattedText(order: Order, settings: AppSettings): string {
  let text = '';
  
  // Header - Store name (centered, big)
  text += '[C]<font size=\'big\'><b>' + (settings.storeName || 'TOKO') + '</b></font>\n';
  text += '[C]<font size=\'normal\'>' + (settings.storeAddress || '') + '</font>\n';
  
  if (settings.storePhone) {
    text += '[C]Tel: ' + settings.storePhone + '\n';
  }
  
  text += '[C]================================\n';
  text += '[L]\n';
  
  // Order info
  text += '[L]No Order: ' + order.id + '\n';
  text += '[L]Tanggal: ' + new Date(order.createdAt).toLocaleString('id-ID', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  }) + '\n';
  
  if (order.customerName) {
    text += '[L]Pelanggan: ' + order.customerName + '\n';
  }
  
  if (order.tableNumber) {
    text += '[L]Meja: ' + order.tableNumber + '\n';
  }
  
  text += '[L]--------------------------------\n';
  
  // Items
  order.items.forEach(item => {
    // Item name and price on same line
    const itemName = item.name.length > 20 ? item.name.substring(0, 20) : item.name;
    text += '[L]<b>' + itemName + '</b>\n';
    
    // Quantity and unit price
    text += '[L]  ' + item.quantity + ' x Rp ' + item.price.toLocaleString('id-ID') + '[R]Rp ' + item.subtotal.toLocaleString('id-ID') + '\n';
    
    // Notes if any
    if (item.notes) {
      text += '[L]  * ' + item.notes + '\n';
    }
  });
  
  text += '[L]--------------------------------\n';
  
  // Subtotal
  text += '[L]Subtotal[R]Rp ' + order.subtotal.toLocaleString('id-ID') + '\n';
  
  // Tax if applicable
  if (order.tax && order.tax > 0) {
    text += '[L]Pajak[R]Rp ' + order.tax.toLocaleString('id-ID') + '\n';
  }
  
  // Discount if applicable
  if (order.discount && order.discount > 0) {
    text += '[L]Diskon[R]Rp ' + order.discount.toLocaleString('id-ID') + '\n';
  }
  
  text += '[L]================================\n';
  
  // Total (bold, big)
  text += '[L]<font size=\'wide\'><b>TOTAL[R]Rp ' + order.total.toLocaleString('id-ID') + '</b></font>\n';
  
  text += '[L]================================\n';
  
  // Payment info
  if (order.paymentMethod) {
    text += '[L]Pembayaran: ' + order.paymentMethod + '\n';
  }
  
  if (order.paymentAmount && order.paymentAmount > order.total) {
    text += '[L]Bayar[R]Rp ' + order.paymentAmount.toLocaleString('id-ID') + '\n';
    text += '[L]Kembali[R]Rp ' + (order.paymentAmount - order.total).toLocaleString('id-ID') + '\n';
  }
  
  text += '[L]\n';
  
  // Footer
  text += '[C]<font size=\'normal\'>Terima Kasih</font>\n';
  text += '[C]Atas Kunjungan Anda\n';
  
  // QR Code if order ID available
  if (order.id) {
    text += '[C]<qrcode size=\'20\'>' + order.id + '</qrcode>\n';
  }
  
  text += '[L]\n';
  
  return text;
}

/**
 * Save receipt as PDF (mobile-friendly with Capacitor Filesystem)
 */
export async function saveReceiptAsPDF(
  order: Order,
  settings: AppSettings,
  notify: any
): Promise<void> {
  try {
    notify({
      type: 'info',
      title: 'Membuat PDF',
      message: 'Mohon tunggu...',
    });

    const receiptElement = document.getElementById('receipt-content');
    if (!receiptElement) {
      throw new Error('Receipt element not found');
    }

    // Capture receipt as image
    const canvas = await html2canvas(receiptElement, {
      scale: 2,
      backgroundColor: '#ffffff',
      logging: false,
    });

    // Convert to blob
    const blob = await new Promise<Blob>((resolve) => {
      canvas.toBlob((blob) => resolve(blob!), 'image/png');
    });

    // Check if running on native Android/iOS
    if (Capacitor.isNativePlatform()) {
      try {
        const { Filesystem, Directory } = await import('@capacitor/filesystem');
        
        // Convert blob to base64
        const reader = new FileReader();
        const base64Data = await new Promise<string>((resolve, reject) => {
          reader.onloadend = () => {
            const result = reader.result as string;
            // Remove data:image/png;base64, prefix
            const base64 = result.split(',')[1];
            resolve(base64);
          };
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });

        // Save to device
        const fileName = `struk-${order.id}-${Date.now()}.png`;
        const result = await Filesystem.writeFile({
          path: fileName,
          data: base64Data,
          directory: Directory.Documents,
        });

        notify({
          type: 'success',
          title: 'Berhasil',
          message: `Struk disimpan di Documents/${fileName}`,
        });

        console.log('File saved to:', result.uri);
      } catch (fsError) {
        console.error('Filesystem error, falling back to download:', fsError);
        // Fallback to browser download
        downloadBlob(blob, `struk-${order.id}-${Date.now()}.png`);
        
        notify({
          type: 'success',
          title: 'Berhasil',
          message: 'Struk berhasil disimpan',
        });
      }
    } else {
      // Web browser - use download link
      downloadBlob(blob, `struk-${order.id}-${Date.now()}.png`);
      
      notify({
        type: 'success',
        title: 'Berhasil',
        message: 'Struk berhasil disimpan sebagai gambar',
      });
    }
  } catch (error: any) {
    console.error('Save PDF error:', error);
    notify({
      type: 'error',
      title: 'Gagal Menyimpan',
      message: error.message || 'Gagal menyimpan struk',
    });
    throw error;
  }
}

/**
 * Helper function to download blob
 */
function downloadBlob(blob: Blob, filename: string): void {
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
 * Share receipt via native Android share
 */
export async function shareReceiptNative(
  order: Order,
  settings: AppSettings,
  notify: any
): Promise<void> {
  try {
    // Generate text receipt
    const text = generateTextReceipt(order, settings);
    
    // Check if running on Capacitor (native Android)
    if (window.Capacitor?.isNativePlatform()) {
      try {
        const { Share } = await import('@capacitor/share');
        
        await Share.share({
          title: `Struk ${order.id}`,
          text: text,
          dialogTitle: 'Bagikan Struk',
        });

        notify({
          type: 'success',
          title: 'Berhasil',
          message: 'Struk berhasil dibagikan',
        });
        return;
      } catch (importError) {
        console.warn('Capacitor Share not available, falling back to Web Share API');
        // Fall through to Web Share API
      }
    }
    
    // Web Share API (for mobile browsers)
    if (navigator.share) {
      await navigator.share({
        title: `Struk ${order.id}`,
        text: text,
      });

      notify({
        type: 'success',
        title: 'Berhasil',
        message: 'Struk berhasil dibagikan',
      });
    } else {
      throw new Error('Share API tidak tersedia');
    }
  } catch (error: any) {
    if (error.name === 'AbortError') {
      // User cancelled share
      return;
    }
    
    console.error('Share error:', error);
    notify({
      type: 'error',
      title: 'Gagal Membagikan',
      message: error.message || 'Gagal membagikan struk',
    });
    throw error;
  }
}

/**
 * Generate text receipt for sharing
 */
function generateTextReceipt(order: Order, settings: AppSettings): string {
  let text = '';
  
  text += `${settings.storeName || 'TOKO'}\n`;
  if (settings.storeAddress) text += `${settings.storeAddress}\n`;
  if (settings.storePhone) text += `Tel: ${settings.storePhone}\n`;
  text += `================================\n`;
  text += `No: ${order.id}\n`;
  text += `Tanggal: ${new Date(order.createdAt).toLocaleString('id-ID')}\n`;
  if (order.customerName) text += `Pelanggan: ${order.customerName}\n`;
  text += `--------------------------------\n`;
  
  order.items.forEach(item => {
    text += `${item.name}\n`;
    text += `  ${item.quantity} x Rp ${item.price.toLocaleString('id-ID')}\n`;
    text += `  Subtotal: Rp ${item.subtotal.toLocaleString('id-ID')}\n`;
  });
  
  text += `--------------------------------\n`;
  text += `TOTAL: Rp ${order.total.toLocaleString('id-ID')}\n`;
  if (order.paymentMethod) text += `Pembayaran: ${order.paymentMethod}\n`;
  text += `\nTerima Kasih\n`;
  text += `================================\n`;
  
  return text;
}

/**
 * Print receipt using browser print dialog (fallback)
 */
export function printReceiptHTML(order: Order): void {
  const receiptElement = document.getElementById('receipt-content');
  if (!receiptElement) {
    console.error('Receipt element not found');
    return;
  }

  const printWindow = window.open('', '_blank');
  if (printWindow) {
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Struk ${order.id}</title>
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <style>
            body { 
              margin: 0; 
              padding: 20px; 
              font-family: monospace;
              font-size: 14px;
            }
            @media print {
              body { padding: 0; }
            }
          </style>
        </head>
        <body>
          ${receiptElement.outerHTML}
        </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.onload = () => {
      setTimeout(() => {
        printWindow.print();
      }, 250);
    };
  } else {
    // Fallback: print current window
    window.print();
  }
}
