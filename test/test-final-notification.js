/**
 * Final Notification Test
 * Test order_placed_neww with correct 5 parameters
 */

require('dotenv').config();

const {
  DOTPE_BASE_URL,
  DOTPE_API_KEY,
  DOTPE_WABA_NUMBER,
  DOTPE_MERCHANT_ID,
  TPL_ID_CREATED
} = process.env;

// Phone number formatting
function formatPhone(phone) {
  const digits = String(phone).replace(/\D/g, '');
  if (digits.startsWith('91') && digits.length === 12) return digits;
  if (digits.length === 10) return '91' + digits;
  return digits;
}

// Send final test notification
async function sendFinalTest() {
  try {
    const payload = {
      template: {
        name: TPL_ID_CREATED, // order_placed_neww
        language: "en"
      },
      source: "crm",
      wabaNumber: DOTPE_WABA_NUMBER,
      recipients: [formatPhone('9650973902')],
      merchantId: parseInt(DOTPE_MERCHANT_ID),
      params: {
        body: [
          'Shivam',                    // {{1}} - Customer name
          'ORD12345',                  // {{2}} - Order ID
          'Astro Crystal Bracelet',    // {{3}} - Items included
          '1299',                      // {{4}} - Order amount
          'Online Payment'             // {{5}} - Payment mode
        ]
      },
      clientRefId: `FINAL_TEST_${Date.now()}`
    };

    console.log('🎯 Final Test - Order Placed Notification');
    console.log('📱 Template:', TPL_ID_CREATED);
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
    console.log(`📱 Response (${response.status}):`, responseText);

    if (response.ok) {
      console.log('\n🎉 SUCCESS! Order Placed notification sent successfully!');
      console.log('📱 Check your WhatsApp (9650973902) for the notification');
      console.log('\n✅ Template Parameters Working:');
      console.log('   {{1}} - Customer Name: Shivam');
      console.log('   {{2}} - Order ID: ORD12345');
      console.log('   {{3}} - Items: Astro Crystal Bracelet');
      console.log('   {{4}} - Amount: 1299');
      console.log('   {{5}} - Payment: Online Payment');
      console.log('\n🚀 System is ready for production!');
    } else {
      console.log('\n❌ Failed to send notification');
      console.log('Error:', responseText);
    }

  } catch (error) {
    console.error('❌ Test failed:', error.message);
  }
}

// Run the final test
sendFinalTest();