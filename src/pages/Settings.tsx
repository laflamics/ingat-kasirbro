import { useState, useEffect } from 'react';
import { useStore } from '@/store/useStore';
import { motion } from 'framer-motion';
import { Save, Server, Database, DollarSign, Building, Lock, Receipt, Image, X, Download, RefreshCw, CheckCircle, AlertCircle, Shield } from 'lucide-react';
import { useNotification } from '@/components/NotificationProvider';
import { ensureProcessPolyfill } from '@/polyfills/process';
import { formatLicenseInfo } from '@/lib/licenseUtils';
import LicenseCountdownBadge from '@/components/LicenseCountdownBadge';
import { Capacitor } from '@capacitor/core';
import { checkForUpdate, downloadAndInstallAPK, getCurrentVersion } from '@/lib/appUpdater';

export default function Settings() {
  const {
    settings,
    loadSettings,
    updateSettings,
    switchStorage,
    storageType,
    syncNow,
    isSyncing,
    lastSyncReport,
    syncError,
    licenseStatus,
    licenseType,
    licenseExpiresAt,
    licenseMessage,
    isLicenseRequesting,
    activateLicenseCode,
    refreshLicenseStatus,
  } = useStore();
  const { notify } = useNotification();
  const [formData, setFormData] = useState({
    companyName: '',
    currency: 'IDR',
    taxRate: 0.1,
    taxDisplayMode: 'include_hide' as 'exclude' | 'include' | 'include_hide',
    storageType: 'local' as 'local' | 'redis',
    redisUrl: '',
    redisToken: '',
    voidPin: '',
    receiptLogo: '',
    receiptHeader: '',
    receiptFooter: '',
    autoSyncIntervalHours: 6,
    printerEnabled: false,
    printerType: 'thermal' as 'thermal' | 'inkjet' | 'web',
    printReceiptOnCheckout: true,
  });
  const [isSaving, setIsSaving] = useState(false);
  const [licenseCodeInput, setLicenseCodeInput] = useState('');
  const [availablePrinters, setAvailablePrinters] = useState<any[]>([]);
  const [isScanning, setIsScanning] = useState(false);
  
  // Update state
  const [updateStatus, setUpdateStatus] = useState<'idle' | 'checking' | 'available' | 'not-available' | 'downloading' | 'downloaded' | 'error'>('idle');
  const [updateInfo, setUpdateInfo] = useState<any>(null);
  const [updateError, setUpdateError] = useState<string>('');
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [appVersion, setAppVersion] = useState<string>('');
  
  // Android update state
  const [androidUpdateChecking, setAndroidUpdateChecking] = useState(false);
  const [androidUpdateInfo, setAndroidUpdateInfo] = useState<any>(null);
  const [androidUpdateError, setAndroidUpdateError] = useState<string>('');
  
  const formatSyncTime = (value?: string) =>
    value ? new Date(value).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) : 'Belum pernah sinkron';
  const autoSyncOptions = [1, 3, 6, 12, 24];
  const canSyncToServer = settings.storageType === 'local' && !!settings.redisUrl && !!settings.redisToken;
  const lastSyncText = formatSyncTime(settings.lastSyncedAt);
  const licenseInfoText = formatLicenseInfo(licenseType, licenseExpiresAt);

  useEffect(() => {
    // Get app version
    if (window.electronAPI?.getVersion) {
      window.electronAPI.getVersion().then((version: string) => {
        setAppVersion(version);
      });
    }

    // Setup update event listeners
    if (window.electronAPI?.update) {
      const cleanupChecking = window.electronAPI.update.onChecking(() => {
        setUpdateStatus('checking');
        setUpdateError('');
      });

      const cleanupAvailable = window.electronAPI.update.onAvailable((info: any) => {
        setUpdateStatus('available');
        setUpdateInfo(info);
        // Show notification
        if ('Notification' in window && Notification.permission === 'granted') {
          new Notification('Update Tersedia!', {
            body: `Versi ${info.version} tersedia. Klik untuk download.`,
            icon: '/noxtiz.png',
          });
        }
      });

      const cleanupNotAvailable = window.electronAPI.update.onNotAvailable(() => {
        setUpdateStatus('not-available');
        setUpdateInfo(null);
      });

      const cleanupError = window.electronAPI.update.onError((error: any) => {
        setUpdateStatus('error');
        setUpdateError(error.message || 'Terjadi kesalahan saat mengecek update');
      });

      const cleanupProgress = window.electronAPI.update.onDownloadProgress((progress: any) => {
        setUpdateStatus('downloading');
        setDownloadProgress(Math.round(progress.percent || 0));
      });

      const cleanupDownloaded = window.electronAPI.update.onDownloaded((info: any) => {
        setUpdateStatus('downloaded');
        setUpdateInfo(info);
        // Show notification
        if ('Notification' in window && Notification.permission === 'granted') {
          new Notification('Update Siap Diinstall!', {
            body: `Versi ${info.version} sudah didownload. Klik untuk restart dan install.`,
            icon: '/noxtiz.png',
          });
        }
      });

      // Request notification permission
      if ('Notification' in window && Notification.permission === 'default') {
        Notification.requestPermission();
      }

      return () => {
        cleanupChecking();
        cleanupAvailable();
        cleanupNotAvailable();
        cleanupError();
        cleanupProgress();
        cleanupDownloaded();
      };
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  useEffect(() => {
    if (settings) {
      setFormData({
        companyName: settings.companyName || '',
        currency: settings.currency || 'IDR',
        taxRate: settings.taxRate || 0.1,
        taxDisplayMode: settings.taxDisplayMode || 'include_hide',
        storageType: settings.storageType || 'local',
        redisUrl: settings.redisUrl || '',
        redisToken: settings.redisToken || '',
        voidPin: settings.voidPin || '',
        receiptLogo: settings.receiptLogo || '',
        receiptHeader: settings.receiptHeader || '',
        receiptFooter: settings.receiptFooter || '',
        autoSyncIntervalHours: settings.autoSyncIntervalHours ?? 6,
        printerEnabled: settings.printerEnabled ?? false,
        printerType: settings.printerType ?? 'thermal',
        printReceiptOnCheckout: settings.printReceiptOnCheckout ?? true,
      });
    }
  }, [settings]);

  // Scan for available Bluetooth printers
  const scanBluetoothPrinters = async () => {
    setIsScanning(true);
    try {
      const bluetoothNav = navigator as any;
      if (!bluetoothNav.bluetooth) {
        notify({
          type: 'error',
          title: 'Bluetooth tidak tersedia',
          message: 'Browser Anda tidak mendukung Web Bluetooth API',
        });
        return;
      }

      const device = await bluetoothNav.bluetooth.requestDevice({
        filters: [
          { namePrefix: 'printer' },
          { namePrefix: 'pt' },
          { namePrefix: 'star' },
        ],
        optionalServices: ['generic_access'],
      });

      if (device) {
        const newPrinter = {
          name: device.name || 'Unknown Printer',
          address: device.id,
          uuid: device.id,
        };
        setAvailablePrinters([...availablePrinters, newPrinter]);
        notify({
          type: 'success',
          title: 'Printer Ditemukan',
          message: `Printer "${newPrinter.name}" berhasil ditambahkan.`,
        });
      }
    } catch (error) {
      if ((error as Error).name !== 'NotAllowedError') {
        notify({
          type: 'error',
          title: 'Scan Printer Gagal',
          message: 'Error scanning printer: ' + (error as Error).message,
        });
      }
    } finally {
      setIsScanning(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);

    try {
      // If storage type changed, switch storage first
      if (formData.storageType !== storageType) {
        if (formData.storageType === 'redis' && formData.redisUrl && formData.redisToken) {
        ensureProcessPolyfill();
          // Validate URL format
          if (!formData.redisUrl.startsWith('http://') && !formData.redisUrl.startsWith('https://')) {
            notify({
              type: 'warning',
              title: 'Redis URL kurang pas',
              message: 'Redis URL wajib diawali http:// atau https://',
            });
            setIsSaving(false);
            return;
          }
          
          // Test connection before switching
          try {
            const { Redis } = await import('@upstash/redis');
            const testRedis = new Redis({
              url: formData.redisUrl.trim(),
              token: formData.redisToken.trim(),
            });
            // Test connection by trying to get a key
            await testRedis.get('__connection_test__');
            console.log('✅ Redis connection test successful');
          } catch (testError) {
            console.error('❌ Redis connection test failed:', testError);
            notify({
              type: 'error',
              title: 'Tes Redis gagal',
              message: `Pastikan URL & token valid ya.\nDetail: ${
                testError instanceof Error ? testError.message : 'Unknown error'
              }\n\nContoh:\nURL: https://just-feline-6702.upstash.io\nToken: ARouAAImc...`,
            });
            setIsSaving(false);
            return;
          }
          
          await switchStorage('redis', formData.redisUrl.trim(), formData.redisToken.trim());
        } else {
          await switchStorage('local');
        }
      }

      await updateSettings({
        companyName: formData.companyName,
        currency: formData.currency,
        taxRate: formData.taxRate,
        taxDisplayMode: formData.taxDisplayMode,
        storageType: formData.storageType,
        redisUrl: formData.redisUrl,
        redisToken: formData.redisToken,
        voidPin: formData.voidPin,
        receiptLogo: formData.receiptLogo,
        receiptHeader: formData.receiptHeader,
        receiptFooter: formData.receiptFooter,
        autoSyncIntervalHours: formData.autoSyncIntervalHours,
        printerEnabled: formData.printerEnabled,
        printerType: formData.printerType,
        bluetoothPrinters: availablePrinters,
        printReceiptOnCheckout: formData.printReceiptOnCheckout,
      });

      notify({
        type: 'success',
        title: 'Settings tersimpan',
        message: 'Semua konfigurasi terbaru sudah ke-save.',
      });
    } catch (error) {
      console.error('Failed to save settings:', error);
      notify({
        type: 'error',
        title: 'Simpan settings gagal',
        message: 'Coba ulangi sebentar lagi ya.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleLicenseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!licenseCodeInput.trim()) return;
    try {
      await activateLicenseCode(licenseCodeInput.trim());
      notify({
        type: 'success',
        title: 'Lisensi aktif',
        message: 'Kode lisensi berhasil diterapkan.',
      });
      setLicenseCodeInput('');
    } catch (error) {
      notify({
        type: 'error',
        title: 'Aktivasi gagal',
        message: error instanceof Error ? error.message : String(error),
      });
    }
  };

  const handleManualSync = async () => {
    try {
      await syncNow();
      notify({
        type: 'success',
        title: 'Sinkronisasi berhasil',
        message: 'Data lokal berhasil dikirim ke server online.',
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Sinkronisasi gagal, coba lagi.';
      notify({
        type: 'error',
        title: 'Sinkronisasi gagal',
        message,
      });
    }
  };

  // Android update check handler
  const handleAndroidUpdateCheck = async () => {
    setAndroidUpdateChecking(true);
    setAndroidUpdateError('');
    setAndroidUpdateInfo(null);
    
    try {
      const result = await checkForUpdate();
      
      if (result.error) {
        setAndroidUpdateError(result.error);
      } else if (result.hasUpdate && result.versionInfo) {
        setAndroidUpdateInfo(result.versionInfo);
        notify({
          type: 'success',
          title: 'Update Tersedia!',
          message: `Versi ${result.versionInfo.version} tersedia untuk diunduh.`,
        });
      } else {
        notify({
          type: 'success',
          title: 'Sudah Update',
          message: 'Aplikasi sudah menggunakan versi terbaru.',
        });
      }
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Gagal mengecek update';
      setAndroidUpdateError(errorMsg);
      notify({
        type: 'error',
        title: 'Cek Update Gagal',
        message: errorMsg,
      });
    } finally {
      setAndroidUpdateChecking(false);
    }
  };

  const handleAndroidUpdateDownload = async () => {
    if (!androidUpdateInfo) return;
    
    try {
      await downloadAndInstallAPK(androidUpdateInfo.downloadUrl);
      notify({
        type: 'success',
        title: 'Download Dimulai',
        message: 'APK akan diunduh. Setelah selesai, install update.',
      });
    } catch (error) {
      notify({
        type: 'error',
        title: 'Download Gagal',
        message: 'Gagal mengunduh update. Silakan coba lagi.',
      });
    }
  };

  return (
    <div style={{ maxWidth: '800px', margin: '0 auto', paddingBottom: '40px' }}>
      <div style={{ marginBottom: '32px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', flexWrap: 'wrap' }}>
        <div>
          <h1
            style={{
              fontSize: '32px',
              fontWeight: 800,
              marginBottom: '8px',
              background: 'linear-gradient(135deg, #00ff88, #00d4ff)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
            }}
          >
            Settings
          </h1>
          <p style={{ color: '#a0a0b0', fontSize: '16px' }}>Konfigurasi aplikasi</p>
        </div>
        <LicenseCountdownBadge />
      </div>

      <form onSubmit={handleSubmit}>
        {/* Company Settings */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="card"
          style={{ marginBottom: '24px' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px' }}>
            <Building size={24} color="#00ff88" />
            <h2 style={{ fontSize: '20px', fontWeight: 600 }}>Informasi Perusahaan</h2>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div>
              <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: 500 }}>
                Nama Perusahaan
              </label>
              <input
                type="text"
                className="input"
                value={formData.companyName}
                onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
                required
              />
            </div>
          </div>
        </motion.div>

        {/* Financial Settings */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="card"
          style={{ marginBottom: '24px' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px' }}>
            <DollarSign size={24} color="#00d4ff" />
            <h2 style={{ fontSize: '20px', fontWeight: 600 }}>Pengaturan Keuangan</h2>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            <div>
              <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: 500 }}>
                Mata Uang
              </label>
              <select
                className="input"
                value={formData.currency}
                onChange={(e) => setFormData({ ...formData, currency: e.target.value })}
              >
                <option value="IDR">IDR (Rupiah)</option>
                <option value="USD">USD (Dollar)</option>
                <option value="EUR">EUR (Euro)</option>
              </select>
            </div>
            <div>
              <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: 500 }}>
                Pajak (%)
              </label>
              <input
                type="number"
                className="input"
                value={formData.taxRate}
                onChange={(e) => setFormData({ ...formData, taxRate: parseFloat(e.target.value) || 0 })}
                min="0"
                max="100"
                step="0.01"
                required
              />
            </div>
          </div>
          <div style={{ marginTop: '16px' }}>
            <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: 500 }}>
              Mode Tampilan Pajak
            </label>
            <select
              className="input"
              value={formData.taxDisplayMode}
              onChange={(e) => setFormData({ ...formData, taxDisplayMode: e.target.value as 'exclude' | 'include' | 'include_hide' })}
            >
              <option value="exclude">Exclude - Pajak ditambahkan ke subtotal</option>
              <option value="include">Include - Pajak sudah termasuk, ditampilkan di struk</option>
              <option value="include_hide">Include Hide - Pajak sudah termasuk, tidak ditampilkan di struk (Default)</option>
            </select>
            <p style={{ color: '#a0a0b0', fontSize: '12px', marginTop: '4px' }}>
              {formData.taxDisplayMode === 'exclude' && 'Pajak akan ditambahkan ke subtotal. Contoh: Subtotal 100.000 + Pajak 10% = Total 110.000'}
              {formData.taxDisplayMode === 'include' && 'Subtotal sudah termasuk pajak dan pajak ditampilkan di struk. Contoh: Total 100.000 (Subtotal 90.909 + Pajak 9.091)'}
              {formData.taxDisplayMode === 'include_hide' && 'Subtotal sudah termasuk pajak tapi pajak tidak ditampilkan di struk. Di laporan tetap terlihat. Contoh: Total 100.000 (pajak sudah termasuk)'}
            </p>
          </div>
        </motion.div>

        {/* Storage Settings */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="card"
          style={{ marginBottom: '24px' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px' }}>
            <Database size={24} color="#ffe66d" />
            <h2 style={{ fontSize: '20px', fontWeight: 600 }}>Penyimpanan Data</h2>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div>
              <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: 500 }}>
                Tipe Penyimpanan
              </label>
              <select
                className="input"
                value={formData.storageType}
                onChange={(e) =>
                  setFormData({ ...formData, storageType: e.target.value as 'local' | 'redis' })
                }
              >
                <option value="local">Local Storage</option>
                <option value="redis">Server Online (Upstash Redis)</option>
              </select>
            </div>

            {formData.storageType === 'redis' && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}
              >
                <div>
                  <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: 500 }}>
                    Redis URL
                  </label>
                  <input
                    type="text"
                    className="input"
                    placeholder="https://just-feline-6702.upstash.io"
                    value={formData.redisUrl}
                    onChange={(e) => setFormData({ ...formData, redisUrl: e.target.value })}
                    required={formData.storageType === 'redis'}
                  />
                  <p style={{ fontSize: '12px', color: '#a0a0b0', marginTop: '4px' }}>
                    Contoh: https://just-feline-6702.upstash.io
                  </p>
                </div>
                <div>
                  <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: 500 }}>
                    Redis Token
                  </label>
                  <input
                    type="password"
                    className="input"
                    placeholder="ARouAAImcDI5ZTUyMDE5ODlkYmE0Y2I0YTU4OTBiNTg2OTNiMmJjZnAyNjcwMg"
                    value={formData.redisToken}
                    onChange={(e) => setFormData({ ...formData, redisToken: e.target.value })}
                    required={formData.storageType === 'redis'}
                  />
                  <p style={{ fontSize: '12px', color: '#a0a0b0', marginTop: '4px' }}>
                    Token dari Upstash Redis dashboard
                  </p>
                </div>
                {formData.storageType === 'redis' && formData.redisUrl && formData.redisToken && (
                  <div style={{ marginTop: '8px', padding: '12px', background: 'rgba(0, 212, 255, 0.1)', borderRadius: '8px', border: '1px solid rgba(0, 212, 255, 0.3)' }}>
                    <p style={{ fontSize: '12px', color: '#00d4ff', margin: 0 }}>
                      💡 Sistem akan test koneksi sebelum menyimpan. Pastikan URL dan Token benar.
                    </p>
                  </div>
                )}
              </motion.div>
            )}

            <div>
              <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: 500 }}>
                Interval Auto Sync (jam)
              </label>
              <select
                className="input"
                value={formData.autoSyncIntervalHours}
                onChange={(e) =>
                  setFormData({ ...formData, autoSyncIntervalHours: Number(e.target.value) })
                }
              >
                {autoSyncOptions.map((option) => (
                  <option key={option} value={option}>
                    {option} jam
                  </option>
                ))}
              </select>
              <p style={{ fontSize: '12px', color: '#a0a0b0', marginTop: '4px' }}>
                Auto sync jalan otomatis tiap {formData.autoSyncIntervalHours} jam saat mode lokal.
              </p>
            </div>

            <div
              style={{
                padding: '12px',
                background: 'var(--bg-tertiary)',
                borderRadius: '8px',
                fontSize: '14px',
                color: '#a0a0b0',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                <div>
                  <strong>Status saat ini:</strong> {storageType === 'local' ? 'Local Storage' : 'Server Online'}
                </div>
                <div>
                  <strong>Terakhir sinkron:</strong> {lastSyncText}
                </div>
              </div>
              {lastSyncReport && (
                <div style={{ marginTop: '8px', color: '#00ff88' }}>
                  <CheckCircle size={14} style={{ marginRight: '6px' }} />
                  Sinkron terbaru nambah {lastSyncReport.totalInserted} data baru.
                </div>
              )}
              {syncError && (
                <div style={{ marginTop: '8px', color: '#ff6b6b', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <AlertCircle size={14} />
                  <span>Error sinkron: {syncError}</span>
                </div>
              )}
              <button
                type="button"
                className="button"
                onClick={handleManualSync}
                disabled={!canSyncToServer || isSyncing}
                style={{
                  marginTop: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  opacity: !canSyncToServer || isSyncing ? 0.6 : 1,
                }}
              >
                <RefreshCw size={16} />
                {isSyncing ? 'Sinkronisasi...' : 'Sinkron Sekarang'}
              </button>
              <p style={{ fontSize: '12px', marginTop: '4px' }}>
                Tombol ini akan copy data lokal ke server online (butuh koneksi internet).
              </p>
            </div>
          </div>
        </motion.div>

        {/* License Settings */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="card"
          style={{ marginBottom: '24px' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '20px' }}>
            <Shield size={24} color="#ff6b6b" />
            <div>
              <h2 style={{ fontSize: '20px', fontWeight: 600 }}>Lisensi Aplikasi</h2>
              <p style={{ color: '#a0a0b0', fontSize: '14px' }}>
                Status: <strong>{licenseStatus.toUpperCase()}</strong> • {licenseInfoText}
              </p>
            </div>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => refreshLicenseStatus({ force: true })}
              style={{ marginLeft: 'auto', padding: '8px 12px' }}
            >
              <RefreshCw size={16} />
              Cek Status
            </button>
          </div>
          {licenseMessage && (
            <div
              style={{
                padding: '12px',
                borderRadius: '8px',
                background: 'rgba(255, 107, 107, 0.12)',
                border: '1px solid rgba(255, 107, 107, 0.4)',
                color: '#ffb347',
                marginBottom: '16px',
                whiteSpace: 'pre-line',
              }}
            >
              {licenseMessage}
            </div>
          )}
          <form onSubmit={handleLicenseSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <label style={{ fontSize: '14px', fontWeight: 500 }}>Masukkan Kode Lisensi</label>
            <input
              type="text"
              className="input"
              placeholder="Contoh: 9832874912askbdidbi96291"
              value={licenseCodeInput}
              onChange={(e) => setLicenseCodeInput(e.target.value)}
            />
            <button
              type="submit"
              className="btn btn-primary"
              disabled={isLicenseRequesting || !licenseCodeInput.trim()}
              style={{ alignSelf: 'flex-start', minWidth: '200px' }}
            >
              {isLicenseRequesting ? 'Memproses...' : 'Aktifkan Lisensi'}
            </button>
          </form>
          <div
            style={{
              marginTop: '16px',
              padding: '12px',
              borderRadius: '8px',
              background: 'var(--bg-tertiary)',
              fontSize: '13px',
              color: '#a0a0b0',
              lineHeight: 1.6,
            }}
          >
            <p style={{ marginBottom: '4px' }}>
              Hubungi <strong>081311549824 (Panji)</strong> untuk pembelian lisensi.
            </p>
            <p style={{ marginBottom: '4px' }}>
              Transfer ke <strong>BCA a/n Panji: 0821112345</strong>.
            </p>
            <p>Kirim bukti transfer via WhatsApp ke nomor tersebut.</p>
          </div>
        </motion.div>

        {/* Receipt Settings */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="card"
          style={{ marginBottom: '24px' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px' }}>
            <Receipt size={24} color="#00d4ff" />
            <h2 style={{ fontSize: '20px', fontWeight: 600 }}>Pengaturan Receipt</h2>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div>
              <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: 500 }}>
                Logo Receipt
              </label>
              <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start', flexWrap: 'wrap' }}>
                {formData.receiptLogo && (
                  <div style={{ position: 'relative', marginBottom: '12px' }}>
                    <img
                      src={formData.receiptLogo}
                      alt="Receipt Logo"
                      style={{
                        maxWidth: '150px',
                        maxHeight: '150px',
                        objectFit: 'contain',
                        border: '1px solid var(--border-color)',
                        borderRadius: '8px',
                        padding: '8px',
                        background: 'var(--bg-tertiary)',
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, receiptLogo: '' })}
                      style={{
                        position: 'absolute',
                        top: '-8px',
                        right: '-8px',
                        background: '#ff6b6b',
                        border: 'none',
                        borderRadius: '50%',
                        width: '24px',
                        height: '24px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                        color: 'white',
                      }}
                    >
                      <X size={14} />
                    </button>
                  </div>
                )}
                <div style={{ flex: 1, minWidth: '200px' }}>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        const reader = new FileReader();
                        reader.onloadend = () => {
                          setFormData({ ...formData, receiptLogo: reader.result as string });
                        };
                        reader.readAsDataURL(file);
                      }
                    }}
                    style={{ display: 'none' }}
                    id="receipt-logo-upload"
                  />
                  <label
                    htmlFor="receipt-logo-upload"
                    className="btn btn-secondary"
                    style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '8px' }}
                  >
                    <Image size={18} />
                    {formData.receiptLogo ? 'Ganti Logo' : 'Upload Logo'}
                  </label>
                  <p style={{ color: '#a0a0b0', fontSize: '12px', marginTop: '4px' }}>
                    Upload logo yang akan ditampilkan di receipt (format: PNG, JPG, GIF)
                  </p>
                </div>
              </div>
            </div>
            <div>
              <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: 500 }}>
                Header Receipt
              </label>
              <textarea
                className="input"
                placeholder="Masukkan header untuk receipt (contoh: Alamat, Telepon, dll)"
                value={formData.receiptHeader}
                onChange={(e) => setFormData({ ...formData, receiptHeader: e.target.value })}
                rows={4}
                style={{ resize: 'vertical', fontFamily: 'monospace', fontSize: '13px' }}
              />
              <p style={{ color: '#a0a0b0', fontSize: '12px', marginTop: '4px' }}>
                Header akan ditampilkan di bagian atas receipt. Setiap baris akan ditampilkan sebagai baris terpisah.
              </p>
            </div>
            <div>
              <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: 500 }}>
                Footer Receipt
              </label>
              <textarea
                className="input"
                placeholder="Masukkan footer untuk receipt (contoh: Terima kasih, Alamat website, dll)"
                value={formData.receiptFooter}
                onChange={(e) => setFormData({ ...formData, receiptFooter: e.target.value })}
                rows={4}
                style={{ resize: 'vertical', fontFamily: 'monospace', fontSize: '13px' }}
              />
              <p style={{ color: '#a0a0b0', fontSize: '12px', marginTop: '4px' }}>
                Footer akan ditampilkan di bagian bawah receipt. Setiap baris akan ditampilkan sebagai baris terpisah.
              </p>
            </div>
          </div>
        </motion.div>

        {/* Printer Settings */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35 }}
          className="card"
          style={{ marginBottom: '24px' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px' }}>
            <Receipt size={24} color="#ffa500" />
            <h2 style={{ fontSize: '20px', fontWeight: 600 }}>Pengaturan Printer</h2>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px', fontWeight: 500, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={formData.printerEnabled}
                  onChange={(e) => setFormData({ ...formData, printerEnabled: e.target.checked })}
                  style={{ width: '18px', height: '18px', cursor: 'pointer' }}
                />
                Aktifkan Printer
              </label>
            </div>

            {formData.printerEnabled && (
              <>
                <div>
                  <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: 500 }}>
                    Jenis Printer
                  </label>
                  <select
                    className="input"
                    value={formData.printerType}
                    onChange={(e) => setFormData({ ...formData, printerType: e.target.value as any })}
                  >
                    <option value="thermal">Thermal Printer (58mm)</option>
                    <option value="inkjet">Inkjet Printer</option>
                    <option value="web">Web Print</option>
                  </select>
                </div>

                <div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px', fontWeight: 500, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={formData.printReceiptOnCheckout}
                      onChange={(e) => setFormData({ ...formData, printReceiptOnCheckout: e.target.checked })}
                      style={{ width: '18px', height: '18px', cursor: 'pointer' }}
                    />
                    Print Receipt Otomatis saat Checkout
                  </label>
                </div>

                {/* Hide Bluetooth printer on desktop/Electron - only show on mobile */}
                {(navigator as any).bluetooth && (
                  <div>
                    <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: 500 }}>
                      Printers Bluetooth yang Terdeteksi
                    </label>
                    <button
                      type="button"
                      onClick={scanBluetoothPrinters}
                      disabled={isScanning}
                      className="btn btn-secondary"
                      style={{ marginBottom: '12px' }}
                    >
                      {isScanning ? 'Mencari...' : 'Scan Bluetooth Printer'}
                    </button>

                    {availablePrinters.length > 0 && (
                      <div style={{ background: 'var(--bg-secondary)', borderRadius: '8px', padding: '12px', marginBottom: '12px' }}>
                        {availablePrinters.map((printer, idx) => (
                          <div
                            key={idx}
                            style={{
                              padding: '8px',
                              marginBottom: idx < availablePrinters.length - 1 ? '8px' : 0,
                              borderBottom: idx < availablePrinters.length - 1 ? '1px solid var(--border-color)' : 'none',
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                            }}
                          >
                            <span style={{ fontSize: '14px' }}>{printer.name}</span>
                            <button
                              type="button"
                              onClick={() => {
                                setAvailablePrinters(availablePrinters.filter((_, i) => i !== idx));
                              }}
                              style={{
                                background: '#ff6b6b',
                                border: 'none',
                                color: 'white',
                                padding: '4px 8px',
                                borderRadius: '4px',
                                cursor: 'pointer',
                                fontSize: '12px',
                              }}
                            >
                              Hapus
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    <p style={{ color: '#a0a0b0', fontSize: '12px' }}>
                      {availablePrinters.length === 0
                        ? 'Belum ada printer Bluetooth yang terdeteksi. Klik "Scan Bluetooth Printer" untuk mencari.'
                        : `${availablePrinters.length} printer Bluetooth terdeteksi`}
                    </p>
                  </div>
                )}
              </>
            )}
          </div>
        </motion.div>

        {/* Security Settings */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="card"
          style={{ marginBottom: '24px' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px' }}>
            <Lock size={24} color="#ff6b6b" />
            <h2 style={{ fontSize: '20px', fontWeight: 600 }}>Keamanan</h2>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div>
              <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: 500 }}>
                PIN Void (untuk hapus keranjang/batal pesanan)
              </label>
              <input
                type="password"
                className="input"
                placeholder="Masukkan PIN void"
                value={formData.voidPin}
                onChange={(e) => setFormData({ ...formData, voidPin: e.target.value })}
                maxLength={6}
              />
              <p style={{ color: '#a0a0b0', fontSize: '12px', marginTop: '4px' }}>
                PIN ini diperlukan untuk menghapus keranjang atau membatalkan pesanan
              </p>
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
        >
          <button
            type="submit"
            className="btn btn-primary"
            disabled={isSaving}
            style={{ width: '100%', padding: '16px', fontSize: '16px', fontWeight: 700 }}
          >
            <Save size={20} />
            {isSaving ? 'Menyimpan...' : 'Simpan Settings'}
          </button>
        </motion.div>
      </form>

      {/* Update Section */}
      {window.electronAPI?.update && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="card"
          style={{ marginTop: '32px' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '20px' }}>
            <Download size={24} style={{ color: 'var(--accent-color)' }} />
            <div>
              <h2 style={{ fontSize: '20px', fontWeight: 700, marginBottom: '4px' }}>Update Aplikasi</h2>
              <p style={{ color: '#a0a0b0', fontSize: '14px' }}>
                Versi saat ini: <strong>{appVersion || '1.0.0'}</strong>
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* Status Display */}
            {updateStatus === 'checking' && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px', background: 'var(--bg-secondary)', borderRadius: '8px' }}>
                <RefreshCw size={20} className="spin" style={{ animation: 'spin 1s linear infinite' }} />
                <span>Mengecek update...</span>
              </div>
            )}

            {updateStatus === 'available' && updateInfo && (
              <div style={{ padding: '16px', background: 'linear-gradient(135deg, rgba(0, 255, 136, 0.1), rgba(0, 212, 255, 0.1))', borderRadius: '8px', border: '1px solid var(--accent-color)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
                  <CheckCircle size={20} style={{ color: 'var(--accent-color)' }} />
                  <strong>Update Tersedia!</strong>
                </div>
                <p style={{ marginBottom: '12px', color: '#a0a0b0' }}>
                  Versi <strong>{updateInfo.version}</strong> tersedia untuk diunduh.
                </p>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={async () => {
                    try {
                      setUpdateStatus('downloading');
                      await window.electronAPI?.update?.download();
                    } catch (error) {
                      setUpdateStatus('error');
                      setUpdateError('Gagal mendownload update');
                    }
                  }}
                  style={{ width: 'fit-content' }}
                >
                  <Download size={18} />
                  Download Update
                </button>
              </div>
            )}

            {updateStatus === 'not-available' && (
              <div style={{ padding: '12px', background: 'var(--bg-secondary)', borderRadius: '8px', display: 'flex', alignItems: 'center', gap: '12px' }}>
                <CheckCircle size={20} style={{ color: 'var(--accent-color)' }} />
                <span>Aplikasi sudah menggunakan versi terbaru.</span>
              </div>
            )}

            {updateStatus === 'downloading' && (
              <div style={{ padding: '16px', background: 'var(--bg-secondary)', borderRadius: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
                  <RefreshCw size={20} className="spin" style={{ animation: 'spin 1s linear infinite' }} />
                  <span>Mendownload update...</span>
                </div>
                <div style={{ width: '100%', height: '8px', background: 'var(--bg-tertiary)', borderRadius: '4px', overflow: 'hidden' }}>
                  <div
                    style={{
                      width: `${downloadProgress}%`,
                      height: '100%',
                      background: 'linear-gradient(90deg, var(--accent-color), #00d4ff)',
                      transition: 'width 0.3s ease',
                    }}
                  />
                </div>
                <p style={{ marginTop: '8px', fontSize: '12px', color: '#a0a0b0', textAlign: 'center' }}>
                  {downloadProgress}%
                </p>
              </div>
            )}

            {updateStatus === 'downloaded' && updateInfo && (
              <div style={{ padding: '16px', background: 'linear-gradient(135deg, rgba(0, 255, 136, 0.1), rgba(0, 212, 255, 0.1))', borderRadius: '8px', border: '1px solid var(--accent-color)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
                  <CheckCircle size={20} style={{ color: 'var(--accent-color)' }} />
                  <strong>Update Siap Diinstall!</strong>
                </div>
                <p style={{ marginBottom: '12px', color: '#a0a0b0' }}>
                  Versi <strong>{updateInfo.version}</strong> sudah didownload. Aplikasi akan restart untuk menginstall update.
                </p>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    window.electronAPI?.update?.install();
                  }}
                  style={{ width: 'fit-content' }}
                >
                  <Download size={18} />
                  Install & Restart
                </button>
              </div>
            )}

            {updateStatus === 'error' && (
              <div style={{ padding: '12px', background: 'rgba(255, 107, 107, 0.1)', borderRadius: '8px', border: '1px solid #ff6b6b' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
                  <AlertCircle size={20} style={{ color: '#ff6b6b' }} />
                  <strong style={{ color: '#ff6b6b' }}>Error</strong>
                </div>
                <p style={{ color: '#a0a0b0', fontSize: '14px' }}>{updateError || 'Terjadi kesalahan saat mengecek update'}</p>
              </div>
            )}

            {/* Manual Check Button */}
            <button
              type="button"
              className="btn btn-secondary"
              onClick={async () => {
                try {
                  setUpdateStatus('checking');
                  setUpdateError('');
                  setUpdateInfo(null);
                  await window.electronAPI?.update?.check();
                } catch (error) {
                  setUpdateStatus('error');
                  setUpdateError('Gagal mengecek update');
                }
              }}
              disabled={updateStatus === 'checking' || updateStatus === 'downloading'}
              style={{ width: '100%', justifyContent: 'center' }}
            >
              <RefreshCw size={18} />
              {updateStatus === 'checking' ? 'Mengecek...' : 'Cek Update Sekarang'}
            </button>
          </div>
        </motion.div>
      )}

      {/* Android Update Section */}
      {Capacitor.getPlatform() === 'android' && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="card"
          style={{ marginTop: '32px' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '20px' }}>
            <Download size={24} style={{ color: 'var(--accent-color)' }} />
            <div>
              <h2 style={{ fontSize: '20px', fontWeight: 700, marginBottom: '4px' }}>Update Aplikasi</h2>
              <p style={{ color: '#a0a0b0', fontSize: '14px' }}>
                Versi saat ini: <strong>{getCurrentVersion()}</strong>
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* Checking Status */}
            {androidUpdateChecking && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px', background: 'var(--bg-secondary)', borderRadius: '8px' }}>
                <RefreshCw size={20} className="spin" style={{ animation: 'spin 1s linear infinite' }} />
                <span>Mengecek update...</span>
              </div>
            )}

            {/* Update Available */}
            {!androidUpdateChecking && androidUpdateInfo && (
              <div style={{ padding: '16px', background: 'linear-gradient(135deg, rgba(0, 255, 136, 0.1), rgba(0, 212, 255, 0.1))', borderRadius: '8px', border: '1px solid var(--accent-color)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
                  <CheckCircle size={20} style={{ color: 'var(--accent-color)' }} />
                  <strong>Update Tersedia!</strong>
                </div>
                <p style={{ marginBottom: '8px', color: '#e0e0e0' }}>
                  Versi <strong>{androidUpdateInfo.version}</strong> • {androidUpdateInfo.releaseDate}
                </p>
                
                {/* Changelog */}
                {androidUpdateInfo.changelog && androidUpdateInfo.changelog.length > 0 && (
                  <div style={{ marginBottom: '12px', padding: '12px', background: 'rgba(0, 0, 0, 0.3)', borderRadius: '6px' }}>
                    <p style={{ fontSize: '13px', fontWeight: 600, marginBottom: '8px', color: 'var(--accent-color)' }}>
                      Yang Baru:
                    </p>
                    <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                      {androidUpdateInfo.changelog.map((item: string, index: number) => (
                        <li key={index} style={{ fontSize: '12px', color: '#a0a0b0', marginBottom: '4px', paddingLeft: '16px', position: 'relative' }}>
                          <span style={{ position: 'absolute', left: 0, color: 'var(--accent-color)' }}>•</span>
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Force Update Warning */}
                {androidUpdateInfo.forceUpdate && (
                  <div style={{ padding: '12px', background: 'rgba(255, 107, 107, 0.1)', border: '1px solid rgba(255, 107, 107, 0.3)', borderRadius: '6px', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <AlertCircle size={18} color="#ff6b6b" />
                    <p style={{ fontSize: '12px', color: '#ff6b6b', margin: 0 }}>
                      Update wajib diinstall untuk melanjutkan.
                    </p>
                  </div>
                )}

                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleAndroidUpdateDownload}
                  style={{ width: '100%', justifyContent: 'center' }}
                >
                  <Download size={18} />
                  Download Update
                </button>
              </div>
            )}

            {/* Error */}
            {!androidUpdateChecking && androidUpdateError && (
              <div style={{ padding: '16px', background: 'rgba(255, 107, 107, 0.1)', borderRadius: '8px', border: '1px solid #ff6b6b' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
                  <AlertCircle size={20} style={{ color: '#ff6b6b' }} />
                  <strong style={{ color: '#ff6b6b' }}>Gagal Cek Update</strong>
                </div>
                <p style={{ color: '#e0e0e0', fontSize: '13px', whiteSpace: 'pre-line', marginBottom: '12px' }}>
                  {androidUpdateError}
                </p>
                <div style={{ padding: '12px', background: 'rgba(0, 0, 0, 0.3)', borderRadius: '6px', fontSize: '12px', color: '#a0a0b0' }}>
                  <p style={{ marginBottom: '8px', fontWeight: 600 }}>Solusi:</p>
                  <ul style={{ margin: 0, paddingLeft: '20px' }}>
                    <li>Pastikan ada koneksi internet</li>
                    <li>File version.json harus di-upload ke server</li>
                    <li>Server harus support HTTPS dan CORS</li>
                    <li>Coba lagi beberapa saat</li>
                  </ul>
                </div>
              </div>
            )}

            {/* Manual Check Button */}
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleAndroidUpdateCheck}
              disabled={androidUpdateChecking}
              style={{ width: '100%', justifyContent: 'center' }}
            >
              <RefreshCw size={18} />
              {androidUpdateChecking ? 'Mengecek...' : 'Cek Update Sekarang'}
            </button>
          </div>
        </motion.div>
      )}
    </div>
  );
}

