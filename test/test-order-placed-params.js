/**
 * Test Order Placed Template with Different Parameters
 * Since order_placed template exists but needs different params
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
async function testTemplateWithParams(templateName, bodyParams) {
  try {
    const payload = {
      template: {
        name: templateName,
        language: "en"
      },
      source: "crm",
      wabaNumber: DOTPE_WABA_NUMBER,
      recipients: [formatPhone('9650973902')],
      merchantId: parseInt(DOTPE_MERCHANT_ID),
      clientRefId: `TEST_${templateName}_${Date.now()}`
    };

    if (bodyParams && bodyParams.length > 0) {
      payload.params = {
        body: bodyParams.map(param => String(param))
      };
    }

    console.log(`🚀 Testing ${templateName} with params:`, bodyParams);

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
      response: responseText 
    };

  } catch (error) {
    console.log(`❌ Error:`, error.message);
    return {
      success: false,
      error: error.message
    };
  }
}

async function testOrderPlacedParams() {
  console.log('🧪 Testing order_placed template with different parameter combinations...\n');
  
  const testCases = [
    {
      name: 'No parameters',
      params: []
    },
    {
      name: '1 parameter (name)',
      params: ['Test User']
    },
    {
      name: '2 parameters (name, order)',
      params: ['Test User', 'TEST123']
    },
    {
      name: '3 parameters (name, order, amount)',
      params: ['Test User', 'TEST123', '999']
    },
    {
      name: '4 parameters (name, order, product, amount)',
      params: ['Test User', 'TEST123', 'Test Product', '999']
    },
    {
      name: '5 parameters (name, order, product, amount, date)',
      params: ['Test User', 'TEST123', 'Test Product', '999', '12-08-2025']
    }
  ];
  
  for (const testCase of testCases) {
    console.log(`📋 Test: ${testCase.name}`);
    const result = await testTemplateWithParams('order_placed', testCase.params);
    
    if (result.success) {
      console.log(`✅ SUCCESS! order_placed works with ${testCase.params.length} parameters`);
      console.log(`🎯 Working parameters:`, testCase.params);
      break;
    } else {
      console.log(`❌ Failed with ${testCase.params.length} parameters`);
    }
    
    console.log('');
    await new Promise(resolve => setTimeout(resolve, 2000));
  }
  
  console.log('\n🔄 Now testing order_confirmation template...\n');
  
  for (const testCase of testCases) {
    console.log(`📋 Test: ${testCase.name}`);
    const result = await testTemplateWithParams('order_confirmation', testCase.params);
    
    if (result.success) {
      console.log(`✅ SUCCESS! order_confirmation works with ${testCase.params.length} parameters`);
      console.log(`🎯 Working parameters:`, testCase.params);
      break;
    } else {
      console.log(`❌ Failed with ${testCase.params.length} parameters`);
    }
    
    console.log('');
    await new Promise(resolve => setTimeout(resolve, 2000));
  }
  
  console.log('\n📱 Check your WhatsApp (9650973902) for any successful notifications!');
}

// Run the test
testOrderPlacedParams();