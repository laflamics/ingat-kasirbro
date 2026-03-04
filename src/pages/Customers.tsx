import { useState, useMemo } from 'react';
import { useStore } from '@/store/useStore';
import { motion } from 'framer-motion';
import { Search, Phone, Calendar, DollarSign, TrendingUp, User } from 'lucide-react';
import type { Customer, Order } from '@/types';
import LicenseCountdownBadge from '@/components/LicenseCountdownBadge';

export default function Customers() {
  const { orders } = useStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'spending' | 'visits' | 'recent'>('spending');
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [customerOrders, setCustomerOrders] = useState<Order[]>([]);

  // Build customer list from orders
  const customers: Customer[] = useMemo(() => {
    const customerMap: { [key: string]: Customer } = {};

    orders
      .filter(o => o.status === 'completed' && o.customerName)
      .forEach(order => {
        const key = `${order.customerName}-${order.customerPhone || 'unknown'}`;
        
        if (!customerMap[key]) {
          customerMap[key] = {
            id: key,
            name: order.customerName!,
            phone: order.customerPhone,
            totalVisits: 0,
            totalSpending: 0,
            lastVisitAt: order.createdAt,
            branchId: order.branchId,
            createdAt: order.createdAt,
            notes: '',
          };
        }

        customerMap[key].totalVisits += 1;
        customerMap[key].totalSpending += order.total;
        
        if (new Date(order.createdAt) > new Date(customerMap[key].lastVisitAt || '')) {
          customerMap[key].lastVisitAt = order.createdAt;
        }
      });

    return Object.values(customerMap);
  }, [orders]);

  // Filter and sort customers
  const filteredCustomers = useMemo(() => {
    let result = customers.filter(c =>
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (c.phone && c.phone.includes(searchQuery)) ||
      (c.email && c.email.toLowerCase().includes(searchQuery.toLowerCase()))
    );

    switch (sortBy) {
      case 'spending':
        return result.sort((a, b) => b.totalSpending - a.totalSpending);
      case 'visits':
        return result.sort((a, b) => b.totalVisits - a.totalVisits);
      case 'recent':
        return result.sort((a, b) => new Date(b.lastVisitAt || '').getTime() - new Date(a.lastVisitAt || '').getTime());
      default:
        return result;
    }
  }, [customers, searchQuery, sortBy]);

  const handleSelectCustomer = (customer: Customer) => {
    setSelectedCustomer(customer);
    // Get all orders from this customer
    const custOrders = orders
      .filter(o => o.status === 'completed' && o.customerName === customer.name && o.customerPhone === customer.phone)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    setCustomerOrders(custOrders);
  };

  const stats = [
    {
      label: 'Total Pelanggan',
      value: customers.length.toString(),
      icon: User,
      color: '#00d4ff',
    },
    {
      label: 'Total Transaksi',
      value: customers.reduce((sum, c) => sum + c.totalVisits, 0).toString(),
      icon: TrendingUp,
      color: '#00ff88',
    },
    {
      label: 'Total Pendapatan',
      value: `Rp ${customers.reduce((sum, c) => sum + c.totalSpending, 0).toLocaleString('id-ID')}`,
      icon: DollarSign,
      color: '#ffe66d',
    },
  ];

  return (
    <div style={{ maxWidth: '1400px', margin: '0 auto' }}>
      {/* Header */}
      <div style={{ marginBottom: '32px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', flexWrap: 'wrap' }}>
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
            Pelanggan
          </h1>
          <p style={{ color: '#a0a0b0', fontSize: '14px' }}>
            Kelola data pelanggan dan riwayat transaksi
          </p>
        </div>
        <LicenseCountdownBadge />
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '16px', marginBottom: '32px' }}>
        {stats.map((stat, idx) => {
          const Icon = stat.icon;
          return (
            <motion.div
              key={idx}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.1 }}
              className="card"
              style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '20px' }}
            >
              <div>
                <p style={{ fontSize: '13px', color: '#a0a0b0', marginBottom: '8px' }}>{stat.label}</p>
                <p style={{ fontSize: '24px', fontWeight: 700, color: stat.color }}>{stat.value}</p>
              </div>
              <Icon size={40} color={stat.color} style={{ opacity: 0.3 }} />
            </motion.div>
          );
        })}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: selectedCustomer ? '1fr 1fr' : '1fr', gap: '16px', minHeight: '600px' }}>
        {/* Customers List */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="card"
          style={{ display: 'flex', flexDirection: 'column' }}
        >
          <div style={{ marginBottom: '20px' }}>
            <h2 style={{ fontSize: '20px', fontWeight: 700, marginBottom: '16px' }}>Daftar Pelanggan</h2>
            
            <div style={{ display: 'flex', gap: '12px', marginBottom: '16px' }}>
              <div style={{ flex: 1, position: 'relative' }}>
                <Search size={18} style={{ position: 'absolute', left: '12px', top: '10px', color: '#a0a0b0' }} />
                <input
                  type="text"
                  className="input"
                  placeholder="Cari nama, no. telepon..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  style={{ paddingLeft: '40px', width: '100%' }}
                />
              </div>
            </div>

            <div style={{ display: 'flex', gap: '8px' }}>
              {['spending', 'visits', 'recent'].map(sort => (
                <button
                  key={sort}
                  className={`btn ${sortBy === sort ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setSortBy(sort as any)}
                  style={{ fontSize: '12px', padding: '6px 12px' }}
                >
                  {sort === 'spending' && 'Pengeluaran Terbesar'}
                  {sort === 'visits' && 'Kunjungan Terbanyak'}
                  {sort === 'recent' && 'Kunjungan Terbaru'}
                </button>
              ))}
            </div>
          </div>

          <div style={{ flex: 1, overflowY: 'auto', paddingRight: '8px' }}>
            {filteredCustomers.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '40px 20px', color: '#a0a0b0' }}>
                <User size={40} style={{ opacity: 0.3, marginBottom: '16px' }} />
                <p>Belum ada pelanggan dengan data nama</p>
              </div>
            ) : (
              filteredCustomers.map((customer, idx) => (
                <motion.button
                  key={idx}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: idx * 0.05 }}
                  onClick={() => handleSelectCustomer(customer)}
                  style={{
                    width: '100%',
                    padding: '12px',
                    marginBottom: '8px',
                    textAlign: 'left',
                    border: `1px solid ${selectedCustomer?.id === customer.id ? '#00ff88' : 'var(--border-color)'}`,
                    background: selectedCustomer?.id === customer.id ? 'rgba(0, 255, 136, 0.1)' : 'transparent',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: '6px' }}>
                    <div style={{ fontWeight: 600, color: '#fff', fontSize: '14px' }}>{customer.name}</div>
                    <div style={{ fontSize: '12px', color: '#00ff88', fontWeight: 600 }}>
                      Rp {customer.totalSpending.toLocaleString('id-ID')}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '12px', fontSize: '12px', color: '#a0a0b0' }}>
                    {customer.phone && (
                      <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <Phone size={12} /> {customer.phone}
                      </span>
                    )}
                    <span>
                      {customer.totalVisits} kunjungan
                    </span>
                  </div>
                </motion.button>
              ))
            )}
          </div>
        </motion.div>

        {/* Customer Detail */}
        {selectedCustomer && (
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="card"
            style={{ display: 'flex', flexDirection: 'column' }}
          >
            <div style={{ marginBottom: '20px' }}>
              <h2 style={{ fontSize: '20px', fontWeight: 700, marginBottom: '16px' }}>Detail Pelanggan</h2>
              
              <div style={{ padding: '16px', background: 'rgba(0, 255, 136, 0.1)', borderRadius: '8px', border: '1px solid rgba(0, 255, 136, 0.3)', marginBottom: '16px' }}>
                <h3 style={{ fontSize: '18px', fontWeight: 700, color: '#fff', marginBottom: '12px' }}>
                  {selectedCustomer.name}
                </h3>
                
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '14px' }}>
                  {selectedCustomer.phone && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Phone size={16} color="#00d4ff" />
                      <span style={{ color: '#a0a0b0' }}>Telepon:</span>
                      <span style={{ fontWeight: 600 }}>{selectedCustomer.phone}</span>
                    </div>
                  )}
                  
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <TrendingUp size={16} color="#ffe66d" />
                    <span style={{ color: '#a0a0b0' }}>Total Kunjungan:</span>
                    <span style={{ fontWeight: 600, color: '#ffe66d' }}>{selectedCustomer.totalVisits}x</span>
                  </div>
                  
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <DollarSign size={16} color="#00ff88" />
                    <span style={{ color: '#a0a0b0' }}>Total Pengeluaran:</span>
                    <span style={{ fontWeight: 600, color: '#00ff88' }}>Rp {selectedCustomer.totalSpending.toLocaleString('id-ID')}</span>
                  </div>
                  
                  {selectedCustomer.lastVisitAt && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Calendar size={16} color="#ff6b6b" />
                      <span style={{ color: '#a0a0b0' }}>Kunjungan Terakhir:</span>
                      <span style={{ fontWeight: 600 }}>
                        {new Date(selectedCustomer.lastVisitAt).toLocaleDateString('id-ID', {
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  )}
                  
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Calendar size={16} color="#9370db" />
                    <span style={{ color: '#a0a0b0' }}>Bergabung Sejak:</span>
                    <span style={{ fontWeight: 600 }}>
                      {new Date(selectedCustomer.createdAt).toLocaleDateString('id-ID', {
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric',
                      })}
                    </span>
                  </div>
                </div>
              </div>

              <h3 style={{ fontSize: '16px', fontWeight: 700, marginBottom: '12px' }}>Riwayat Transaksi</h3>
            </div>

            <div style={{ flex: 1, overflowY: 'auto', paddingRight: '8px' }}>
              {customerOrders.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '40px 20px', color: '#a0a0b0' }}>
                  <p>Tidak ada transaksi</p>
                </div>
              ) : (
                customerOrders.map((order, idx) => (
                  <motion.div
                    key={idx}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: idx * 0.05 }}
                    style={{
                      padding: '12px',
                      marginBottom: '8px',
                      border: '1px solid var(--border-color)',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      transition: 'all 0.2s ease',
                    }}
                    onMouseEnter={(e) => {
                      (e.currentTarget as HTMLElement).style.borderColor = '#00ff88';
                      (e.currentTarget as HTMLElement).style.background = 'rgba(0, 255, 136, 0.05)';
                    }}
                    onMouseLeave={(e) => {
                      (e.currentTarget as HTMLElement).style.borderColor = 'var(--border-color)';
                      (e.currentTarget as HTMLElement).style.background = 'transparent';
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                      <span style={{ fontSize: '12px', color: '#a0a0b0' }}>{order.id}</span>
                      <span style={{ fontSize: '14px', fontWeight: 600, color: '#00ff88' }}>
                        Rp {order.total.toLocaleString('id-ID')}
                      </span>
                    </div>
                    
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <span style={{ fontSize: '12px', color: '#a0a0b0' }}>
                          {order.items.length} item
                          {order.discount > 0 ? ` • Diskon: Rp ${order.discount.toLocaleString('id-ID')}` : ''}
                        </span>
                      </div>
                      <span style={{ fontSize: '11px', color: '#606070' }}>
                        {new Date(order.createdAt).toLocaleDateString('id-ID', {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  </motion.div>
                ))
              )}
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}
