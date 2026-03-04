// Test Redis authentication with email
const UPSTASH_URL = 'https://discrete-bream-33796.upstash.io';
const UPSTASH_TOKEN = 'AYQEAAIncDFkNjI4M2ExMTU1NWI0N2ZiYTdhMTViNjg4ZmRhZDdmOHAxMzM3OTY';

const executeCommand = async (...args) => {
  const command = args.map((arg) => String(arg));
  
  try {
    const res = await fetch(UPSTASH_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${UPSTASH_TOKEN}`,
      },
      body: JSON.stringify(command),
    });
    
    if (!res.ok) {
      const errorText = await res.text();
      throw new Error(`Upstash API error (${res.status}): ${errorText}`);
    }
    
    const data = await res.json();
    if (data.error) {
      throw new Error(typeof data.error === 'string' ? data.error : JSON.stringify(data.error));
    }
    return data.result;
  } catch (error) {
    console.error('Execute command failed:', { error, command });
    throw error;
  }
};

const testRedisAuth = async () => {
  const email = 'osel@gmail.com';
  console.log('Testing Redis authentication for email:', email);
  
  try {
    // Test 1: Try to find user account by email key
    console.log('\n1. Testing user_account key with email...');
    const userAccountKey = `user_account:${email.toLowerCase()}`;
    console.log('Trying key:', userAccountKey);
    const userAccount = await executeCommand('GET', userAccountKey);
    
    if (userAccount) {
      console.log('✅ Found user account:', JSON.parse(userAccount));
    } else {
      console.log('❌ User account not found with email key');
    }
    
    // Test 2: Try to find license by email key
    console.log('\n2. Testing license key with email...');
    const licenseKey = `license:${email.toLowerCase()}`;
    console.log('Trying key:', licenseKey);
    const license = await executeCommand('GET', licenseKey);
    
    if (license) {
      console.log('✅ Found license:', JSON.parse(license));
    } else {
      console.log('❌ License not found with email key');
    }
    
    // Test 3: Search for existing keys with the user's UUID
    console.log('\n3. Searching for existing keys...');
    const deviceId = '26a3b5e5-9114-4866-b89d-81beaf33b239';
    const userAccountDeviceKey = `user_account:${deviceId}`;
    console.log('Trying device key:', userAccountDeviceKey);
    const userAccountDevice = await executeCommand('GET', userAccountDeviceKey);
    
    if (userAccountDevice) {
      console.log('✅ Found user account with device key:', JSON.parse(userAccountDevice));
      
      // If found, let's migrate it to email-based key
      console.log('\n4. Migrating to email-based key...');
      const userData = JSON.parse(userAccountDevice);
      if (userData.ownerEmail) {
        const newKey = `user_account:${userData.ownerEmail.toLowerCase()}`;
        await executeCommand('SET', newKey, userAccountDevice);
        console.log('✅ Migrated user account to email key:', newKey);
      }
    } else {
      console.log('❌ User account not found with device key either');
    }
    
    // Test 4: List all keys to see what's available
    console.log('\n5. Listing all user_account keys...');
    const allKeys = await executeCommand('KEYS', 'user_account:*');
    console.log('Available user_account keys:', allKeys);
    
    console.log('\n6. Listing all license keys...');
    const allLicenseKeys = await executeCommand('KEYS', 'license:*');
    console.log('Available license keys:', allLicenseKeys);
    
  } catch (error) {
    console.error('Test failed:', error);
  }
};

testRedisAuth();