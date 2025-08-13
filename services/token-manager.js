/**
 * Shiprocket Token Management Service
 * Automatically handles token login, storage, and refresh
 */

const database = require('../config/database');
require('dotenv').config();

class TokenManager {
  constructor() {
    this.loginName = 'shiprocket_main'; // Default login identifier
    this.baseUrl = process.env.SHIPROCKET_BASE_URL || 'https://apiv2.shiprocket.in/v1/external';
    this.email = process.env.SHIPROCKET_EMAIL;
    this.password = process.env.SHIPROCKET_PASSWORD;
    
    // Start automatic token refresh check
    this.startTokenRefreshScheduler();
  }

  /**
   * Get valid token - automatically handles login and refresh
   */
  async getValidToken() {
    try {
      // Check if we have a valid token in database
      const tokenData = await this.getStoredToken();
      
      if (tokenData && this.isTokenValid(tokenData)) {
        console.log('🔑 Using existing valid token');
        return tokenData.token;
      }

      // Token is expired or doesn't exist, get new one
      console.log('🔄 Token expired or missing, getting new token...');
      return await this.refreshToken();
      
    } catch (error) {
      console.error('❌ Error getting valid token:', error.message);
      throw error;
    }
  }

  /**
   * Get stored token from database
   */
  async getStoredToken() {
    try {
      await this.ensureDbConnection();
      const db = database.getDb();
      
      const tokenData = await db.collection('tokens').findOne({
        login_name: this.loginName
      });

      return tokenData;
    } catch (error) {
      console.error('❌ Error getting stored token:', error.message);
      return null;
    }
  }

  /**
   * Check if token is still valid (not expired and not expiring in next 24 hours)
   */
  isTokenValid(tokenData) {
    if (!tokenData || !tokenData.token || !tokenData.valid_until) {
      return false;
    }

    const now = new Date();
    const validUntil = new Date(tokenData.valid_until);
    
    // Consider token invalid if it expires within next 24 hours (1 day buffer)
    const oneDayFromNow = new Date(now.getTime() + (24 * 60 * 60 * 1000));
    
    return validUntil > oneDayFromNow;
  }

