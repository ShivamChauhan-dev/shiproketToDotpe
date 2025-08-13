require('dotenv').config();

const config = {
  baseUrl: process.env.DOTPE_BASE_URL || 'https://api.dotpe.in',
  apiKey: process.env.DOTPE_API_KEY,
  wabaNumber: process.env.DOTPE_WABA_NUMBER,
  merchantId: process.env.DOTPE_MERCHANT_ID, // Optional
  
  // Template configuration - you can use either templateIds OR eventIds
  templates: {
    orderCreated: process.env.TPL_ID_CREATED,
    orderShipped: process.env.TPL_ID_SHIPPED,
    orderDelivered: process.env.TPL_ID_DELIVERED
  },
  
  // Event IDs (alternative to template names) - you'll provide these
  eventIds: {
    orderCreated: process.env.EVENT_ID_CREATED,
    orderShipped: process.env.EVENT_ID_SHIPPED,
    orderDelivered: process.env.EVENT_ID_DELIVERED
  },
  
  port: process.env.PORT || 3000,
  environment: process.env.NODE_ENV || 'development'
};

// Validation function
function validateConfig() {
  const required = ['baseUrl', 'apiKey', 'wabaNumber'];
  const missing = [];
  
  required.forEach(field => {
    if (!config[field]) {
      missing.push(field);
    }
  });
  
  // Check if either template names or event IDs are provided
  const hasTemplates = Object.values(config.templates).some(t => t);
  const hasEventIds = Object.values(config.eventIds).some(e => e);
  
  if (!hasTemplates && !hasEventIds) {
    missing.push('templates OR eventIds (at least one method required)');
  }
  
  if (missing.length > 0) {
    throw new Error(`Missing required config: ${missing.join(', ')}`);
  }
}

module.exports = { config, validateConfig };
