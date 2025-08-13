/**
 * Test Shiprocket API Connection
 * This script tests the Shiprocket API with the correct endpoint and headers
 */

const ShiprocketClient = require('../utils/shiprocket-client');
const database = require('../config/database');

async function testShiprocketAPI() {
  console.log('🧪 Testing Shiprocket API Connection...\n');
  
  try {
    // Connect to database first (needed for token management)
    await database.connect();
    console.log('✅ Database connected\n');
    
    // Test the connection
    console.log('1️⃣ Testing API connection...');
    const testResult = await ShiprocketClient.testConnection();
    
    if (testResult.success) {
      console.log('✅ API Connection successful!');
      console.log(`📊 Total orders available: ${testResult.totalOrders}`);
      console.log(`📦 Sample data: ${testResult.hasData ? 'Available' : 'No data'}\n`);
      
      // Try to fetch first page of orders
      console.log('2️⃣ Fetching first page of orders...');
      const ordersResult = await ShiprocketClient.getOrders(1, 5);
      
      if (ordersResult && ordersResult.data && ordersResult.data.length > 0) {
        console.log(`✅ Successfully fetched ${ordersResult.data.length} orders`);
        console.log('\n📋 Sample order data:');
        
        const sampleOrder = ordersResult.data[0];
        console.log(`   Order ID: ${sampleOrder.id}`);
        console.log(`   Customer: ${sampleOrder.customer_name}`);
        console.log(`   Phone: ${sampleOrder.customer_phone}`);
        console.log(`   Status: ${sampleOrder.status}`);
        console.log(`   Total: ${sampleOrder.total}`);
        console.log(`   Date: ${sampleOrder.order_date}`);
        
        console.log('\n🎉 Shiprocket API is working correctly!');
        console.log('✅ You can now run the database initialization:');
        console.log('   npm run setup:database');
        
      } else {
        console.log('⚠️ API connected but no orders found');
        console.log('ℹ️ This might be normal if you have no orders in Shiprocket');
      }
      
    } else {
      console.log('❌ API Connection failed!');
      console.log(`❌ Error: ${testResult.error}`);
      console.log(`❌ Status: ${testResult.status}`);
      
      if (testResult.data) {
        console.log('❌ Response data:', testResult.data);
      }
      
      console.log('\n🔧 Troubleshooting:');
      console.log('1. Check your Shiprocket credentials in .env file');
      console.log('2. Verify your Shiprocket account is active');
      console.log('3. Check if your token is valid');
    }
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
  } finally {
    await database.disconnect();
    console.log('\n🔌 Database connection closed');
    process.exit(0);
  }
}

// Run the test
testShiprocketAPI();