  /**
   * Login to Shiprocket and get new token
   */
  async loginAndGetToken() {
    try {
      if (!this.email || !this.password) {
        throw new Error('Shiprocket email and password must be configured in .env file');
      }

      const fetch = require('node-fetch');
      const response = await fetch(`${this.baseUrl}/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          email: this.email,
          password: this.password
        })
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Shiprocket login failed: ${response.status} ${errorText}`);
      }

      const data = await response.json();
      
      if (!data.token) {
        throw new Error('No token received from Shiprocket login response');
      }

      console.log('✅ Successfully logged in to Shiprocket');
      return data.token;

    } catch (error) {
      console.error('❌ Shiprocket login error:', error.message);
      throw error;
    }
  }

  /**
   * Store token in database with expiry date
   */
  async storeToken(token) {
    try {
      await this.ensureDbConnection();
      const db = database.getDb();

      // Calculate expiry date (10 days from now)
      const validUntil = new Date();
      validUntil.setDate(validUntil.getDate() + 10);

      const tokenData = {
        login_name: this.loginName,
        token: token,
        created_at: new Date(),
        valid_until: validUntil,
        email: this.email,
        last_used: new Date()
      };

      // Upsert token data
      await db.collection('tokens').replaceOne(
        { login_name: this.loginName },
        tokenData,
        { upsert: true }
      );

      console.log(`💾 Token stored successfully, valid until: ${validUntil.toISOString()}`);
      return tokenData;

    } catch (error) {
      console.error('❌ Error storing token:', error.message);
      throw error;
    }
  }

  /**
   * Refresh token - login and store new token
   */
  async refreshToken() {
    try {
      console.log('🔄 Refreshing Shiprocket token...');
      
      // Get new token from Shiprocket
      const newToken = await this.loginAndGetToken();
      
      // Store in database
      await this.storeToken(newToken);
      
      console.log('✅ Token refreshed successfully');
      return newToken;

    } catch (error) {
      console.error('❌ Error refreshing token:', error.message);
      throw error;
    }
  }

  /**
   * Update last used timestamp for token
   */
  async updateLastUsed() {
    try {
      await this.ensureDbConnection();
      const db = database.getDb();

      await db.collection('tokens').updateOne(
        { login_name: this.loginName },
        { $set: { last_used: new Date() } }
      );

    } catch (error) {
      console.error('❌ Error updating last used timestamp:', error.message);
    }
  }

  /**
   * Check for tokens that need refresh (expiring in next 24 hours)
   */
  async checkAndRefreshExpiredTokens() {
    try {
      console.log('🔍 Checking for tokens that need refresh...');
      
      await this.ensureDbConnection();
      const db = database.getDb();

      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);

      // Find tokens expiring in next 24 hours
      const expiringTokens = await db.collection('tokens').find({
        valid_until: { $lte: tomorrow }
      }).toArray();

      if (expiringTokens.length === 0) {
        console.log('✅ All tokens are valid');
        return;
      }

      console.log(`🔄 Found ${expiringTokens.length} token(s) that need refresh`);

      // Refresh each expiring token
      for (const tokenData of expiringTokens) {
        try {
          console.log(`🔄 Refreshing token for: ${tokenData.login_name}`);
          
          // Set current login context
          const originalLoginName = this.loginName;
          this.loginName = tokenData.login_name;
          
          // Refresh token
          await this.refreshToken();
          
          // Restore original login context
          this.loginName = originalLoginName;
          
        } catch (error) {
          console.error(`❌ Failed to refresh token for ${tokenData.login_name}:`, error.message);
        }
      }

    } catch (error) {
      console.error('❌ Error checking expired tokens:', error.message);
    }
  }

  /**
   * Start automatic token refresh scheduler
   */
  startTokenRefreshScheduler() {
    // Check every 6 hours for tokens that need refresh
    const checkInterval = 6 * 60 * 60 * 1000; // 6 hours in milliseconds
    
    setInterval(async () => {
      try {
        await this.checkAndRefreshExpiredTokens();
      } catch (error) {
        console.error('❌ Error in token refresh scheduler:', error.message);
      }
    }, checkInterval);

    console.log('⏰ Token refresh scheduler started (checks every 6 hours)');
  }

  /**
   * Ensure database connection
   */
  async ensureDbConnection() {
    if (!database.isConnected) {
      await database.connect();
    }
  }

  /**
   * Get token statistics
   */
  async getTokenStats() {
    try {
      await this.ensureDbConnection();
      const db = database.getDb();

      const stats = await db.collection('tokens').aggregate([
        {
          $group: {
            _id: null,
            total_tokens: { $sum: 1 },
            valid_tokens: {
              $sum: {
                $cond: [
                  { $gt: ['$valid_until', new Date()] },
                  1,
                  0
                ]
              }
            },
            expired_tokens: {
              $sum: {
                $cond: [
                  { $lte: ['$valid_until', new Date()] },
                  1,
                  0
                ]
              }
            }
          }
        }
      ]).toArray();

      const result = stats[0] || {
        total_tokens: 0,
        valid_tokens: 0,
        expired_tokens: 0
      };

      // Get all tokens with details
      const tokens = await db.collection('tokens').find({}).toArray();

      return {
        ...result,
        tokens: tokens.map(token => ({
          login_name: token.login_name,
          created_at: token.created_at,
          valid_until: token.valid_until,
          last_used: token.last_used,
          is_valid: new Date(token.valid_until) > new Date(),
          days_until_expiry: Math.ceil((new Date(token.valid_until) - new Date()) / (1000 * 60 * 60 * 24))
        }))
      };

    } catch (error) {
      console.error('❌ Error getting token stats:', error.message);
      return {
        total_tokens: 0,
        valid_tokens: 0,
        expired_tokens: 0,
        tokens: [],
        error: error.message
      };
    }
  }

  /**
   * Clean up expired tokens (optional - for maintenance)
   */
  async cleanupExpiredTokens() {
    try {
      await this.ensureDbConnection();
      const db = database.getDb();

      // Delete tokens expired more than 30 days ago
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      const result = await db.collection('tokens').deleteMany({
        valid_until: { $lt: thirtyDaysAgo }
      });

      console.log(`🧹 Cleaned up ${result.deletedCount} old expired tokens`);
      return result.deletedCount;

    } catch (error) {
      console.error('❌ Error cleaning up expired tokens:', error.message);
      return 0;
    }
  }
}

// Create singleton instance
const tokenManager = new TokenManager();

module.exports = tokenManager;