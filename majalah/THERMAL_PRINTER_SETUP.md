# Thermal Printer Setup Guide

## Overview
Aplikasi ini sekarang menggunakan library [DantSu ESCPOS-ThermalPrinter-Android](https://github.com/DantSu/ESCPOS-ThermalPrinter-Android) untuk mencetak struk ke thermal printer via Bluetooth.

## Features
- ✅ Print via Bluetooth thermal printer
- ✅ Support ESC/POS commands
- ✅ Auto-format receipt dengan logo (optional)
- ✅ QR code support
- ✅ Multiple font sizes dan styles
- ✅ Auto paper cut setelah print

## Setup

### 1. Build Android App
Setelah perubahan ini, rebuild Android app:

```bash
# Sync Capacitor
npm run build
npx cap sync android

# Build APK
cd android
./gradlew assembleDebug
```

### 2. Permissions
Permissions sudah ditambahkan di `AndroidManifest.xml`:
- `BLUETOOTH`
- `BLUETOOTH_ADMIN`
- `BLUETOOTH_CONNECT` (Android 12+)
- `BLUETOOTH_SCAN` (Android 12+)

App akan otomatis request permissions saat pertama kali print.

### 3. Pairing Bluetooth Printer
Sebelum menggunakan app:
1. Nyalakan thermal printer
2. Buka Settings > Bluetooth di Android
3. Pair dengan printer (biasanya nama: "BlueTooth Printer", "POS-58", dll)
4. Pastikan status "Connected" atau "Paired"

## Usage

### Print Receipt
```typescript
import { printToBluetoothPrinter } from '@/lib/mobilePrint';

// Print ke first paired printer
await printToBluetoothPrinter(order, settings, notify);
```

### List Available Printers
```typescript
import { listBluetoothPrinters } from '@/lib/mobilePrint';

const printers = await listBluetoothPrinters();
console.log(printers);
// [{ name: "BlueTooth Printer", address: "00:11:22:33:44:55" }]
```

### Print dengan Logo
Tambahkan attribute `data-receipt-logo` ke image element:
```html
<img src="/logo.png" data-receipt-logo alt="Logo" />
```

Logo akan otomatis di-include saat print.

## Receipt Format

Library menggunakan formatted text syntax:

### Alignment
- `[L]` - Left align
- `[C]` - Center align  
- `[R]` - Right align

### Font Size
- `<font size='normal'>` - Normal
- `<font size='wide'>` - Double width
- `<font size='tall'>` - Double height
- `<font size='big'>` - Double width & height

### Text Style
- `<b>Bold text</b>` - Bold
- `<u>Underlined</u>` - Underline

### QR Code
```
[C]<qrcode size='20'>ORDER-12345</qrcode>
```

### Barcode
```
[C]<barcode type='ean13' height='10'>1234567890123</barcode>
```

## Tested Printers
Library ini sudah tested dengan:
- HOIN HOP H58
- XPRINTER XP-P300
- MUNBYN IMP001
- Generic 58mm ESC/POS printers

## Troubleshooting

### Printer tidak terdeteksi
1. Pastikan printer sudah paired di Bluetooth settings
2. Pastikan printer dalam keadaan ON
3. Coba unpair dan pair ulang
4. Restart app

### Print gagal
1. Check battery printer
2. Check paper roll
3. Pastikan printer support ESC/POS commands
4. Coba print test page dari printer settings

### Permission denied
1. Buka Settings > Apps > [App Name] > Permissions
2. Enable Bluetooth permission
3. Restart app

### Karakter aneh / encoding error
Library menggunakan default charset. Jika ada masalah dengan karakter Indonesia:
- Pastikan text menggunakan UTF-8
- Avoid special characters yang tidak support ESC/POS

## Development

### Test di Web Browser
Plugin tidak akan jalan di web browser. Untuk testing:
```bash
# Build dan test di Android device
npm run build
npx cap sync android
npx cap open android
# Run dari Android Studio
```

### Debug
Enable logging di Android Studio:
1. Open Logcat
2. Filter: `ThermalPrinterPlugin`
3. Check error messages

## Library Info
- **Library**: DantSu/ESCPOS-ThermalPrinter-Android
- **Version**: 3.3.0
- **License**: MIT
- **Repo**: https://github.com/DantSu/ESCPOS-ThermalPrinter-Android

## Next Steps
- [ ] Add printer selection UI
- [ ] Save preferred printer address
- [ ] Add print preview
- [ ] Support USB printers
- [ ] Support TCP/IP printers
