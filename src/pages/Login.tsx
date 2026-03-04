import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '@/store/useStore';
import { motion } from 'framer-motion';
import { LogIn, Settings, QrCode, X } from 'lucide-react';
import { ensureProcessPolyfill } from '@/polyfills/process';
import { Html5QrcodeScanner } from 'html5-qrcode';
import { decodeStaffQRCode, validateDecodedQRData } from '@/lib/qrCodeDecoder';
import { requestCameraPermission } from '@/lib/permissionManager';

export default function Login() {
  const navigate = useNavigate();
  const { login, loadUsers, setCurrentUser } = useStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [loginTab, setLoginTab] = useState<'email' | 'qr'>('email');
  const [qrScanning, setQrScanning] = useState(false);
  const [qrError, setQrError] = useState('');
  const qrScannerRef = useRef<Html5QrcodeScanner | null>(null);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  // Initialize QR scanner when tab changes
  useEffect(() => {
    if (loginTab === 'qr' && !qrScanning) {
      initializeQRScanner();
    } else if (loginTab === 'email' && qrScanning) {
      stopQRScanner();
    }
  }, [loginTab]);

  const initializeQRScanner = () => {
    try {
      console.log('[LOGIN_QR] Initializing QR scanner...');
      setQrError('');
      setQrScanning(true);

      // Request camera permission first
      requestCameraPermission().then((granted) => {
        if (!granted) {
          setQrError('Izin kamera ditolak. Silakan aktifkan izin kamera di pengaturan.');
          setQrScanning(false);
          return;
        }

        const scanner = new Html5QrcodeScanner(
          'qr-reader',
          {
            fps: 15,
            qrbox: { width: 300, height: 300 },
            aspectRatio: 1,
            disableFlip: false,
          } as any,
          false
        );

        scanner.render(
          (decodedText: string) => {
            console.log('[LOGIN_QR] QR code scanned, length:', decodedText.length);
            console.log('[LOGIN_QR] QR preview:', decodedText.substring(0, 50) + '...');
            handleQRCodeScanned(decodedText);
          },
          (error: any) => {
            // Only log actual errors, not scanning attempts
            const errorStr = error?.toString() || '';
            if (
              !errorStr.includes('NotFoundException') &&
              !errorStr.includes('No MultiFormat') &&
              !errorStr.includes('Could not find')
            ) {
              console.warn('[LOGIN_QR] Scanner error:', error);
            }
          }
        );

        qrScannerRef.current = scanner;
      });
    } catch (error) {
      console.error('[LOGIN_QR] ❌ Failed to initialize scanner:', error);
      setQrError('Gagal membuka kamera. Pastikan browser memiliki akses ke kamera.');
      setQrScanning(false);
    }
  };

  const stopQRScanner = () => {
    try {
      if (qrScannerRef.current) {
        console.log('[LOGIN_QR] Stopping QR scanner...');
        qrScannerRef.current.clear();
        qrScannerRef.current = null;
        setQrScanning(false);
      }
    } catch (error) {
      console.error('[LOGIN_QR] ❌ Failed to stop scanner:', error);
    }
  };

  const handleQRCodeScanned = async (qrData: string) => {
    try {
      console.log('[LOGIN_QR] Processing QR code...');
      setQrError('');
      setIsLoading(true);

      // Stop scanner to prevent multiple scans
      stopQRScanner();

      // Decode QR data
      const decodedData = decodeStaffQRCode(qrData);

      // Validate decoded data
      if (!validateDecodedQRData(decodedData)) {
        throw new Error('Data QR code tidak valid.');
      }

      console.log('[LOGIN_QR] ✅ QR decoded successfully');
      console.log('[LOGIN_QR] User:', decodedData.username, 'Branch:', decodedData.branchId);

      // Perform login with QR data
      await performQRLogin(decodedData);
    } catch (err) {
      console.error('[LOGIN_QR] ❌ QR login error:', err);
      const errorMessage = err instanceof Error ? err.message : 'Gagal login via QR code.';
      setQrError(errorMessage);
      setIsLoading(false);

      // Restart scanner for retry
      setTimeout(() => {
        if (loginTab === 'qr') {
          initializeQRScanner();
        }
      }, 2000);
    }
  };

  const performQRLogin = async (qrData: any) => {
    try {
      console.log('[LOGIN_QR] Performing QR login for user:', qrData.username);

      // Create temporary user object for login
      const tempUser: any = {
        id: qrData.userId,
        username: qrData.username,
        email: qrData.username + '@staff.local', // Temporary email
        role: qrData.role,
        branchId: qrData.branchId,
        ownerRedisUrl: qrData.redisUrl,
        ownerRedisToken: qrData.redisToken,
        createdAt: new Date().toISOString(),
        isActive: true,
      };

      // Set current user directly (QR code already contains auth data)
      setCurrentUser(tempUser);

      console.log('[LOGIN_QR] ✅ QR login successful');

      // Auto-select branch and redirect to POS
      const { setCurrentBranch } = useStore.getState();
      setCurrentBranch(qrData.branchId);

      navigate('/pos', { state: { branchId: qrData.branchId } });
    } catch (err) {
      console.error('[LOGIN_QR] ❌ QR login failed:', err);
      throw err;
    }
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopQRScanner();
    };
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      ensureProcessPolyfill();
      console.log('[LOGIN] Starting login process...');
      
      // For owner: authenticate via Upstash Redis (email only, no password needed)
      // For staff: authenticate via local storage (email + password)
      let user = null;
      
      // Try owner auth first (Upstash Redis)
      try {
        console.log('[LOGIN] Attempting owner authentication via Upstash Redis...');
        const { authenticateWithRedis } = await import('@/lib/redisAuth');
        user = await authenticateWithRedis(email);
        
        if (user) {
          console.log('[LOGIN] ✅ Owner authentication successful:', user.email);
        }
      } catch (ownerAuthErr) {
        console.log('[LOGIN] Owner auth failed, trying staff auth...');
      }
      
      // If owner auth failed, try staff auth (local storage)
      if (!user) {
        console.log('[LOGIN] Attempting staff authentication via local storage...');
        user = await login(email, password);
        
        if (user) {
          console.log('[LOGIN] ✅ Staff authentication successful:', user.email);
        }
      }
      
      if (!user) {
        throw new Error('Email atau password salah. Silakan coba lagi.');
      }
      
      // Check license status BEFORE allowing login
      if (user.licenseStatus === 'expired') {
        console.log('[LOGIN] ❌ License expired');
        throw new Error('Lisensi sudah habis. Hubungi owner untuk perpanjangan.');
      }
      
      if (user.licenseStatus === 'revoked') {
        console.log('[LOGIN] ❌ License revoked');
        throw new Error('Lisensi telah dibatalkan. Hubungi owner untuk informasi lebih lanjut.');
      }
      
      console.log('[LOGIN] ✅ License check passed:', user.licenseStatus);
      
      // Set current user (persisted in store)
      setCurrentUser(user);
      
      // Initialize batch sync if user has owner analytics credentials
      const { initializeBatchSync, scheduleBatchSync } = useStore.getState();
      if (user.ownerRedisUrl && user.ownerRedisToken) {
        try {
          await initializeBatchSync(user.ownerRedisUrl, user.ownerRedisToken, user.id);
          scheduleBatchSync(user.id);
          console.log('[LOGIN] Analytics sync: enabled');
        } catch (syncErr) {
          console.warn('[LOGIN] Batch sync initialization failed (non-blocking):', syncErr);
          // Non-blocking error - allow login to continue
        }
      }
      
      // Check branches assigned to user
      const { getUserBranches, createBranch } = useStore.getState();
      let branches = await getUserBranches(user.id);
      
      // Auto-create default branch if user has no branches
      if (!branches || branches.length === 0) {
        console.log('[LOGIN] No branches found, creating default branch...');
        console.log('[LOGIN] Current user ID:', user.id);
        try {
          const defaultBranch = await createBranch({
            name: 'Cabang Utama',
            location: 'Lokasi Utama',
            code: 'MAIN',
            ownerId: user.id,
            managers: [user.id],
          });
          console.log('[LOGIN] ✅ Default branch created:', defaultBranch.id, 'ownerId:', defaultBranch.ownerId);
          branches = [defaultBranch];
        } catch (err) {
          console.error('[LOGIN] ❌ Failed to create default branch:', err);
          // Continue anyway - user can create branch manually
          branches = [];
        }
      }
      
      // All users (including owner) start at POS
      if (branches && branches.length === 1) {
        // Single branch: auto-redirect to POS with branch selected
        const { setCurrentBranch } = useStore.getState();
        setCurrentBranch(branches[0].id);
        navigate('/pos', { state: { branchId: branches[0].id } });
      } else if (branches && branches.length > 1) {
        // Multiple branches: redirect to branch selection
        navigate('/branch-selection');
      } else {
        // No branches: redirect to POS (default behavior)
        navigate('/pos');
      }
    } catch (err) {
      console.error('[LOGIN] ❌ Login error:', err);
      const errorMessage = err instanceof Error ? err.message : 'Gagal login. Coba lagi.';
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'center',
        padding: '20px',
        paddingTop: '40px',
        paddingBottom: '40px',
        background: 'linear-gradient(135deg, #0a0a0f 0%, #151520 50%, #1f1f2e 100%)',
        position: 'relative',
        overflowY: 'auto',
        overflowX: 'hidden',
      }}
    >
      {/* Animated background elements */}
      <div
        style={{
          position: 'absolute',
          top: '-50%',
          right: '-50%',
          width: '800px',
          height: '800px',
          background: 'radial-gradient(circle, rgba(0,255,136,0.1) 0%, transparent 70%)',
          borderRadius: '50%',
          animation: 'pulse 8s ease-in-out infinite',
        }}
      />
      <div
        style={{
          position: 'absolute',
          bottom: '-50%',
          left: '-50%',
          width: '600px',
          height: '600px',
          background: 'radial-gradient(circle, rgba(0,212,255,0.1) 0%, transparent 70%)',
          borderRadius: '50%',
          animation: 'pulse 10s ease-in-out infinite',
        }}
      />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="card glass"
        style={{
          maxWidth: '450px',
          width: '100%',
          position: 'relative',
          zIndex: 1,
          marginTop: '20px',
          marginBottom: '20px',
        }}
      >
        <div style={{ textAlign: 'center', marginBottom: '24px' }}>
          <motion.div
            animate={{ scale: [1, 1.1, 1] }}
            transition={{ duration: 2, repeat: Infinity }}
            style={{
              display: 'inline-flex',
              marginBottom: '16px',
            }}
          >
            <img
              src="/Logo.gif"
              alt="Ingat Kasir"
              style={{
                width: '100px',
                height: '100px',
                objectFit: 'contain',
              }}
            />
          </motion.div>
          <h1
            style={{
              fontSize: '28px',
              fontWeight: 800,
              background: 'linear-gradient(135deg, #00ff88, #00d4ff)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              marginBottom: '6px',
            }}
          >
            Ingat Kasir
          </h1>
          <p style={{ color: '#a0a0b0', fontSize: '14px' }}>
            Masuk ke sistem POS
          </p>
        </div>

        {/* Login Tabs */}
        <div style={{ display: 'flex', gap: '8px', marginBottom: '24px', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px' }}>
          <button
            onClick={() => setLoginTab('email')}
            style={{
              flex: 1,
              padding: '10px',
              background: loginTab === 'email' ? 'rgba(0, 255, 136, 0.2)' : 'transparent',
              border: 'none',
              borderBottom: loginTab === 'email' ? '2px solid #00ff88' : 'none',
              color: loginTab === 'email' ? '#00ff88' : '#a0a0b0',
              cursor: 'pointer',
              fontSize: '14px',
              fontWeight: 600,
              transition: 'all 0.2s',
            }}
          >
            Email & Password
          </button>
          <button
            onClick={() => setLoginTab('qr')}
            style={{
              flex: 1,
              padding: '10px',
              background: loginTab === 'qr' ? 'rgba(0, 212, 255, 0.2)' : 'transparent',
              border: 'none',
              borderBottom: loginTab === 'qr' ? '2px solid #00d4ff' : 'none',
              color: loginTab === 'qr' ? '#00d4ff' : '#a0a0b0',
              cursor: 'pointer',
              fontSize: '14px',
              fontWeight: 600,
              transition: 'all 0.2s',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
            }}
          >
            <QrCode size={16} />
            Scan QR
          </button>
        </div>

        {/* Email/Password Tab */}
        {loginTab === 'email' && (
          <form onSubmit={handleLogin}>
            <div style={{ marginBottom: '16px' }}>
              <label
                style={{
                  display: 'block',
                  marginBottom: '8px',
                  fontSize: '14px',
                  fontWeight: 500,
                  color: '#a0a0b0',
                }}
              >
                Email
              </label>
              <input
                type="email"
                className="input"
                placeholder="Masukkan email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoFocus
              />
            </div>

            <div style={{ marginBottom: '16px' }}>
              <label
                style={{
                  display: 'block',
                  marginBottom: '8px',
                  fontSize: '14px',
                  fontWeight: 500,
                  color: '#a0a0b0',
                }}
              >
                Password
              </label>
              <input
                type="password"
                className="input"
                placeholder="Masukkan password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            {error && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                style={{
                  padding: '12px',
                  background: 'rgba(255, 107, 107, 0.1)',
                  border: '1px solid #ff6b6b',
                  borderRadius: '8px',
                  color: '#ff6b6b',
                  fontSize: '14px',
                  marginBottom: '20px',
                }}
              >
                {error}
              </motion.div>
            )}

            <button
              type="submit"
              className="btn btn-primary"
              disabled={isLoading || !email}
              style={{
                width: '100%',
                opacity: isLoading || !email ? 0.5 : 1,
                cursor: isLoading || !email ? 'not-allowed' : 'pointer',
              }}
            >
              <LogIn size={18} />
              {isLoading ? 'Memproses...' : 'Masuk'}
            </button>
          </form>
        )}

        {/* QR Code Tab */}
        {loginTab === 'qr' && (
          <div>
            <div
              id="qr-reader"
              style={{
                marginBottom: '16px',
                borderRadius: '8px',
                overflow: 'hidden',
                background: '#000',
                minHeight: '300px',
              }}
            />

            {qrError && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                style={{
                  padding: '12px',
                  background: 'rgba(255, 107, 107, 0.1)',
                  border: '1px solid #ff6b6b',
                  borderRadius: '8px',
                  color: '#ff6b6b',
                  fontSize: '14px',
                  marginBottom: '16px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <X size={16} />
                {qrError}
              </motion.div>
            )}

            {isLoading && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                style={{
                  padding: '12px',
                  background: 'rgba(0, 255, 136, 0.1)',
                  border: '1px solid #00ff88',
                  borderRadius: '8px',
                  color: '#00ff88',
                  fontSize: '14px',
                  textAlign: 'center',
                }}
              >
                Memproses login...
              </motion.div>
            )}

            <p style={{ color: '#606070', fontSize: '13px', textAlign: 'center', marginTop: '16px' }}>
              Arahkan kamera ke QR code yang diberikan oleh owner
            </p>
          </div>
        )}

        <div style={{ marginTop: '16px', textAlign: 'center' }}>
          <button
            className="btn btn-secondary"
            onClick={() => navigate('/signup')}
            style={{
              width: '100%',
              justifyContent: 'center',
            }}
          >
            Belum punya akun? Daftar
          </button>
        </div>

        <button
          className="btn btn-secondary"
          onClick={() => navigate('/server-selection')}
          style={{
            width: '100%',
            marginTop: '16px',
            justifyContent: 'center',
          }}
        >
          <Settings size={18} />
          Ganti Server
        </button>
      </motion.div>
    </div>
  );
}

