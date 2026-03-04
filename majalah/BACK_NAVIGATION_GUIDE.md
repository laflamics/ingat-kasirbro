# Back Navigation System

## Overview
Sistem navigasi back button yang membuat POS sebagai halaman utama (home base) aplikasi.

## Fitur

### 1. POS sebagai Home Base
- Semua halaman akan kembali ke POS saat tombol back ditekan
- POS menjadi pusat navigasi aplikasi

### 2. Konfirmasi Keluar dari POS
- Saat di halaman POS dan user menekan tombol back:
  - **Android/iOS**: Muncul dialog konfirmasi "Yakin ingin keluar dari aplikasi?"
    - Jika "OK": Aplikasi akan tertutup
    - Jika "Cancel": Tetap di halaman POS
  - **Web Browser**: Muncul dialog konfirmasi
    - Jika "OK": Kembali ke halaman login
    - Jika "Cancel": Tetap di halaman POS

### 3. Auto-redirect ke POS
Dari halaman manapun (Products, Orders, Settings, dll), tombol back akan langsung kembali ke POS:
- Products → Back → POS
- Orders → Back → POS
- Settings → Back → POS
- Seed Data → Back → POS
- Print Receipt → Back → POS
- Dan seterusnya...

## Implementasi Teknis

### File yang Dimodifikasi
1. **src/hooks/useBackNavigation.ts** (NEW)
   - Custom hook untuk handle back button
   - Support native (Android/iOS) dan web browser
   - Dynamic import @capacitor/app untuk native platform

2. **src/components/Layout.tsx**
   - Import dan gunakan `useBackNavigation()` hook
   - Hook aktif di semua halaman yang menggunakan Layout

### Cara Kerja

#### Native Platform (Android/iOS)
```typescript
// Listen to native back button event
CapacitorApp.addListener('backButton', () => {
  if (location.pathname === '/pos') {
    // Show confirmation dialog
    const confirmExit = window.confirm('Yakin ingin keluar dari aplikasi?');
    if (confirmExit) {
      CapacitorApp.exitApp(); // Close app
    }
  } else {
    navigate('/pos', { replace: true }); // Go to POS
  }
});
```

#### Web Browser
```typescript
// Listen to popstate event (browser back button)
window.addEventListener('popstate', (e) => {
  e.preventDefault();
  
  if (location.pathname === '/pos') {
    // Show confirmation dialog
    const confirmExit = window.confirm('Yakin ingin keluar dari aplikasi?');
    if (confirmExit) {
      navigate('/login', { replace: true }); // Go to login
    } else {
      window.history.pushState(null, '', location.pathname); // Stay
    }
  } else {
    navigate('/pos', { replace: true }); // Go to POS
  }
});
```

## Dependencies
- `@capacitor/app@^6.0.0` - For native back button handling
- `react-router-dom` - For navigation

## Testing

### Test di Web Browser
1. Buka aplikasi di browser
2. Navigate ke halaman Products
3. Tekan tombol back browser → Harus kembali ke POS
4. Di halaman POS, tekan back → Muncul konfirmasi keluar

### Test di Android
1. Build APK: `npm run build:android`
2. Install di device Android
3. Navigate ke halaman manapun
4. Tekan tombol back Android → Harus kembali ke POS
5. Di halaman POS, tekan back → Muncul dialog konfirmasi
6. Pilih OK → Aplikasi tertutup

### Test di iOS
1. Build iOS: `npm run build:ios`
2. Open di Xcode: `npm run build:ios:xcode`
3. Run di simulator/device
4. Test sama seperti Android

## User Experience Flow

```
Login → POS (Home Base)
         ↓
    [Navigate to any page]
         ↓
    Products/Orders/Settings/etc
         ↓
    [Press Back Button]
         ↓
    POS (Always return here)
         ↓
    [Press Back Button at POS]
         ↓
    Confirmation Dialog
         ↓
    OK → Exit App (Native) / Login (Web)
    Cancel → Stay at POS
```

## Benefits
1. **Konsisten**: User selalu tahu kemana back button akan membawa mereka
2. **Efisien**: POS sebagai hub utama, mudah diakses dari mana saja
3. **Aman**: Konfirmasi sebelum keluar mencegah exit tidak sengaja
4. **User-friendly**: Navigasi yang intuitif dan predictable

## Notes
- Hook otomatis aktif di semua halaman yang menggunakan `<Layout>` component
- Tidak perlu modifikasi di setiap halaman individual
- Support multi-platform (Web, Android, iOS, Desktop)
