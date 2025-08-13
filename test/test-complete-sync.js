/**
 * Test Complete Sync with Pagination
 * This script will fetch ALL orders from Shiprocket using pagination
 */

const database = require('../config/database');
const CompleteSyncService = require('../services/complete-sync-service');
const { Server } = require('socket.io');
const http = require('http');

async function testCompleteSync() {
  console.log('🚀 Testing Complete Sync with Pagination...\n');
  
  try {
    // Connect to database
    await database.connect();
    console.log('✅ Database connected\n');
    
    // Create a mock Socket.IO server for testing
    const server = http.createServer();
    const io = new Server(server);
    
    // Create complete sync service
    const completeSyncService = new CompleteSyncService(io);
    
    // Listen to sync events
    io.on('connection', (socket) => {
      console.log('📡 Socket.IO connected for testing');
    });
    
    // Listen to sync progress events
    completeSyncService.io.emit = (event, data) => {
      if (event === 'complete_sync_status') {
        console.log(`📡 ${data.type}: ${data.message}`);
      } else if (event === 'complete_sync_progress') {
        console.log(`📊 Progress: Page ${data.progress.currentPage}/${data.progress.totalPages} (${data.progress.percentage}%) - Processed: ${data.progress.totalProcessed}`);
      }
    };
    
    console.log('🔄 Starting complete sync with pagination...\n');
    
    // Start complete sync
    const result = await completeSyncService.syncAllOrdersWithPagination();
    
    console.log('\n🎉 Complete Sync Results:');
    console.log(`📊 Total Pages: ${result.totalPages}`);
    console.log(`📦 Total Orders: ${result.totalOrders}`);
    console.log(`🆕 New Orders: ${result.newOrders}`);
    console.log(`🔄 Updated Orders: ${result.updatedOrders}`);
    console.log(`❌ Errors: ${result.errors}`);
    console.log(`⏱️ Duration: ${result.duration} seconds`);
    
    // Get database stats
    console.log('\n📊 Final Database Statistics:');
    const dbStats = await completeSyncService.getDatabaseStats();
    console.log(`   Total Orders: ${dbStats.total_orders}`);
    console.log(`   Total Customers: ${dbStats.total_customers}`);
    console.log(`   Shipped Orders: ${dbStats.shipped_orders}`);
    console.log(`   Delivered Orders: ${dbStats.delivered_orders}`);
    console.log(`   Pending Orders: ${dbStats.pending_orders}`);
    
    // Show latest orders
    console.log('\n📋 Latest Orders (Top 5):');
    if (dbStats.latest_orders && dbStats.latest_orders.length > 0) {
      dbStats.latest_orders.slice(0, 5).forEach((order, index) => {
        console.log(`   ${index + 1}. Order #${order.order_id} - ${order.customer_name} - ${order.status} - ₹${order.total}`);
      });
    }
    
    console.log('\n✅ Complete sync test completed successfully!');
    console.log('\n📋 Next Steps:');
    console.log('   • All orders are now stored in database');
    console.log('   • Latest orders are shown on top');
    console.log('   • Start server: npm start');
    console.log('   • View orders: GET /api/orders');
    console.log('   • View customers: GET /api/customers');
    console.log('   • View stats: GET /api/stats');
    
  } catch (error) {
    console.error('❌ Complete sync test failed:', error.message);
  } finally {
    await database.disconnect();
    console.log('\n🔌 Database connection closed');
    process.exit(0);
  }
}

// Run the test
testCompleteSync();