import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, X, Edit2, Trash2, DollarSign, TrendingUp, Calendar, Filter, Download } from 'lucide-react';
import { useStore } from '@/store/useStore';
import type { Expense, ExpenseCategory } from '@/types';
import LicenseCountdownBadge from '@/components/LicenseCountdownBadge';
import { useNotification } from '@/components/NotificationProvider';

const EXPENSE_CATEGORIES: { value: ExpenseCategory; label: string; icon: string; color: string }[] = [
  { value: 'operational', label: 'Operasional', icon: '⚙️', color: '#00ff88' },
  { value: 'material', label: 'Bahan Baku', icon: '📦', color: '#3D96F7' },
  { value: 'petty_cash', label: 'Petty Cash', icon: '💵', color: '#FFD700' },
  { value: 'maintenance', label: 'Maintenance', icon: '🔧', color: '#FF6B35' },
  { value: 'utilities', label: 'Utilitas', icon: '💡', color: '#00d4ff' },
  { value: 'other', label: 'Lainnya', icon: '📝', color: '#a0a0b0' },
];

export default function Expenses() {
  const { currentUser, storage, currentBranch } = useStore();
  const { notify } = useNotification();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedExpense, setSelectedExpense] = useState<Expense | null>(null);
  const [loading, setLoading] = useState(true);
  const [filterCategory, setFilterCategory] = useState<ExpenseCategory | 'all'>('all');
  const [filterMonth, setFilterMonth] = useState(new Date().toISOString().slice(0, 7));

  useEffect(() => {
    loadExpenses();
  }, [filterMonth]);

  const loadExpenses = async () => {
    try {
      if (storage && currentBranch) {
        const [startDate, endDate] = getMonthDateRange(filterMonth);
        const data = await storage.getExpensesByDateRange(startDate, endDate, currentBranch);
        setExpenses(data);
      }
    } catch (error) {
      console.error('Failed to load expenses:', error);
      notify({
        type: 'error',
        message: 'Gagal memuat data pengeluaran',
      });
    } finally {
      setLoading(false);
    }
  };

  const getMonthDateRange = (monthStr: string) => {
    const [year, month] = monthStr.split('-');
    const startDate = `${year}-${month}-01`;
    const endDate = new Date(parseInt(year), parseInt(month), 0).toISOString().split('T')[0];
    return [startDate, endDate];
  };

  const handleCreate = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    
    if (!currentBranch) {
      notify({
        type: 'error',
        message: 'Pilih cabang terlebih dahulu',
      });
      return;
    }

    const expenseData = {
      category: formData.get('category') as ExpenseCategory,
      description: formData.get('description') as string,
      amount: parseFloat(formData.get('amount') as string),
      paymentMethod: formData.get('paymentMethod') as Expense['paymentMethod'],
      reference: formData.get('reference') as string || undefined,
      notes: formData.get('notes') as string || undefined,
      userId: currentUser?.id || '',
      userName: currentUser?.username || '',
      branchId: currentBranch,
    };

    try {
      if (storage) {
        const newExpense = await storage.createExpense(expenseData);
        
        // Log expense create
        if (currentUser) {
          await storage.createActivityLog({
            category: 'expense',
            action: 'create',
            description: `Tambah pengeluaran: ${expenseData.description} (${expenseData.amount})`,
            userId: currentUser.id,
            userName: currentUser.username,
            branchId: currentBranch,
            details: {
              expenseId: newExpense.id,
              category: expenseData.category,
              amount: expenseData.amount,
              paymentMethod: expenseData.paymentMethod,
            },
          });
        }
        
        await loadExpenses();
        setShowCreateModal(false);
        (e.target as HTMLFormElement).reset();
        notify({
          type: 'success',
          message: 'Pengeluaran berhasil ditambahkan',
        });
      }
    } catch (error) {
      console.error('Failed to create expense:', error);
      notify({
        type: 'error',
        message: 'Gagal menambahkan pengeluaran',
      });
    }
  };

  const handleUpdate = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedExpense || !currentBranch) return;

    const formData = new FormData(e.currentTarget);
    const expenseData = {
      category: formData.get('category') as ExpenseCategory,
      description: formData.get('description') as string,
      amount: parseFloat(formData.get('amount') as string),
      paymentMethod: formData.get('paymentMethod') as Expense['paymentMethod'],
      reference: formData.get('reference') as string || undefined,
      notes: formData.get('notes') as string || undefined,
    };

    try {
      if (storage && currentUser) {
        const oldExpense = { ...selectedExpense };
        await storage.updateExpense(selectedExpense.id, expenseData);
        
        // Log expense update
        await storage.createActivityLog({
          category: 'expense',
          action: 'update',
          description: `Update pengeluaran: ${expenseData.description}`,
          userId: currentUser.id,
          userName: currentUser.username,
          branchId: currentBranch,
          details: {
            expenseId: selectedExpense.id,
            previousValue: oldExpense,
            newValue: { ...oldExpense, ...expenseData },
          },
        });
        
        await loadExpenses();
        setShowEditModal(false);
        setSelectedExpense(null);
        notify({
          type: 'success',
          message: 'Pengeluaran berhasil diperbarui',
        });
      }
    } catch (error) {
      console.error('Failed to update expense:', error);
      notify({
        type: 'error',
        message: 'Gagal memperbarui pengeluaran',
      });
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Yakin ingin menghapus pengeluaran ini?')) return;

    try {
      const expense = expenses.find(e => e.id === id);
      if (storage && currentUser && currentBranch && expense) {
        await storage.deleteExpense(id);
        
        // Log expense delete
        await storage.createActivityLog({
          category: 'expense',
          action: 'delete',
          description: `Hapus pengeluaran: ${expense.description}`,
          userId: currentUser.id,
          userName: currentUser.username,
          branchId: currentBranch,
          details: {
            expenseId: id,
            previousValue: expense,
          },
        });
        
        await loadExpenses();
        notify({
          type: 'success',
          message: 'Pengeluaran berhasil dihapus',
        });
      }
    } catch (error) {
      console.error('Failed to delete expense:', error);
      notify({
        type: 'error',
        message: 'Gagal menghapus pengeluaran',
      });
    }
  };

  const getCategoryInfo = (category: ExpenseCategory) => {
    return EXPENSE_CATEGORIES.find(c => c.value === category);
  };

  const filteredExpenses = filterCategory === 'all' 
    ? expenses 
    : expenses.filter(e => e.category === filterCategory);

  const totalExpenses = filteredExpenses.reduce((sum, e) => sum + e.amount, 0);
  const categoryTotals = EXPENSE_CATEGORIES.map(cat => ({
    ...cat,
    total: expenses.filter(e => e.category === cat.value).reduce((sum, e) => sum + e.amount, 0),
  }));

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '400px' }}>
        <div style={{ color: '#a0a0b0' }}>Loading...</div>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: '1600px', margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '32px', flexWrap: 'wrap', gap: '16px' }}>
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
            Pengeluaran & Operasional
          </h1>
          <p style={{ color: '#a0a0b0', fontSize: '16px' }}>Kelola pengeluaran operasional, bahan, dan petty cash</p>
        </div>
        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
          <LicenseCountdownBadge />
          <button className="btn btn-primary" onClick={() => setShowCreateModal(true)}>
            <Plus size={18} />
            Tambah Pengeluaran
          </button>
        </div>
      </div>

      {/* Category Summary */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '16px', marginBottom: '32px' }}>
        {categoryTotals.map((cat) => (
          <motion.div
            key={cat.value}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="card"
            onClick={() => setFilterCategory(filterCategory === cat.value ? 'all' : cat.value)}
            style={{
              padding: '16px',
              background: filterCategory === cat.value ? `${cat.color}20` : 'var(--bg-tertiary)',
              border: `2px solid ${filterCategory === cat.value ? cat.color : 'var(--border-color)'}`,
              cursor: 'pointer',
              transition: 'all 0.2s',
            }}
          >
            <div style={{ fontSize: '24px', marginBottom: '8px' }}>{cat.icon}</div>
            <div style={{ fontSize: '12px', color: '#a0a0b0', marginBottom: '4px' }}>{cat.label}</div>
            <div style={{ fontSize: '18px', fontWeight: 700, color: cat.color }}>
              Rp {cat.total.toLocaleString('id-ID')}
            </div>
          </motion.div>
        ))}
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: '12px', marginBottom: '24px', flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Calendar size={18} color="#a0a0b0" />
          <input
            type="month"
            value={filterMonth}
            onChange={(e) => setFilterMonth(e.target.value)}
            className="input"
            style={{ width: '150px' }}
          />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginLeft: 'auto' }}>
          <TrendingUp size={18} color="#00ff88" />
          <span style={{ fontSize: '16px', fontWeight: 600, color: '#00ff88' }}>
            Total: Rp {totalExpenses.toLocaleString('id-ID')}
          </span>
        </div>
      </div>

      {/* Expenses Table */}
      <div className="card" style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ borderBottom: '2px solid var(--border-color)' }}>
              <th style={{ padding: '12px', textAlign: 'left', color: '#a0a0b0', fontSize: '12px', fontWeight: 600 }}>Tanggal</th>
              <th style={{ padding: '12px', textAlign: 'left', color: '#a0a0b0', fontSize: '12px', fontWeight: 600 }}>Kategori</th>
              <th style={{ padding: '12px', textAlign: 'left', color: '#a0a0b0', fontSize: '12px', fontWeight: 600 }}>Deskripsi</th>
              <th style={{ padding: '12px', textAlign: 'left', color: '#a0a0b0', fontSize: '12px', fontWeight: 600 }}>Metode</th>
              <th style={{ padding: '12px', textAlign: 'right', color: '#a0a0b0', fontSize: '12px', fontWeight: 600 }}>Jumlah</th>
              <th style={{ padding: '12px', textAlign: 'left', color: '#a0a0b0', fontSize: '12px', fontWeight: 600 }}>User</th>
              <th style={{ padding: '12px', textAlign: 'center', color: '#a0a0b0', fontSize: '12px', fontWeight: 600 }}>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {filteredExpenses.length > 0 ? (
              filteredExpenses.map((expense) => {
                const catInfo = getCategoryInfo(expense.category);
                return (
                  <tr key={expense.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                    <td style={{ padding: '12px', color: '#fff', fontSize: '13px' }}>
                      {new Date(expense.createdAt).toLocaleDateString('id-ID')}
                    </td>
                    <td style={{ padding: '12px', color: '#fff', fontSize: '13px' }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span>{catInfo?.icon}</span>
                        {catInfo?.label}
                      </span>
                    </td>
                    <td style={{ padding: '12px', color: '#fff', fontSize: '13px' }}>
                      {expense.description}
                      {expense.reference && <div style={{ fontSize: '11px', color: '#a0a0b0' }}>Ref: {expense.reference}</div>}
                    </td>
                    <td style={{ padding: '12px', color: '#fff', fontSize: '13px' }}>
                      <span style={{ 
                        background: 'rgba(0, 255, 136, 0.2)', 
                        color: '#00ff88', 
                        padding: '4px 8px', 
                        borderRadius: '4px',
                        fontSize: '11px',
                        fontWeight: 600
                      }}>
                        {expense.paymentMethod}
                      </span>
                    </td>
                    <td style={{ padding: '12px', color: '#00ff88', fontSize: '13px', fontWeight: 600, textAlign: 'right' }}>
                      Rp {expense.amount.toLocaleString('id-ID')}
                    </td>
                    <td style={{ padding: '12px', color: '#a0a0b0', fontSize: '13px' }}>
                      {expense.userName}
                    </td>
                    <td style={{ padding: '12px', textAlign: 'center' }}>
                      <div style={{ display: 'flex', gap: '8px', justifyContent: 'center' }}>
                        <button
                          className="btn btn-secondary"
                          onClick={() => {
                            setSelectedExpense(expense);
                            setShowEditModal(true);
                          }}
                          style={{ padding: '6px', minWidth: 'auto' }}
                        >
                          <Edit2 size={14} />
                        </button>
                        <button
                          className="btn btn-danger"
                          onClick={() => handleDelete(expense.id)}
                          style={{ padding: '6px', minWidth: 'auto' }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={7} style={{ padding: '40px', textAlign: 'center', color: '#606070' }}>
                  Belum ada pengeluaran untuk periode ini
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Create Modal */}
      <AnimatePresence>
        {showCreateModal && (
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
              alignItems: 'flex-start',
              justifyContent: 'center',
              zIndex: 1000,
              padding: '20px',
              overflowY: 'auto',
            }}
            onClick={() => setShowCreateModal(false)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="card"
              style={{ maxWidth: '500px', width: '100%', maxHeight: '85vh', overflowY: 'auto', marginTop: '20px', marginBottom: '20px' }}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
                <h2 style={{ fontSize: '24px', fontWeight: 700 }}>Tambah Pengeluaran</h2>
                <button
                  className="btn btn-secondary"
                  onClick={() => setShowCreateModal(false)}
                  style={{ padding: '8px', minWidth: 'auto' }}
                >
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleCreate}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  <div>
                    <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: 500 }}>
                      Kategori *
                    </label>
                    <select name="category" className="input" required>
                      <option value="">Pilih Kategori</option>
                      {EXPENSE_CATEGORIES.map(cat => (
                        <option key={cat.value} value={cat.value}>
                          {cat.icon} {cat.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: 500 }}>
                      Deskripsi *
                    </label>
                    <input
                      type="text"
                      name="description"
                      className="input"
                      required
                      placeholder="Contoh: Beli bahan baku kopi"
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: 500 }}>
                      Jumlah *
                    </label>
                    <input
                      type="number"
                      name="amount"
                      className="input"
                      min="0"
                      step="0.01"
                      required
                      placeholder="0"
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: 500 }}>
                      Metode Pembayaran *
                    </label>
                    <select name="paymentMethod" className="input" required>
                      <option value="">Pilih Metode</option>
                      <option value="cash">Tunai</option>
                      <option value="card">Kartu Kredit</option>
                      <option value="debit">Kartu Debit</option>
                      <option value="transfer">Transfer</option>
                      <option value="check">Cek</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: 500 }}>
                      Referensi (opsional)
                    </label>
                    <input
                      type="text"
                      name="reference"
                      className="input"
                      placeholder="Nomor invoice, PO, dll"
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: 500 }}>
                      Catatan (opsional)
                    </label>
                    <textarea
                      name="notes"
                      className="input"
                      placeholder="Catatan tambahan"
                      rows={3}
                    />
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '12px', marginTop: '24px' }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setShowCreateModal(false)}
                    style={{ flex: 1 }}
                  >
                    Batal
                  </button>
                  <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>
                    <Plus size={18} />
                    Tambah
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Edit Modal */}
      <AnimatePresence>
        {showEditModal && selectedExpense && (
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
              alignItems: 'flex-start',
              justifyContent: 'center',
              zIndex: 1000,
              padding: '20px',
              overflowY: 'auto',
            }}
            onClick={() => {
              setShowEditModal(false);
              setSelectedExpense(null);
            }}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="card"
              style={{ maxWidth: '500px', width: '100%', maxHeight: '85vh', overflowY: 'auto', marginTop: '20px', marginBottom: '20px' }}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
                <h2 style={{ fontSize: '24px', fontWeight: 700 }}>Edit Pengeluaran</h2>
                <button
                  className="btn btn-secondary"
                  onClick={() => {
                    setShowEditModal(false);
                    setSelectedExpense(null);
                  }}
                  style={{ padding: '8px', minWidth: 'auto' }}
                >
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleUpdate}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  <div>
                    <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: 500 }}>
                      Kategori *
                    </label>
                    <select name="category" className="input" required defaultValue={selectedExpense.category}>
                      {EXPENSE_CATEGORIES.map(cat => (
                        <option key={cat.value} value={cat.value}>
                          {cat.icon} {cat.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: 500 }}>
                      Deskripsi *
                    </label>
                    <input
                      type="text"
                      name="description"
                      className="input"
                      required
                      defaultValue={selectedExpense.description}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: 500 }}>
                      Jumlah *
                    </label>
                    <input
                      type="number"
                      name="amount"
                      className="input"
                      min="0"
                      step="0.01"
                      required
                      defaultValue={selectedExpense.amount}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: 500 }}>
                      Metode Pembayaran *
                    </label>
                    <select name="paymentMethod" className="input" required defaultValue={selectedExpense.paymentMethod}>
                      <option value="cash">Tunai</option>
                      <option value="card">Kartu Kredit</option>
                      <option value="debit">Kartu Debit</option>
                      <option value="transfer">Transfer</option>
                      <option value="check">Cek</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: 500 }}>
                      Referensi (opsional)
                    </label>
                    <input
                      type="text"
                      name="reference"
                      className="input"
                      defaultValue={selectedExpense.reference || ''}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: 500 }}>
                      Catatan (opsional)
                    </label>
                    <textarea
                      name="notes"
                      className="input"
                      defaultValue={selectedExpense.notes || ''}
                      rows={3}
                    />
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '12px', marginTop: '24px' }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => {
                      setShowEditModal(false);
                      setSelectedExpense(null);
                    }}
                    style={{ flex: 1 }}
                  >
                    Batal
                  </button>
                  <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>
                    <Edit2 size={18} />
                    Update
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
