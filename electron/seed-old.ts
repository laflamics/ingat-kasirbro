import Store from 'electron-store';
import type { User, Product, Category, Order, Branch } from './types';
// Import store directly from storage.ts - NO dynamic import
import { store } from './storage.js';

// Note: All seed functions use the imported store instance
// This ensures we use the SAME store instance as the main storage API

export async function seedCoffeeShopData() {
  // Use the imported store directly
  
  // Clear existing data (optional - comment out if you want to keep existing data)
  // store.clear();

  // Seed Categories
  const categories: Category[] = [
    { id: 'cat-makanan', name: 'Makanan', color: '#FF6B35', icon: '🍽️', costingPercentage: 30 },
    { id: 'cat-minuman', name: 'Minuman', color: '#3D96F7', icon: '🥤', costingPercentage: 25 },
    { id: 'cat-pastry', name: 'Pastry/Bakery', color: '#FFD700', icon: '🥐', costingPercentage: 35 },
  ];
  store.set('categories', categories);

  // Seed Products
  const products: Product[] = [
    // Minuman - Hot Coffees
    {
      id: 'prod-americano',
      name: 'Americano',
      description: 'Espresso dengan air panas',
      price: 25000,
      category: 'cat-minuman',
      image: '/menuimage/iceamericano.jpeg',
      stock: 100,
      barcode: 'COFFEE001',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'prod-espresso',
      name: 'Espresso',
      description: 'Kopi espresso murni',
      price: 20000,
      category: 'cat-minuman',
      image: '/menuimage/expresso.jpeg',
      stock: 150,
      barcode: 'COFFEE002',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'prod-doppio',
      name: 'Doppio',
      description: 'Double espresso shot',
      price: 25000,
      category: 'cat-minuman',
      image: '/menuimage/dopio.png',
      stock: 120,
      barcode: 'COFFEE003',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'prod-cappuccino',
      name: 'Cappuccino',
      description: 'Espresso dengan steamed milk dan foam',
      price: 30000,
      category: 'cat-minuman',
      image: '/menuimage/cappucino.jpeg',
      stock: 200,
      barcode: 'COFFEE004',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'prod-latte',
      name: 'Caffe Latte',
      description: 'Espresso dengan steamed milk',
      price: 32000,
      category: 'cat-minuman',
      image: '/menuimage/cafelatte.jpeg',
      stock: 180,
      barcode: 'COFFEE005',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'prod-flat-white',
      name: 'Flat White',
      description: 'Espresso dengan microfoam milk',
      price: 33000,
      category: 'cat-minuman',
      image: '/menuimage/flatwhite.jpeg',
      stock: 150,
      barcode: 'COFFEE006',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'prod-macchiato',
      name: 'Macchiato',
      description: 'Espresso dengan sedikit foam',
      price: 28000,
      category: 'cat-minuman',
      image: '/menuimage/machiato.jpeg',
      stock: 140,
      barcode: 'COFFEE007',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'prod-mocha',
      name: 'Mocha',
      description: 'Espresso dengan coklat dan steamed milk',
      price: 35000,
      category: 'cat-minuman',
      image: '/menuimage/mocachino.jpeg',
      stock: 160,
      barcode: 'COFFEE008',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'prod-vanilla-latte',
      name: 'Vanilla Latte',
      description: 'Latte dengan vanilla syrup',
      price: 36000,
      category: 'cat-minuman',
      image: '/menuimage/vanillalatte.jpeg',
      stock: 170,
      barcode: 'COFFEE009',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'prod-caramel-latte',
      name: 'Caramel Latte',
      description: 'Latte dengan caramel syrup',
      price: 36000,
      category: 'cat-minuman',
      image: '/menuimage/caramellatte.jpeg',
      stock: 165,
      barcode: 'COFFEE010',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'prod-iced-americano',
      name: 'Iced Americano',
      description: 'Espresso dengan air dingin dan es',
      price: 27000,
      category: 'cat-minuman',
      image: '/menuimage/iceamericano.jpeg',
      stock: 200,
      barcode: 'COFFEE011',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'prod-iced-latte',
      name: 'Iced Latte',
      description: 'Latte dingin dengan es',
      price: 34000,
      category: 'cat-minuman',
      image: '/menuimage/icelatte.jpeg',
      stock: 190,
      barcode: 'COFFEE012',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'prod-cold-brew',
      name: 'Cold Brew',
      description: 'Kopi yang diseduh dingin selama 12-24 jam',
      price: 30000,
      category: 'cat-minuman',
      image: '/menuimage/coldbrew.jpeg',
      stock: 100,
      barcode: 'COFFEE013',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'prod-frappuccino',
      name: 'Frappuccino',
      description: 'Blended coffee dengan es',
      price: 40000,
      category: 'cat-minuman',
      image: '/menuimage/frapuchino.jpeg',
      stock: 150,
      barcode: 'COFFEE014',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'prod-matcha-latte',
      name: 'Matcha Latte',
      description: 'Matcha dengan steamed milk',
      price: 35000,
      category: 'cat-minuman',
      image: '/menuimage/matchalatte.jpeg',
      stock: 120,
      barcode: 'COFFEE015',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'prod-chai-latte',
      name: 'Chai Latte',
      description: 'Teh chai dengan steamed milk',
      price: 33000,
      category: 'cat-minuman',
      stock: 110,
      barcode: 'COFFEE016',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    // Pastry/Bakery
    {
      id: 'prod-croissant',
      name: 'Croissant',
      description: 'Croissant klasik Prancis',
      price: 25000,
      category: 'cat-pastry',
      image: '/menuimage/croisant.png',
      stock: 50,
      barcode: 'PASTRY001',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'prod-chocolate-croissant',
      name: 'Chocolate Croissant',
      description: 'Croissant dengan isi coklat',
      price: 30000,
      category: 'cat-pastry',
      stock: 45,
      barcode: 'PASTRY002',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'prod-donut',
      name: 'Donut',
      description: 'Donut dengan berbagai topping',
      price: 15000,
      category: 'cat-pastry',
      stock: 80,
      barcode: 'PASTRY003',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'prod-muffin',
      name: 'Muffin',
      description: 'Muffin blueberry atau coklat',
      price: 20000,
      category: 'cat-pastry',
      stock: 60,
      barcode: 'PASTRY004',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'prod-bagel',
      name: 'Bagel',
      description: 'Bagel dengan cream cheese',
      price: 22000,
      category: 'cat-pastry',
      stock: 40,
      barcode: 'PASTRY005',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'prod-sandwich',
      name: 'Sandwich',
      description: 'Sandwich isi ayam atau tuna',
      price: 35000,
      category: 'cat-pastry',
      stock: 30,
      barcode: 'PASTRY006',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'prod-cookies',
      name: 'Cookies',
      description: 'Cookies coklat chip',
      price: 12000,
      category: 'cat-pastry',
      image: '/menuimage/chinnamonroll.png',
      stock: 100,
      barcode: 'SNACK001',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'prod-brownie',
      name: 'Brownie',
      description: 'Brownie coklat fudge',
      price: 18000,
      category: 'cat-pastry',
      stock: 70,
      barcode: 'SNACK002',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'prod-cake-slice',
      name: 'Cake Slice',
      description: 'Potongan kue (cheesecake, red velvet, dll)',
      price: 25000,
      category: 'cat-pastry',
      image: '/menuimage/fruitart.png',
      stock: 50,
      barcode: 'DESSERT001',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'prod-tiramisu',
      name: 'Tiramisu',
      description: 'Tiramisu klasik Italia',
      price: 35000,
      category: 'cat-pastry',
      stock: 40,
      barcode: 'DESSERT002',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'prod-waffle',
      name: 'Waffle',
      description: 'Waffle dengan maple syrup',
      price: 30000,
      category: 'cat-pastry',
      stock: 35,
      barcode: 'DESSERT003',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ];

  // Add branchId to all products (distribute across HQ and Bandung branches)
  const productsWithBranches = products.map((prod, index) => ({
    ...prod,
    branchId: index % 2 === 0 ? 'branch-hq' : 'branch-bandung', // Alternate between branches
  }));

  store.set('products', productsWithBranches);

  // Seed Users (keep admin, add more)
  const existingUsers = store.get('users', []) as User[];
  const newUsers: User[] = [
    {
      id: 'user-owner',
      username: 'owner',
      email: 'owner@coffeeshop.com',
      role: 'owner',
      password: 'owner',
      permissions: [
        '/dashboard',
        '/pos',
        '/products',
        '/inventory',
        '/tables',
        '/orders',
        '/customers',
        '/closing-report',
        '/activity-logs',
        '/owner-dashboard',
        '/reports',
        '/users',
        '/database',
        '/user-guide',
        '/settings',
      ],
      licenseStatus: 'trial', // Owner gets trial license by default
      licenseExpiresAt: new Date(Date.now() + 6 * 24 * 60 * 60 * 1000).toISOString(), // 6 days from now
      createdAt: new Date().toISOString(),
      isActive: true,
    },
    {
      id: 'user-cashier1',
      username: 'cashier1',
      email: 'cashier1@coffeeshop.com',
      role: 'cashier',
      password: 'cashier1',
      permissions: ['/pos', '/products', '/inventory', '/tables', '/orders', '/customers'],
      createdAt: new Date().toISOString(),
      isActive: true,
    },
    {
      id: 'user-cashier2',
      username: 'cashier2',
      email: 'cashier2@coffeeshop.com',
      role: 'cashier',
      password: 'cashier2',
      permissions: ['/pos', '/products', '/inventory', '/tables', '/orders', '/customers'],
      createdAt: new Date().toISOString(),
      isActive: true,
    },
    {
      id: 'user-manager',
      username: 'manager',
      email: 'manager@coffeeshop.com',
      role: 'manager',
      password: 'manager',
      createdAt: new Date().toISOString(),
      isActive: true,
    },
  ];

  // Only add new users if they don't exist
  const allUsers = [...existingUsers];
  newUsers.forEach((newUser) => {
    if (!allUsers.find((u) => u.username === newUser.username)) {
      allUsers.push(newUser);
    }
  });
  store.set('users', allUsers);

  // Seed Branches (for multi-branch support)
  const branches: Branch[] = [
    {
      id: 'branch-hq',
      name: 'HQ Jakarta',
      location: 'Jalan Sudirman No. 1, Jakarta Pusat',
      code: 'HQ001', // QR code identifier
      ownerId: 'user-owner',
      managers: ['user-manager'],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'branch-bandung',
      name: 'Ruko Bandung',
      location: 'Jalan Merdeka No. 45, Bandung',
      code: 'BD001', // QR code identifier
      ownerId: 'user-owner',
      managers: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ];
  store.set('branches', branches);

  // Seed Terms Acceptance Data
  const termsAcceptanceData: Record<string, any> = {};
  allUsers.forEach((user) => {
    const key = `user:terms-accepted:${user.id}`;
    termsAcceptanceData[key] = {
      userId: user.id,
      version: '1.0.0',
      acceptedAt: Date.now(),
      acceptedAtFormatted: new Date().toISOString(),
    };
  });

  // Store terms acceptance data (will be accessed by renderer process)
  store.set('termsAcceptance', termsAcceptanceData);

  console.log('✅ Coffee Shop data seeded successfully!');
  console.log(`📦 ${products.length} products added`);
  console.log(`📁 ${categories.length} categories added`);
  console.log(`👥 ${allUsers.length} users total`);
  console.log(`🏢 ${branches.length} branches added`);
  console.log(`📋 ${Object.keys(termsAcceptanceData).length} terms acceptances recorded`);
}


// Fashion seed function - use imported store
export async function seedFashion(): Promise<{ success: boolean; message: string }> {
  try {
    console.log('[seedFashion] Starting fashion seed...');
    
    // Use the imported store directly (no dynamic import)
    
    const categories = [
      { id: 'cat-fashion-1', name: 'Pakaian Pria', color: '#4A90E2' },
      { id: 'cat-fashion-2', name: 'Pakaian Wanita', color: '#E91E63' },
      { id: 'cat-fashion-3', name: 'Aksesoris', color: '#9C27B0' },
    ];

    const products = [
      // Pakaian Pria
      { id: 'prod-fash-1', name: 'Kemeja Formal', category: 'cat-fashion-1', price: 250000, stock: 20, barcode: 'FASH001', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      { id: 'prod-fash-2', name: 'Celana Jeans', category: 'cat-fashion-1', price: 300000, stock: 15, barcode: 'FASH002', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      { id: 'prod-fash-3', name: 'Kaos Polo', category: 'cat-fashion-1', price: 150000, stock: 30, barcode: 'FASH003', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      { id: 'prod-fash-4', name: 'Jaket Denim', category: 'cat-fashion-1', price: 450000, stock: 10, barcode: 'FASH004', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      { id: 'prod-fash-5', name: 'Celana Chino', category: 'cat-fashion-1', price: 280000, stock: 18, barcode: 'FASH005', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      // Pakaian Wanita
      { id: 'prod-fash-6', name: 'Dress Casual', category: 'cat-fashion-2', price: 320000, stock: 12, barcode: 'FASH006', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      { id: 'prod-fash-7', name: 'Blouse Formal', category: 'cat-fashion-2', price: 200000, stock: 25, barcode: 'FASH007', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      { id: 'prod-fash-8', name: 'Rok Midi', category: 'cat-fashion-2', price: 180000, stock: 20, barcode: 'FASH008', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      { id: 'prod-fash-9', name: 'Cardigan', category: 'cat-fashion-2', price: 220000, stock: 15, barcode: 'FASH009', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      { id: 'prod-fash-10', name: 'Celana Kulot', category: 'cat-fashion-2', price: 250000, stock: 18, barcode: 'FASH010', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      // Aksesoris
      { id: 'prod-fash-11', name: 'Tas Selempang', category: 'cat-fashion-3', price: 180000, stock: 15, barcode: 'FASH011', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      { id: 'prod-fash-12', name: 'Dompet Kulit', category: 'cat-fashion-3', price: 120000, stock: 25, barcode: 'FASH012', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      { id: 'prod-fash-13', name: 'Ikat Pinggang', category: 'cat-fashion-3', price: 80000, stock: 30, barcode: 'FASH013', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      { id: 'prod-fash-14', name: 'Topi Baseball', category: 'cat-fashion-3', price: 60000, stock: 20, barcode: 'FASH014', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      { id: 'prod-fash-15', name: 'Kacamata Hitam', category: 'cat-fashion-3', price: 150000, stock: 18, barcode: 'FASH015', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
    ];

    // Get existing data from the SAME store instance used by storageAPI
    const existingCategories = store.get('categories', []) as Category[];
    const existingProducts = store.get('products', []) as Product[];
    
    console.log('[seedFashion] Existing categories:', existingCategories.length);
    console.log('[seedFashion] Existing products:', existingProducts.length);

    // Filter out duplicates by ID
    const newCategories = categories.filter(cat => !existingCategories.find(ec => ec.id === cat.id));
    const newProducts = products.filter(prod => !existingProducts.find(ep => ep.id === prod.id));

    console.log('[seedFashion] New categories to add:', newCategories.length);
    console.log('[seedFashion] New products to add:', newProducts.length);

    // Append new data
    store.set('categories', [...existingCategories, ...newCategories]);
    store.set('products', [...existingProducts, ...newProducts]);

    console.log('✅ Fashion data seeded successfully!');
    console.log(`📦 ${newProducts.length} products added`);
    console.log(`📁 ${newCategories.length} categories added`);

    return { 
      success: true, 
      message: `Berhasil menambahkan ${newProducts.length} produk fashion dan ${newCategories.length} kategori` 
    };
  } catch (error) {
    console.error('Fashion seed error:', error);
    return { success: false, message: error instanceof Error ? error.message : 'Gagal seed fashion data' };
  }
}

// Pet Shop seed function - use imported store
export async function seedPetShop(): Promise<{ success: boolean; message: string }> {
  try {
    console.log('[seedPetShop] Starting pet shop seed...');
    
    // Use the imported store directly (no dynamic import)
    
    const categories: Category[] = [
      { id: 'cat-pet-1', name: 'Makanan Hewan', color: '#FF9800' },
      { id: 'cat-pet-2', name: 'Aksesoris Hewan', color: '#795548' },
      { id: 'cat-pet-3', name: 'Grooming', color: '#00BCD4' },
    ];

    const products: Product[] = [
      // Makanan Hewan
      { id: 'prod-pet-1', name: 'Dog Food Premium 1kg', category: 'cat-pet-1', price: 85000, stock: 30, barcode: 'PET001', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      { id: 'prod-pet-2', name: 'Cat Food Premium 1kg', category: 'cat-pet-1', price: 75000, stock: 35, barcode: 'PET002', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      { id: 'prod-pet-3', name: 'Bird Food 500g', category: 'cat-pet-1', price: 35000, stock: 25, barcode: 'PET003', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      { id: 'prod-pet-4', name: 'Fish Food 100g', category: 'cat-pet-1', price: 25000, stock: 40, barcode: 'PET004', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      { id: 'prod-pet-5', name: 'Hamster Food 250g', category: 'cat-pet-1', price: 30000, stock: 20, barcode: 'PET005', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      // Aksesoris Hewan
      { id: 'prod-pet-6', name: 'Dog Collar', category: 'cat-pet-2', price: 45000, stock: 25, barcode: 'PET006', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      { id: 'prod-pet-7', name: 'Cat Litter Box', category: 'cat-pet-2', price: 120000, stock: 15, barcode: 'PET007', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      { id: 'prod-pet-8', name: 'Pet Carrier', category: 'cat-pet-2', price: 180000, stock: 10, barcode: 'PET008', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      { id: 'prod-pet-9', name: 'Dog Leash', category: 'cat-pet-2', price: 35000, stock: 30, barcode: 'PET009', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      { id: 'prod-pet-10', name: 'Pet Bowl Set', category: 'cat-pet-2', price: 55000, stock: 20, barcode: 'PET010', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      // Grooming
      { id: 'prod-pet-11', name: 'Pet Shampoo', category: 'cat-pet-3', price: 45000, stock: 25, barcode: 'PET011', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      { id: 'prod-pet-12', name: 'Nail Clipper', category: 'cat-pet-3', price: 35000, stock: 20, barcode: 'PET012', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      { id: 'prod-pet-13', name: 'Brush & Comb Set', category: 'cat-pet-3', price: 50000, stock: 18, barcode: 'PET013', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      { id: 'prod-pet-14', name: 'Pet Perfume', category: 'cat-pet-3', price: 40000, stock: 22, barcode: 'PET014', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      { id: 'prod-pet-15', name: 'Ear Cleaner', category: 'cat-pet-3', price: 30000, stock: 25, barcode: 'PET015', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
    ];

    // Get existing data
    const existingCategories = store.get('categories', []) as Category[];
    const existingProducts = store.get('products', []) as Product[];
    
    console.log('[seedPetShop] Existing categories:', existingCategories.length);
    console.log('[seedPetShop] Existing products:', existingProducts.length);

    // Filter out duplicates by ID
    const newCategories = categories.filter(cat => !existingCategories.find(ec => ec.id === cat.id));
    const newProducts = products.filter(prod => !existingProducts.find(ep => ep.id === prod.id));

    console.log('[seedPetShop] New categories to add:', newCategories.length);
    console.log('[seedPetShop] New products to add:', newProducts.length);

    // Append new data
    store.set('categories', [...existingCategories, ...newCategories]);
    store.set('products', [...existingProducts, ...newProducts]);

    console.log('✅ Pet Shop data seeded successfully!');
    console.log(`📦 ${newProducts.length} products added`);
    console.log(`📁 ${newCategories.length} categories added`);

    return { 
      success: true, 
      message: `Berhasil menambahkan ${newProducts.length} produk pet shop dan ${newCategories.length} kategori` 
    };
  } catch (error) {
    console.error('Pet shop seed error:', error);
    return { success: false, message: error instanceof Error ? error.message : 'Gagal seed pet shop data' };
  }
}

// Toko/Grosir seed function - use imported store
export async function seedToko(): Promise<{ success: boolean; message: string }> {
  try {
    console.log('[seedToko] Starting toko seed...');
    
    // Use the imported store directly (no dynamic import)
    
    const categories: Category[] = [
      { id: 'cat-toko-1', name: 'Makanan & Minuman', color: '#4CAF50' },
      { id: 'cat-toko-2', name: 'Minuman Kemasan', color: '#2196F3' },
      { id: 'cat-toko-3', name: 'Snack & Cemilan', color: '#FFC107' },
    ];

    const products: Product[] = [
      // Makanan & Minuman
      { id: 'prod-toko-1', name: 'Beras Premium 5kg', category: 'cat-toko-1', price: 75000, stock: 50, barcode: 'TOKO001', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      { id: 'prod-toko-2', name: 'Minyak Goreng 2L', category: 'cat-toko-1', price: 35000, stock: 40, barcode: 'TOKO002', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      { id: 'prod-toko-3', name: 'Gula Pasir 1kg', category: 'cat-toko-1', price: 15000, stock: 60, barcode: 'TOKO003', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      { id: 'prod-toko-4', name: 'Tepung Terigu 1kg', category: 'cat-toko-1', price: 12000, stock: 45, barcode: 'TOKO004', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      { id: 'prod-toko-5', name: 'Telur Ayam 1kg', category: 'cat-toko-1', price: 28000, stock: 35, barcode: 'TOKO005', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      // Minuman Kemasan
      { id: 'prod-toko-6', name: 'Air Mineral 600ml', category: 'cat-toko-2', price: 3000, stock: 100, barcode: 'TOKO006', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      { id: 'prod-toko-7', name: 'Teh Botol', category: 'cat-toko-2', price: 5000, stock: 80, barcode: 'TOKO007', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      { id: 'prod-toko-8', name: 'Susu UHT 1L', category: 'cat-toko-2', price: 18000, stock: 40, barcode: 'TOKO008', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      { id: 'prod-toko-9', name: 'Jus Buah Kemasan', category: 'cat-toko-2', price: 8000, stock: 50, barcode: 'TOKO009', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      { id: 'prod-toko-10', name: 'Kopi Sachet Box', category: 'cat-toko-2', price: 25000, stock: 30, barcode: 'TOKO010', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      // Snack & Cemilan
      { id: 'prod-toko-11', name: 'Keripik Kentang', category: 'cat-toko-3', price: 10000, stock: 60, barcode: 'TOKO011', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      { id: 'prod-toko-12', name: 'Biskuit Kaleng', category: 'cat-toko-3', price: 35000, stock: 25, barcode: 'TOKO012', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      { id: 'prod-toko-13', name: 'Coklat Batangan', category: 'cat-toko-3', price: 12000, stock: 45, barcode: 'TOKO013', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      { id: 'prod-toko-14', name: 'Permen Assorted', category: 'cat-toko-3', price: 15000, stock: 40, barcode: 'TOKO014', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      { id: 'prod-toko-15', name: 'Kacang Goreng 250g', category: 'cat-toko-3', price: 18000, stock: 35, barcode: 'TOKO015', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
    ];

    // Get existing data
    const existingCategories = store.get('categories', []) as Category[];
    const existingProducts = store.get('products', []) as Product[];
    
    console.log('[seedToko] Existing categories:', existingCategories.length);
    console.log('[seedToko] Existing products:', existingProducts.length);

    // Filter out duplicates by ID
    const newCategories = categories.filter(cat => !existingCategories.find(ec => ec.id === cat.id));
    const newProducts = products.filter(prod => !existingProducts.find(ep => ep.id === prod.id));

    console.log('[seedToko] New categories to add:', newCategories.length);
    console.log('[seedToko] New products to add:', newProducts.length);

    // Append new data
    store.set('categories', [...existingCategories, ...newCategories]);
    store.set('products', [...existingProducts, ...newProducts]);

    console.log('✅ Toko data seeded successfully!');
    console.log(`📦 ${newProducts.length} products added`);
    console.log(`📁 ${newCategories.length} categories added`);

    return { 
      success: true, 
      message: `Berhasil menambahkan ${newProducts.length} produk toko dan ${newCategories.length} kategori` 
    };
  } catch (error) {
    console.error('Toko seed error:', error);
    return { success: false, message: error instanceof Error ? error.message : 'Gagal seed toko data' };
  }
}
