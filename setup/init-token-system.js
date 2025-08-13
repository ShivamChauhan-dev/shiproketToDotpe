/**
 * Initialize Token Management System
 * This script sets up the MongoDB database and performs initial token login
 */

const database = require('../config/database');
const tokenManager = require('../services/token-manager');

async function initializeTokenSystem() {
  console.log('🚀 Initializing Shiprocket Token Management System...\n');
  
  try {
    // Step 1: Connect to MongoDB
    console.log('1️⃣ Connecting to MongoDB...');
    await database.connect();
    console.log('✅ MongoDB connected successfully\n');
    
    // Step 2: Get initial token
    console.log('2️⃣ Getting initial Shiprocket token...');
    const token = await tokenManager.getValidToken();
    console.log('✅ Token obtained and stored successfully\n');
    
    // Step 3: Get token statistics
    console.log('3️⃣ Checking token status...');
    const stats = await tokenManager.getTokenStats();
    console.log('📊 Token Statistics:');
    console.log(`   Total tokens: ${stats.total_tokens}`);
    console.log(`   Valid tokens: ${stats.valid_tokens}`);
    console.log(`   Expired tokens: ${stats.expired_tokens}`);
    
    if (stats.tokens.length > 0) {
      const mainToken = stats.tokens[0];
      console.log(`   Main token expires: ${new Date(mainToken.valid_until).toLocaleString()}`);
      console.log(`   Days until expiry: ${mainToken.days_until_expiry}`);
    }
    
    console.log('\n✅ Token Management System initialized successfully!');
    console.log('\n🔄 Features enabled:');
    console.log('   • Automatic token refresh (every 6 hours)');
    console.log('   • MongoDB-based token storage');
    console.log('   • Token expiry monitoring');
    console.log('   • Auto-refresh before 9th day');
    
    console.log('\n📋 Available endpoints:');
    console.log('   • GET /api/tokens/status - Check token status');
    console.log('   • POST /api/tokens/refresh - Manual token refresh');
    console.log('   • GET /health - System health check');
    
  } catch (error) {
    console.error('❌ Initialization failed:', error.message);
    process.exit(1);
  } finally {
    await database.disconnect();
    console.log('\n🔌 Database connection closed');
    process.exit(0);
  }
}

// Run initialization
initializeTokenSystem();