import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Download, X, AlertCircle } from 'lucide-react';
import {
  checkForUpdate,
  downloadAndInstallAPK,
  shouldCheckForUpdate,
  setLastUpdateCheck,
  type VersionInfo,
} from '@/lib/appUpdater';

export default function UpdateChecker() {
  const [updateInfo, setUpdateInfo] = useState<VersionInfo | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);

  useEffect(() => {
    // Check for update on mount
    const checkUpdate = async () => {
      if (!shouldCheckForUpdate()) {
        return;
      }

      const result = await checkForUpdate();
      setLastUpdateCheck();

      if (result.hasUpdate && result.versionInfo) {
        setUpdateInfo(result.versionInfo);
        setShowModal(true);
      }
    };

    checkUpdate();
  }, []);

  const handleDownload = async () => {
    if (!updateInfo) return;

    setIsDownloading(true);
    try {
      await downloadAndInstallAPK(updateInfo.downloadUrl);
    } catch (error) {
      console.error('Download failed:', error);
      alert('Gagal mengunduh update. Silakan coba lagi.');
    } finally {
      setIsDownloading(false);
    }
  };

  const handleClose = () => {
    if (updateInfo?.forceUpdate) {
      // Force update - cannot close
      return;
    }
    setShowModal(false);
  };

  return (
    <AnimatePresence>
      {showModal && updateInfo && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0, 0, 0, 0.8)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 10000,
            padding: '20px',
          }}
          onClick={handleClose}
        >
          <motion.div
            initial={{ scale: 0.9, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.9, y: 20 }}
            className="card"
            style={{
              maxWidth: '500px',
              width: '100%',
              position: 'relative',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Close button (only if not force update) */}
            {!updateInfo.forceUpdate && (
              <button
                onClick={handleClose}
                style={{
                  position: 'absolute',
                  top: '16px',
                  right: '16px',
                  background: 'transparent',
                  border: 'none',
                  cursor: 'pointer',
                  color: '#a0a0b0',
                  padding: '4px',
                }}
              >
                <X size={20} />
              </button>
            )}

            {/* Header */}
            <div style={{ textAlign: 'center', marginBottom: '24px' }}>
              <div
                style={{
                  width: '64px',
                  height: '64px',
                  borderRadius: '50%',
                  background: updateInfo.forceUpdate
                    ? 'linear-gradient(135deg, #ff6b6b, #ff8e53)'
                    : 'linear-gradient(135deg, #00ff88, #00d4ff)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 16px',
                }}
              >
                {updateInfo.forceUpdate ? (
                  <AlertCircle size={32} color="#fff" />
                ) : (
                  <Download size={32} color="#fff" />
                )}
              </div>
              <h2
                style={{
                  fontSize: '24px',
                  fontWeight: 700,
                  marginBottom: '8px',
                }}
              >
                {updateInfo.forceUpdate ? 'Update Wajib!' : 'Update Tersedia'}
              </h2>
              <p style={{ color: '#a0a0b0', fontSize: '14px' }}>
                Versi {updateInfo.version} • {updateInfo.releaseDate}
              </p>
            </div>

            {/* Changelog */}
            {updateInfo.changelog && updateInfo.changelog.length > 0 && (
              <div
                style={{
                  background: 'rgba(0, 255, 136, 0.1)',
                  border: '1px solid rgba(0, 255, 136, 0.2)',
                  borderRadius: '8px',
                  padding: '16px',
                  marginBottom: '24px',
                }}
              >
                <h3
                  style={{
                    fontSize: '14px',
                    fontWeight: 600,
                    marginBottom: '12px',
                    color: '#00ff88',
                  }}
                >
                  Yang Baru:
                </h3>
                <ul
                  style={{
                    listStyle: 'none',
                    padding: 0,
                    margin: 0,
                  }}
                >
                  {updateInfo.changelog.map((item, index) => (
                    <li
                      key={index}
                      style={{
                        fontSize: '13px',
                        color: '#e0e0e0',
                        marginBottom: '8px',
                        paddingLeft: '20px',
                        position: 'relative',
                      }}
                    >
                      <span
                        style={{
                          position: 'absolute',
                          left: 0,
                          color: '#00ff88',
                        }}
                      >
                        •
                      </span>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Force update warning */}
            {updateInfo.forceUpdate && (
              <div
                style={{
                  background: 'rgba(255, 107, 107, 0.1)',
                  border: '1px solid rgba(255, 107, 107, 0.3)',
                  borderRadius: '8px',
                  padding: '12px',
                  marginBottom: '24px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                }}
              >
                <AlertCircle size={20} color="#ff6b6b" />
                <p style={{ fontSize: '13px', color: '#ff6b6b', margin: 0 }}>
                  Update ini wajib diinstall untuk melanjutkan menggunakan aplikasi.
                </p>
              </div>
            )}

            {/* Actions */}
            <div
              style={{
                display: 'flex',
                gap: '12px',
              }}
            >
              {!updateInfo.forceUpdate && (
                <button
                  className="btn btn-secondary"
                  onClick={handleClose}
                  style={{ flex: 1 }}
                >
                  Nanti Saja
                </button>
              )}
              <button
                className="btn btn-primary"
                onClick={handleDownload}
                disabled={isDownloading}
                style={{
                  flex: 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                }}
              >
                <Download size={18} />
                {isDownloading ? 'Mengunduh...' : 'Update Sekarang'}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
