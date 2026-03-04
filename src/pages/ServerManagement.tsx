import React, { useState, useEffect } from 'react';
import { useStore } from '@/store/useStore';
import { motion } from 'framer-motion';
import { Settings, AlertCircle, CheckCircle, Loader } from 'lucide-react';

interface RedisConfig {
  url: string;
  token: string;
  isConnected: boolean;
  error?: string;
  lastChecked?: Date;
}

const ServerManagement: React.FC = () => {
  const store = useStore();
  const [redisConfig, setRedisConfig] = useState<RedisConfig>({
    url: localStorage.getItem('redis:url') || '',
    token: localStorage.getItem('redis:token') || '',
    isConnected: false,
  });

  const [isTesting, setIsTesting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [testMessage, setTestMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // ========================================================================
  // VALIDATION HELPERS
  // ========================================================================

  const validateRedisUrl = (url: string): { valid: boolean; error?: string } => {
    const trimmed = url.trim();

    if (!trimmed) {
      return { valid: false, error: 'Redis URL wajib diisi' };
    }

    if (!trimmed.startsWith('https://') && !trimmed.startsWith('http://')) {
      return { valid: false, error: 'Redis URL harus dimulai dengan https:// atau http://' };
    }

    try {
      new URL(trimmed);
      return { valid: true };
    } catch {
      return { valid: false, error: 'Format URL Redis tidak valid' };
    }
  };

  const validateRedisToken = (token: string): { valid: boolean; error?: string } => {
    const trimmed = token.trim();

    if (!trimmed) {
      return { valid: false, error: 'Redis token wajib diisi' };
    }

    if (trimmed.length < 10) {
      return { valid: false, error: 'Redis token terlalu pendek. Pastikan token sudah benar.' };
    }

    return { valid: true };
  };

  // ========================================================================
  // TEST CONNECTION
  // ========================================================================

  const testRedisConnection = async () => {
    try {
      setIsTesting(true);
      setTestMessage(null);

      // Validate inputs
      const urlValidation = validateRedisUrl(redisConfig.url);
      if (!urlValidation.valid) {
        setTestMessage({ type: 'error', text: urlValidation.error || 'URL tidak valid' });
        return;
      }

      const tokenValidation = validateRedisToken(redisConfig.token);
      if (!tokenValidation.valid) {
        setTestMessage({ type: 'error', text: tokenValidation.error || 'Token tidak valid' });
        return;
      }

      const cleanUrl = redisConfig.url.trim();
      console.log('[REDIS] Testing connection to:', cleanUrl);

      // Test connection
      const response = await fetch(`${cleanUrl}/ping`, {
        headers: {
          Authorization: `Bearer ${redisConfig.token.trim()}`,
        },
      });

      if (response.ok) {
        setTestMessage({ type: 'success', text: '✅ Koneksi Redis berhasil!' });
        setRedisConfig((prev) => ({
          ...prev,
          isConnected: true,
          error: undefined,
          lastChecked: new Date(),
        }));
      } else {
        let errorText = 'Koneksi Redis gagal';
        if (response.status === 401) {
          errorText = 'Token tidak valid. Silakan periksa kembali Redis token Anda.';
        } else if (response.status === 404) {
          errorText = 'URL Redis tidak valid. Silakan periksa kembali URL Anda.';
        } else {
          errorText = `Server Redis error: ${response.status} ${response.statusText}`;
        }
        setTestMessage({ type: 'error', text: errorText });
        setRedisConfig((prev) => ({
          ...prev,
          isConnected: false,
          error: errorText,
          lastChecked: new Date(),
        }));
      }
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Koneksi gagal';
      console.error('[REDIS] Connection test error:', error);
      setTestMessage({ type: 'error', text: `❌ ${errorMsg}` });
      setRedisConfig((prev) => ({
        ...prev,
        isConnected: false,
        error: errorMsg,
        lastChecked: new Date(),
      }));
    } finally {
      setIsTesting(false);
    }
  };

  // ========================================================================
  // SAVE CONFIGURATION
  // ========================================================================

  const saveRedisConfig = async () => {
    try {
      setIsSaving(true);
      setTestMessage(null);

      // Validate inputs
      const urlValidation = validateRedisUrl(redisConfig.url);
      if (!urlValidation.valid) {
        setTestMessage({ type: 'error', text: urlValidation.error || 'URL tidak valid' });
        return;
      }

      const tokenValidation = validateRedisToken(redisConfig.token);
      if (!tokenValidation.valid) {
        setTestMessage({ type: 'error', text: tokenValidation.error || 'Token tidak valid' });
        return;
      }

      const cleanUrl = redisConfig.url.trim();
      const cleanToken = redisConfig.token.trim();

      console.log('[REDIS] Testing connection before save...');

      // Test connection first
      const response = await fetch(`${cleanUrl}/ping`, {
        headers: {
          Authorization: `Bearer ${cleanToken}`,
        },
      });

      if (!response.ok) {
        let errorText = 'Koneksi Redis gagal';
        if (response.status === 401) {
          errorText = 'Token tidak valid. Silakan periksa kembali Redis token Anda.';
        } else if (response.status === 404) {
          errorText = 'URL Redis tidak valid. Silakan periksa kembali URL Anda.';
        } else {
          errorText = `Server Redis error: ${response.status} ${response.statusText}`;
        }
        setTestMessage({ type: 'error', text: errorText });
        return;
      }

      console.log('[REDIS] Connection test passed, switching storage...');

      // Switch storage to Redis
      await store.switchStorage('redis', cleanUrl, cleanToken);

      // Save to localStorage
      localStorage.setItem('redis:url', cleanUrl);
      localStorage.setItem('redis:token', cleanToken);

      setRedisConfig((prev) => ({
        ...prev,
        url: cleanUrl,
        token: cleanToken,
        isConnected: true,
        error: undefined,
        lastChecked: new Date(),
      }));

      setTestMessage({
        type: 'success',
        text: '✅ Konfigurasi Redis berhasil disimpan! Aplikasi sekarang menggunakan Redis storage.',
      });
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Gagal menyimpan konfigurasi';
      console.error('[REDIS] Save config error:', error);
      setTestMessage({ type: 'error', text: `❌ ${errorMsg}` });
      setRedisConfig((prev) => ({
        ...prev,
        isConnected: false,
        error: errorMsg,
        lastChecked: new Date(),
      }));
    } finally {
      setIsSaving(false);
    }
  };

  // ========================================================================
  // SWITCH TO LOCAL STORAGE
  // ========================================================================

  const switchToLocalStorage = async () => {
    try {
      setIsSaving(true);
      console.log('[REDIS] Switching to local storage...');

      await store.switchStorage('local');

      // Clear Redis config from localStorage
      localStorage.removeItem('redis:url');
      localStorage.removeItem('redis:token');

      setRedisConfig({
        url: '',
        token: '',
        isConnected: false,
        error: undefined,
      });

      setTestMessage({
        type: 'success',
        text: '✅ Beralih ke local storage berhasil!',
      });
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Gagal beralih ke local storage';
      console.error('[REDIS] Switch to local error:', error);
      setTestMessage({ type: 'error', text: `❌ ${errorMsg}` });
    } finally {
      setIsSaving(false);
    }
  };

  // ========================================================================
  // RENDER
  // ========================================================================

  return (
    <div style={{ padding: '20px', maxWidth: '800px', margin: '0 auto' }}>
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px' }}>
          <Settings size={28} />
          <h1 style={{ fontSize: '24px', fontWeight: 'bold', margin: 0 }}>Server Management</h1>
        </div>

        {/* Current Storage Status */}
        <div
          style={{
            padding: '16px',
            background: store.storageType === 'redis' ? 'rgba(0, 255, 136, 0.1)' : 'rgba(100, 150, 255, 0.1)',
            border: `1px solid ${store.storageType === 'redis' ? '#00ff88' : '#6496ff'}`,
            borderRadius: '8px',
            marginBottom: '24px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
            <CheckCircle size={20} color={store.storageType === 'redis' ? '#00ff88' : '#6496ff'} />
            <span style={{ fontWeight: 'bold' }}>
              Storage Type: {store.storageType === 'redis' ? 'Redis Server' : 'Local Storage'}
            </span>
          </div>
          <p style={{ margin: '0', fontSize: '14px', color: '#a0a0b0' }}>
            {store.storageType === 'redis'
              ? 'Data disimpan di Redis server. Semua data tersinkronisasi di semua perangkat.'
              : 'Data disimpan di local storage. Hanya tersedia di perangkat ini.'}
          </p>
        </div>

        {/* Redis Configuration */}
        <div style={{ background: 'rgba(255, 255, 255, 0.05)', padding: '20px', borderRadius: '8px', marginBottom: '24px' }}>
          <h2 style={{ fontSize: '18px', fontWeight: 'bold', marginBottom: '16px' }}>Konfigurasi Redis</h2>

          {/* URL Input */}
          <div style={{ marginBottom: '16px' }}>
            <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: '500' }}>
              Redis URL
            </label>
            <input
              type="text"
              placeholder="https://your-redis-url.upstash.io"
              value={redisConfig.url}
              onChange={(e) => setRedisConfig((prev) => ({ ...prev, url: e.target.value }))}
              disabled={isTesting || isSaving}
              style={{
                width: '100%',
                padding: '10px',
                background: 'rgba(255, 255, 255, 0.1)',
                border: '1px solid rgba(255, 255, 255, 0.2)',
                borderRadius: '6px',
                color: '#fff',
                fontSize: '14px',
                opacity: isTesting || isSaving ? 0.5 : 1,
              }}
            />
          </div>

          {/* Token Input */}
          <div style={{ marginBottom: '16px' }}>
            <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: '500' }}>
              Redis Token
            </label>
            <input
              type="password"
              placeholder="Your Redis token"
              value={redisConfig.token}
              onChange={(e) => setRedisConfig((prev) => ({ ...prev, token: e.target.value }))}
              disabled={isTesting || isSaving}
              style={{
                width: '100%',
                padding: '10px',
                background: 'rgba(255, 255, 255, 0.1)',
                border: '1px solid rgba(255, 255, 255, 0.2)',
                borderRadius: '6px',
                color: '#fff',
                fontSize: '14px',
                opacity: isTesting || isSaving ? 0.5 : 1,
              }}
            />
          </div>

          {/* Test Message */}
          {testMessage && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              style={{
                padding: '12px',
                background: testMessage.type === 'success' ? 'rgba(0, 255, 136, 0.1)' : 'rgba(255, 107, 107, 0.1)',
                border: `1px solid ${testMessage.type === 'success' ? '#00ff88' : '#ff6b6b'}`,
                borderRadius: '6px',
                color: testMessage.type === 'success' ? '#00ff88' : '#ff6b6b',
                fontSize: '14px',
                marginBottom: '16px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              {testMessage.type === 'success' ? <CheckCircle size={16} /> : <AlertCircle size={16} />}
              {testMessage.text}
            </motion.div>
          )}

          {/* Buttons */}
          <div style={{ display: 'flex', gap: '12px' }}>
            <button
              onClick={testRedisConnection}
              disabled={isTesting || isSaving}
              style={{
                flex: 1,
                padding: '10px',
                background: 'rgba(100, 150, 255, 0.2)',
                border: '1px solid rgba(100, 150, 255, 0.5)',
                borderRadius: '6px',
                color: '#6496ff',
                fontWeight: '500',
                cursor: isTesting || isSaving ? 'not-allowed' : 'pointer',
                opacity: isTesting || isSaving ? 0.5 : 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
              }}
            >
              {isTesting ? <Loader size={16} style={{ animation: 'spin 1s linear infinite' }} /> : null}
              Test Connection
            </button>

            <button
              onClick={saveRedisConfig}
              disabled={isSaving || isTesting}
              style={{
                flex: 1,
                padding: '10px',
                background: 'rgba(0, 255, 136, 0.2)',
                border: '1px solid rgba(0, 255, 136, 0.5)',
                borderRadius: '6px',
                color: '#00ff88',
                fontWeight: '500',
                cursor: isSaving || isTesting ? 'not-allowed' : 'pointer',
                opacity: isSaving || isTesting ? 0.5 : 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
              }}
            >
              {isSaving ? <Loader size={16} style={{ animation: 'spin 1s linear infinite' }} /> : null}
              Save Configuration
            </button>
          </div>
        </div>

        {/* Switch to Local Storage */}
        {store.storageType === 'redis' && (
          <div style={{ background: 'rgba(255, 107, 107, 0.1)', padding: '20px', borderRadius: '8px' }}>
            <h2 style={{ fontSize: '18px', fontWeight: 'bold', marginBottom: '12px' }}>Kembali ke Local Storage</h2>
            <p style={{ margin: '0 0 16px 0', fontSize: '14px', color: '#a0a0b0' }}>
              ⚠️ Jika Anda beralih ke local storage, data hanya akan tersimpan di perangkat ini dan tidak akan tersinkronisasi.
            </p>
            <button
              onClick={switchToLocalStorage}
              disabled={isSaving || isTesting}
              style={{
                width: '100%',
                padding: '10px',
                background: 'rgba(255, 107, 107, 0.2)',
                border: '1px solid rgba(255, 107, 107, 0.5)',
                borderRadius: '6px',
                color: '#ff6b6b',
                fontWeight: '500',
                cursor: isSaving || isTesting ? 'not-allowed' : 'pointer',
                opacity: isSaving || isTesting ? 0.5 : 1,
              }}
            >
              Switch to Local Storage
            </button>
          </div>
        )}
      </motion.div>

      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
};

export default ServerManagement;
