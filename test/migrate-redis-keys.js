// Script untuk migrate Redis keys dari user_account:deviceId ke user_account:email
// Jalankan di console browser

const migrateRedisKeys = async () => {
  try {
    // Import functions
    const { executeCommand } = await import('/src/lib/licenseStore.ts');
    
    // Data yang perlu dimigrate
    const oldDeviceIds = [
      '26a3b5e5-9114-4866-b89d-81beaf33b239',
      'e148f2db-277b-405c-8756-63d8394e2126',
    ];
    
    for (const deviceId of oldDeviceIds) {
      console.log('Migrating device ID:', deviceId);
      
      // Get data from old key
      const oldKey = `user_account:${deviceId}`;
      const data = await executeCommand('GET', oldKey);
      
      if (data) {
        const userAccount = JSON.parse(data);
        console.log('Found data for:', userAccount.ownerEmail);
        
        // Save to new key (email-based)
        const newKey = `user_account:${userAccount.ownerEmail.toLowerCase()}`;
        await executeCommand('SET', newKey, data);
        console.log('Migrated to new key:', newKey);
        
        // Optional: Delete old key (uncomment if you want to clean up)
        // await executeCommand('DEL', oldKey);
        // console.log('Deleted old key:', oldKey);
      } else {
        console.log('No data found for device ID:', deviceId);
      }
    }
    
    console.log('✅ Migration completed!');
    alert('Migration completed! You can now login with email-based keys.');
    
  } catch (error) {
    console.error('❌ Migration failed:', error);
    alert('Migration failed: ' + error.message);
  }
};

// Run migration
migrateRedisKeys();