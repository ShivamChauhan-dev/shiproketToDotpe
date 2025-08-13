/**
 * Final Template Test
 * Test all 3 templates with correct names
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

    if (bodyParams && bodyParams.length > 0) {
      payload.params = {
        body: bodyParams.map(param => String(param))
      };
    }

    if (clientRefId) payload.clientRefId = clientRefId;

    console.log(`🚀 Testing ${templateId}:`, JSON.stringify(payload, null, 2));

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
    console.log(`📱 Response (${response.status}):`, responseText);

    return { 
      success: response.ok,
      status: response.status, 
      data: responseText 
    };

  } catch (error) {
    console.error('❌ Error:', error.message);
    return {
      success: false,
      error: error.message
    };
  }
}

async function testFinalTemplates() {
  console.log('🎯 Final Template Test - All 3 Templates\n');
  
  console.log('🔧 Template Names:');
  console.log(`   Order Placed: ${TPL_ID_CREATED}`);
  console.log(`   Order Shipped: ${TPL_ID_SHIPPED}`);
  console.log(`   Order Delivered: ${TPL_ID_DELIVERED}\n`);
  
  const testNumber = '9650973902'; // Your number
  
  try {
    // Test 1: Order Placed (order_placed_neww)
    console.log('1️⃣ Testing Order Placed Notification...');
    const orderPlacedResult = await sendDotPeNotification({
      templateId: TPL_ID_CREATED,
      recipients: [testNumber],
      bodyParams: [
        'Shivam',              // Customer name
        'ORD12345',            // Order ID
        'Astro Products',      // Products
        '1299'                 // Amount
      ],
      clientRefId: 'FINAL_TEST_ORDER_PLACED_' + Date.now()
    });
    
    console.log(`   Result: ${orderPlacedResult.success ? '✅ Success' : '❌ Failed'}`);
    console.log('');
    
    await new Promise(resolve => setTimeout(resolve, 3000));
    
    // Test 2: Order Shipped (order_shipped_new)
    console.log('2️⃣ Testing Order Shipped Notification...');
    const orderShippedResult = await sendDotPeNotification({
      templateId: TPL_ID_SHIPPED,
      recipients: [testNumber],
      bodyParams: [
        'Shivam',              // Customer name
        'ORD12345',            // Order ID
        'AWB123456789',        // AWB code
        'BlueDart',            // Courier name
        '15-08-2025'          // Estimated delivery
      ],
      clientRefId: 'FINAL_TEST_ORDER_SHIPPED_' + Date.now()
    });
    
    console.log(`   Result: ${orderShippedResult.success ? '✅ Success' : '❌ Failed'}`);
    console.log('');
    
    await new Promise(resolve => setTimeout(resolve, 3000));
    
    // Test 3: Order Delivered (order_delivered)
    console.log('3️⃣ Testing Order Delivered Notification...');
    const orderDeliveredResult = await sendDotPeNotification({
      templateId: TPL_ID_DELIVERED,
      recipients: [testNumber],
      bodyParams: [
        'Shivam',                                 // Customer name
        'ORD12345',                               // Order ID
        'Astro Products',                         // Product name
        'https://astrotalk.com/review/ORD12345'   // Review URL
      ],
      clientRefId: 'FINAL_TEST_ORDER_DELIVERED_' + Date.now()
    });
    
    console.log(`   Result: ${orderDeliveredResult.success ? '✅ Success' : '❌ Failed'}`);
    console.log('');
    
    // Final Summary
    console.log('🎯 FINAL RESULTS:');
    console.log(`   Order Placed (${TPL_ID_CREATED}): ${orderPlacedResult.success ? '✅ Working' : '❌ Failed'}`);
    console.log(`   Order Shipped (${TPL_ID_SHIPPED}): ${orderShippedResult.success ? '✅ Working' : '❌ Failed'}`);
    console.log(`   Order Delivered (${TPL_ID_DELIVERED}): ${orderDeliveredResult.success ? '✅ Working' : '❌ Failed'}`);
    
    const successCount = [orderPlacedResult, orderShippedResult, orderDeliveredResult]
      .filter(r => r.success).length;
    
    console.log(`\n🏆 SUCCESS RATE: ${successCount}/3 templates working`);
    
    if (successCount === 3) {
      console.log('\n🎉 ALL TEMPLATES WORKING! System is ready for production!');
      console.log('📱 Check your WhatsApp for 3 test notifications');
      console.log('\n📋 Next Steps:');
      console.log('   • Start server: npm start');
      console.log('   • Test with real orders: npm run test:notifications');
      console.log('   • Process all orders: POST /api/notifications/process-all');
    } else {
      console.log('\n⚠️ Some templates need fixing. Check the failed ones above.');
    }
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
  }
}

// Run the test
testFinalTemplates();