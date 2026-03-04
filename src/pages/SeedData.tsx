import { useState } from 'react';
import { useStore } from '@/store/useStore';
import { motion } from 'framer-motion';
import { Coffee, CheckCircle, AlertCircle, Loader, ShoppingBag, Heart, Store } from 'lucide-react';

type SeedType = 'cafe' | 'fashion' | 'petshop' | 'toko';

export default function SeedData() {
  const { loadUsers, loadProducts, loadCategories } = useStore();
  const [isSeeding, setIsSeeding] = useState(false);
  const [isClearing, setIsClearing] = useState(false);
  const [activeSeed, setActiveSeed] = useState<SeedType | null>(null);
  const [result, setResult] = useState<{ success: boolean; message: string } | null>(null);

  const seedOptions = [
    {
      type: 'cafe' as SeedType,
      icon: Coffee,
      title: 'Cafe / Coffee Shop',
      description: 'Produk kopi & minuman',
      color: '#8B4513',
      gradient: 'linear-gradient(135deg, #8B4513, #654321)',
    },
    // Fashion, Pet Shop, dan Toko di-hide karena belum berfungsi di Electron
    // {
    //   type: 'fashion' as SeedType,
    //   icon: ShoppingBag,
    //   title: 'Fashion / Clothing',
    //   description: 'Produk fashion & pakaian',
    //   color: '#ff6b9d',
    //   gradient: 'linear-gradient(135deg, #ff6b9d, #c44569)',
    // },
    // {
    //   type: 'petshop' as SeedType,
    //   icon: Heart,
    //   title: 'Pet Shop',
    //   description: 'Produk hewan peliharaan',
    //   color: '#ffa502',
    //   gradient: 'linear-gradient(135deg, #ffa502, #ff6348)',
    // },
    // {
    //   type: 'toko' as SeedType,
    //   icon: Store,
    //   title: 'Toko / Grosir',
    //   description: 'Produk grosir & kebutuhan',
    //   color: '#00d2d3',
    //   gradient: 'linear-gradient(135deg, #00d2d3, #01a3a4)',
    // },
  ];

  const handleSeed = async (seedType: SeedType) => {
    setIsSeeding(true);
    setActiveSeed(seedType);
    setResult(null);

    try {
      const { storage, currentBranch } = useStore.getState();
      
      if (!storage) {
        throw new Error('Storage belum diinisialisasi. Silakan refresh halaman.');
      }

      if (!currentBranch) {
        throw new Error('Pilih cabang terlebih dahulu sebelum seed data.');
      }

      let seedResult;

      // Call appropriate seed function based on type
      switch (seedType) {
        case 'cafe':
          if (typeof storage.seedCoffeeShop === 'function') {
            seedResult = await storage.seedCoffeeShop(currentBranch);
          } else {
            throw new Error('Fungsi seed cafe tidak tersedia');
          }
          break;
        case 'fashion':
          if (typeof storage.seedFashion === 'function') {
            seedResult = await storage.seedFashion(currentBranch);
          } else {
            throw new Error('Fungsi seed fashion tidak tersedia');
          }
          break;
        case 'petshop':
          if (typeof storage.seedPetShop === 'function') {
            seedResult = await storage.seedPetShop(currentBranch);
          } else {
            throw new Error('Fungsi seed pet shop tidak tersedia');
          }
          break;
        case 'toko':
          if (typeof storage.seedToko === 'function') {
            seedResult = await storage.seedToko(currentBranch);
          } else {
            throw new Error('Fungsi seed toko tidak tersedia');
          }
          break;
        default:
          throw new Error('Tipe seed tidak valid');
      }

      setResult(seedResult);

      if (seedResult.success) {
        // Small delay to ensure data is written
        await new Promise(resolve => setTimeout(resolve, 500));
        
        // Reload data
        await Promise.all([loadUsers(), loadProducts(), loadCategories()]);
        
        console.log('[SeedData] Data reloaded after seed');
      }
    } catch (error) {
      console.error('Seed error:', error);
      setResult({
        success: false,
        message: error instanceof Error ? error.message : 'Gagal seed data',
      });
    } finally {
      setIsSeeding(false);
      setActiveSeed(null);
    }
  };

  const handleClearAllData = async () => {
    const confirmClear = window.confirm(
      '⚠️ PERINGATAN!\n\n' +
      'Hapus SEMUA data:\n' +
      '• Produk\n' +
      '• Kategori\n' +
      '• Pesanan\n' +
      '• Inventory\n' +
      '• Meja\n' +
      '• Activity Logs\n\n' +
      'Users TIDAK dihapus.\n\n' +
      'Lanjutkan?'
    );

    if (!confirmClear) return;

    setIsClearing(true);
    setResult(null);

    try {
      const { storage } = useStore.getState();
      
      if (!storage) {
        throw new Error('Storage belum diinisialisasi. Silakan refresh halaman.');
      }

      if (typeof storage.clearAllData === 'function') {
        const clearResult = await storage.clearAllData();
        setResult(clearResult);

        if (clearResult.success) {
          // Reload all data
          await Promise.all([
            loadProducts(), 
            loadCategories(),
            useStore.getState().loadOrders(),
          ]);
        }
      } else {
        throw new Error('Fungsi clear all data tidak tersedia');
      }
    } catch (error) {
      console.error('Clear all data error:', error);
      setResult({
        success: false,
        message: error instanceof Error ? error.message : 'Gagal menghapus data',
      });
    } finally {
      setIsClearing(false);
    }
  };

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
      <div style={{ marginBottom: '32px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '16px', flexWrap: 'wrap' }}>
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
            Seed Data
          </h1>
          <p style={{ color: '#a0a0b0', fontSize: '16px' }}>
            Generate sample data untuk berbagai jenis bisnis
          </p>
        </div>
        <button
          className="btn btn-danger"
          onClick={handleClearAllData}
          disabled={isClearing || isSeeding}
          style={{
            padding: '12px 20px',
            fontSize: '14px',
            fontWeight: 600,
            opacity: isClearing || isSeeding ? 0.5 : 1,
            cursor: isClearing || isSeeding ? 'not-allowed' : 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          {isClearing ? (
            <>
              <Loader size={18} className="animate-spin" />
              Menghapus...
            </>
          ) : (
            <>
              <AlertCircle size={18} />
              Clear All Data
            </>
          )}
        </button>
      </div>

      {result && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          style={{
            padding: '16px',
            background: result.success ? 'rgba(0, 255, 136, 0.1)' : 'rgba(255, 107, 107, 0.1)',
            border: `1px solid ${result.success ? '#00ff88' : '#ff6b6b'}`,
            borderRadius: '8px',
            marginBottom: '24px',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
          }}
        >
          {result.success ? (
            <CheckCircle size={24} color="#00ff88" />
          ) : (
            <AlertCircle size={24} color="#ff6b6b" />
          )}
          <div>
            <p
              style={{
                fontWeight: 600,
                color: result.success ? '#00ff88' : '#ff6b6b',
                marginBottom: '4px',
              }}
            >
              {result.success ? 'Success!' : 'Error'}
            </p>
            <p style={{ color: '#a0a0b0', fontSize: '14px' }}>{result.message}</p>
          </div>
        </motion.div>
      )}

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
          gap: '20px',
        }}
      >
        {seedOptions.map((option) => {
          const Icon = option.icon;
          const isActive = activeSeed === option.type;
          
          return (
            <motion.div
              key={option.type}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              whileHover={{ y: -4 }}
              className="card"
              style={{
                cursor: isSeeding ? 'not-allowed' : 'pointer',
                opacity: isSeeding && !isActive ? 0.5 : 1,
              }}
            >
              <div
                style={{
                  padding: '16px',
                  background: option.gradient,
                  borderRadius: '12px',
                  marginBottom: '16px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Icon size={48} color="#fff" />
              </div>
              
              <h2 style={{ fontSize: '20px', fontWeight: 700, marginBottom: '8px' }}>
                {option.title}
              </h2>
              <p style={{ color: '#a0a0b0', fontSize: '14px', marginBottom: '20px' }}>
                {option.description}
              </p>

              <button
                className="btn btn-primary"
                onClick={() => handleSeed(option.type)}
                disabled={isSeeding}
                style={{
                  width: '100%',
                  padding: '12px',
                  fontSize: '14px',
                  fontWeight: 600,
                  opacity: isSeeding && !isActive ? 0.5 : 1,
                  cursor: isSeeding ? 'not-allowed' : 'pointer',
                }}
              >
                {isActive && isSeeding ? (
                  <>
                    <Loader size={18} className="animate-spin" />
                    Seeding...
                  </>
                ) : (
                  <>
                    <Icon size={18} />
                    Seed Data
                  </>
                )}
              </button>
            </motion.div>
          );
        })}
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="card"
        style={{ marginTop: '24px' }}
      >
        <h3 style={{ fontSize: '18px', fontWeight: 600, marginBottom: '16px' }}>
          Informasi Seed Data
        </h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <p style={{ color: '#606070', fontSize: '14px', lineHeight: '1.6' }}>
            <strong>Note:</strong> Seed data akan menambahkan data baru tanpa menghapus data yang sudah ada.
            Jika produk/kategori dengan ID yang sama sudah ada, mereka tidak akan di-overwrite.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '8px' }}>
            {useStore.getState().storage ? (
              <p style={{ color: '#00ff88', fontSize: '13px', lineHeight: '1.6' }}>
                ✓ Storage initialized
              </p>
            ) : (
              <p style={{ color: '#ffe66d', fontSize: '13px', lineHeight: '1.6' }}>
                ⚠ Storage belum diinisialisasi. Silakan refresh halaman.
              </p>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}

