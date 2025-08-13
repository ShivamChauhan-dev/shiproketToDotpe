const express = require('express');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');
require('dotenv').config();

// Import Shiprocket configuration and client
const shiprocket = require('./config/shiprocket');
const ShiprocketClient = require('./utils/shiprocket-client');

// Import database and token manager
const database = require('./config/database');
const tokenManager = require('./services/token-manager');

// Import new services
const databaseService = require('./services/database-service');
const ShiprocketSyncService = require('./services/shiprocket-sync-service');
const NotificationService = require('./services/notification-service');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

// Socket.IO connection handling
io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);

  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
  });
});

// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.static('public')); // Serve static files from public directory

// Environment variables
const {
  DOTPE_BASE_URL,
  DOTPE_API_KEY,
  DOTPE_WABA_NUMBER,
  DOTPE_MERCHANT_ID,
  TPL_ID_CREATED,
  TPL_ID_SHIPPED,
  TPL_ID_DELIVERED,
  PORT = 3000
} = process.env;

// Phone number formatting
function formatPhone(phone) {
  const digits = String(phone).replace(/\D/g, '');
  if (digits.startsWith('91') && digits.length === 12) return digits;
  if (digits.length === 10) return '91' + digits;
  return digits;
}

// DotPe API call function
async function sendDotPeTemplate({ templateName, recipients, bodyParams, headerParam, clientRefId }) {
  try {
    const payload = {
      template: {
        name: templateName,
        language: "en"
      },
      source: "crm",
      wabaNumber: DOTPE_WABA_NUMBER,
      recipients: recipients.map(formatPhone),
      merchantId: parseInt(DOTPE_MERCHANT_ID)
    };

    // Add parameters if provided
    if (bodyParams.length > 0 || headerParam) {
      payload.params = {};
      if (headerParam) payload.params.header = headerParam;
      if (bodyParams.length > 0) payload.params.body = bodyParams;
    }

    if (clientRefId) payload.clientRefId = clientRefId;

    console.log('🚀 Sending to DotPe:', JSON.stringify(payload, null, 2));

    const fetch = require('node-fetch');
    const response = await fetch(`${DOTPE_BASE_URL}/api/comm/public/enterprise/v1/wa/send`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Dotpe-Api-Key': DOTPE_API_KEY
      },
      body: JSON.stringify(payload)
    });

    const responseText = await response.text();
    console.log('📱 DotPe Response Status:', response.status);
    console.log('📱 DotPe Response:', responseText);

    if (!response.ok) {
      throw new Error(`DotPe API Error ${response.status}: ${responseText}`);
    }

    return { status: response.status, data: JSON.parse(responseText) };

  } catch (error) {
    console.error('❌ DotPe Error:', error.message);
    throw error;
  }
}

// ==================== NOTIFICATION ENDPOINTS ====================

// Notification service instance
let notificationService;

