import React, { useState, useEffect } from 'react';
import { useStore } from '@/store/useStore';
import { motion } from 'framer-motion';
import { Plus, Edit2, Trash2, MapPin, Users, AlertCircle, CheckCircle } from 'lucide-react';
import type { Branch } from '@/types';

interface BranchFormData {
  name: string;
  location: string;
  code: string;
}

const Branches: React.FC = () => {
  const store = useStore();
  const [branches, setBranches] = useState<Branch[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [formData, setFormData] = useState<BranchFormData>({
    name: '',
    location: '',
    code: '',
  });

  // Load branches on mount
  useEffect(() => {
    loadBranches();
  }, []);

  // ========================================================================
  // LOAD BRANCHES
  // ========================================================================

  const loadBranches = async () => {
    try {
      setIsLoading(true);
      if (!store.currentUser) {
        setMessage({ type: 'error', text: 'User tidak login' });
        return;
      }

      const userBranches = await store.getUserBranches(store.currentUser.id);
      setBranches(userBranches);
    } catch (error) {
      console.error('[BRANCHES] Load error:', error);
      setMessage({
        type: 'error',
        text: error instanceof Error ? error.message : 'Gagal memuat cabang',
      });
    } finally {
      setIsLoading(false);
    }
  };

  // ========================================================================
  // CREATE BRANCH
  // ========================================================================

  const handleCreateBranch = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      setIsLoading(true);

      // Validation
      if (!formData.name.trim()) {
        setMessage({ type: 'error', text: 'Nama cabang wajib diisi' });
        return;
      }

      if (!formData.location.trim()) {
        setMessage({ type: 'error', text: 'Lokasi cabang wajib diisi' });
        return;
      }

      if (!formData.code.trim()) {
        setMessage({ type: 'error', text: 'Kode cabang wajib diisi' });
        return;
      }

      // Check if code already exists
      const codeExists = branches.some((b) => b.code === formData.code && b.id !== editingId);
      if (codeExists) {
        setMessage({ type: 'error', text: 'Kode cabang sudah digunakan' });
        return;
      }

      if (editingId) {
        // Update existing branch
        const updated = await store.updateBranch(editingId, {
          name: formData.name,
          location: formData.location,
          code: formData.code,
        });

        setBranches((prev) =>
          prev.map((b) => (b.id === editingId ? updated : b))
        );

        setMessage({ type: 'success', text: '✅ Cabang berhasil diperbarui' });
      } else {
        // Create new branch
        const newBranch = await store.createBranch({
          name: formData.name,
          location: formData.location,
          code: formData.code,
          ownerId: store.currentUser?.id || '',
          managers: [],
        });

        setBranches((prev) => [...prev, newBranch]);
        setMessage({ type: 'success', text: '✅ Cabang berhasil dibuat' });
      }

      // Reset form
      setFormData({ name: '', location: '', code: '' });
      setEditingId(null);
      setShowForm(false);

      setTimeout(() => setMessage(null), 3000);
    } catch (error) {
      console.error('[BRANCHES] Create/update error:', error);
      setMessage({
        type: 'error',
        text: error instanceof Error ? error.message : 'Gagal menyimpan cabang',
      });
    } finally {
      setIsLoading(false);
    }
  };

  // ========================================================================
  // EDIT BRANCH
  // ========================================================================

  const handleEditBranch = (branch: Branch) => {
    setFormData({
      name: branch.name,
      location: branch.location,
      code: branch.code,
    });
    setEditingId(branch.id);
    setShowForm(true);
  };

  // ========================================================================
  // DELETE BRANCH
  // ========================================================================

  const handleDeleteBranch = async (id: string) => {
    if (!window.confirm('⚠️ Apakah Anda yakin ingin menghapus cabang ini?')) {
      return;
    }

    try {
      setIsLoading(true);
      await store.deleteBranch(id);
      setBranches((prev) => prev.filter((b) => b.id !== id));
      setMessage({ type: 'success', text: '✅ Cabang berhasil dihapus' });
      setTimeout(() => setMessage(null), 3000);
    } catch (error) {
      console.error('[BRANCHES] Delete error:', error);
      setMessage({
        type: 'error',
        text: error instanceof Error ? error.message : 'Gagal menghapus cabang',
      });
    } finally {
      setIsLoading(false);
    }
  };

  // ========================================================================
  // CANCEL FORM
  // ========================================================================

  const handleCancelForm = () => {
    setFormData({ name: '', location: '', code: '' });
    setEditingId(null);
    setShowForm(false);
  };

  // ========================================================================
  // RENDER
  // ========================================================================

  return (
    <div style={{ padding: '20px', maxWidth: '1200px', margin: '0 auto' }}>
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
          <div>
            <h1 style={{ fontSize: '28px', fontWeight: 'bold', margin: '0 0 8px 0' }}>Manajemen Cabang</h1>
            <p style={{ margin: 0, color: '#a0a0b0', fontSize: '14px' }}>
              Kelola semua cabang/outlet bisnis Anda
            </p>
          </div>
          <button
            onClick={() => setShowForm(true)}
            disabled={isLoading}
            style={{
              padding: '10px 16px',
              background: 'rgba(0, 255, 136, 0.2)',
              border: '1px solid rgba(0, 255, 136, 0.5)',
              borderRadius: '6px',
              color: '#00ff88',
              fontWeight: '500',
              cursor: isLoading ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              opacity: isLoading ? 0.5 : 1,
            }}
          >
            <Plus size={18} />
            Tambah Cabang
          </button>
        </div>

        {/* Message */}
        {message && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            style={{
              padding: '12px 16px',
              background: message.type === 'success' ? 'rgba(0, 255, 136, 0.1)' : 'rgba(255, 107, 107, 0.1)',
              border: `1px solid ${message.type === 'success' ? '#00ff88' : '#ff6b6b'}`,
              borderRadius: '8px',
              color: message.type === 'success' ? '#00ff88' : '#ff6b6b',
              marginBottom: '16px',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            {message.type === 'success' ? <CheckCircle size={18} /> : <AlertCircle size={18} />}
            {message.text}
          </motion.div>
        )}

        {/* Form */}
        {showForm && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            style={{
              background: 'rgba(255, 255, 255, 0.05)',
              padding: '20px',
              borderRadius: '8px',
              marginBottom: '24px',
              border: '1px solid rgba(255, 255, 255, 0.1)',
            }}
          >
            <h2 style={{ fontSize: '18px', fontWeight: 'bold', marginBottom: '16px' }}>
              {editingId ? 'Edit Cabang' : 'Tambah Cabang Baru'}
            </h2>

            <form onSubmit={handleCreateBranch}>
              {/* Name */}
              <div style={{ marginBottom: '16px' }}>
                <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: '500' }}>
                  Nama Cabang
                </label>
                <input
                  type="text"
                  placeholder="Contoh: Cabang Jakarta Pusat"
                  value={formData.name}
                  onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
                  disabled={isLoading}
                  style={{
                    width: '100%',
                    padding: '10px',
                    background: 'rgba(255, 255, 255, 0.1)',
                    border: '1px solid rgba(255, 255, 255, 0.2)',
                    borderRadius: '6px',
                    color: '#fff',
                    fontSize: '14px',
                    opacity: isLoading ? 0.5 : 1,
                  }}
                />
              </div>

              {/* Location */}
              <div style={{ marginBottom: '16px' }}>
                <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: '500' }}>
                  Lokasi
                </label>
                <input
                  type="text"
                  placeholder="Contoh: Jl. Sudirman No. 123, Jakarta"
                  value={formData.location}
                  onChange={(e) => setFormData((prev) => ({ ...prev, location: e.target.value }))}
                  disabled={isLoading}
                  style={{
                    width: '100%',
                    padding: '10px',
                    background: 'rgba(255, 255, 255, 0.1)',
                    border: '1px solid rgba(255, 255, 255, 0.2)',
                    borderRadius: '6px',
                    color: '#fff',
                    fontSize: '14px',
                    opacity: isLoading ? 0.5 : 1,
                  }}
                />
              </div>

              {/* Code */}
              <div style={{ marginBottom: '16px' }}>
                <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: '500' }}>
                  Kode Cabang (Unik)
                </label>
                <input
                  type="text"
                  placeholder="Contoh: JKT-001"
                  value={formData.code}
                  onChange={(e) => setFormData((prev) => ({ ...prev, code: e.target.value.toUpperCase() }))}
                  disabled={isLoading}
                  style={{
                    width: '100%',
                    padding: '10px',
                    background: 'rgba(255, 255, 255, 0.1)',
                    border: '1px solid rgba(255, 255, 255, 0.2)',
                    borderRadius: '6px',
                    color: '#fff',
                    fontSize: '14px',
                    opacity: isLoading ? 0.5 : 1,
                  }}
                />
              </div>

              {/* Buttons */}
              <div style={{ display: 'flex', gap: '12px' }}>
                <button
                  type="submit"
                  disabled={isLoading}
                  style={{
                    flex: 1,
                    padding: '10px',
                    background: 'rgba(0, 255, 136, 0.2)',
                    border: '1px solid rgba(0, 255, 136, 0.5)',
                    borderRadius: '6px',
                    color: '#00ff88',
                    fontWeight: '500',
                    cursor: isLoading ? 'not-allowed' : 'pointer',
                    opacity: isLoading ? 0.5 : 1,
                  }}
                >
                  {editingId ? 'Perbarui' : 'Buat'} Cabang
                </button>
                <button
                  type="button"
                  onClick={handleCancelForm}
                  disabled={isLoading}
                  style={{
                    flex: 1,
                    padding: '10px',
                    background: 'rgba(100, 150, 255, 0.2)',
                    border: '1px solid rgba(100, 150, 255, 0.5)',
                    borderRadius: '6px',
                    color: '#6496ff',
                    fontWeight: '500',
                    cursor: isLoading ? 'not-allowed' : 'pointer',
                    opacity: isLoading ? 0.5 : 1,
                  }}
                >
                  Batal
                </button>
              </div>
            </form>
          </motion.div>
        )}

        {/* Branches List */}
        {isLoading && !branches.length ? (
          <div style={{ textAlign: 'center', padding: '40px', color: '#a0a0b0' }}>
            Loading...
          </div>
        ) : branches.length === 0 ? (
          <div
            style={{
              textAlign: 'center',
              padding: '40px',
              background: 'rgba(255, 255, 255, 0.05)',
              borderRadius: '8px',
              color: '#a0a0b0',
            }}
          >
            <p style={{ margin: 0, fontSize: '16px' }}>Belum ada cabang</p>
            <p style={{ margin: '8px 0 0 0', fontSize: '14px' }}>Klik "Tambah Cabang" untuk membuat cabang baru</p>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '16px' }}>
            {branches.map((branch) => (
              <motion.div
                key={branch.id}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                style={{
                  background: 'rgba(255, 255, 255, 0.05)',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  borderRadius: '8px',
                  padding: '16px',
                }}
              >
                {/* Branch Name */}
                <h3 style={{ fontSize: '16px', fontWeight: 'bold', margin: '0 0 12px 0' }}>
                  {branch.name}
                </h3>

                {/* Location */}
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', marginBottom: '8px' }}>
                  <MapPin size={16} style={{ color: '#6496ff', marginTop: '2px', flexShrink: 0 }} />
                  <span style={{ fontSize: '14px', color: '#a0a0b0' }}>{branch.location}</span>
                </div>

                {/* Code */}
                <div
                  style={{
                    background: 'rgba(0, 255, 136, 0.1)',
                    border: '1px solid rgba(0, 255, 136, 0.3)',
                    borderRadius: '4px',
                    padding: '8px',
                    marginBottom: '12px',
                    fontSize: '12px',
                    color: '#00ff88',
                    fontFamily: 'monospace',
                    textAlign: 'center',
                  }}
                >
                  {branch.code}
                </div>

                {/* Managers */}
                {branch.managers && branch.managers.length > 0 && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                    <Users size={16} style={{ color: '#6496ff' }} />
                    <span style={{ fontSize: '12px', color: '#a0a0b0' }}>
                      {branch.managers.length} manager{branch.managers.length !== 1 ? 's' : ''}
                    </span>
                  </div>
                )}

                {/* Actions */}
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    onClick={() => {
                      store.setCurrentBranch(branch.id);
                      setMessage({ type: 'success', text: `✅ Cabang "${branch.name}" dipilih` });
                      setTimeout(() => setMessage(null), 3000);
                    }}
                    disabled={isLoading}
                    style={{
                      flex: 1,
                      padding: '8px',
                      background: store.currentBranch === branch.id ? 'rgba(0, 255, 136, 0.3)' : 'rgba(0, 255, 136, 0.2)',
                      border: store.currentBranch === branch.id ? '1px solid #00ff88' : '1px solid rgba(0, 255, 136, 0.5)',
                      borderRadius: '4px',
                      color: '#00ff88',
                      fontSize: '12px',
                      fontWeight: '500',
                      cursor: isLoading ? 'not-allowed' : 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '4px',
                      opacity: isLoading ? 0.5 : 1,
                    }}
                  >
                    {store.currentBranch === branch.id ? '✓ Dipilih' : 'Pilih'}
                  </button>
                  <button
                    onClick={() => handleEditBranch(branch)}
                    disabled={isLoading}
                    style={{
                      flex: 1,
                      padding: '8px',
                      background: 'rgba(100, 150, 255, 0.2)',
                      border: '1px solid rgba(100, 150, 255, 0.5)',
                      borderRadius: '4px',
                      color: '#6496ff',
                      fontSize: '12px',
                      fontWeight: '500',
                      cursor: isLoading ? 'not-allowed' : 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '4px',
                      opacity: isLoading ? 0.5 : 1,
                    }}
                  >
                    <Edit2 size={14} />
                    Edit
                  </button>
                  <button
                    onClick={() => handleDeleteBranch(branch.id)}
                    disabled={isLoading}
                    style={{
                      flex: 1,
                      padding: '8px',
                      background: 'rgba(255, 107, 107, 0.2)',
                      border: '1px solid rgba(255, 107, 107, 0.5)',
                      borderRadius: '4px',
                      color: '#ff6b6b',
                      fontSize: '12px',
                      fontWeight: '500',
                      cursor: isLoading ? 'not-allowed' : 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '4px',
                      opacity: isLoading ? 0.5 : 1,
                    }}
                  >
                    <Trash2 size={14} />
                    Hapus
                  </button>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </motion.div>
    </div>
  );
};

export default Branches;
