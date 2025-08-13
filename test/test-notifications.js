/**
 * Test Notification System
 * This script tests sending WhatsApp notifications via DotPe
 */

const database = require('../config/database');
const databaseService = require('../services/database-service');
const NotificationService = require('../services/notification-service');
const { Server } = require('socket.io');
const http = require('http');

async function testNotifications() {
  console.log('📱 Testing Notification System...\n');
  
  try {
    // Connect to database
    await database.connect();
    console.log('✅ Database connected\n');
    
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
    console.log('✅ Created notifications indexes\n');
    
    // Create a mock Socket.IO server for testing
    const server = http.createServer();
    const io = new Server(server);
    
    // Create notification service
    const notificationService = new NotificationService(io);
    
    // Listen to notification events
    notificationService.io.emit = (event, data) => {
      console.log(`📡 Socket Event: ${event}`, data);
    };
    
    console.log('1️⃣ Getting recent orders for notification testing...');
    
    // Get recent orders
    const ordersResult = await databaseService.getAllOrders(1, 5);
    const orders = ordersResult.orders;
    
    if (orders.length === 0) {
      console.log('❌ No orders found in database. Run complete sync first.');
      return;
    }
    
    console.log(`✅ Found ${orders.length} orders to test notifications\n`);
    
    // Test notifications for each order
    for (let i = 0; i < Math.min(orders.length, 3); i++) {
      const order = orders[i];
      
      console.log(`📦 Testing notifications for Order: ${order.order_id}`);
      console.log(`   Customer: ${order.customer_name} (${order.customer_phone})`);
      console.log(`   Status: ${order.status}`);
      console.log(`   Is Shipped: ${order.is_shipped}`);
      console.log(`   Is Delivered: ${order.is_delivered}`);
      console.log(`   AWB: ${order.awb_code || 'Not assigned'}`);
      
      try {
        // Process all applicable notifications for this order
        const results = await notificationService.processOrderNotifications(order);
        
        console.log(`   📱 Processed ${results.length} notifications:`);
        results.forEach(result => {
          console.log(`      ${result.type}: ${result.success ? '✅ Sent' : '❌ Failed'} (ID: ${result.notification_id})`);
        });
        
        // Small delay between orders
        await new Promise(resolve => setTimeout(resolve, 2000));
        
      } catch (orderError) {
        console.error(`   ❌ Error processing notifications: ${orderError.message}`);
      }
      
      console.log(''); // Empty line for readability
    }
    
    // Get notification statistics
    console.log('3️⃣ Notification Statistics:');
    const stats = await notificationService.getNotificationStats();
    console.log(`   📊 Total Notifications: ${stats.total_notifications}`);
    console.log(`   ✅ Sent: ${stats.sent_notifications}`);
    console.log(`   ❌ Failed: ${stats.failed_notifications}`);
    console.log(`   ⏳ Pending: ${stats.pending_notifications}`);
    console.log(`   📋 By Type:`);
    console.log(`      Order Placed: ${stats.by_type.order_placed}`);
    console.log(`      Order Shipped: ${stats.by_type.order_shipped}`);
    console.log(`      Order Delivered: ${stats.by_type.order_delivered}`);
    
    // Get recent notifications
    console.log('\n4️⃣ Recent Notifications (Last 10):');
    const recentNotifications = await notificationService.getRecentNotifications(10);
    
    if (recentNotifications.length > 0) {
      recentNotifications.forEach((notification, index) => {
        console.log(`   ${index + 1}. ${notification.notification_type} - Order: ${notification.order_id} - ${notification.status}`);
        console.log(`      Customer: ${notification.customer_name} (${notification.customer_phone})`);
        console.log(`      Created: ${new Date(notification.created_at).toLocaleString()}`);
        if (notification.sent_at) {
          console.log(`      Sent: ${new Date(notification.sent_at).toLocaleString()}`);
        }
        console.log('');
      });
    } else {
      console.log('   No notifications found');
    }
    
    console.log('🎉 Notification system test completed!');
    console.log('\n📋 Next Steps:');
    console.log('   • Start the server: npm start');
    console.log('   • Send notification: POST /api/notifications/send/:orderId');
    console.log('   • Process all: POST /api/notifications/process/:orderId');
    console.log('   • View stats: GET /api/notifications/stats');
    console.log('   • View notifications: GET /api/notifications');
    
  } catch (error) {
    console.error('❌ Notification test failed:', error.message);
  } finally {
    await database.disconnect();
    console.log('\n🔌 Database connection closed');
    process.exit(0);
  }
}

// Run the test
testNotifications();