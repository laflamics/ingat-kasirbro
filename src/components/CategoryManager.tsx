import { useState, useEffect } from 'react';
import { useStore } from '@/store/useStore';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Edit, Trash2, X } from 'lucide-react';
import { useNotification } from '@/components/NotificationProvider';

interface CategoryManagerProps {
  onCategoryCreated?: () => void;
}

export default function CategoryManager({ onCategoryCreated }: CategoryManagerProps) {
  const { categories, loadCategories, createCategory, updateCategory, deleteCategory, currentUser, storage, currentBranch } = useStore();
  const { notify } = useNotification();
  const [showModal, setShowModal] = useState(false);
  const [editingCategory, setEditingCategory] = useState<any>(null);
  const [categoryName, setCategoryName] = useState('');
  const [categoryColor, setCategoryColor] = useState('#00ff88');

  const predefinedColors = [
    '#00ff88', '#00d4ff', '#ff6b6b', '#ffe66d', '#a78bfa',
    '#fb7185', '#34d399', '#60a5fa', '#f472b6', '#fbbf24',
    '#ef4444', '#10b981', '#3b82f6', '#8b5cf6', '#f59e0b'
  ];

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!categoryName.trim()) {
      notify({
        type: 'warning',
        title: 'Nama kategori wajib',
        message: 'Silakan isi nama kategori terlebih dahulu.',
      });
      return;
    }

    try {
      const categoryData = {
        name: categoryName.trim(),
        color: categoryColor,
        branchId: currentBranch || '',
      };

      if (editingCategory) {
        await updateCategory(editingCategory.id, categoryData);
        
        // Log category update
        if (storage && currentUser) {
          await storage.createActivityLog({
            category: 'product',
            action: 'update',
            description: `Update kategori: ${categoryData.name}`,
            userId: currentUser.id,
            userName: currentUser.username,
            branchId: currentBranch || '',
            details: {
              categoryId: editingCategory.id,
              categoryName: categoryData.name,
              previousValue: editingCategory,
              newValue: { ...editingCategory, ...categoryData },
            },
          });
        }
        
        notify({
          type: 'success',
          title: 'Kategori berhasil diupdate',
          message: `Kategori "${categoryData.name}" berhasil diperbarui.`,
        });
      } else {
        const newCategory = await createCategory(categoryData);
        
        // Log category create
        if (storage && currentUser) {
          await storage.createActivityLog({
            category: 'product',
            action: 'create',
            description: `Tambah kategori baru: ${categoryData.name}`,
            userId: currentUser.id,
            userName: currentUser.username,
            branchId: currentBranch || '',
            details: {
              categoryId: newCategory.id,
              categoryName: categoryData.name,
              color: categoryData.color,
            },
          });
        }
        
        notify({
          type: 'success',
          title: 'Kategori berhasil dibuat',
          message: `Kategori "${categoryData.name}" berhasil ditambahkan.`,
        });
        
        if (onCategoryCreated) {
          onCategoryCreated();
        }
      }

      // Reset form
      setShowModal(false);
      setEditingCategory(null);
      setCategoryName('');
      setCategoryColor('#00ff88');
    } catch (error) {
      console.error('Failed to save category:', error);
      notify({
        type: 'error',
        title: 'Simpan kategori gagal',
        message: 'Gagal menyimpan kategori. Coba lagi ya.',
      });
    }
  };

  const handleEdit = (category: any) => {
    setEditingCategory(category);
    setCategoryName(category.name);
    setCategoryColor(category.color || '#00ff88');
    setShowModal(true);
  };

  const handleDelete = async (id: string) => {
    const category = categories.find(c => c.id === id);
    if (!category) return;

    if (confirm(`Yakin ingin menghapus kategori "${category.name}"? Produk dengan kategori ini akan tetap ada.`)) {
      try {
        await deleteCategory(id);
        
        // Log category delete
        if (storage && currentUser) {
          await storage.createActivityLog({
            category: 'product',
            action: 'delete',
            description: `Hapus kategori: ${category.name}`,
            userId: currentUser.id,
            userName: currentUser.username,
            branchId: currentBranch || '',
            details: {
              categoryId: id,
              categoryName: category.name,
              previousValue: category,
            },
          });
        }
        
        notify({
          type: 'success',
          title: 'Kategori berhasil dihapus',
          message: `Kategori "${category.name}" berhasil dihapus.`,
        });
      } catch (error) {
        console.error('Failed to delete category:', error);
        notify({
          type: 'error',
          title: 'Hapus kategori gagal',
          message: 'Gagal menghapus kategori. Coba lagi ya.',
        });
      }
    }
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <div>
          <h2 style={{ fontSize: '24px', fontWeight: 700, marginBottom: '8px' }}>
            Kelola Kategori
          </h2>
          <p style={{ color: '#a0a0b0', fontSize: '14px' }}>
            Buat dan atur kategori produk untuk memudahkan pengelompokan
          </p>
        </div>
        <button
          className="btn btn-primary"
          onClick={() => {
            setEditingCategory(null);
            setCategoryName('');
            setCategoryColor('#00ff88');
            setShowModal(true);
          }}
        >
          <Plus size={18} />
          Tambah Kategori
        </button>
      </div>

      {categories.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '60px' }}>
          <div style={{ fontSize: '48px', marginBottom: '16px' }}>📂</div>
          <h3 style={{ fontSize: '18px', fontWeight: 600, marginBottom: '8px' }}>
            Belum ada kategori
          </h3>
          <p style={{ color: '#a0a0b0', fontSize: '14px', marginBottom: '24px' }}>
            Buat kategori pertama untuk mengelompokkan produk
          </p>
          <button
            className="btn btn-primary"
            onClick={() => {
              setEditingCategory(null);
              setCategoryName('');
              setCategoryColor('#00ff88');
              setShowModal(true);
            }}
          >
            <Plus size={18} />
            Buat Kategori Pertama
          </button>
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
            gap: '20px',
          }}
        >
          {categories.map((category) => (
            <motion.div
              key={category.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="card"
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
                <div
                  style={{
                    width: '40px',
                    height: '40px',
                    borderRadius: '8px',
                    background: category.color || '#00ff88',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '18px',
                  }}
                >
                  📂
                </div>
                <div style={{ flex: 1 }}>
                  <h3 style={{ fontSize: '16px', fontWeight: 600, marginBottom: '4px' }}>
                    {category.name}
                  </h3>
                  <p style={{ color: '#a0a0b0', fontSize: '12px' }}>
                    ID: {category.id}
                  </p>
                </div>
              </div>
              
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  className="btn btn-secondary"
                  onClick={() => handleEdit(category)}
                  style={{ flex: 1, padding: '10px', fontSize: '13px' }}
                >
                  <Edit size={16} />
                  Edit
                </button>
                <button
                  className="btn btn-danger"
                  onClick={() => handleDelete(category.id)}
                  style={{ padding: '10px', fontSize: '13px' }}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* Add/Edit Modal */}
      <AnimatePresence>
        {showModal && (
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
              zIndex: 1000,
              padding: '20px',
            }}
            onClick={() => {
              setShowModal(false);
              setEditingCategory(null);
              setCategoryName('');
              setCategoryColor('#00ff88');
            }}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="card"
              style={{ maxWidth: '500px', width: '100%' }}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
                <h2 style={{ fontSize: '24px', fontWeight: 700 }}>
                  {editingCategory ? 'Edit Kategori' : 'Tambah Kategori'}
                </h2>
                <button
                  className="btn btn-secondary"
                  onClick={() => {
                    setShowModal(false);
                    setEditingCategory(null);
                    setCategoryName('');
                    setCategoryColor('#00ff88');
                  }}
                  style={{ padding: '8px', minWidth: 'auto' }}
                >
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleSubmit}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  <div>
                    <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: 500 }}>
                      Nama Kategori *
                    </label>
                    <input
                      type="text"
                      className="input"
                      value={categoryName}
                      onChange={(e) => setCategoryName(e.target.value)}
                      placeholder="Contoh: Makanan, Minuman, Snack"
                      required
                    />
                  </div>
                  
                  <div>
                    <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: 500 }}>
                      Warna Kategori
                    </label>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
                      <div
                        style={{
                          width: '40px',
                          height: '40px',
                          borderRadius: '8px',
                          background: categoryColor,
                          border: '2px solid var(--border-color)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '18px',
                        }}
                      >
                        📂
                      </div>
                      <input
                        type="color"
                        value={categoryColor}
                        onChange={(e) => setCategoryColor(e.target.value)}
                        style={{
                          width: '60px',
                          height: '40px',
                          border: 'none',
                          borderRadius: '8px',
                          cursor: 'pointer',
                        }}
                      />
                      <div style={{ flex: 1 }}>
                        <input
                          type="text"
                          className="input"
                          value={categoryColor}
                          onChange={(e) => setCategoryColor(e.target.value)}
                          placeholder="#00ff88"
                          pattern="^#[0-9A-Fa-f]{6}$"
                        />
                      </div>
                    </div>
                    
                    <div>
                      <p style={{ fontSize: '12px', color: '#a0a0b0', marginBottom: '8px' }}>
                        Pilih warna cepat:
                      </p>
                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        {predefinedColors.map((color) => (
                          <button
                            key={color}
                            type="button"
                            onClick={() => setCategoryColor(color)}
                            style={{
                              width: '32px',
                              height: '32px',
                              borderRadius: '6px',
                              background: color,
                              border: categoryColor === color ? '2px solid #fff' : '1px solid var(--border-color)',
                              cursor: 'pointer',
                              transition: 'all 0.2s ease',
                            }}
                            title={color}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
                
                <div style={{ display: 'flex', gap: '12px', marginTop: '24px' }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => {
                      setShowModal(false);
                      setEditingCategory(null);
                      setCategoryName('');
                      setCategoryColor('#00ff88');
                    }}
                    style={{ flex: 1 }}
                  >
                    Batal
                  </button>
                  <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>
                    {editingCategory ? 'Update' : 'Simpan'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}