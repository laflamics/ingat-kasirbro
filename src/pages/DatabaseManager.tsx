import React, { useState, useMemo } from 'react';
import { useStore } from '@/store/useStore';
import { Download, Upload, Trash2, RefreshCw, Database, AlertCircle, CheckCircle, X } from 'lucide-react';

interface DataStats {
  users: number;
  products: number;
  categories: number;
  orders: number;
  totalSize: string;
}

export default function DatabaseManager() {
  const { storage, users, products, categories, orders, deleteUser, deleteProduct, deleteCategory, deleteOrder } = useStore();
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' | 'info' }>({ text: '', type: 'info' });
  const [selectedTable, setSelectedTable] = useState<string | null>(null);
  const [isMobile, setIsMobile] = React.useState(window.innerWidth < 768);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  React.useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleToggleCheckbox = (id: string) => {
    const newSelected = new Set(selectedIds);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedIds(newSelected);
  };

  const handleSelectAll = () => {
    if (selectedTable === 'users') {
      if (selectedIds.size === users.length) {
        setSelectedIds(new Set());
      } else {
        setSelectedIds(new Set(users.map(u => u.id)));
      }
    } else if (selectedTable === 'products') {
      if (selectedIds.size === products.length) {
        setSelectedIds(new Set());
      } else {
        setSelectedIds(new Set(products.map(p => p.id)));
      }
    } else if (selectedTable === 'categories') {
      if (selectedIds.size === categories.length) {
        setSelectedIds(new Set());
      } else {
        setSelectedIds(new Set(categories.map(c => c.id)));
      }
    } else if (selectedTable === 'orders') {
      if (selectedIds.size === orders.length) {
        setSelectedIds(new Set());
      } else {
        setSelectedIds(new Set(orders.map(o => o.id)));
      }
    }
  };



  // Calculate data statistics
  const stats = useMemo((): DataStats => {
    const estimateSize = (count: number, avgSize: number) => {
      const bytes = count * avgSize;
      if (bytes < 1024) return `${bytes} B`;
      if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
      return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
    };

    const totalBytes =
      users.length * 500 +
      products.length * 800 +
      categories.length * 200 +
      orders.length * 1500;

    return {
      users: users.length,
      products: products.length,
      categories: categories.length,
      orders: orders.length,
      totalSize: estimateSize(totalBytes, 1),
    };
  }, [users, products, categories, orders]);

  const handleExportDatabase = async () => {
    try {
      setLoading(true);
      if (!storage) throw new Error('Storage tidak tersedia');

      const snapshot = await storage.exportSnapshot();
      const dataStr = JSON.stringify(snapshot, null, 2);
      const dataBlob = new Blob([dataStr], { type: 'application/json' });
      const url = URL.createObjectURL(dataBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `database-backup-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      setMessage({ text: '✓ Database berhasil di-export', type: 'success' });
      setTimeout(() => setMessage({ text: '', type: 'info' }), 3000);
    } catch (error) {
      setMessage({ text: `✗ Error: ${error instanceof Error ? error.message : 'Unknown error'}`, type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const handleImportDatabase = async (event: React.ChangeEvent<HTMLInputElement>) => {
    try {
      setLoading(true);
      const file = event.target.files?.[0];
      if (!file) return;

      const text = await file.text();
      const snapshot = JSON.parse(text);

      if (!storage) throw new Error('Storage tidak tersedia');
      await storage.importSnapshot(snapshot);

      setMessage({ text: '✓ Database berhasil di-import', type: 'success' });
      setTimeout(() => setMessage({ text: '', type: 'info' }), 3000);
    } catch (error) {
      setMessage({ text: `✗ Error: ${error instanceof Error ? error.message : 'Unknown error'}`, type: 'error' });
    } finally {
      setLoading(false);
      event.target.value = '';
    }
  };

  const handleClearDatabase = async () => {
    if (!window.confirm('⚠️ Apakah Anda yakin ingin menghapus semua data? Tindakan ini tidak dapat dibatalkan!')) {
      return;
    }

    try {
      setLoading(true);
      if (!storage) throw new Error('Storage tidak tersedia');
      if (storage.clearAllData) {
        await storage.clearAllData();
      }
      setMessage({ text: '✓ Database berhasil dihapus', type: 'success' });
      setTimeout(() => setMessage({ text: '', type: 'info' }), 3000);
    } catch (error) {
      setMessage({ text: `✗ Error: ${error instanceof Error ? error.message : 'Unknown error'}`, type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteSingle = (id: string, type: string) => {
    if (!window.confirm('Apakah Anda yakin ingin menghapus item ini?')) {
      return;
    }

    try {
      switch (type) {
        case 'users':
          deleteUser(id);
          break;
        case 'products':
          deleteProduct(id);
          break;
        case 'categories':
          deleteCategory(id);
          break;
        case 'orders':
          deleteOrder(id);
          break;
      }
      setMessage({ text: '✓ Item berhasil dihapus', type: 'success' });
      setTimeout(() => setMessage({ text: '', type: 'info' }), 3000);
    } catch (error) {
      setMessage({ text: `✗ Error: ${error instanceof Error ? error.message : 'Unknown error'}`, type: 'error' });
    }
  };

  const handleDeleteSelected = () => {
    if (selectedIds.size === 0) {
      setMessage({ text: '✗ Pilih minimal 1 item untuk dihapus', type: 'error' });
      setTimeout(() => setMessage({ text: '', type: 'info' }), 3000);
      return;
    }

    if (!window.confirm(`Apakah Anda yakin ingin menghapus ${selectedIds.size} item?`)) {
      return;
    }

    try {
      selectedIds.forEach((id) => {
        switch (selectedTable) {
          case 'users':
            deleteUser(id);
            break;
          case 'products':
            deleteProduct(id);
            break;
          case 'categories':
            deleteCategory(id);
            break;
          case 'orders':
            deleteOrder(id);
            break;
        }
      });
      setSelectedIds(new Set());
      setMessage({ text: `✓ ${selectedIds.size} item berhasil dihapus`, type: 'success' });
      setTimeout(() => setMessage({ text: '', type: 'info' }), 3000);
    } catch (error) {
      setMessage({ text: `✗ Error: ${error instanceof Error ? error.message : 'Unknown error'}`, type: 'error' });
    }
  };

  const toggleSelectId = (id: string) => {
    const newSelected = new Set(selectedIds);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedIds(newSelected);
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === 0) {
      const allIds = new Set<string>();
      switch (selectedTable) {
        case 'users':
          users.forEach((u) => allIds.add(u.id));
          break;
        case 'products':
          products.forEach((p) => allIds.add(p.id));
          break;
        case 'categories':
          categories.forEach((c) => allIds.add(c.id));
          break;
        case 'orders':
          orders.forEach((o) => allIds.add(o.id));
          break;
      }
      setSelectedIds(allIds);
    } else {
      setSelectedIds(new Set());
    }
  };

  const containerStyle: React.CSSProperties = {
    padding: isMobile ? '16px' : '32px',
    backgroundColor: 'var(--bg-primary)',
    minHeight: '100vh',
    color: 'var(--text-primary)',
  };

  const headerStyle: React.CSSProperties = {
    marginBottom: '32px',
  };

  const titleStyle: React.CSSProperties = {
    fontSize: '28px',
    fontWeight: 'bold',
    marginBottom: '8px',
    background: 'linear-gradient(135deg, #00ff88 0%, #00d4ff 100%)',
    WebkitBackgroundClip: 'text',
    WebkitTextFillColor: 'transparent',
  };

  const subtitleStyle: React.CSSProperties = {
    fontSize: '14px',
    color: 'var(--text-secondary)',
    margin: 0,
  };

  const messageStyle: React.CSSProperties = {
    padding: '12px 16px',
    borderRadius: '8px',
    marginBottom: '24px',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    fontSize: '14px',
    fontWeight: '500',
  };

  const messageSuccessStyle: React.CSSProperties = {
    ...messageStyle,
    backgroundColor: 'rgba(0, 255, 136, 0.1)',
    color: '#00ff88',
    border: '1px solid #00ff88',
  };

  const messageErrorStyle: React.CSSProperties = {
    ...messageStyle,
    backgroundColor: 'rgba(255, 68, 68, 0.1)',
    color: '#ff4444',
    border: '1px solid #ff4444',
  };

  const statsGridStyle: React.CSSProperties = {
    display: 'grid',
    gridTemplateColumns: isMobile ? '1fr 1fr' : 'repeat(4, 1fr)',
    gap: '16px',
    marginBottom: '32px',
  };

  const statCardStyle: React.CSSProperties = {
    backgroundColor: 'var(--bg-secondary)',
    border: '1px solid var(--border-color)',
    borderRadius: '12px',
    padding: '20px',
    textAlign: 'center',
    cursor: 'pointer',
    transition: 'all 0.2s ease',
  };

  const statValueStyle: React.CSSProperties = {
    fontSize: '28px',
    fontWeight: 'bold',
    color: '#00ff88',
    marginBottom: '8px',
  };

  const statLabelStyle: React.CSSProperties = {
    fontSize: '12px',
    color: 'var(--text-secondary)',
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
  };

  const actionsGridStyle: React.CSSProperties = {
    display: 'grid',
    gridTemplateColumns: isMobile ? '1fr' : 'repeat(2, 1fr)',
    gap: '16px',
    marginBottom: '32px',
  };

  const actionCardStyle: React.CSSProperties = {
    backgroundColor: 'var(--bg-secondary)',
    border: '1px solid var(--border-color)',
    borderRadius: '12px',
    padding: '24px',
  };

  const actionTitleStyle: React.CSSProperties = {
    fontSize: '16px',
    fontWeight: '600',
    marginBottom: '12px',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    color: '#00ff88',
  };

  const actionDescStyle: React.CSSProperties = {
    fontSize: '13px',
    color: 'var(--text-secondary)',
    marginBottom: '16px',
    lineHeight: '1.5',
  };

  const buttonStyle: React.CSSProperties = {
    padding: '10px 16px',
    backgroundColor: 'rgba(0, 255, 136, 0.1)',
    border: '1px solid #00ff88',
    borderRadius: '8px',
    color: '#00ff88',
    cursor: 'pointer',
    fontWeight: '600',
    fontSize: '14px',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    transition: 'all 0.2s ease',
    width: '100%',
    justifyContent: 'center',
  };

  const buttonDangerStyle: React.CSSProperties = {
    ...buttonStyle,
    backgroundColor: 'rgba(255, 68, 68, 0.1)',
    border: '1px solid #ff4444',
    color: '#ff4444',
  };

  const infoBoxStyle: React.CSSProperties = {
    backgroundColor: 'var(--bg-secondary)',
    border: '1px solid var(--border-color)',
    borderRadius: '12px',
    padding: '20px',
    marginBottom: '32px',
  };

  const infoTitleStyle: React.CSSProperties = {
    fontSize: '14px',
    fontWeight: '600',
    marginBottom: '12px',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    color: '#00d4ff',
  };

  const infoTextStyle: React.CSSProperties = {
    fontSize: '13px',
    color: 'var(--text-secondary)',
    lineHeight: '1.6',
    margin: 0,
  };

  const tableCardStyle: React.CSSProperties = {
    ...infoBoxStyle,
    marginBottom: '32px',
  };

  const tableHeaderStyle: React.CSSProperties = {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '16px',
  };

  const tableHeaderTitleStyle: React.CSSProperties = {
    fontSize: '16px',
    fontWeight: '600',
    color: '#00ff88',
  };

  const closeButtonStyle: React.CSSProperties = {
    background: 'none',
    border: 'none',
    color: '#00ff88',
    cursor: 'pointer',
    padding: '4px',
  };

  const renderTableContent = () => {
    switch (selectedTable) {
      case 'users':
        return (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ borderBottom: '2px solid var(--border-color)' }}>
                <th style={{ textAlign: 'center', padding: '12px', color: '#00ff88', width: '40px' }}>
                  <input
                    type="checkbox"
                    checked={selectedIds.size === users.length && users.length > 0}
                    onChange={handleSelectAll}
                    style={{ cursor: 'pointer' }}
                  />
                </th>
                <th style={{ textAlign: 'left', padding: '12px', color: '#00ff88' }}>Username</th>
                <th style={{ textAlign: 'left', padding: '12px', color: '#00ff88' }}>Name</th>
                <th style={{ textAlign: 'left', padding: '12px', color: '#00ff88' }}>Role</th>
                <th style={{ textAlign: 'left', padding: '12px', color: '#00ff88' }}>Email</th>
                <th style={{ textAlign: 'center', padding: '12px', color: '#00ff88', width: '60px' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <td style={{ textAlign: 'center', padding: '12px' }}>
                    <input
                      type="checkbox"
                      checked={selectedIds.has(user.id)}
                      onChange={() => handleToggleCheckbox(user.id)}
                      style={{ cursor: 'pointer' }}
                    />
                  </td>
                  <td style={{ padding: '12px' }}>{user.username}</td>
                  <td style={{ padding: '12px' }}>{user.name || '-'}</td>
                  <td style={{ padding: '12px', textTransform: 'capitalize', color: '#00d4ff' }}>{user.role}</td>
                  <td style={{ padding: '12px' }}>{user.email}</td>
                  <td style={{ textAlign: 'center', padding: '12px' }}>
                    <button
                      onClick={() => handleDeleteSingle(user.id, 'users')}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#ff4444',
                        cursor: 'pointer',
                        fontSize: '16px',
                        padding: '4px 8px',
                      }}
                      title="Delete"
                    >
                      🗑️
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        );
      case 'products':
        return (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ borderBottom: '2px solid var(--border-color)' }}>
                <th style={{ textAlign: 'center', padding: '12px', color: '#00ff88', width: '40px' }}>
                  <input
                    type="checkbox"
                    checked={selectedIds.size === products.length && products.length > 0}
                    onChange={handleSelectAll}
                    style={{ cursor: 'pointer' }}
                  />
                </th>
                <th style={{ textAlign: 'left', padding: '12px', color: '#00ff88' }}>Name</th>
                <th style={{ textAlign: 'left', padding: '12px', color: '#00ff88' }}>Category</th>
                <th style={{ textAlign: 'left', padding: '12px', color: '#00ff88' }}>Price</th>
                <th style={{ textAlign: 'left', padding: '12px', color: '#00ff88' }}>Stock</th>
                <th style={{ textAlign: 'center', padding: '12px', color: '#00ff88', width: '60px' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {products.map((product) => (
                <tr key={product.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <td style={{ textAlign: 'center', padding: '12px' }}>
                    <input
                      type="checkbox"
                      checked={selectedIds.has(product.id)}
                      onChange={() => handleToggleCheckbox(product.id)}
                      style={{ cursor: 'pointer' }}
                    />
                  </td>
                  <td style={{ padding: '12px' }}>{product.name}</td>
                  <td style={{ padding: '12px' }}>{product.category}</td>
                  <td style={{ padding: '12px', color: '#00d4ff' }}>Rp {product.price.toLocaleString('id-ID')}</td>
                  <td style={{ padding: '12px' }}>{product.stock}</td>
                  <td style={{ textAlign: 'center', padding: '12px' }}>
                    <button
                      onClick={() => handleDeleteSingle(product.id, 'products')}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#ff4444',
                        cursor: 'pointer',
                        fontSize: '16px',
                        padding: '4px 8px',
                      }}
                      title="Delete"
                    >
                      🗑️
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        );
      case 'categories':
        return (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ borderBottom: '2px solid var(--border-color)' }}>
                <th style={{ textAlign: 'center', padding: '12px', color: '#00ff88', width: '40px' }}>
                  <input
                    type="checkbox"
                    checked={selectedIds.size === categories.length && categories.length > 0}
                    onChange={handleSelectAll}
                    style={{ cursor: 'pointer' }}
                  />
                </th>
                <th style={{ textAlign: 'left', padding: '12px', color: '#00ff88' }}>Name</th>
                <th style={{ textAlign: 'left', padding: '12px', color: '#00ff88' }}>Icon</th>
                <th style={{ textAlign: 'center', padding: '12px', color: '#00ff88', width: '60px' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {categories.map((cat) => (
                <tr key={cat.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <td style={{ textAlign: 'center', padding: '12px' }}>
                    <input
                      type="checkbox"
                      checked={selectedIds.has(cat.id)}
                      onChange={() => handleToggleCheckbox(cat.id)}
                      style={{ cursor: 'pointer' }}
                    />
                  </td>
                  <td style={{ padding: '12px' }}>{cat.name}</td>
                  <td style={{ padding: '12px' }}>{cat.icon || '-'}</td>
                  <td style={{ textAlign: 'center', padding: '12px' }}>
                    <button
                      onClick={() => handleDeleteSingle(cat.id, 'categories')}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#ff4444',
                        cursor: 'pointer',
                        fontSize: '16px',
                        padding: '4px 8px',
                      }}
                      title="Delete"
                    >
                      🗑️
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        );
      case 'orders':
        return (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ borderBottom: '2px solid var(--border-color)' }}>
                <th style={{ textAlign: 'center', padding: '12px', color: '#00ff88', width: '40px' }}>
                  <input
                    type="checkbox"
                    checked={selectedIds.size === orders.length && orders.length > 0}
                    onChange={handleSelectAll}
                    style={{ cursor: 'pointer' }}
                  />
                </th>
                <th style={{ textAlign: 'left', padding: '12px', color: '#00ff88' }}>User</th>
                <th style={{ textAlign: 'left', padding: '12px', color: '#00ff88' }}>Total</th>
                <th style={{ textAlign: 'left', padding: '12px', color: '#00ff88' }}>Items</th>
                <th style={{ textAlign: 'left', padding: '12px', color: '#00ff88' }}>Date</th>
                <th style={{ textAlign: 'center', padding: '12px', color: '#00ff88', width: '60px' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <td style={{ textAlign: 'center', padding: '12px' }}>
                    <input
                      type="checkbox"
                      checked={selectedIds.has(order.id)}
                      onChange={() => handleToggleCheckbox(order.id)}
                      style={{ cursor: 'pointer' }}
                    />
                  </td>
                  <td style={{ padding: '12px' }}>{order.userName}</td>
                  <td style={{ padding: '12px', color: '#00d4ff' }}>Rp {order.total.toLocaleString('id-ID')}</td>
                  <td style={{ padding: '12px' }}>{order.items.length}</td>
                  <td style={{ padding: '12px' }}>{new Date(order.createdAt).toLocaleDateString('id-ID')}</td>
                  <td style={{ textAlign: 'center', padding: '12px' }}>
                    <button
                      onClick={() => handleDeleteSingle(order.id, 'orders')}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#ff4444',
                        cursor: 'pointer',
                        fontSize: '16px',
                        padding: '4px 8px',
                      }}
                      title="Delete"
                    >
                      🗑️
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        );
      default:
        return null;
    }
  };

  return (
    <div style={containerStyle}>
      {/* Header */}
      <div style={headerStyle}>
        <h1 style={titleStyle}>💾 Database Manager</h1>
        <p style={subtitleStyle}>Kelola backup, import, dan ekspor data aplikasi</p>
      </div>

      {/* Message */}
      {message.text && (
        <div style={message.type === 'success' ? messageSuccessStyle : messageErrorStyle}>
          {message.type === 'success' ? <CheckCircle size={18} /> : <AlertCircle size={18} />}
          {message.text}
        </div>
      )}

      {/* Data Statistics */}
      <div style={statsGridStyle}>
        <div
          style={{
            ...statCardStyle,
            backgroundColor: selectedTable === 'users' ? 'rgba(0, 255, 136, 0.1)' : 'var(--bg-secondary)',
            borderColor: selectedTable === 'users' ? '#00ff88' : 'var(--border-color)',
          }}
          onClick={() => setSelectedTable(selectedTable === 'users' ? null : 'users')}
        >
          <div style={statValueStyle}>{stats.users}</div>
          <div style={statLabelStyle}>👥 Users</div>
        </div>
        <div
          style={{
            ...statCardStyle,
            backgroundColor: selectedTable === 'products' ? 'rgba(0, 255, 136, 0.1)' : 'var(--bg-secondary)',
            borderColor: selectedTable === 'products' ? '#00ff88' : 'var(--border-color)',
          }}
          onClick={() => setSelectedTable(selectedTable === 'products' ? null : 'products')}
        >
          <div style={statValueStyle}>{stats.products}</div>
          <div style={statLabelStyle}>📦 Products</div>
        </div>
        <div
          style={{
            ...statCardStyle,
            backgroundColor: selectedTable === 'categories' ? 'rgba(0, 255, 136, 0.1)' : 'var(--bg-secondary)',
            borderColor: selectedTable === 'categories' ? '#00ff88' : 'var(--border-color)',
          }}
          onClick={() => setSelectedTable(selectedTable === 'categories' ? null : 'categories')}
        >
          <div style={statValueStyle}>{stats.categories}</div>
          <div style={statLabelStyle}>📂 Categories</div>
        </div>
        <div
          style={{
            ...statCardStyle,
            backgroundColor: selectedTable === 'orders' ? 'rgba(0, 255, 136, 0.1)' : 'var(--bg-secondary)',
            borderColor: selectedTable === 'orders' ? '#00ff88' : 'var(--border-color)',
          }}
          onClick={() => setSelectedTable(selectedTable === 'orders' ? null : 'orders')}
        >
          <div style={statValueStyle}>{stats.orders}</div>
          <div style={statLabelStyle}>🛒 Orders</div>
        </div>
      </div>

      {/* Table List Card */}
      {selectedTable && (
        <div style={tableCardStyle}>
          <div style={tableHeaderStyle}>
            <h2 style={tableHeaderTitleStyle}>
              {selectedTable === 'users' && '👥 Users List'}
              {selectedTable === 'products' && '📦 Products List'}
              {selectedTable === 'categories' && '📂 Categories List'}
              {selectedTable === 'orders' && '🛒 Orders List'}
            </h2>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              {selectedIds.size > 0 && (
                <button
                  onClick={handleDeleteSelected}
                  disabled={loading}
                  style={{
                    padding: '8px 12px',
                    backgroundColor: 'rgba(255, 68, 68, 0.1)',
                    border: '1px solid #ff4444',
                    borderRadius: '6px',
                    color: '#ff4444',
                    cursor: 'pointer',
                    fontSize: '12px',
                    fontWeight: '600',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                  title={`Delete ${selectedIds.size} selected items`}
                >
                  🗑️ Delete ({selectedIds.size})
                </button>
              )}
              <button
                onClick={() => {
                  setSelectedTable(null);
                  setSelectedIds(new Set());
                }}
                style={closeButtonStyle}
                title="Close"
              >
                <X size={20} />
              </button>
            </div>
          </div>
          <div style={{ overflowX: 'auto', maxHeight: '500px', overflowY: 'auto' }}>
            {renderTableContent()}
          </div>
        </div>
      )}

      {/* Database Size Info */}
      <div style={infoBoxStyle}>
        <div style={infoTitleStyle}>
          <Database size={16} />
          Database Size
        </div>
        <p style={infoTextStyle}>
          Total ukuran data: <strong style={{ color: '#00ff88' }}>{stats.totalSize}</strong>
        </p>
      </div>

      {/* Actions */}
      <div style={actionsGridStyle}>
        {/* Export */}
        <div style={actionCardStyle}>
          <div style={actionTitleStyle}>
            <Download size={18} />
            Export Database
          </div>
          <p style={actionDescStyle}>
            Unduh semua data aplikasi dalam format JSON. Gunakan untuk backup atau transfer data ke perangkat lain.
          </p>
          <button
            onClick={handleExportDatabase}
            disabled={loading}
            style={buttonStyle}
            onMouseEnter={(e) => {
              (e.target as HTMLButtonElement).style.backgroundColor = 'rgba(0, 255, 136, 0.2)';
            }}
            onMouseLeave={(e) => {
              (e.target as HTMLButtonElement).style.backgroundColor = 'rgba(0, 255, 136, 0.1)';
            }}
          >
            <Download size={16} />
            {loading ? 'Processing...' : 'Export Database'}
          </button>
        </div>

        {/* Import */}
        <div style={actionCardStyle}>
          <div style={actionTitleStyle}>
            <Upload size={18} />
            Import Database
          </div>
          <p style={actionDescStyle}>
            Unggah file JSON yang sebelumnya di-export. Data yang ada akan digabungkan dengan data baru.
          </p>
          <label style={{ ...buttonStyle, cursor: 'pointer' }}>
            <Upload size={16} />
            {loading ? 'Processing...' : 'Import Database'}
            <input
              type="file"
              accept=".json"
              onChange={handleImportDatabase}
              disabled={loading}
              style={{ display: 'none' }}
            />
          </label>
        </div>

        {/* Refresh */}
        <div style={actionCardStyle}>
          <div style={actionTitleStyle}>
            <RefreshCw size={18} />
            Refresh Data
          </div>
          <p style={actionDescStyle}>
            Muat ulang semua data dari storage. Gunakan jika ada perubahan data dari perangkat lain.
          </p>
          <button
            onClick={() => window.location.reload()}
            disabled={loading}
            style={buttonStyle}
            onMouseEnter={(e) => {
              (e.target as HTMLButtonElement).style.backgroundColor = 'rgba(0, 255, 136, 0.2)';
            }}
            onMouseLeave={(e) => {
              (e.target as HTMLButtonElement).style.backgroundColor = 'rgba(0, 255, 136, 0.1)';
            }}
          >
            <RefreshCw size={16} />
            Refresh Data
          </button>
        </div>

        {/* Clear Database */}
        <div style={actionCardStyle}>
          <div style={{ ...actionTitleStyle, color: '#ff4444' }}>
            <Trash2 size={18} />
            Clear Database
          </div>
          <p style={actionDescStyle}>
            ⚠️ Hapus semua data aplikasi secara permanen. Tindakan ini tidak dapat dibatalkan!
          </p>
          <button
            onClick={handleClearDatabase}
            disabled={loading}
            style={buttonDangerStyle}
            onMouseEnter={(e) => {
              (e.target as HTMLButtonElement).style.backgroundColor = 'rgba(255, 68, 68, 0.2)';
            }}
            onMouseLeave={(e) => {
              (e.target as HTMLButtonElement).style.backgroundColor = 'rgba(255, 68, 68, 0.1)';
            }}
          >
            <Trash2 size={16} />
            {loading ? 'Processing...' : 'Clear Database'}
          </button>
        </div>
      </div>

      {/* Info Section */}
      <div style={infoBoxStyle}>
        <div style={infoTitleStyle}>
          <AlertCircle size={16} />
          Tips & Informasi
        </div>
        <ul style={{ margin: 0, paddingLeft: '20px', color: 'var(--text-secondary)', fontSize: '13px', lineHeight: '1.8' }}>
          <li>Selalu buat backup sebelum melakukan operasi penting</li>
          <li>File backup dapat disimpan di cloud storage untuk keamanan ekstra</li>
          <li>Import data akan menggabungkan dengan data yang sudah ada</li>
          <li>Gunakan Clear Database hanya jika Anda yakin ingin menghapus semua data</li>
          <li>Pastikan koneksi internet stabil saat melakukan sinkronisasi</li>
        </ul>
      </div>

      {/* Storage Info */}
      <div style={infoBoxStyle}>
        <div style={infoTitleStyle}>
          <Database size={16} />
          Storage Information
        </div>
        <p style={infoTextStyle}>
          Storage Type: <strong style={{ color: '#00ff88' }}>Local Storage</strong>
        </p>
        <p style={infoTextStyle}>
          Last Updated: <strong style={{ color: '#00ff88' }}>{new Date().toLocaleString('id-ID')}</strong>
        </p>
      </div>
    </div>
  );
}
