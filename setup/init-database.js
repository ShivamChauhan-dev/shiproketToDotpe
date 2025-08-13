/**
 * Initialize Database Collections
 * This script creates all necessary collections and indexes
 */

const database = require('../config/database');
const databaseService = require('../services/database-service');
const ShiprocketClient = require('../utils/shiprocket-client');

async function initializeDatabase() {
  console.log('🚀 Initializing Database Collections...\n');
  
  try {
    // Step 1: Connect to MongoDB
    console.log('1️⃣ Connecting to MongoDB...');
    await database.connect();
    console.log('✅ MongoDB connected successfully\n');
    
    const db = database.getDb();
    
    // Step 2: Create collections
    console.log('2️⃣ Creating collections...');
    
    // Create tokens collection (already exists)
    try {
      await db.createCollection('tokens');
      console.log('✅ Created tokens collection');
    } catch (error) {
      console.log('ℹ️ Tokens collection already exists');
    }
    
    // Create customers collection
    try {
      await db.createCollection('customers');
      console.log('✅ Created customers collection');
    } catch (error) {
      console.log('ℹ️ Customers collection already exists');
    }
    
    // Create orders collection
    try {
      await db.createCollection('orders');
      console.log('✅ Created orders collection');
    } catch (error) {
      console.log('ℹ️ Orders collection already exists');
    }
    
    // Create order_status collection
    try {
      await db.createCollection('order_status');
      console.log('✅ Created order_status collection');
    } catch (error) {
      console.log('ℹ️ Order_status collection already exists');
    }
    
    console.log();
    
    // Step 3: Create indexes
    console.log('3️⃣ Creating indexes...');
    
    // Tokens indexes
    await db.collection('tokens').createIndex({ login_name: 1 }, { unique: true });
    await db.collection('tokens').createIndex({ valid_until: 1 });
    console.log('✅ Created tokens indexes');
    
    // Customers indexes
    await db.collection('customers').createIndex({ customer_id: 1 });
    await db.collection('customers').createIndex({ phone: 1 });
    await db.collection('customers').createIndex({ email: 1 });
    await db.collection('customers').createIndex({ last_order_date: -1 });
    console.log('✅ Created customers indexes');
    
    // Orders indexes
    await db.collection('orders').createIndex({ order_id: 1 }, { unique: true });
    await db.collection('orders').createIndex({ customer_phone: 1 });
    await db.collection('orders').createIndex({ order_date: -1 });
    await db.collection('orders').createIndex({ status: 1 });
    await db.collection('orders').createIndex({ awb_code: 1 });
    console.log('✅ Created orders indexes');
    
    // Order status indexes
    await db.collection('order_status').createIndex({ order_id: 1 });
    await db.collection('order_status').createIndex({ current_timestamp: -1 });
    await db.collection('order_status').createIndex({ awb_code: 1 });
    console.log('✅ Created order_status indexes');
    
    console.log();
    
    // Step 4: Sync some sample orders from Shiprocket
    console.log('4️⃣ Syncing sample orders from Shiprocket...');
    
    try {
      const ordersData = await ShiprocketClient.getOrders(1, 10);
      
      if (ordersData.data && ordersData.data.length > 0) {
        let syncedCount = 0;
        
        for (const orderData of ordersData.data) {
          try {
            // Save customer
            await databaseService.saveCustomer(orderData);
            
            // Save order
            await databaseService.saveOrder(orderData);
            
            syncedCount++;
            console.log(`✅ Synced order: ${orderData.id}`);
            
          } catch (orderError) {
            console.error(`❌ Error syncing order ${orderData.id}:`, orderError.message);
          }
        }
        
        console.log(`\n✅ Successfully synced ${syncedCount} orders`);
      } else {
        console.log('ℹ️ No orders found in Shiprocket');
      }
      
    } catch (syncError) {
      console.error('❌ Error syncing orders:', syncError.message);
      console.log('ℹ️ You can sync orders later using the API endpoints');
    }
    
    console.log();
    
    // Step 5: Display collection stats
    console.log('5️⃣ Database Statistics:');
    
    const tokensCount = await db.collection('tokens').countDocuments();
    const customersCount = await db.collection('customers').countDocuments();
    const ordersCount = await db.collection('orders').countDocuments();
    const statusCount = await db.collection('order_status').countDocuments();
    
    console.log(`   📊 Tokens: ${tokensCount}`);
    console.log(`   👥 Customers: ${customersCount}`);
    console.log(`   📦 Orders: ${ordersCount}`);
    console.log(`   📋 Order Status: ${statusCount}`);
    
    console.log('\n✅ Database initialization completed successfully!');
    console.log('\n🔄 Available collections:');
    console.log('   • tokens - Shiprocket authentication tokens');
    console.log('   • customers - Customer information');
    console.log('   • orders - Complete order details');
    console.log('   • order_status - Order status history');
    
    console.log('\n📋 Next steps:');
    console.log('   • Start the server: npm start');
    console.log('   • Sync more orders: POST /api/sync/orders');
    console.log('   • View orders: GET /api/orders');
    console.log('   • View customers: GET /api/customers');
    
  } catch (error) {
    console.error('❌ Database initialization failed:', error.message);
    process.exit(1);
  } finally {
    await database.disconnect();
    console.log('\n🔌 Database connection closed');
    process.exit(0);
  }
}

// Run initialization
initializeDatabase();