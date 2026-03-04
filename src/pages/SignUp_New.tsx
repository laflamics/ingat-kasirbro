import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '@/store/useStore';
import { motion, AnimatePresence } from 'framer-motion';
import { UserPlus, ArrowLeft, Eye, EyeOff, CheckCircle, AlertCircle, Gift } from 'lucide-react';
import { useNotification } from '@/components/NotificationProvider';

export default function SignUp() {
  const navigate = useNavigate();
  const { createUser } = useStore();
  const { notify } = useNotification();
  
  const [currentStep, setCurrentStep] = useState<'account' | 'business' | 'consent'>('account');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const [formData, setFormData] = useState({
    // Account
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
    role: 'owner',

    // Business Info
    fullName: '',
    businessName: '',
    businessType: 'cafe', // cafe, restaurant, bakery, etc
    phone: '',
    address: '',
    city: '',

    // Affiliate Code (optional)
    affiliateCode: '',

    // Analytics Setup (optional)
    enableAnalytics: false,
    ownerRedisUrl: '',
    ownerRedisToken: '',

    // Consent (required)
    termsAccepted: false,
  });

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? (e.target as HTMLInputElement).checked : value,
    }));
  };

  const validateStep = (step: typeof currentStep): boolean => {
    setError('');

    if (step === 'account') {
      if (!formData.username.trim()) {
        setError('Username wajib diisi');
        return false;
      }
      if (!formData.email.trim()) {
        setError('Email wajib diisi');
        return false;
      }
      if (!formData.password) {
        setError('Password wajib diisi');
        return false;
      }
      if (formData.password !== formData.confirmPassword) {
        setError('Password dan konfirmasi password tidak sama');
        return false;
      }
      if (formData.password.length < 4) {
        setError('Password minimal 4 karakter');
        return false;
      }
      return true;
    }

    if (step === 'business') {
      if (!formData.fullName.trim()) {
        setError('Nama lengkap wajib diisi');
        return false;
      }
      if (!formData.businessName.trim()) {
        setError('Nama bisnis wajib diisi');
        return false;
      }
      if (!formData.phone.trim()) {
        setError('Nomor telepon wajib diisi');
        return false;
      }
      if (formData.enableAnalytics) {
        if (!formData.ownerRedisUrl.trim()) {
          setError('Owner Redis URL wajib diisi jika analytics diaktifkan');
          return false;
        }
        if (!formData.ownerRedisToken.trim()) {
          setError('Owner Redis Token wajib diisi jika analytics diaktifkan');
          return false;
        }
      }
      return true;
    }

    if (step === 'consent') {
      if (!formData.termsAccepted) {
        setError('Anda harus menyetujui Terms & Conditions dan data analytics');
        return false;
      }
      return true;
    }

    return true;
  };

  const handleNextStep = () => {
    if (validateStep(currentStep)) {
      if (currentStep === 'account') {
        setCurrentStep('business');
      } else if (currentStep === 'business') {
        setCurrentStep('consent');
      }
    }
  };

  const handlePrevStep = () => {
    if (currentStep === 'business') {
      setCurrentStep('account');
    } else if (currentStep === 'consent') {
      setCurrentStep('business');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!validateStep('consent')) {
      return;
    }

    setIsLoading(true);

    try {
      // Determine permissions based on role
      let permissions: string[] = [];
      if (formData.role === 'owner' || formData.role === 'admin') {
        permissions = [
          '/dashboard',
          '/pos',
          '/products',
          '/inventory',
          '/tables',
          '/orders',
          '/customers',
          '/activity-logs',
          '/users',
          '/seed',
          '/database',
          '/settings',
        ];
      } else if (formData.role === 'manager') {
        permissions = [
          '/dashboard',
          '/pos',
          '/products',
          '/inventory',
          '/tables',
          '/orders',
          '/customers',
          '/activity-logs',
          '/settings',
        ];
      } else {
        permissions = ['/pos', '/products', '/inventory', '/tables', '/orders', '/customers'];
      }

      const userData: any = {
        username: formData.username,
        email: formData.email,
        password: formData.password,
        role: formData.role,
        permissions,
        isActive: true,
        fullName: formData.fullName,
        businessName: formData.businessName,
        businessType: formData.businessType,
        phone: formData.phone,
        address: formData.address,
        city: formData.city,
        termsAccepted: formData.termsAccepted,
        termsAcceptedAt: new Date().toISOString(),
      };

      // Store analytics credentials if provided
      if (formData.enableAnalytics && formData.ownerRedisUrl && formData.ownerRedisToken) {
        userData.ownerRedisUrl = formData.ownerRedisUrl;
        userData.ownerRedisToken = formData.ownerRedisToken;
      }

      // For owner signup: sync to Upstash Redis (auth + license)
      if (formData.role === 'owner') {
        console.log('[SIGNUP] Owner detected, syncing to Upstash Redis...');
        const { syncUserLicenseToUpstash } = await import('@/lib/licenseStore');
        
        const deviceId = `device-${Date.now()}`;
        const syncResult = await syncUserLicenseToUpstash({
          deviceId,
          accountId: formData.email,
          outletName: formData.businessName,
          ownerName: formData.fullName,
          ownerPhone: formData.phone,
          ownerEmail: formData.email,
          ownerAddress: formData.address,
          ownerCity: formData.city,
          affiliateCode: formData.affiliateCode?.toUpperCase(),
          staff: [],
          licenseCode: formData.email.toLowerCase().trim(),
          licenseStatus: 'trial',
          licenseType: 'trial',
        });

        if (!syncResult) {
          throw new Error('Gagal menyimpan data ke server. Coba lagi.');
        }

        console.log('[SIGNUP] ✅ Owner synced to Upstash:', syncResult);
        userData.licenseCode = syncResult.licenseCode;
        userData.licenseStatus = syncResult.licenseStatus || 'trial';
        userData.licenseExpiresAt = syncResult.expiresAt;
      }

      // Create user in local storage (for staff users) or Redis
      await createUser(userData);

      notify({
        type: 'success',
        title: 'Akun Berhasil Dibuat',
        message: 'Gratis 100 users + 5 cabang! Silakan login dengan akun baru Anda',
        duration: 3000,
      });

      // All users (including owner) start at POS after signup
      if (formData.role === 'owner') {
        // Auto login as owner
        const { setCurrentUser } = useStore.getState();
        setCurrentUser(userData);
        navigate('/pos');
      } else {
        navigate('/login');
      }
    } catch (err) {
      console.error('Sign up error:', err);
      setError(err instanceof Error ? err.message : 'Pendaftaran gagal. Coba lagi.');
      notify({
        type: 'error',
        title: 'Pendaftaran Gagal',
        message: err instanceof Error ? err.message : 'Terjadi kesalahan saat mendaftar',
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '20px',
        background: 'linear-gradient(135deg, #0a0a0f 0%, #151520 50%, #1f1f2e 100%)',
        overflowY: 'auto',
      }}
    >
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="card glass"
        style={{
          maxWidth: '500px',
          width: '100%',
          marginTop: '20px',
          marginBottom: '20px',
        }}
      >
        <div style={{ textAlign: 'center', marginBottom: '32px' }}>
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
                width: '80px',
                height: '80px',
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
            Daftar Akun
          </h1>
          <p style={{ color: '#a0a0b0', fontSize: '14px' }}>
            Langkah {currentStep === 'account' ? '1' : currentStep === 'business' ? '2' : '3'} dari 3
          </p>
        </div>

        {/* Progress Bar */}
        <div
          style={{
            display: 'flex',
            gap: '8px',
            marginBottom: '24px',
          }}
        >
          {['account', 'business', 'consent'].map((step) => (
            <div
              key={step}
              style={{
                flex: 1,
                height: '4px',
                background:
                  currentStep === step
                    ? 'linear-gradient(90deg, #00ff88, #00d4ff)'
                    : ['account', 'business', 'consent'].indexOf(step) <
                      ['account', 'business', 'consent'].indexOf(currentStep)
                    ? '#00ff88'
                    : '#2a2a3a',
                borderRadius: '2px',
                transition: 'all 0.3s ease',
              }}
            />
          ))}
        </div>

        <form onSubmit={handleSubmit}>
          <AnimatePresence mode="wait">
            {/* STEP 1: Account */}
            {currentStep === 'account' && (
              <motion.div
                key="account"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.3 }}
              >
                <div style={{ marginBottom: '16px' }}>
                  <label style={{ display: 'block', marginBottom: '8px', color: '#a0a0b0', fontSize: '14px' }}>
                    Username
                  </label>
                  <input
                    type="text"
                    className="input"
                    placeholder="Masukkan username"
                    name="username"
                    value={formData.username}
                    onChange={handleInputChange}
                    required
                  />
                </div>

                <div style={{ marginBottom: '16px' }}>
                  <label style={{ display: 'block', marginBottom: '8px', color: '#a0a0b0', fontSize: '14px' }}>
                    Email
                  </label>
                  <input
                    type="email"
                    className="input"
                    placeholder="Masukkan email"
                    name="email"
                    value={formData.email}
                    onChange={handleInputChange}
                    required
                  />
                </div>

                <div style={{ marginBottom: '16px' }}>
                  <label style={{ display: 'block', marginBottom: '8px', color: '#a0a0b0', fontSize: '14px' }}>
                    Password
                  </label>
                  <div style={{ position: 'relative' }}>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      className="input"
                      placeholder="Masukkan password (min 4 karakter)"
                      name="password"
                      value={formData.password}
                      onChange={handleInputChange}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      style={{
                        position: 'absolute',
                        right: '12px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        color: '#a0a0b0',
                      }}
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>

                <div style={{ marginBottom: '16px' }}>
                  <label style={{ display: 'block', marginBottom: '8px', color: '#a0a0b0', fontSize: '14px' }}>
                    Konfirmasi Password
                  </label>
                  <div style={{ position: 'relative' }}>
                    <input
                      type={showConfirmPassword ? 'text' : 'password'}
                      className="input"
                      placeholder="Konfirmasi password"
                      name="confirmPassword"
                      value={formData.confirmPassword}
                      onChange={handleInputChange}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      style={{
                        position: 'absolute',
                        right: '12px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        color: '#a0a0b0',
                      }}
                    >
                      {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>

                <div style={{ marginBottom: '20px' }}>
                  <label style={{ display: 'block', marginBottom: '8px', color: '#a0a0b0', fontSize: '14px' }}>
                    Role
                  </label>
                  <select
                    className="input"
                    name="role"
                    value={formData.role}
                    onChange={handleInputChange}
                    style={{
                      background: '#1a1a2e',
                      color: '#ffffff',
                      borderColor: '#2a2a3a',
                      padding: '10px 12px',
                    }}
                  >
                    <option value="cashier">Cashier</option>
                    <option value="manager">Manager</option>
                    <option value="admin">Admin</option>
                    <option value="owner">Owner</option>
                  </select>
                </div>
              </motion.div>
            )}

            {/* STEP 2: Business Info */}
            {currentStep === 'business' && (
              <motion.div
                key="business"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.3 }}
              >
                <div style={{ marginBottom: '16px' }}>
                  <label style={{ display: 'block', marginBottom: '8px', color: '#a0a0b0', fontSize: '14px' }}>
                    Nama Lengkap
                  </label>
                  <input
                    type="text"
                    className="input"
                    placeholder="Masukkan nama lengkap"
                    name="fullName"
                    value={formData.fullName}
                    onChange={handleInputChange}
                  />
                </div>

                <div style={{ marginBottom: '16px' }}>
                  <label style={{ display: 'block', marginBottom: '8px', color: '#a0a0b0', fontSize: '14px' }}>
                    Nama Bisnis
                  </label>
                  <input
                    type="text"
                    className="input"
                    placeholder="Masukkan nama bisnis"
                    name="businessName"
                    value={formData.businessName}
                    onChange={handleInputChange}
                  />
                </div>

                <div style={{ marginBottom: '16px' }}>
                  <label style={{ display: 'block', marginBottom: '8px', color: '#a0a0b0', fontSize: '14px' }}>
                    Tipe Bisnis
                  </label>
                  <select
                    className="input"
                    name="businessType"
                    value={formData.businessType}
                    onChange={handleInputChange}
                    style={{
                      background: '#1a1a2e',
                      color: '#ffffff',
                      borderColor: '#2a2a3a',
                      padding: '10px 12px',
                    }}
                  >
                    <option value="cafe">Kafe</option>
                    <option value="restaurant">Restoran</option>
                    <option value="bakery">Bakery</option>
                    <option value="shop">Toko</option>
                    <option value="other">Lainnya</option>
                  </select>
                </div>

                <div style={{ marginBottom: '16px' }}>
                  <label style={{ display: 'block', marginBottom: '8px', color: '#a0a0b0', fontSize: '14px' }}>
                    Nomor Telepon
                  </label>
                  <input
                    type="tel"
                    className="input"
                    placeholder="Masukkan nomor telepon"
                    name="phone"
                    value={formData.phone}
                    onChange={handleInputChange}
                  />
                </div>

                <div style={{ marginBottom: '16px' }}>
                  <label style={{ display: 'block', marginBottom: '8px', color: '#a0a0b0', fontSize: '14px' }}>
                    Alamat
                  </label>
                  <input
                    type="text"
                    className="input"
                    placeholder="Masukkan alamat"
                    name="address"
                    value={formData.address}
                    onChange={handleInputChange}
                  />
                </div>

                <div style={{ marginBottom: '20px' }}>
                  <label style={{ display: 'block', marginBottom: '8px', color: '#a0a0b0', fontSize: '14px' }}>
                    Kota
                  </label>
                  <input
                    type="text"
                    className="input"
                    placeholder="Masukkan kota"
                    name="city"
                    value={formData.city}
                    onChange={handleInputChange}
                  />
                </div>

                {/* Affiliate Code */}
                <div
                  style={{
                    background: 'rgba(255, 230, 109, 0.1)',
                    border: '1px solid #ffe66d',
                    borderRadius: '8px',
                    padding: '16px',
                    marginBottom: '16px',
                  }}
                >
                  <label style={{ display: 'block', marginBottom: '8px', color: '#ffe66d', fontSize: '14px', fontWeight: 600 }}>
                    <Gift size={16} style={{ display: 'inline', marginRight: '6px' }} />
                    Kode Affiliate (Optional)
                  </label>
                  <p style={{ color: '#a0a0b0', fontSize: '12px', marginBottom: '12px' }}>
                    Punya kode affiliate? Dapatkan bonus 100 users + 5 cabang gratis!
                  </p>
                  <input
                    type="text"
                    className="input"
                    placeholder="Masukkan kode affiliate (optional)"
                    name="affiliateCode"
                    value={formData.affiliateCode}
                    onChange={handleInputChange}
                    style={{ textTransform: 'uppercase' }}
                  />
                  <p style={{ color: '#808090', fontSize: '11px', marginTop: '8px' }}>
                    * Semua user mendapat 100 users + 5 cabang gratis. Kode affiliate hanya untuk tracking referral.
                  </p>
                </div>

                {/* Analytics Setup */}
                <div
                  style={{
                    background: 'rgba(0, 255, 136, 0.1)',
                    border: '1px solid #00ff88',
                    borderRadius: '8px',
                    padding: '16px',
                    marginBottom: '16px',
                  }}
                >
                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      color: '#00ff88',
                      fontSize: '14px',
                      marginBottom: '12px',
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="checkbox"
                      name="enableAnalytics"
                      checked={formData.enableAnalytics}
                      onChange={handleInputChange}
                      style={{ cursor: 'pointer' }}
                    />
                    <span>Aktifkan Owner Analytics (Optional)</span>
                  </label>

                  {formData.enableAnalytics && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                    >
                      <p style={{ color: '#a0a0b0', fontSize: '12px', marginBottom: '12px' }}>
                        Untuk menarik data analytics ke Redis owner Anda, masukkan kredensial Upstash Redis:
                      </p>
                      <input
                        type="text"
                        className="input"
                        placeholder="Upstash Redis URL"
                        name="ownerRedisUrl"
                        value={formData.ownerRedisUrl}
                        onChange={handleInputChange}
                        style={{ marginBottom: '8px' }}
                      />
                      <input
                        type="password"
                        className="input"
                        placeholder="Upstash Redis Token"
                        name="ownerRedisToken"
                        value={formData.ownerRedisToken}
                        onChange={handleInputChange}
                      />
                    </motion.div>
                  )}
                </div>
              </motion.div>
            )}

            {/* STEP 3: Consent */}
            {currentStep === 'consent' && (
              <motion.div
                key="consent"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.3 }}
              >
                <div
                  style={{
                    background: 'rgba(0, 212, 255, 0.1)',
                    border: '1px solid #00d4ff',
                    borderRadius: '8px',
                    padding: '16px',
                    marginBottom: '20px',
                  }}
                >
                  <h3 style={{ color: '#00d4ff', fontSize: '14px', fontWeight: 600, marginBottom: '8px' }}>
                    Terms & Conditions
                  </h3>
                  <p style={{ color: '#a0a0b0', fontSize: '12px', marginBottom: '12px' }}>
                    Silakan baca dan pahami syarat dan ketentuan kami sebelum menggunakan Ingat Kasir.
                  </p>
                  <button
                    type="button"
                    onClick={() => window.open('/terms-and-conditions', '_blank')}
                    style={{
                      background: 'transparent',
                      color: '#00d4ff',
                      border: '1px solid #00d4ff',
                      borderRadius: '6px',
                      padding: '8px 12px',
                      fontSize: '12px',
                      cursor: 'pointer',
                      marginBottom: '12px',
                      display: 'inline-block',
                    }}
                  >
                    Buka Terms & Conditions
                  </button>

                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '8px',
                      color: '#a0a0b0',
                      fontSize: '14px',
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="checkbox"
                      name="termsAccepted"
                      checked={formData.termsAccepted}
                      onChange={handleInputChange}
                      style={{ marginTop: '3px', cursor: 'pointer' }}
                    />
                    <span>
                      Saya menyetujui Terms & Conditions, kebijakan privasi, dan pengumpulan data analytics Ingat Kasir
                    </span>
                  </label>
                  <p style={{ color: '#808090', fontSize: '11px', marginTop: '8px', marginLeft: '24px' }}>
                    Data Anda akan digunakan untuk keperluan lisensi dan reporting saja. Data tidak akan dibagikan ke pihak ketiga.
                  </p>
                </div>

                {formData.termsAccepted && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      background: 'rgba(0, 255, 136, 0.1)',
                      border: '1px solid #00ff88',
                      borderRadius: '8px',
                      padding: '12px',
                      marginBottom: '16px',
                      color: '#00ff88',
                      fontSize: '12px',
                    }}
                  >
                    <CheckCircle size={16} />
                    Semua persetujuan telah diterima ✓
                  </motion.div>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {error && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '12px',
                background: 'rgba(255, 107, 107, 0.1)',
                border: '1px solid #ff6b6b',
                borderRadius: '8px',
                color: '#ff6b6b',
                fontSize: '14px',
                marginBottom: '16px',
              }}
            >
              <AlertCircle size={16} />
              {error}
            </motion.div>
          )}

          <div
            style={{
              display: 'flex',
              gap: '12px',
              marginBottom: '16px',
            }}
          >
            {currentStep !== 'account' && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handlePrevStep}
                style={{
                  flex: 1,
                  justifyContent: 'center',
                }}
                disabled={isLoading}
              >
                <ArrowLeft size={18} />
                Kembali
              </button>
            )}

            {currentStep !== 'consent' ? (
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleNextStep}
                style={{
                  flex: 1,
                  justifyContent: 'center',
                }}
              >
                Lanjut
              </button>
            ) : (
              <button
                type="submit"
                className="btn btn-primary"
                disabled={isLoading || !formData.termsAccepted}
                style={{
                  flex: 1,
                  justifyContent: 'center',
                  opacity: isLoading || !formData.termsAccepted ? 0.5 : 1,
                  cursor: isLoading || !formData.termsAccepted ? 'not-allowed' : 'pointer',
                }}
              >
                <UserPlus size={18} />
                {isLoading ? 'Membuat Akun...' : 'Daftar'}
              </button>
            )}
          </div>
        </form>

        <div style={{ marginTop: '16px', textAlign: 'center' }}>
          <p style={{ color: '#a0a0b0', fontSize: '14px', marginBottom: '8px' }}>
            Sudah punya akun?
          </p>
          <button
            className="btn btn-secondary"
            onClick={() => navigate('/login')}
            style={{
              width: '100%',
              justifyContent: 'center',
            }}
          >
            Login
          </button>
        </div>
      </motion.div>
    </div>
  );
}
