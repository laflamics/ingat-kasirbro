// Script untuk membuat user dari data Upstash yang sudah ada
// Jalankan di console browser saat aplikasi terbuka

const createUserFromUpstashData = async () => {
  // Data dari Upstash yang Anda berikan
  const upstashData = {
    "deviceId": "e148f2db-277b-405c-8756-63d8394e2126",
    "accountId": "Noxtiz Culinary Lab",
    "outletName": "Noxtiz Culinary Lab",
    "ownerName": "sword",
    "ownerPhone": "08",
    "ownerEmail": "sword2@gmail.com",
    "softwareName": "Noxtiz Culinary Lab",
    "staff": [{"userId": "user-1769423965772", "role": "owner", "name": "sword", "username": "sword"}],
    "licenseCode": "sword2@gmail.com",
    "licenseStatus": "active",
    "licenseType": "yearly",
    "licenseExpiresAt": "2027-02-02T10:39:25.953Z",
    "firstSeenAt": "2026-01-26T10:39:25.953Z",
    "lastSeenAt": "2026-01-26T10:40:59.180Z",
    "lastLoginAt": "2026-01-26T10:40:59.180Z",
    "totalLogins": 2
  };

  try {
    // Ambil store dari window
    const { useStore } = window;
    if (!useStore) {
      console.error('useStore tidak ditemukan. Pastikan aplikasi sudah dimuat.');
      return;
    }

    const { createUser, persistLicenseSettings } = useStore.getState();

    // Buat user baru
    const newUser = await createUser({
      username: upstashData.ownerName,
      email: upstashData.ownerEmail,
      password: 'admin', // Password default, bisa diubah nanti
      role: 'owner',
      permissions: [
        '/dashboard',
        '/pos',
        '/products',
        '/inventory',
        '/tables',
        '/orders',
        '/customers',
        '/activity-logs',
        '/users',
        '/seed',
        '/database',
        '/settings',
      ],
      isActive: true,
      name: upstashData.ownerName,
      phone: upstashData.ownerPhone,
      licenseCode: upstashData.licenseCode,
      licenseStatus: upstashData.licenseStatus,
      licenseExpiresAt: upstashData.licenseExpiresAt,
    });

    // Update license settings
    await persistLicenseSettings({
      licenseCode: upstashData.licenseCode,
      licenseToken: upstashData.licenseCode,
      licenseType: upstashData.licenseType,
      licenseStatus: upstashData.licenseStatus,
      licenseExpiresAt: upstashData.licenseExpiresAt,
      licenseDeviceId: upstashData.deviceId,
      licenseMessage: 'Lisensi yearly aktif.',
      licensePendingSync: false,
      licenseLastSyncedAt: new Date().toISOString(),
    });

    console.log('✅ User berhasil dibuat:', newUser);
    console.log('📧 Email:', upstashData.ownerEmail);
    console.log('🔑 Password: admin');
    console.log('🎫 License Status:', upstashData.licenseStatus);
    
    alert(`User berhasil dibuat!\nEmail: ${upstashData.ownerEmail}\nPassword: admin`);
    
  } catch (error) {
    console.error('❌ Error membuat user:', error);
    alert('Error: ' + error.message);
  }
};

// Jalankan fungsi
createUserFromUpstashData();