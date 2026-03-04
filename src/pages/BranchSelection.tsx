import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '@/store/useStore';
import { motion } from 'framer-motion';
import { Building, LogOut } from 'lucide-react';

export default function BranchSelection() {
  const navigate = useNavigate();
  const { currentUser, setCurrentBranch } = useStore();
  const [branches, setBranches] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const loadBranches = async () => {
      if (!currentUser?.id) {
        navigate('/login');
        return;
      }

      try {
        console.log('[BRANCH_SELECTION] Loading branches for user:', currentUser.id);
        const { getUserBranches } = useStore.getState();
        const userBranches = await getUserBranches(currentUser.id);
        
        if (!userBranches || userBranches.length === 0) {
          console.log('[BRANCH_SELECTION] No branches found');
          setError('Tidak ada cabang yang tersedia. Hubungi administrator.');
          return;
        }

        console.log('[BRANCH_SELECTION] ✅ Branches loaded:', userBranches.length);
        setBranches(userBranches);
      } catch (err) {
        console.error('[BRANCH_SELECTION] ❌ Error loading branches:', err);
        setError('Gagal memuat cabang. Coba lagi.');
      } finally {
        setIsLoading(false);
      }
    };

    loadBranches();
  }, [currentUser?.id, navigate]);

  const handleSelectBranch = async (branchId: string) => {
    try {
      console.log('[BRANCH_SELECTION] Selecting branch:', branchId);
      setCurrentBranch(branchId);
      console.log('[BRANCH_SELECTION] ✅ Branch selected, redirecting to POS');
      navigate('/pos', { state: { branchId } });
    } catch (err) {
      console.error('[BRANCH_SELECTION] ❌ Error selecting branch:', err);
      setError('Gagal memilih cabang. Coba lagi.');
    }
  };

  const handleLogout = () => {
    if (typeof window !== 'undefined' && window.localStorage) {
      localStorage.removeItem('catatan-harianku-current-user');
    }
    const { setCurrentUser } = useStore.getState();
    setCurrentUser(null);
    navigate('/login');
  };

  if (isLoading) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'linear-gradient(135deg, #0a0a0f 0%, #151520 50%, #1f1f2e 100%)',
        }}
      >
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}
          style={{
            width: '40px',
            height: '40px',
            border: '3px solid rgba(0, 255, 136, 0.2)',
            borderTop: '3px solid #00ff88',
            borderRadius: '50%',
          }}
        />
      </div>
    );
  }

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
          maxWidth: '600px',
          width: '100%',
          position: 'relative',
          zIndex: 1,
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
            <Building size={48} style={{ color: '#00ff88' }} />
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
            Pilih Cabang
          </h1>
          <p style={{ color: '#a0a0b0', fontSize: '14px' }}>
            Anda memiliki akses ke {branches.length} cabang
          </p>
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
              textAlign: 'center',
            }}
          >
            {error}
          </motion.div>
        )}

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
            gap: '16px',
            marginBottom: '24px',
          }}
        >
          {branches.map((branch, index) => (
            <motion.button
              key={branch.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
              onClick={() => handleSelectBranch(branch.id)}
              style={{
                padding: '20px',
                background: 'rgba(0, 255, 136, 0.05)',
                border: '1px solid rgba(0, 255, 136, 0.2)',
                borderRadius: '12px',
                color: '#a0a0b0',
                cursor: 'pointer',
                transition: 'all 0.2s ease',
                textAlign: 'left',
              }}
              whileHover={{
                background: 'rgba(0, 255, 136, 0.1)',
                borderColor: '#00ff88',
                color: '#00ff88',
              }}
              whileTap={{ scale: 0.98 }}
            >
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                <Building size={24} style={{ marginTop: '2px', flexShrink: 0 }} />
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: '16px', fontWeight: 600, marginBottom: '4px' }}>
                    {branch.name}
                  </div>
                  {branch.location && (
                    <div style={{ fontSize: '12px', color: '#606070' }}>
                      📍 {branch.location}
                    </div>
                  )}
                  {branch.phone && (
                    <div style={{ fontSize: '12px', color: '#606070' }}>
                      📞 {branch.phone}
                    </div>
                  )}
                </div>
              </div>
            </motion.button>
          ))}
        </div>

        <button
          className="btn btn-secondary"
          onClick={handleLogout}
          style={{
            width: '100%',
            justifyContent: 'center',
          }}
        >
          <LogOut size={18} />
          Logout
        </button>
      </motion.div>
    </div>
  );
}
