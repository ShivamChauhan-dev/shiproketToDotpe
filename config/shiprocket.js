/**
 * Shiprocket API Configuration with MongoDB Token Management
 */

require('dotenv').config();
const tokenManager = require('../services/token-manager');

const SHIPROCKET_CONFIG = {
  // API Base URL
  BASE_URL: process.env.SHIPROCKET_BASE_URL || 'https://apiv2.shiprocket.in/v1/external',
  
  // Authentication
  EMAIL: process.env.SHIPROCKET_EMAIL,
  PASSWORD: process.env.SHIPROCKET_PASSWORD,
  
  // Webhook configuration
  WEBHOOK_SECRET: process.env.SHIPROCKET_WEBHOOK_SECRET || '',
};

/**
 * Get authentication token for Shiprocket API
 * Now uses MongoDB-based token management with automatic refresh
 */
async function getAuthToken() {
  try {
    // Use the new token manager for automatic token handling
    const token = await tokenManager.getValidToken();
    
    // Update last used timestamp
    await tokenManager.updateLastUsed();
    
    return token;
    
  } catch (error) {
    console.error('❌ Shiprocket authentication error:', error.message);
    throw error;
  }
}

/**
 * Make authenticated API call to Shiprocket
 */
async function callShiprocketApi(endpoint, method = 'GET', body = null) {
  try {
    const token = await getAuthToken();
    const fetch = require('node-fetch');
    
    const options = {
      method,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      }
    };
    
    if (body && (method === 'POST' || method === 'PUT' || method === 'PATCH')) {
      options.body = JSON.stringify(body);
    }
    
    const response = await fetch(`${SHIPROCKET_CONFIG.BASE_URL}${endpoint}`, options);
    
    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Shiprocket API error: ${response.status} ${errorText}`);
    }
    
    return await response.json();
    
  } catch (error) {
    console.error(`❌ Shiprocket API error (${endpoint}):`, error.message);
    throw error;
  }
}

/**
 * Verify webhook signature (if security is enabled)
 */
function verifyWebhookSignature(signature, payload) {
  // If no webhook secret is configured, skip verification
  if (!SHIPROCKET_CONFIG.WEBHOOK_SECRET) {
    return true;
  }
  
  try {
    const crypto = require('crypto');
    const hmac = crypto.createHmac('sha256', SHIPROCKET_CONFIG.WEBHOOK_SECRET);
    hmac.update(JSON.stringify(payload));
    const calculatedSignature = hmac.digest('hex');
    
    return signature === calculatedSignature;
  } catch (error) {
    console.error('❌ Webhook signature verification error:', error.message);
    return false;
  }
}

module.exports = {
  config: SHIPROCKET_CONFIG,
  getAuthToken,
  callShiprocketApi,
  verifyWebhookSignature
};