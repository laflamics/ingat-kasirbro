// Script untuk set user data di Redis dengan key email
// Jalankan di console browser

const setRedisUser = async () => {
  try {
    // Data user yang Anda berikan
    const userData = {
      "deviceId": "26a3b5e5-9114-4866-b89d-81beaf33b239",
      "accountId": "Noxtiz Culinary Lab",
      "outletName": "Noxtiz Culinary Lab",
      "ownerName": "osel",
      "ownerEmail": "osel@gmail.com",
      "softwareName": "Noxtiz Culinary Lab",
      "staff": [
        {"userId": "user-1768899592732", "role": "owner", "name": "osel", "username": "osel"},
        {"userId": "user-cashier1", "role": "cashier", "name": "cashier1", "username": "cashier1"},
        {"userId": "user-cashier2", "role": "cashier", "name": "cashier2", "username": "cashier2"},
        {"userId": "user-manager", "role": "manager", "name": "manager", "username": "manager"},
        {"userId": "user-1769294611608", "role": "owner", "name": "ocel", "username": "ocel"}
      ],
      "licenseCode": "admin@noxtiz.com",
      "licenseStatus": "active",
      "licenseType": "lifetime",
      "licenseExpiresAt": "2099-01-30T14:25:00.000Z",
      "firstSeenAt": "2026-01-20T08:59:53.142Z",
      "lastSeenAt": "2026-01-24T23:02:32.998Z",
      "lastLoginAt": "2026-01-24T23:02:32.998Z",
      "totalLogins": 13,
      "updatedAt": "2026-01-26T13:54:33.660Z"
    };
    
    // Import executeCommand
    const { executeCommand } = await import('/src/lib/licenseStore.ts');
    
    // Set data dengan key email
    const emailKey = `user_account:${userData.ownerEmail.toLowerCase()}`;
    await executeCommand('SET', emailKey, JSON.stringify(userData));
    
    console.log('✅ User data set with email key:', emailKey);
    console.log('📧 Email:', userData.ownerEmail);
    console.log('🎫 License Status:', userData.licenseStatus);
    
    alert(`User data berhasil diset!\nKey: ${emailKey}\nEmail: ${userData.ownerEmail}\nSekarang bisa login dengan email!`);
    
  } catch (error) {
    console.error('❌ Error:', error);
    alert('Error: ' + error.message);
  }
};

// Run script
setRedisUser();