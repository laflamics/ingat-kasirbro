import { ReactNode, useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useStore } from '@/store/useStore';
import LicenseOverlay from '@/components/LicenseOverlay';
import { useBackNavigation } from '@/hooks/useBackNavigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  FileText,
  Users,
  UserCog,
  Settings,
  LogOut,
  Menu,
  X,
  Database,
  Warehouse,
  Table2,
  History,
  Receipt,
  Book,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Wifi,
  Building,
  DollarSign,
} from 'lucide-react';

interface LayoutProps {
  children: ReactNode;
}

export default function Layout({ children }: LayoutProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { currentUser, setCurrentUser, currentBranch, setCurrentBranch } = useStore();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [showBranchDropdown, setShowBranchDropdown] = useState(false);
  const [branches, setBranches] = useState<any[]>([]);
  
  // Enable back navigation handling
  useBackNavigation();

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  useEffect(() => {
    if (isMobile) {
      setIsSidebarCollapsed(false);
    }
  }, [isMobile]);

  // Load user branches on mount
  useEffect(() => {
    const loadBranches = async () => {
      if (currentUser?.id) {
        try {
          const { getUserBranches } = useStore.getState();
          const userBranches = await getUserBranches(currentUser.id);
          if (userBranches) {
            setBranches(userBranches);
          }
        } catch (error) {
          console.error('Failed to load branches:', error);
        }
      }
    };
    loadBranches();
  }, [currentUser?.id]);

  const handleLogout = () => {
    // Clear persistent login state
    if (typeof window !== 'undefined' && window.localStorage) {
      localStorage.removeItem('catatan-harianku-current-user');
    }
    setCurrentUser(null);
    navigate('/login');
  };

    // Define all available menu items
  const allMenuItems = [
    // Main POS Operations
    { path: '/dashboard', icon: LayoutDashboard, label: 'Dashboard', role: 'all' },
    { path: '/pos', icon: ShoppingCart, label: 'POS', role: 'all' },
    { path: '/products', icon: Package, label: 'Produk', role: 'all' },
    { path: '/inventory', icon: Warehouse, label: 'Inventory', role: 'all' },
    { path: '/tables', icon: Table2, label: 'Meja', role: 'all' },
    { path: '/orders', icon: FileText, label: 'Pesanan', role: 'all' },
    { path: '/customers', icon: Users, label: 'Pelanggan', role: 'all' },
    
    // Operations & Reports
    { path: '/expenses', icon: DollarSign, label: 'Pengeluaran', role: 'all' },
    { path: '/closing-report', icon: Receipt, label: 'Closing Report', role: 'manager' },
    { path: '/reports', icon: FileText, label: 'Laporan', role: 'manager' },
    { path: '/activity-logs', icon: History, label: 'Activity Logs', role: 'manager' },
    
    // Management
    { path: '/users', icon: UserCog, label: 'Staff', role: 'admin' },
    { path: '/branches', icon: Building, label: 'Cabang', role: 'admin' },
    { path: '/server-management', icon: Settings, label: 'Server Setup', role: 'admin' },
    
    // System Admin
    { path: '/seed', icon: Database, label: 'Seed Data', role: 'admin' },
    { path: '/database', icon: Database, label: 'Database', role: 'admin' },
    
    // Help & Settings
    { path: '/user-guide', icon: Book, label: 'User Guide', role: 'all' },
    { path: '/settings', icon: Settings, label: 'Settings', role: 'all' },
  ];

    // Filter menu items based on user permissions
  const navItems = allMenuItems.filter((item) => {
    // Everyone can access 'all' role items
    if (item.role === 'all') {
      return true;
    }
    
        // Owner has access to ALL items (owner + admin + manager)
    if (currentUser?.role === 'owner' && (item.role === 'owner' || item.role === 'admin' || item.role === 'manager')) {
      return true;
    }
    
    // Admin has access to admin + owner items  
    if (currentUser?.role === 'admin' && (item.role === 'admin' || item.role === 'owner')) {
      return true;
    }
    
    // Manager has access to manager items
    if (currentUser?.role === 'manager' && item.role === 'manager') {
      return true;
    }
    
    // Check if user has custom permissions array (overrides role)
    if (currentUser?.permissions && currentUser.permissions.length > 0) {
      return currentUser.permissions.includes(item.path);
    }
    
    // Cashier default access
    if (currentUser?.role === 'cashier') {
      return ['/pos', '/products', '/inventory', '/tables', '/orders', '/customers', '/dashboard', '/user-guide', '/settings'].includes(item.path);
    }
    
    // No access by default
    return false;
  });

  const SidebarContent = ({
    collapsed,
    showToggle,
    onToggle,
  }: {
    collapsed: boolean;
    showToggle: boolean;
    onToggle: () => void;
  }) => (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div style={{ marginBottom: '24px' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: showToggle ? 'space-between' : 'center',
            gap: '12px',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: collapsed ? 0 : '12px',
              justifyContent: collapsed ? 'center' : 'flex-start',
              flex: 1,
            }}
          >
            <img
              src="/Logo.gif"
              alt="Ingat Kasir"
              style={{
                width: collapsed ? '36px' : '48px',
                height: collapsed ? '36px' : '48px',
                objectFit: 'contain',
              }}
            />
            {!collapsed && (
              <div>
                <h1
                  style={{
                    fontSize: '20px',
                    fontWeight: 800,
                    background: 'linear-gradient(135deg, #00ff88, #00d4ff)',
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                  }}
                >
                  Ingat Kasir
                </h1>
                <p style={{ fontSize: '12px', color: '#606070' }}>Culinary Lab</p>
              </div>
            )}
          </div>
          {showToggle && (
            <button
              className="btn btn-secondary"
              onClick={onToggle}
              style={{
                padding: '8px',
                minWidth: 'auto',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
              aria-label={collapsed ? 'Buka sidebar' : 'Tutup sidebar'}
            >
              {collapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
            </button>
          )}
        </div>
      </div>

      {!collapsed && (
        <p
          style={{
            textTransform: 'uppercase',
            fontSize: '11px',
            letterSpacing: '1px',
            color: '#606070',
            marginBottom: '12px',
          }}
        >
          Menu Utama
        </p>
      )}

      <nav style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = location.pathname === item.path;
          return (
            <Link
              key={item.path}
              to={item.path}
              style={{ textDecoration: 'none' }}
              onClick={() => isMobile && setIsMobileMenuOpen(false)}
            >
              <motion.div
                whileHover={{ x: collapsed ? 0 : 4 }}
                whileTap={{ scale: 0.98 }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: collapsed ? 'center' : 'flex-start',
                  gap: collapsed ? 0 : '12px',
                  padding: '12px 16px',
                  borderRadius: '8px',
                  background: isActive ? 'rgba(0, 255, 136, 0.1)' : 'transparent',
                  border: isActive ? '1px solid #00ff88' : '1px solid transparent',
                  color: isActive ? '#00ff88' : '#a0a0b0',
                  transition: 'all 0.2s ease',
                  cursor: 'pointer',
                }}
                title={collapsed ? item.label : undefined}
              >
                <Icon size={20} />
                {!collapsed && (
                  <span style={{ fontWeight: isActive ? 600 : 400 }}>{item.label}</span>
                )}
              </motion.div>
            </Link>
          );
        })}
      </nav>

      <div
        style={{
          marginTop: 'auto',
          paddingTop: '24px',
          paddingBottom: '24px',
          borderTop: '1px solid var(--border-color)',
          flexShrink: 0,
        }}
      >
        {!collapsed && (
          <div
            style={{
              padding: '12px 16px',
              marginBottom: '12px',
              background: 'var(--bg-tertiary)',
              borderRadius: '8px',
              fontSize: '14px',
              pointerEvents: 'none',
              userSelect: 'none',
            }}
          >
            <p style={{ color: '#a0a0b0', fontSize: '12px', marginBottom: '4px' }}>Logged in as</p>
            <p style={{ fontWeight: 600, color: '#00ff88' }}>{currentUser?.username}</p>
            <p style={{ fontSize: '12px', color: '#606070', textTransform: 'capitalize' }}>
              {currentUser?.role}
            </p>
          </div>
        )}
        <button
          className="btn btn-secondary"
          onClick={handleLogout}
          style={{
            width: '100%',
            justifyContent: 'center',
            flexShrink: 0,
            marginBottom: '0',
            minHeight: '44px',
          }}
          title={collapsed ? 'Logout' : undefined}
        >
          <LogOut size={18} />
          {!collapsed && <span style={{ marginLeft: '8px' }}>Logout</span>}
        </button>
      </div>
    </div>
  );

  const sidebarWidth = isSidebarCollapsed ? 80 : 260;
  const contentMaxWidth = isMobile ? '100%' : `calc(100vw - ${sidebarWidth}px)`;

  return (
    <div
      style={{
        display: 'flex',
        minHeight: '100vh',
        background: 'var(--bg-primary)',
        flexDirection: isMobile ? 'column' : 'row',
      }}
    >
      {/* Mobile Header */}
      {isMobile && (
        <div
          style={{
            background: 'var(--bg-secondary)',
            borderBottom: '1px solid var(--border-color)',
            padding: '12px 16px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            position: 'sticky',
            top: 0,
            zIndex: 100,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1 }}>
            <img
              src="/Logo.gif"
              alt="Ingat Kasir"
              style={{
                width: '28px',
                height: '28px',
                objectFit: 'contain',
              }}
            />
            <div style={{ minWidth: 0 }}>
              <h1
                style={{
                  fontSize: '14px',
                  fontWeight: 700,
                  background: 'linear-gradient(135deg, #00ff88, #00d4ff)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                  margin: 0,
                }}
              >
                POS
              </h1>
              {currentBranch && branches.length > 0 && (
                <p
                  style={{
                    fontSize: '11px',
                    color: '#a0a0b0',
                    margin: 0,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {branches.find((b) => b.id === currentBranch)?.name || currentBranch}
                </p>
              )}
            </div>
          </div>
          <button
            className="btn btn-secondary"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            style={{ padding: '8px', minWidth: 'auto' }}
          >
            {isMobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      )}

      {/* Sidebar */}
      {!isMobile ? (
        <aside
          style={{
            width: `${sidebarWidth}px`,
            background: 'var(--bg-secondary)',
            borderRight: '1px solid var(--border-color)',
            display: 'flex',
            flexDirection: 'column',
            padding: isSidebarCollapsed ? '24px 12px' : '24px',
            position: 'sticky',
            top: 0,
            maxHeight: 'calc(100vh - 50px)',
            height: 'calc(100vh - 50px)',
            overflowY: 'auto',
            overflowX: 'hidden',
            transition: 'width 0.2s ease',
          }}
        >
          <SidebarContent
            collapsed={isSidebarCollapsed}
            showToggle={!isMobile}
            onToggle={() => setIsSidebarCollapsed((prev) => !prev)}
          />
        </aside>
      ) : (
        <AnimatePresence>
          {isMobileMenuOpen && (
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              style={{
                position: 'fixed',
                top: '57px',
                left: 0,
                width: '280px',
                height: 'calc(100vh - 57px)',
                maxHeight: 'calc(100vh - 57px)',
                background: 'var(--bg-secondary)',
                borderRight: '1px solid var(--border-color)',
                display: 'flex',
                flexDirection: 'column',
                padding: '24px',
                paddingBottom: '40px',
                overflowY: 'auto',
                overflowX: 'hidden',
                zIndex: 99,
              }}
            >
              <SidebarContent collapsed={false} showToggle={false} onToggle={() => {}} />
            </motion.aside>
          )}
        </AnimatePresence>
      )}

      {/* Main Content */}
      <main
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          minHeight: '100vh',
        }}
      >
        {/* Desktop Header */}
        {!isMobile && (
          <div
            style={{
              background: 'var(--bg-secondary)',
              borderBottom: '1px solid var(--border-color)',
              padding: '16px 32px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '16px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flex: 1 }}>
              {branches.length > 1 && (
                <div style={{ position: 'relative' }}>
                  <motion.button
                    className="btn btn-secondary"
                    onClick={() => setShowBranchDropdown(!showBranchDropdown)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      justifyContent: 'space-between',
                      minWidth: '200px',
                    }}
                  >
                    <span style={{ fontSize: '14px' }}>
                      {branches.find((b) => b.id === currentBranch)?.name || 'Select Branch'}
                    </span>
                    <ChevronDown
                      size={16}
                      style={{
                        transform: showBranchDropdown ? 'rotate(180deg)' : 'rotate(0deg)',
                        transition: 'transform 0.2s ease',
                      }}
                    />
                  </motion.button>

                  {/* Branch Dropdown */}
                  <AnimatePresence>
                    {showBranchDropdown && (
                      <motion.div
                        initial={{ opacity: 0, y: -8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        style={{
                          position: 'absolute',
                          top: '100%',
                          left: 0,
                          marginTop: '8px',
                          background: 'var(--bg-secondary)',
                          border: '1px solid var(--border-color)',
                          borderRadius: '8px',
                          minWidth: '200px',
                          zIndex: 1000,
                          boxShadow: '0 10px 30px rgba(0, 0, 0, 0.3)',
                        }}
                      >
                        {branches.map((branch) => (
                          <motion.button
                            key={branch.id}
                            onClick={() => {
                              setCurrentBranch(branch.id);
                              setShowBranchDropdown(false);
                            }}
                            style={{
                              width: '100%',
                              padding: '12px 16px',
                              textAlign: 'left',
                              background:
                                currentBranch === branch.id
                                  ? 'rgba(0, 255, 136, 0.1)'
                                  : 'transparent',
                              border: 'none',
                              borderBottom:
                                branches.indexOf(branch) < branches.length - 1
                                  ? '1px solid var(--border-color)'
                                  : 'none',
                              color: currentBranch === branch.id ? '#00ff88' : '#a0a0b0',
                              cursor: 'pointer',
                              transition: 'all 0.2s ease',
                            }}
                            whileHover={{
                              background:
                                currentBranch === branch.id
                                  ? 'rgba(0, 255, 136, 0.1)'
                                  : 'rgba(0, 255, 136, 0.05)',
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              {currentBranch === branch.id && <div style={{ color: '#00ff88' }}>✓</div>}
                              <div>
                                <div style={{ fontSize: '14px', fontWeight: 500 }}>{branch.name}</div>
                                {branch.location && (
                                  <div style={{ fontSize: '12px', color: '#a0a0b0' }}>
                                    {branch.location}
                                  </div>
                                )}
                              </div>
                            </div>
                          </motion.button>
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}
            </div>

            {/* Sync Status */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '8px 12px',
                background: 'rgba(0, 255, 136, 0.1)',
                borderRadius: '6px',
                fontSize: '12px',
                color: '#a0a0b0',
              }}
            >
              <Wifi size={14} style={{ color: '#00ff88' }} />
              Connected
            </div>
          </div>
        )}

        {/* Page Content */}
        <div
          style={{
            flex: 1,
            padding: isMobile ? '16px' : '32px',
            paddingBottom: isMobile ? '80px' : '80px',
            overflowY: 'auto',
            maxWidth: contentMaxWidth,
          }}
        >
          {children}
        </div>

        {/* Footer */}
        <div
          style={{
            padding: '16px',
            textAlign: 'center',
            borderTop: '1px solid var(--border-color)',
            background: 'var(--bg-secondary)',
            fontSize: '12px',
            color: '#808090',
          }}
        >
          Powered by <span style={{ color: '#00ff88', fontWeight: 600 }}>Noxtiz</span>
        </div>
      </main>
      <LicenseOverlay />
    </div>
  );
}

