/**
 * Direct DotPe Test
 * Test DotPe API directly with your number to check if templates are working
 */

require('dotenv').config();

const {
  DOTPE_BASE_URL,
  DOTPE_API_KEY,
  DOTPE_WABA_NUMBER,
  DOTPE_MERCHANT_ID,
  TPL_ID_CREATED,
  TPL_ID_SHIPPED,
  TPL_ID_DELIVERED
} = process.env;

// Phone number formatting
function formatPhone(phone) {
  const digits = String(phone).replace(/\D/g, '');
  if (digits.startsWith('91') && digits.length === 12) return digits;
  if (digits.length === 10) return '91' + digits;
  return digits;
}

// Send DotPe notification
async function sendDotPeNotification({ templateId, recipients, bodyParams, clientRefId }) {
  try {
    const payload = {
      template: {
        name: templateId,
        language: "en"
      },
      source: "crm",
      wabaNumber: DOTPE_WABA_NUMBER,
      recipients: recipients.map(phone => formatPhone(phone)),
      merchantId: parseInt(DOTPE_MERCHANT_ID)
    };

    // Add parameters if provided
    if (bodyParams && bodyParams.length > 0) {
      payload.params = {
        body: bodyParams.map(param => String(param))
      };
    }

    if (clientRefId) payload.clientRefId = clientRefId;

    console.log('🚀 Sending to DotPe:', JSON.stringify(payload, null, 2));

    const fetch = require('node-fetch');
    const response = await fetch(`${DOTPE_BASE_URL}/api/comm/public/enterprise/v1/wa/send`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Dotpe-Api-Key': DOTPE_API_KEY
      },
      body: JSON.stringify(payload)
    });

    const responseText = await response.text();
    console.log('📱 DotPe Response Status:', response.status);
    console.log('📱 DotPe Response:', responseText);

    return { 
      success: response.ok,
      status: response.status, 
      data: responseText 
    };

  } catch (error) {
    console.error('❌ DotPe Error:', error.message);
    return {
      success: false,
      error: error.message
    };
  }
}

async function testDotPeDirectly() {
  console.log('📱 Testing DotPe API Directly...\n');
  
  console.log('🔧 Environment Variables:');
  console.log(`   DOTPE_BASE_URL: ${DOTPE_BASE_URL}`);
  console.log(`   DOTPE_WABA_NUMBER: ${DOTPE_WABA_NUMBER}`);
  console.log(`   DOTPE_MERCHANT_ID: ${DOTPE_MERCHANT_ID}`);
  console.log(`   TPL_ID_CREATED: ${TPL_ID_CREATED}`);
  console.log(`   TPL_ID_SHIPPED: ${TPL_ID_SHIPPED}`);
  console.log(`   TPL_ID_DELIVERED: ${TPL_ID_DELIVERED}`);
  console.log(`   API Key: ${DOTPE_API_KEY ? DOTPE_API_KEY.substring(0, 10) + '...' : 'Not set'}\n`);
  
  const testNumber = '9650973902'; // Your number
  
  try {
    // Test 1: Order Placed Notification
    console.log('1️⃣ Testing Order Placed Notification...');
    const orderPlacedResult = await sendDotPeNotification({
      templateId: TPL_ID_CREATED,
      recipients: [testNumber],
      bodyParams: [
        'Test User',           // Customer name
        'TEST123',             // Order ID
        'Test Product',        // Products
        '999'                  // Amount
      ],
      clientRefId: 'TEST_ORDER_PLACED_' + Date.now()
    });
    
    console.log(`   Result: ${orderPlacedResult.success ? '✅ Success' : '❌ Failed'}`);
    if (!orderPlacedResult.success) {
      console.log(`   Error: ${orderPlacedResult.error || orderPlacedResult.data}`);
    }
    console.log('');
    
    // Wait 3 seconds before next test
    await new Promise(resolve => setTimeout(resolve, 3000));
    
    // Test 2: Order Shipped Notification
    console.log('2️⃣ Testing Order Shipped Notification...');
    const orderShippedResult = await sendDotPeNotification({
      templateId: TPL_ID_SHIPPED,
      recipients: [testNumber],
      bodyParams: [
        'Test User',           // Customer name
        'TEST123',             // Order ID
        'TEST123456789',       // AWB code
        'Test Courier',        // Courier name
        '15-08-2025'          // Estimated delivery
      ],
      clientRefId: 'TEST_ORDER_SHIPPED_' + Date.now()
    });
    
    console.log(`   Result: ${orderShippedResult.success ? '✅ Success' : '❌ Failed'}`);
    if (!orderShippedResult.success) {
      console.log(`   Error: ${orderShippedResult.error || orderShippedResult.data}`);
    }
    console.log('');
    
    // Wait 3 seconds before next test
    await new Promise(resolve => setTimeout(resolve, 3000));
    
    // Test 3: Order Delivered Notification
    console.log('3️⃣ Testing Order Delivered Notification...');
    const orderDeliveredResult = await sendDotPeNotification({
      templateId: TPL_ID_DELIVERED,
      recipients: [testNumber],
      bodyParams: [
        'Test User',                              // Customer name
        'TEST123',                                // Order ID
        'Test Product',                           // Product name
        'https://astrotalk.com/review/TEST123'    // Review URL
      ],
      clientRefId: 'TEST_ORDER_DELIVERED_' + Date.now()
    });
    
    console.log(`   Result: ${orderDeliveredResult.success ? '✅ Success' : '❌ Failed'}`);
    if (!orderDeliveredResult.success) {
      console.log(`   Error: ${orderDeliveredResult.error || orderDeliveredResult.data}`);
    }
    console.log('');
    
    // Summary
    console.log('📊 Test Summary:');
    console.log(`   Order Placed: ${orderPlacedResult.success ? '✅ Success' : '❌ Failed'}`);
    console.log(`   Order Shipped: ${orderShippedResult.success ? '✅ Success' : '❌ Failed'}`);
    console.log(`   Order Delivered: ${orderDeliveredResult.success ? '✅ Success' : '❌ Failed'}`);
    
    const successCount = [orderPlacedResult, orderShippedResult, orderDeliveredResult]
      .filter(r => r.success).length;
    
    console.log(`\n🎯 Overall Result: ${successCount}/3 notifications sent successfully`);
    
    if (successCount > 0) {
      console.log(`\n✅ Check your WhatsApp (${testNumber}) for notifications!`);
    } else {
      console.log('\n❌ All notifications failed. Please check:');
      console.log('   1. Template names in .env file');
      console.log('   2. DotPe API key and credentials');
      console.log('   3. WhatsApp Business Account setup');
    }
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
  }
}

// Run the test
testDotPeDirectly();