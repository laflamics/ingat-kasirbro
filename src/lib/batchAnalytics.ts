/**
 * Batch Analytics Generator
 * Collects daily metrics from local data stores
 * 
 * Called daily at 01:00 by scheduler in useStore
 * Generates batch containing: Orders, Revenue, Products, Users
 * 
 * Separate from License System - No interference
 */

export interface Order {
  id: string;
  itemsCount: number;
  totalAmount: number;
  paymentMethod: string;
  createdAt: string;
  items?: Array<{
    productId: string;
    quantity: number;
    price: number;
  }>;
}

export interface Product {
  id: string;
  name: string;
  price: number;
  category: string;
  stock?: number;
}

export interface User {
  id: string;
  role: string;
  isActive: boolean;
}

export interface DailyMetrics {
  // Orders metrics
  totalOrders: number;
  totalRevenue: number;
  avgOrderValue: number;
  totalItems: number;
  
  // Product metrics
  topProductsByRevenue: Array<{
    productId: string;
    productName: string;
    revenue: number;
    quantity: number;
  }>;
  topProductsByQuantity: Array<{
    productId: string;
    productName: string;
    quantity: number;
  }>;
  productCount: number;
  
  // Payment methods
  paymentMethods: Record<string, {
    count: number;
    amount: number;
  }>;
  
  // User metrics
  activeUsers: number;
  totalUsers: number;
  staffByRole: Record<string, number>;
  
  // System metrics
  timestamp: string; // ISO 8601
  date: string; // YYYY-MM-DD
  deviceId: string;
  outletName: string;
}

export interface AnalyticsBatch {
  id: string; // batch-{deviceId}-{YYYYMMDD}
  deviceId: string;
  outletName: string;
  metrics: DailyMetrics;
  createdAt: string; // ISO 8601
  processedAt?: string; // When batch was generated
}

/**
 * Collect all metrics from today's data
 * 
 * @param orders - Array of orders from today
 * @param products - Array of all products
 * @param users - Array of all users
 * @param deviceId - Current device ID
 * @param outletName - Current outlet name
 * @returns DailyMetrics object
 */
export const generateDailyMetrics = (
  orders: Order[] = [],
  products: Product[] = [],
  users: User[] = [],
  deviceId: string,
  outletName: string
): DailyMetrics => {
  // ========== ORDERS METRICS ==========
  const totalOrders = orders.length;
  const totalRevenue = orders.reduce((sum, order) => sum + (order.totalAmount || 0), 0);
  const avgOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;
  const totalItems = orders.reduce((sum, order) => sum + (order.itemsCount || 0), 0);

  // ========== PRODUCT METRICS ==========
  const productMetrics: Record<string, { revenue: number; quantity: number; name: string }> = {};
  
  orders.forEach((order) => {
    if (order.items) {
      order.items.forEach((item) => {
        if (!productMetrics[item.productId]) {
          const product = products.find((p) => p.id === item.productId);
          productMetrics[item.productId] = {
            revenue: 0,
            quantity: 0,
            name: product?.name || 'Unknown',
          };
        }
        productMetrics[item.productId].revenue += item.price * item.quantity;
        productMetrics[item.productId].quantity += item.quantity;
      });
    }
  });

  const topProductsByRevenue = Object.entries(productMetrics)
    .map(([productId, data]) => ({
      productId,
      productName: data.name,
      revenue: data.revenue,
      quantity: data.quantity,
    }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 10);

  const topProductsByQuantity = Object.entries(productMetrics)
    .map(([productId, data]) => ({
      productId,
      productName: data.name,
      quantity: data.quantity,
    }))
    .sort((a, b) => b.quantity - a.quantity)
    .slice(0, 10);

  const productCount = products.length;

  // ========== PAYMENT METHODS ==========
  const paymentMethods: Record<string, { count: number; amount: number }> = {};
  orders.forEach((order) => {
    const method = order.paymentMethod || 'cash';
    if (!paymentMethods[method]) {
      paymentMethods[method] = { count: 0, amount: 0 };
    }
    paymentMethods[method].count += 1;
    paymentMethods[method].amount += order.totalAmount || 0;
  });

  // ========== USER METRICS ==========
  const activeUsers = users.filter((u) => u.isActive).length;
  const totalUsers = users.length;
  const staffByRole: Record<string, number> = {};
  users.forEach((user) => {
    staffByRole[user.role] = (staffByRole[user.role] || 0) + 1;
  });

  // ========== TIMESTAMP ==========
  const now = new Date();
  const dateString = now.toISOString().split('T')[0]; // YYYY-MM-DD

  return {
    totalOrders,
    totalRevenue,
    avgOrderValue: Math.round(avgOrderValue * 100) / 100,
    totalItems,
    topProductsByRevenue,
    topProductsByQuantity,
    productCount,
    paymentMethods,
    activeUsers,
    totalUsers,
    staffByRole,
    timestamp: now.toISOString(),
    date: dateString,
    deviceId,
    outletName,
  };
};

/**
 * Generate complete analytics batch
 * 
 * @param orders - Array of orders from today
 * @param products - Array of all products
 * @param users - Array of all users
 * @param deviceId - Current device ID
 * @param outletName - Current outlet name
 * @returns AnalyticsBatch object ready to POST
 */
export const generateAnalyticsBatch = (
  orders: Order[] = [],
  products: Product[] = [],
  users: User[] = [],
  deviceId: string,
  outletName: string
): AnalyticsBatch => {
  const metrics = generateDailyMetrics(orders, products, users, deviceId, outletName);
  const now = new Date();
  const dateString = now.toISOString().split('T')[0].replace(/-/g, ''); // YYYYMMDD

  return {
    id: `batch-${deviceId}-${dateString}`,
    deviceId,
    outletName,
    metrics,
    createdAt: now.toISOString(),
    processedAt: now.toISOString(),
  };
};

/**
 * Filter today's orders
 * 
 * @param orders - Array of all orders
 * @returns Orders from today only
 */
export const filterTodaysOrders = (orders: Order[]): Order[] => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return orders.filter((order) => {
    const orderDate = new Date(order.createdAt);
    orderDate.setHours(0, 0, 0, 0);
    return orderDate.getTime() === today.getTime();
  });
};

/**
 * Validate batch data before sending
 * 
 * @param batch - AnalyticsBatch to validate
 * @returns true if valid, throws error if invalid
 */
export const validateBatch = (batch: AnalyticsBatch): boolean => {
  if (!batch.id) throw new Error('Batch ID is required');
  if (!batch.deviceId) throw new Error('Device ID is required');
  if (!batch.outletName) throw new Error('Outlet name is required');
  if (!batch.metrics) throw new Error('Metrics are required');
  if (!batch.metrics.date) throw new Error('Metrics date is required');
  if (!batch.metrics.timestamp) throw new Error('Metrics timestamp is required');

  return true;
};

export default {
  generateDailyMetrics,
  generateAnalyticsBatch,
  filterTodaysOrders,
  validateBatch,
};
