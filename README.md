# Catatan Harianku - Multi User POS System

**Catatan Harianku** adalah sistem Point of Sale (POS) modern yang dirancang untuk bisnis kuliner dan retail. Aplikasi ini mendukung multi-platform (Desktop, Web, Android) dengan fitur lengkap untuk manajemen penjualan, inventory, dan analitik.

## 🚀 Fitur Utama

### 1. **Point of Sale (POS)**
- Interface intuitif untuk transaksi penjualan cepat
- Search & filter produk dengan kategori
- Keranjang belanja dengan floating button (mobile)
- Sticky search bar untuk kemudahan akses
- Support multiple payment methods
- Print receipt (Bluetooth thermal printer, PDF, atau HTML)
- Dine-in, takeaway, dan delivery mode
- Tax calculation otomatis
- Discount per item atau total

### 2. **Manajemen Produk**
- CRUD produk lengkap (Create, Read, Update, Delete)
- Kategori produk dengan color coding
- Upload gambar produk
- Barcode/SKU management
- Stock tracking real-time
- Bulk operations (import/export)
- Quick category creation dari POS

### 3. **Inventory Management**
- Stock movement tracking (in, out, adjustment)
- Opening stock per periode
- Stock alerts untuk low inventory
- Inventory reports per periode
- Stock history per produk

### 4. **Manajemen Meja (Tables)**
- Daftar meja dengan status (available, occupied, reserved)
- Assign order ke meja
- Merge/split bills
- Table turnover tracking

### 5. **Order Management**
- Daftar semua pesanan
- Filter by status, date, payment method
- Order details dengan item breakdown
- Refund/void orders dengan PIN
- Order history per customer

### 6. **Customer Management**
- Database pelanggan
- Customer loyalty tracking
- Purchase history
- Contact information

### 7. **Reports & Analytics**
- Sales reports (daily, weekly, monthly, yearly)
- Revenue analytics dengan charts
- Top selling products
- Payment method breakdown
- Closing reports per shift
- Export reports ke PDF/Excel

### 8. **Owner Dashboard**
- Multi-branch analytics
- Real-time revenue monitoring
- Branch comparison
- Performance metrics
- Remote monitoring dari cloud

### 9. **User Management**
- Multi-user dengan role-based access
- Roles: Owner, Admin, Manager, Cashier
- Permission management per module
- Activity logs per user
- User performance tracking

### 10. **Activity Logs**
- Comprehensive audit trail
- Track semua aktivitas user
- Filter by category, user, date range
- Export logs untuk compliance

### 11. **Database Manager**
- View semua data dalam satu tempat
- Bulk delete operations
- Select all & individual selection
- Data export/import
- Snapshot management

### 12. **Settings**
- Store information (nama, alamat, kontak)
- Tax configuration
- Receipt customization (header, footer, logo)
- Printer settings (thermal/regular)
- Auto-sync configuration
- Security settings (void PIN)
- Theme customization

### 13. **Branch Management**
- Multi-branch support
- Branch setup & configuration
- QR code untuk branch identification
- Branch-specific inventory
- Cross-branch reporting

### 14. **Cloud Sync (Redis)**
- Real-time sync antar devices
- Offline-first architecture
- Automatic conflict resolution
- Batch sync untuk efisiensi
- Manual sync trigger

### 15. **License Management**
- Trial license (6 hari)
- License activation
- License expiry countdown
- Grace period handling
- Multi-device licensing

### 16. **Seed Data**
- Sample data untuk testing
- Coffee shop template
- Quick start untuk demo
- Clear all data function

## 🛠️ Teknologi

- **Frontend**: React + TypeScript + Vite
- **State Management**: Zustand
- **UI**: Framer Motion, Lucide Icons
- **Storage**: 
  - Local: localStorage
  - Desktop: electron-store
  - Cloud: Redis (Upstash)
- **Mobile**: Capacitor
- **Desktop**: Electron
- **Print**: 
  - Web Bluetooth API (mobile)
  - HTML2Canvas + jsPDF
  - Native print dialog

## 📱 Platform Support

### Desktop (Electron)
- Windows
- macOS
- Linux

### Mobile
- Android (via Capacitor)
- iOS (via Capacitor)

### Web
- Modern browsers (Chrome, Firefox, Safari, Edge)

## 🔐 User Roles & Permissions

### Owner
- Full access ke semua fitur
- Multi-branch analytics
- License management
- User management
- Remote monitoring

### Admin
- Semua fitur kecuali license management
- User management
- Settings configuration
- Reports & analytics

### Manager
- POS operations
- Inventory management
- Reports viewing
- Customer management

### Cashier
- POS operations
- Basic inventory viewing
- Customer management
- Limited reports

## 📊 Storage Options

### 1. Local Storage
- Untuk single device
- Data tersimpan di browser/app
- Tidak perlu internet
- Cocok untuk usaha kecil

### 2. Electron Storage
- Untuk desktop app
- Data tersimpan di file system
- Offline-first
- Backup otomatis

### 3. Redis Cloud
- Multi-device sync
- Real-time updates
- Cloud backup
- Cocok untuk multi-branch

## 🚦 Getting Started

### Prerequisites
```bash
Node.js >= 18
npm atau yarn
```

### Installation
```bash
# Clone repository
git clone <repository-url>

# Install dependencies
npm install

# Development mode
npm run dev

# Build for production
npm run build

# Build for specific platform
npm run build:win      # Windows
npm run build:mac      # macOS
npm run build:linux    # Linux
npm run build:android  # Android
```

## 📖 User Guide

Aplikasi menyediakan User Guide lengkap yang bisa diakses dari menu Settings > User Guide. Guide mencakup:
- Cara menggunakan setiap module
- Tips & tricks
- Troubleshooting
- Best practices

## 🔄 Data Sync

### Auto Sync
- Sync otomatis setiap 6 jam (configurable)
- Sync saat login/logout
- Sync saat ada perubahan penting

### Manual Sync
- Trigger dari Settings
- Sync on-demand
- Force sync untuk troubleshooting

## 🖨️ Printing

### Thermal Printer (Mobile)
- Bluetooth thermal printer support
- ESC/POS command
- Auto-detect printer

### Regular Printer (Desktop)
- System print dialog
- PDF generation
- Custom receipt template

### Save as Image
- HTML2Canvas untuk screenshot
- Share via native share API
- Save to gallery

## 🔒 Security

- Password hashing
- Session management
- Void PIN untuk sensitive operations
- Activity logging
- Role-based access control
- Data encryption (Redis)

## 📝 License

Trial: 6 hari gratis
Full License: Contact untuk pricing

## 🤝 Support

Untuk bantuan dan support:
- Email: support@catatanharianku.com
- Documentation: Lihat User Guide di aplikasi
- Issues: Report via GitHub Issues

## 🎯 Roadmap

- [ ] iOS app
- [ ] Multi-currency support
- [ ] Advanced analytics dengan AI
- [ ] Customer loyalty program
- [ ] Online ordering integration
- [ ] Payment gateway integration
- [ ] WhatsApp notification
- [ ] Email receipts

## 📄 Changelog

### Version 1.0.0
- Initial release
- Core POS functionality
- Multi-platform support
- Cloud sync
- License system
- Comprehensive reporting

---

**Catatan Harianku** - Solusi POS Modern untuk Bisnis Anda
