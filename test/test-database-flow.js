/**
 * Test Database Flow
 * Test the complete flow: Shiprocket API → Database → Real-time updates
 */

const database = require('../config/database');
const databaseService = require('../services/database-service');
const ShiprocketClient = require('../utils/shiprocket-client');

async function testDatabaseFlow() {
  console.log('🧪 Testing Complete Database Flow...\n');
  
  try {
    // Connect to database
    await database.connect();
    console.log('✅ Database connected\n');
    
    // Step 1: Fetch orders from Shiprocket
    console.log('1️⃣ Fetching orders from Shiprocket API...');
    const ordersData = await ShiprocketClient.getOrders(1, 3);
    
    if (!ordersData.data || ordersData.data.length === 0) {
      console.log('❌ No orders found in Shiprocket');
      return;
    }
    
    console.log(`✅ Fetched ${ordersData.data.length} orders from Shiprocket\n`);
    
    // Step 2: Process each order
    for (const orderData of ordersData.data) {
      console.log(`📦 Processing Order: ${orderData.id}`);
      console.log(`   Customer: ${orderData.customer_name} (${orderData.customer_phone})`);
      console.log(`   Status: ${orderData.status}`);
      console.log(`   Total: ₹${orderData.total}`);
      console.log(`   Products: ${orderData.products?.length || 0} items`);
      
      // Check if order has shipment info
      if (orderData.shipments && orderData.shipments.length > 0) {
        const shipment = orderData.shipments[0];
        console.log(`   AWB: ${shipment.awb || 'Not assigned'}`);
        console.log(`   Courier: ${shipment.courier || 'Not assigned'}`);
        console.log(`   ETD: ${shipment.etd || 'Not available'}`);
      }
      
      try {
        // Save customer
        const customer = await databaseService.saveCustomer(orderData);
        console.log(`   ✅ Customer saved/updated`);
        
        // Save order
        const order = await databaseService.saveOrder(orderData);
        console.log(`   ✅ Order saved/updated`);
        
        // Check notification requirements
        console.log(`   📱 Notification Status:`);
        console.log(`      Order Placed: ${order.shouldSendNotification('order_placed') ? '❌ Pending' : '✅ Sent'}`);
        console.log(`      Order Shipped: ${order.shouldSendNotification('order_shipped') ? '❌ Pending' : '✅ Sent'}`);
        console.log(`      Order Delivered: ${order.shouldSendNotification('order_delivered') ? '❌ Pending' : '✅ Sent'}`);
        
      } catch (orderError) {
        console.error(`   ❌ Error processing order: ${orderError.message}`);
      }
      
      console.log(''); // Empty line for readability
    }
    
    // Step 3: Get database statistics
    console.log('3️⃣ Database Statistics:');
    const stats = await databaseService.getOrderStats();
    console.log(`   📊 Total Orders: ${stats.total_orders}`);
    console.log(`   👥 Total Customers: ${stats.total_customers}`);
    console.log(`   🚚 Shipped Orders: ${stats.shipped_orders}`);
    console.log(`   📦 Delivered Orders: ${stats.delivered_orders}`);
    console.log(`   ⏳ Pending Orders: ${stats.pending_orders}`);
    console.log(`   📅 Recent Orders (7 days): ${stats.recent_orders}`);
    
    // Step 4: Test search functionality
    console.log('\n4️⃣ Testing Search Functionality:');
    const searchResults = await databaseService.searchOrders('Mithu', 1, 5);
    console.log(`   🔍 Search for "Mithu": ${searchResults.orders.length} results`);
    
    // Step 5: Get orders pending notifications
    console.log('\n5️⃣ Orders Pending Notifications:');
    const pendingPlaced = await databaseService.getOrdersPendingNotifications('order_placed');
    const pendingShipped = await databaseService.getOrdersPendingNotifications('order_shipped');
    const pendingDelivered = await databaseService.getOrdersPendingNotifications('order_delivered');
    
    console.log(`   📱 Order Placed notifications pending: ${pendingPlaced.length}`);
    console.log(`   🚚 Order Shipped notifications pending: ${pendingShipped.length}`);
    console.log(`   📦 Order Delivered notifications pending: ${pendingDelivered.length}`);
    
    // Step 6: Show sample customer data
    console.log('\n6️⃣ Sample Customer Data:');
    const customers = await databaseService.getAllCustomers(1, 3);
    
    for (const customer of customers.customers) {
      console.log(`   👤 ${customer.name} (${customer.phone})`);
      console.log(`      Total Orders: ${customer.total_orders}`);
      console.log(`      Total Amount: ₹${customer.total_amount}`);
      console.log(`      Shipped Orders: ${customer.shipping_summary?.shipped_orders || 0}`);
      console.log(`      Recent Orders: ${customer.orders?.slice(0, 2).map(o => `#${o.order_id} (${o.status})`).join(', ')}`);
      console.log('');
    }
    
    console.log('🎉 Database flow test completed successfully!');
    console.log('\n📋 Next Steps:');
    console.log('   • Start the server: npm start');
    console.log('   • View orders: GET http://localhost:3001/api/orders');
    console.log('   • View customers: GET http://localhost:3001/api/customers');
    console.log('   • View stats: GET http://localhost:3001/api/stats');
    console.log('   • Test notifications by updating order status');
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
  } finally {
    await database.disconnect();
    console.log('\n🔌 Database connection closed');
    process.exit(0);
  }
}

// Run the test
testDatabaseFlow();