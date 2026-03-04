// Test seed directly using electron-store
const Store = require('electron-store');

const store = new Store({
  name: 'catatan-harianku-data',
});

console.log('Current products:', store.get('products', []).length);
console.log('Current categories:', store.get('categories', []).length);

// Add test data
const testCategory = { id: 'test-cat-1', name: 'Test Category', color: '#FF0000' };
const testProduct = { 
  id: 'test-prod-1', 
  name: 'Test Product', 
  category: 'test-cat-1', 
  price: 10000, 
  stock: 10,
  barcode: 'TEST001',
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString()
};

const existingCategories = store.get('categories', []);
const existingProducts = store.get('products', []);

console.log('Adding test data...');
store.set('categories', [...existingCategories, testCategory]);
store.set('products', [...existingProducts, testProduct]);

console.log('After adding:');
console.log('Products:', store.get('products', []).length);
console.log('Categories:', store.get('categories', []).length);

// Verify
const savedProducts = store.get('products', []);
const savedCategories = store.get('categories', []);

console.log('\nSaved products:', savedProducts.map(p => p.name));
console.log('Saved categories:', savedCategories.map(c => c.name));