// Send notification for specific order
app.post('/api/notifications/send/:orderId', async (req, res) => {
  try {
    const { orderId } = req.params;
    const { notificationType } = req.body; // order_placed, order_shipped, order_delivered
    
    if (!notificationService) {
      notificationService = new NotificationService(io);
    }
    
    // Get order data
    const order = await databaseService.getOrder(orderId);
    if (!order) {
      return res.status(404).json({
        success: false,
        error: 'Order not found'
      });
    }
    
    let result;
    switch (notificationType) {
      case 'order_placed':
        result = await notificationService.sendOrderPlacedNotification(order);
        break;
      case 'order_shipped':
        result = await notificationService.sendOrderShippedNotification(order);
        break;
      case 'order_delivered':
        result = await notificationService.sendOrderDeliveredNotification(order);
        break;
      default:
        return res.status(400).json({
          success: false,
          error: 'Invalid notification type. Use: order_placed, order_shipped, order_delivered'
        });
    }
    
    res.json({
      success: true,
      message: `${notificationType} notification processed`,
      result,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Process all pending notifications for an order
app.post('/api/notifications/process/:orderId', async (req, res) => {
  try {
    const { orderId } = req.params;
    
    if (!notificationService) {
      notificationService = new NotificationService(io);
    }
    
    // Get order data
    const order = await databaseService.getOrder(orderId);
    if (!order) {
      return res.status(404).json({
        success: false,
        error: 'Order not found'
      });
    }
    
    // Process all applicable notifications
    const results = await notificationService.processOrderNotifications(order);
    
    res.json({
      success: true,
      message: `Processed ${results.length} notifications for order ${orderId}`,
      results,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get notification statistics
app.get('/api/notifications/stats', async (req, res) => {
  try {
    if (!notificationService) {
      notificationService = new NotificationService(io);
    }
    
    const stats = await notificationService.getNotificationStats();
    
    res.json({
      success: true,
      statistics: stats,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get recent notifications
app.get('/api/notifications', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 20;
    
    if (!notificationService) {
      notificationService = new NotificationService(io);
    }
    
    const notifications = await notificationService.getRecentNotifications(limit);
    
    res.json({
      success: true,
      notifications,
      count: notifications.length,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Process notifications for all new orders
app.post('/api/notifications/process-all', async (req, res) => {
  try {
    if (!notificationService) {
      notificationService = new NotificationService(io);
    }
    
    // Get recent orders (last 100)
    const ordersResult = await databaseService.getAllOrders(1, 100);
    const orders = ordersResult.orders;
    
    let processed = 0;
    let totalNotifications = 0;
    
    for (const order of orders) {
      try {
        const results = await notificationService.processOrderNotifications(order);
        if (results.length > 0) {
          processed++;
          totalNotifications += results.length;
        }
        
        // Small delay to prevent overwhelming
        await new Promise(resolve => setTimeout(resolve, 500));
        
      } catch (orderError) {
        console.error(`❌ Error processing notifications for order ${order.order_id}:`, orderError.message);
      }
    }
    
    res.json({
      success: true,
      message: `Processed notifications for ${processed} orders`,
      total_orders_checked: orders.length,
      orders_with_notifications: processed,
      total_notifications_sent: totalNotifications,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// ==================== DATABASE ENDPOINTS ====================

// Get orders with latest on top
app.get('/api/orders', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const filters = {};
    
    // Add filters if provided
    if (req.query.status) filters.status = req.query.status;
    if (req.query.customer_phone) filters.customer_phone = req.query.customer_phone;
    if (req.query.date_from) filters.date_from = req.query.date_from;
    if (req.query.date_to) filters.date_to = req.query.date_to;
    
    const result = await databaseService.getAllOrders(page, limit, filters);
    
    res.json({
      success: true,
      ...result,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get customers with latest orders
app.get('/api/customers', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    
    const result = await databaseService.getAllCustomers(page, limit);
    
    res.json({
      success: true,
      ...result,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get database statistics
app.get('/api/stats', async (req, res) => {
  try {
    const stats = await databaseService.getOrderStats();
    
    // Get latest orders
    const latestOrders = await databaseService.getAllOrders(1, 10);
    
    res.json({
      success: true,
      statistics: stats,
      latest_orders: latestOrders.orders,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// ==================== SYNC ENDPOINTS ====================

// Manual sync orders
app.post('/api/sync/orders', async (req, res) => {
  try {
    if (!syncService) {
      return res.status(503).json({
        success: false,
        error: 'Sync service not initialized'
      });
    }
    
    // Start sync in background
    syncService.syncRecentOrders()
      .then(result => {
        console.log('🔄 Manual sync completed:', result);
      })
      .catch(error => {
        console.error('❌ Manual sync failed:', error.message);
      });
    
    res.json({
      success: true,
      message: 'Order sync started',
      note: 'Check real-time updates via Socket.IO',
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get sync status
app.get('/api/sync/status', async (req, res) => {
  try {
    if (!syncService) {
      return res.json({
        success: true,
        status: 'not_initialized',
        message: 'Sync service not initialized'
      });
    }
    
    const status = syncService.getSyncStatus();
    
    res.json({
      success: true,
      sync_status: status,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// ==================== TEST ENDPOINTS ====================

// Updated endpoint: order-created -> order-placed
app.post('/test/order-placed', async (req, res) => {
  try {
    const { 
      phone, 
      customer, 
      orderNumber, 
      products = [], 
      amount,
      paymentMode = "Online" // New field added
    } = req.body;
    
    if (!phone || !customer?.name || !orderNumber || !amount) {
      return res.status(400).json({
        success: false,
        error: 'Required: phone, customer.name, orderNumber, amount'
      });
    }

    // Updated template format according to your message
    const bodyParams = [
      customer.name,                               // {{1}} - Customer name
      orderNumber,                                 // {{2}} - Order ID
      Array.isArray(products) ? products.join(', ') : products,  // {{3}} - Items included
      amount,                                      // {{4}} - Order amount (removed ₹ as template has INR)
      paymentMode                                  // {{5}} - Payment mode
    ];

    const result = await sendDotPeTemplate({
      templateName: TPL_ID_CREATED, // Still using same template name from .env
      recipients: [phone],
      bodyParams,
      clientRefId: `ORDER_PLACED_${orderNumber}` // Updated client ref
    });

    // Emit order placed event after successful API call
    io.emit('order_status', {
      type: 'placed',
      orderNumber,
      customer,
      products,
      amount,
      paymentMode
    });

    res.json({
      success: true,
      template: TPL_ID_CREATED,
      endpoint: 'order-placed',
      result,
      bodyParams,
      templateMessage: `Namaste ${customer.name},\nThank you for shopping with Astrotalk Store.\nOrder ID : #${orderNumber}\nItems included : ${Array.isArray(products) ? products.join(', ') : products}\nOrder amount : INR ${amount}\nPayment mode : ${paymentMode}`
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Keep other endpoints same
app.post('/test/order-shipped', async (req, res) => {
  try {
    const { phone, customer, orderNumber, shipment = {} } = req.body;
    
    const required = ['phone', 'customer.name', 'orderNumber', 'shipment.awb', 'shipment.courierName', 'shipment.estimatedDeliveryDate'];
    const missing = [];
    
    if (!phone) missing.push('phone');
    if (!customer?.name) missing.push('customer.name');
    if (!orderNumber) missing.push('orderNumber');
    if (!shipment.awb) missing.push('shipment.awb');
    if (!shipment.courierName) missing.push('shipment.courierName');
    if (!shipment.estimatedDeliveryDate) missing.push('shipment.estimatedDeliveryDate');
    
    if (missing.length > 0) {
      return res.status(400).json({
        success: false,
        error: `Missing: ${missing.join(', ')}`
      });
    }

    const bodyParams = [
      customer.name,                    // {{1}}
      orderNumber,                      // {{2}}
      shipment.awb,                     // {{3}}
      shipment.courierName,             // {{4}}
      shipment.estimatedDeliveryDate    // {{5}}
    ];

    const result = await sendDotPeTemplate({
      templateName: TPL_ID_SHIPPED,
      recipients: [phone],
      bodyParams,
      clientRefId: `ORDER_SHIPPED_${orderNumber}`
    });

    // Emit order shipped event after successful API call
    io.emit('order_status', {
      type: 'shipped',
      orderNumber,
      customer,
      shipment
    });

    res.json({
      success: true,
      template: TPL_ID_SHIPPED,
      result,
      bodyParams
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

app.post('/test/order-delivered', async (req, res) => {
  try {
    const { 
      phone, 
      customer, 
      orderNumber, 
      productName,
      reviewUrl // ← YEH ADD KARO
    } = req.body;
    
    if (!phone || !customer?.name || !orderNumber || !productName) {
      return res.status(400).json({
        success: false,
        error: 'Required: phone, customer.name, orderNumber, productName'
      });
    }

    // Generate default review URL if not provided
    const finalReviewUrl = reviewUrl || `https://astrotalk.com/review/${orderNumber}`;

    // 4 parameters bhejo (template ke hisaab se)
    const bodyParams = [
      customer.name,      // {{1}}
      orderNumber,        // {{2}}
      productName,        // {{3}}
      finalReviewUrl      // {{4}} ← YEH MISSING THA
    ];

    const result = await sendDotPeTemplate({
      templateName: TPL_ID_DELIVERED,
      recipients: [phone],
      bodyParams,
      clientRefId: `ORDER_DELIVERED_${orderNumber}`
    });

    // Emit order delivered event after successful API call
    io.emit('order_status', {
      type: 'delivered',
      orderNumber,
      customer,
      productName,
      reviewUrl
    });

    res.json({
      success: true,
      template: TPL_ID_DELIVERED,
      result,
      bodyParams
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Health check
app.get('/health', (req, res) => {
  res.json({
    success: true,
    service: 'WhatsApp Notification Service',
    config: {
      baseUrl: DOTPE_BASE_URL,
      wabaNumber: DOTPE_WABA_NUMBER,
      merchantId: DOTPE_MERCHANT_ID,
      templates: {
        created: TPL_ID_CREATED,
        shipped: TPL_ID_SHIPPED,
        delivered: TPL_ID_DELIVERED
      }
    },
    timestamp: new Date().toISOString()
  });
});

// Shiprocket webhook endpoint to handle order status updates
app.post('/shiprocket/webhook', async (req, res) => {
  try {
    console.log('📦 Shiprocket Webhook Payload:', JSON.stringify(req.body, null, 2));
    
    // Process webhook with sync service
    if (syncService) {
      await syncService.processWebhook(req.body);
    }
    
    // Always return 200 to Shiprocket as per their webhook requirements
    res.status(200).json({
      success: true,
      message: 'Webhook processed successfully'
    });
    
  } catch (error) {
    console.error('❌ Shiprocket Webhook Error:', error.message);
    // Still return 200 to Shiprocket to acknowledge receipt
    res.status(200).json({
      success: false,
      error: error.message
    });
  }
});

// Shiprocket API endpoints
app.get('/api/shiprocket/orders', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const perPage = parseInt(req.query.per_page) || 20;
    
    const orders = await ShiprocketClient.getOrders(page, perPage);
    res.json(orders);
  } catch (error) {
    console.error('Error fetching orders:', error.message);
    res.status(500).json({ error: 'Failed to fetch orders' });
  }
});

app.get('/api/shiprocket/orders/:orderId', async (req, res) => {
  try {
    const { orderId } = req.params;
    const order = await ShiprocketClient.getOrderDetails(orderId);
    
    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }
    
    res.json(order);
  } catch (error) {
    console.error('Error fetching order details:', error.message);
    res.status(500).json({ error: 'Failed to fetch order details' });
  }
});

app.get('/api/shiprocket/track/:awb', async (req, res) => {
  try {
    const { awb } = req.params;
    const tracking = await ShiprocketClient.getShipmentByAWB(awb);
    
    if (!tracking) {
      return res.status(404).json({ error: 'Tracking information not found' });
    }
    
    res.json(tracking);
  } catch (error) {
    console.error('Error fetching tracking details:', error.message);
    res.status(500).json({ error: 'Failed to fetch tracking details' });
  }
});

// Token Management Endpoints
app.get('/api/tokens/status', async (req, res) => {
  try {
    const stats = await tokenManager.getTokenStats();
    const dbHealth = await database.healthCheck();
    
    res.json({
      success: true,
      database: dbHealth,
      tokens: stats,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

app.post('/api/tokens/refresh', async (req, res) => {
  try {
    const newToken = await tokenManager.refreshToken();
    
    res.json({
      success: true,
      message: 'Token refreshed successfully',
      tokenLength: newToken.length,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

app.post('/api/tokens/cleanup', async (req, res) => {
  try {
    const deletedCount = await tokenManager.cleanupExpiredTokens();
    
    res.json({
      success: true,
      message: `Cleaned up ${deletedCount} expired tokens`,
      deletedCount,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Initialize sync service variable
let syncService;

async function startServer() {
  try {
    // Connect to MongoDB
    await database.connect();
    console.log('💾 Database connected successfully');
    
    // Create notifications collection and indexes
    const db = database.getDb();
    try {
      await db.createCollection('notifications');
      console.log('✅ Created notifications collection');
    } catch (error) {
      console.log('ℹ️ Notifications collection already exists');
    }
    
    // Create indexes for notifications
    await db.collection('notifications').createIndex({ notification_id: 1 }, { unique: true });
    await db.collection('notifications').createIndex({ order_id: 1 });
    await db.collection('notifications').createIndex({ customer_phone: 1 });
    await db.collection('notifications').createIndex({ notification_type: 1 });
    await db.collection('notifications').createIndex({ status: 1 });
    await db.collection('notifications').createIndex({ created_at: -1 });
    console.log('✅ Created notifications indexes');
    
    // Initialize sync service after database connection
    syncService = new ShiprocketSyncService(io);
    
    // Start automatic sync (every 1 minute)
    syncService.startAutoSync(1);
    
    // Initialize notification service
    notificationService = new NotificationService(io);
    
    // Start the server
    server.listen(PORT, () => {
      console.log(`🚀 Server running on http://localhost:${PORT}`);
      console.log(`📱 DotPe WABA: ${DOTPE_WABA_NUMBER}`);
      console.log(`🏪 Merchant ID: ${DOTPE_MERCHANT_ID}`);
      console.log(`📋 Templates: ${TPL_ID_CREATED}, ${TPL_ID_SHIPPED}, ${TPL_ID_DELIVERED}`);
      console.log(`🔄 Features: Auto Token Management, Order Sync, Real-time Updates, WhatsApp Notifications`);
      console.log(`⏰ Token auto-refresh: Every 6 hours (before 9th day expiry)`);
      console.log(`🔄 Order sync: Every 1 minute`);
      console.log(`📱 Notification system: Ready`);
      console.log(`\n📋 Available Endpoints:`);
      console.log(`   • GET  /api/orders - View all orders (latest first)`);
      console.log(`   • GET  /api/customers - View all customers`);
      console.log(`   • GET  /api/stats - Database statistics`);
      console.log(`   • GET  /api/notifications - View notifications`);
      console.log(`   • GET  /api/notifications/stats - Notification statistics`);
      console.log(`   • POST /api/notifications/process-all - Process all pending notifications`);
      console.log(`   • POST /api/sync/orders - Manual sync orders`);
      console.log(`   • GET  /health - Health check`);
    });
    
  } catch (error) {
    console.error('❌ Failed to start server:', error.message);
    process.exit(1);
  }
}

// Handle graceful shutdown
process.on('SIGINT', async () => {
  console.log('\n🛑 Shutting down gracefully...');
  try {
    if (syncService) {
      syncService.stopAutoSync();
    }
    await database.disconnect();
    process.exit(0);
  } catch (error) {
    console.error('❌ Error during shutdown:', error.message);
    process.exit(1);
  }
});

process.on('SIGTERM', async () => {
  console.log('\n🛑 Received SIGTERM, shutting down gracefully...');
  try {
    if (syncService) {
      syncService.stopAutoSync();
    }
    await database.disconnect();
    process.exit(0);
  } catch (error) {
    console.error('❌ Error during shutdown:', error.message);
    process.exit(1);
  }
});

// Start the server
startServer();