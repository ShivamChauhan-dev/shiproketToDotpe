/**
 * Test order_placed_neww template with different parameter combinations
 */

require('dotenv').config();

const {
  DOTPE_BASE_URL,
  DOTPE_API_KEY,
  DOTPE_WABA_NUMBER,
  DOTPE_MERCHANT_ID
} = process.env;

// Phone number formatting
function formatPhone(phone) {
  const digits = String(phone).replace(/\D/g, '');
  if (digits.startsWith('91') && digits.length === 12) return digits;
  if (digits.length === 10) return '91' + digits;
  return digits;
}

// Send DotPe notification with different params
async function testTemplateWithParams(bodyParams) {
  try {
    const payload = {
      template: {
        name: 'order_placed_neww',
        language: "en"
      },
      source: "crm",
      wabaNumber: DOTPE_WABA_NUMBER,
      recipients: [formatPhone('9650973902')],
      merchantId: parseInt(DOTPE_MERCHANT_ID),
      clientRefId: `TEST_NEWW_${Date.now()}`
    };

    if (bodyParams && bodyParams.length > 0) {
      payload.params = {
        body: bodyParams.map(param => String(param))
      };
    }

    console.log(`🚀 Testing with ${bodyParams.length} params:`, bodyParams);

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
    
    return response.ok;

  } catch (error) {
    console.log(`❌ Error:`, error.message);
    return false;
  }
}

async function testOrderPlacedNeww() {
  console.log('🧪 Testing order_placed_neww template with different parameters...\n');
  
  const testCases = [
    {
      name: 'No parameters',
      params: []
    },
    {
      name: '1 parameter (name)',
      params: ['Shivam']
    },
    {
      name: '2 parameters (name, order)',
      params: ['Shivam', 'ORD12345']
    },
    {
      name: '3 parameters (name, order, amount)',
      params: ['Shivam', 'ORD12345', '1299']
    },
    {
      name: '4 parameters (name, order, product, amount)',
      params: ['Shivam', 'ORD12345', 'Astro Products', '1299']
    },
    {
      name: '5 parameters (name, order, product, amount, date)',
      params: ['Shivam', 'ORD12345', 'Astro Products', '1299', '12-08-2025']
    },
    {
      name: '6 parameters (name, order, product, amount, date, phone)',
      params: ['Shivam', 'ORD12345', 'Astro Products', '1299', '12-08-2025', '9650973902']
    }
  ];
  
  for (const testCase of testCases) {
    console.log(`📋 Test: ${testCase.name}`);
    const success = await testTemplateWithParams(testCase.params);
    
    if (success) {
      console.log(`✅ SUCCESS! order_placed_neww works with ${testCase.params.length} parameters`);
      console.log(`🎯 Working parameters:`, testCase.params);
      console.log('\n🎉 Template fixed! Check your WhatsApp for notification.');
      return testCase.params;
    } else {
      console.log(`❌ Failed with ${testCase.params.length} parameters`);
    }
    
    console.log('');
    await new Promise(resolve => setTimeout(resolve, 2000));
  }
  
  console.log('❌ Could not find working parameter combination for order_placed_neww');
  return null;
}

// Run the test
testOrderPlacedNeww().then(workingParams => {
  if (workingParams) {
    console.log('\n📋 Update your notification service with these parameters:');
    console.log('const bodyParams = [');
    workingParams.forEach((param, index) => {
      console.log(`  String(orderData.${param.toLowerCase().replace(' ', '_')} || '${param}'), // {{${index + 1}}}`);
    });
    console.log('];');
  }
});