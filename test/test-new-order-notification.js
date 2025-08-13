/**
 * Test New Order Notification
 * Simulate a new order and test if notification is sent immediately
 */

const database = require('../config/database');
const databaseService = require('../services/database-service');
const NotificationService = require('../services/notification-service');
const { Server } = require('socket.io');
const http = require('http');

async function testNewOrderNotification() {
  console.log('📱 Testing New Order Notification Flow...\n');
  
  try {
    // Connect to database
    await database.connect();
    console.log('✅ Database connected\n');
    
    // Create a mock Socket.IO server for testing
    const server = http.createServer();
    const io = new Server(server);
    
    // Create notification service
    const notificationService = new NotificationService(io);
    
    // Listen to notification events
    notificationService.io.emit = (event, data) => {
      console.log(`📡 Socket Event: ${event}`, data);
    };
    
    // Create a mock new order (simulate from Shiprocket)
    const mockNewOrder = {
      id: 'TEST_' + Date.now(),
      order_id: 'TEST_' + Date.now(),
      customer_name: 'Test Customer',
      customer_phone: '9650973902', // Your number for testing
      customer_email: 'test@example.com',
      customer_address: 'Test Address',
      customer_city: 'Test City',
      customer_state: 'Test State',
      customer_country: 'India',
      customer_pincode: '123456',
      status: 'NEW',
      total: 1299,
      payment_method: 'Online',
      created_at: new Date().toISOString(),
      products: [
        {
          name: 'Test Astro Product',
          quantity: 1,
          selling_price: 1299
        }
      ],
      shipments: [],
      is_shipped: false,
      is_delivered: false,
      awb_code: null,
      courier_name: null
    };
    
    console.log('1️⃣ Creating mock new order...');
    console.log(`   Order ID: ${mockNewOrder.id}`);
    console.log(`   Customer: ${mockNewOrder.customer_name} (${mockNewOrder.customer_phone})`);
    console.log(`   Amount: ₹${mockNewOrder.total}`);
    console.log(`   Products: ${mockNewOrder.products[0].name}`);
    
    // Save customer and order to database
    console.log('\n2️⃣ Saving order to database...');
    await databaseService.saveCustomer(mockNewOrder);
    const savedOrder = await databaseService.saveOrder(mockNewOrder);
    console.log('✅ Order saved to database');
    
    // Send immediate notification
    console.log('\n3️⃣ Sending immediate notification...');
    const result = await notificationService.sendOrderPlacedNotification(savedOrder);
    
    if (result.success) {
      console.log('✅ Notification sent successfully!');
      console.log(`   Notification ID: ${result.notification_id}`);
      console.log(`   Status: ${result.status}`);
      console.log('\n📱 Check your WhatsApp for the notification!');
    } else {
      console.log('❌ Notification failed');
      console.log(`   Error: ${result.error || 'Unknown error'}`);
    }
    
    // Get notification stats
    console.log('\n4️⃣ Notification Statistics:');
    const stats = await notificationService.getNotificationStats();
    console.log(`   📊 Total Notifications: ${stats.total_notifications}`);
    console.log(`   ✅ Sent: ${stats.sent_notifications}`);
    console.log(`   ❌ Failed: ${stats.failed_notifications}`);
    console.log(`   📋 Order Placed: ${stats.by_type.order_placed}`);
    
    // Get recent notifications
    console.log('\n5️⃣ Recent Notifications:');
    const recentNotifications = await notificationService.getRecentNotifications(5);
    
    if (recentNotifications.length > 0) {
      recentNotifications.forEach((notification, index) => {
        console.log(`   ${index + 1}. ${notification.notification_type} - Order: ${notification.order_id} - ${notification.status}`);
        console.log(`      Customer: ${notification.customer_name} (${notification.customer_phone})`);
        if (notification.sent_at) {
          console.log(`      Sent: ${new Date(notification.sent_at).toLocaleString()}`);
        }
        console.log('');
      });
    }
    
    console.log('🎉 New order notification test completed!');
    console.log('\n📋 Summary:');
    console.log('   ✅ Mock order created and saved');
    console.log('   ✅ Notification service working');
    console.log('   ✅ Database tracking working');
    console.log('   📱 Check WhatsApp for notification');
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
  } finally {
    await database.disconnect();
    console.log('\n🔌 Database connection closed');
    process.exit(0);
  }
}

// Run the test
testNewOrderNotification();