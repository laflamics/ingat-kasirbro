import { useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';

// Extend Window interface for Capacitor
declare global {
  interface Window {
    Capacitor?: {
      isNativePlatform: () => boolean;
    };
  }
}

/**
 * Custom hook untuk handle back button navigation
 * Semua halaman akan kembali ke POS kecuali POS sendiri yang akan show confirm dialog
 */
export function useBackNavigation() {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    let backButtonListener: any = null;

    const setupBackButton = async () => {
      // Check if running on native platform (Android/iOS)
      const isNative = window.Capacitor?.isNativePlatform();

      if (isNative) {
        try {
          // Dynamically import Capacitor App plugin only on native
          const { App: CapacitorApp } = await import('@capacitor/app');
          
          // Handle native back button (Android)
          backButtonListener = await CapacitorApp.addListener('backButton', () => {
            if (location.pathname === '/pos') {
              // Di POS, tampilkan konfirmasi keluar
              const confirmExit = window.confirm('Yakin ingin keluar dari aplikasi?');
              if (confirmExit) {
                CapacitorApp.exitApp();
              }
            } else {
              // Dari halaman lain, kembali ke POS
              navigate('/pos', { replace: true });
            }
          });
        } catch (error) {
          console.error('Failed to setup native back button:', error);
        }
      } else {
        // Handle web browser back button
        const handleBackButton = () => {
          if (location.pathname === '/pos') {
            // Di POS, tampilkan konfirmasi keluar
            const confirmExit = window.confirm('Yakin ingin keluar dari aplikasi?');
            if (confirmExit) {
              navigate('/login', { replace: true });
            } else {
              // User cancel, stay on POS
              navigate('/pos', { replace: true });
            }
          } else {
            // Dari halaman lain, kembali ke POS
            navigate('/pos', { replace: true });
          }
        };

        // Listen to popstate event (back button)
        window.addEventListener('popstate', handleBackButton);

        return () => {
          window.removeEventListener('popstate', handleBackButton);
        };
      }
    };

    setupBackButton();

    return () => {
      // Cleanup native listener
      if (backButtonListener) {
        backButtonListener.remove();
      }
    };
  }, [location.pathname, navigate]);
}
