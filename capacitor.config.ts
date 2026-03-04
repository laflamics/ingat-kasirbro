import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.catatanharianku.pos',
  appName: 'Ingat Kasir',
  webDir: 'dist',
  plugins: {
    Camera: {
      permissions: ['camera'],
    },
    Filesystem: {
      permissions: ['read', 'write'],
    },
  },
};

export default config;
