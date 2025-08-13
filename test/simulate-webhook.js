/**
 * Shiprocket Webhook Simulator
 * 
 * This script simulates Shiprocket webhooks for testing the integration
 * without needing to create actual orders in Shiprocket.
 */

require('dotenv').config({ path: '../.env' });
const fetch = require('node-fetch');

// Configuration
const WEBHOOK_URL = 'http://localhost:3000/shiprocket/webhook';

// Sample webhook payloads
const SAMPLE_WEBHOOKS = {
  // Shipped status webhook
  shipped: {
    "awb": "19041424751540",
    "courier_name": "Delhivery Surface",
    "current_status": "SHIPPED",
    "current_status_id": 6,
    "shipment_status": "SHIPPED",
    "shipment_status_id": 6,
    "current_timestamp": new Date().toISOString(),
    "order_id": "TEST_ORDER_123",
    "sr_order_id": 348456385,
    "awb_assigned_date": new Date().toISOString(),
    "pickup_scheduled_date": new Date().toISOString(),
    "etd": new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(), // 3 days from now
    "scans": [
      {
        "date": new Date().toISOString(),
        "status": "X-PIOM",
        "activity": "Shipment Picked Up",
        "location": "Delhi",
        "sr-status": "6",
        "sr-status-label": "SHIPPED"
      }
    ],
    "is_return": 0,
    "channel_id": 3422553,
    "pod_status": "OTP Based Delivery",
    "pod": "Not Available"
  },
  
  // In Transit status webhook
  inTransit: {
    "awb": "19041424751540",
    "courier_name": "Delhivery Surface",
    "current_status": "IN TRANSIT",
    "current_status_id": 18,
    "shipment_status": "IN TRANSIT",
    "shipment_status_id": 18,
    "current_timestamp": new Date().toISOString(),
    "order_id": "TEST_ORDER_123",
    "sr_order_id": 348456385,
    "awb_assigned_date": new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(), // 1 day ago
    "pickup_scheduled_date": new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(), // 1 day ago
    "etd": new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString(), // 2 days from now
    "scans": [
      {
        "date": new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(), // 1 day ago
        "status": "X-PIOM",
        "activity": "Shipment Picked Up",
        "location": "Delhi",
        "sr-status": "6",
        "sr-status-label": "SHIPPED"
      },
      {
        "date": new Date().toISOString(),
        "status": "X-DLL2F",
        "activity": "In Transit - Bag Added To Trip",
        "location": "Delhi Hub",
        "sr-status": "18",
        "sr-status-label": "IN TRANSIT"
      }
    ],
    "is_return": 0,
    "channel_id": 3422553,
    "pod_status": "OTP Based Delivery",
    "pod": "Not Available"
  },
  
  // Delivered status webhook
  delivered: {
    "awb": "19041424751540",
    "courier_name": "Delhivery Surface",
    "current_status": "DELIVERED",
    "current_status_id": 7,
    "shipment_status": "DELIVERED",
    "shipment_status_id": 7,
    "current_timestamp": new Date().toISOString(),
    "order_id": "TEST_ORDER_123",
    "sr_order_id": 348456385,
    "awb_assigned_date": new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(), // 3 days ago
    "pickup_scheduled_date": new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(), // 3 days ago
    "etd": new Date().toISOString(),
    "scans": [
      {
        "date": new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(), // 3 days ago
        "status": "X-PIOM",
        "activity": "Shipment Picked Up",
        "location": "Delhi",
        "sr-status": "6",
        "sr-status-label": "SHIPPED"
      },
      {
        "date": new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(), // 2 days ago
        "status": "X-DLL2F",
        "activity": "In Transit - Bag Added To Trip",
        "location": "Delhi Hub",
        "sr-status": "18",
        "sr-status-label": "IN TRANSIT"
      },
      {
        "date": new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(), // 1 day ago
        "status": "X-ILL2F",
        "activity": "In Transit - Trip Arrived",
        "location": "Mumbai Hub",
        "sr-status": "18",
        "sr-status-label": "IN TRANSIT"
      },
      {
        "date": new Date().toISOString(),
        "status": "X-DLVD",
        "activity": "Delivered",
        "location": "Mumbai",
        "sr-status": "7",
        "sr-status-label": "DELIVERED"
      }
    ],
    "is_return": 0,
    "channel_id": 3422553,
    "pod_status": "OTP Based Delivery",
    "pod": "Not Available"
  }
};

/**
 * Send a simulated webhook
 */
async function sendWebhook(type) {
  if (!SAMPLE_WEBHOOKS[type]) {
    console.error(`Unknown webhook type: ${type}`);
    console.log('Available types: shipped, inTransit, delivered');
    return;
  }
  
  try {
    // Update timestamp to current time
    const payload = {
      ...SAMPLE_WEBHOOKS[type],
      current_timestamp: new Date().toISOString()
    };
    
    console.log(`Sending ${type} webhook to ${WEBHOOK_URL}...`);
    console.log('Payload:', JSON.stringify(payload, null, 2));
    
    const response = await fetch(WEBHOOK_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        // Add x-api-key header if you've configured webhook security
        // 'x-api-key': 'your-webhook-secret'
      },
      body: JSON.stringify(payload)
    });
    
    const responseText = await response.text();
    console.log(`Response (${response.status}):`, responseText);
    
  } catch (error) {
    console.error('Error sending webhook:', error.message);
  }
}

// Get webhook type from command line argument
const webhookType = process.argv[2];
if (!webhookType) {
  console.log('Usage: node simulate-webhook.js <webhook-type>');
  console.log('Available webhook types: shipped, inTransit, delivered');
  process.exit(1);
}

// Send the webhook
sendWebhook(webhookType);