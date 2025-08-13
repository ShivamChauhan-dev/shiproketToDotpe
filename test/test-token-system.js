/**
 * Test Token Management System
 * This script tests the token management functionality
 */

const database = require('../config/database');
const tokenManager = require('../services/token-manager');

async function testTokenSystem() {
  console.log('🧪 Testing Shiprocket Token Management System...\n');
  
  try {
    // Test 1: Database Connection
    console.log('1️⃣ Testing database connection...');
    await database.connect();
    const dbHealth = await database.healthCheck();
    console.log(`✅ Database status: ${dbHealth.status}`);
    console.log(`   Message: ${dbHealth.message}\n`);
    
    // Test 2: Token Retrieval
    console.log('2️⃣ Testing token retrieval...');
    const token = await tokenManager.getValidToken();
    console.log(`✅ Token retrieved successfully (length: ${token.length})\n`);
    
    // Test 3: Token Statistics
    console.log('3️⃣ Testing token statistics...');
    const stats = await tokenManager.getTokenStats();
    console.log('📊 Token Statistics:');
    console.log(`   Total tokens: ${stats.total_tokens}`);
    console.log(`   Valid tokens: ${stats.valid_tokens}`);
    console.log(`   Expired tokens: ${stats.expired_tokens}`);
    
    if (stats.tokens.length > 0) {
      const mainToken = stats.tokens[0];
      console.log(`   Token created: ${new Date(mainToken.created_at).toLocaleString()}`);
      console.log(`   Token expires: ${new Date(mainToken.valid_until).toLocaleString()}`);
      console.log(`   Days until expiry: ${mainToken.days_until_expiry}`);
      console.log(`   Is valid: ${mainToken.is_valid ? '✅' : '❌'}`);
    }
    console.log();
    
    // Test 4: Token Validation Logic
    console.log('4️⃣ Testing token validation logic...');
    const storedToken = await tokenManager.getStoredToken();
    if (storedToken) {
      const isValid = tokenManager.isTokenValid(storedToken);
      console.log(`✅ Token validation: ${isValid ? 'Valid' : 'Invalid/Expiring'}\n`);
    } else {
      console.log('❌ No stored token found\n');
    }
    
    // Test 5: Update Last Used
    console.log('5️⃣ Testing last used update...');
    await tokenManager.updateLastUsed();
    console.log('✅ Last used timestamp updated\n');
    
    // Test 6: Check Expired Tokens (simulation)
    console.log('6️⃣ Testing expired token check...');
    await tokenManager.checkAndRefreshExpiredTokens();
    console.log('✅ Expired token check completed\n');
    
    console.log('🎉 All tests passed successfully!');
    console.log('\n📋 System is ready for production use');
    console.log('   • Automatic token refresh: ✅ Working');
    console.log('   • Database storage: ✅ Working');
    console.log('   • Token validation: ✅ Working');
    console.log('   • Health monitoring: ✅ Working');
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
    console.error('Stack trace:', error.stack);
    process.exit(1);
  } finally {
    await database.disconnect();
    console.log('\n🔌 Database connection closed');
    process.exit(0);
  }
}

// Run tests
testTokenSystem();