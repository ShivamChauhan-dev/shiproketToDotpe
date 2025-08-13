/**
 * Test Different Template Names
 * Try different template names to find the correct one for order placed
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

// Send DotPe notification
async function testTemplate(templateName) {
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
      params: {
        body: [
          "Test User",
          "TEST123",
          "Test Product",
          "999"
        ]
      },
      clientRefId: `TEST_${templateName}_${Date.now()}`
    };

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
    
    return { 
      templateName,
      success: response.ok,
      status: response.status, 
      response: responseText 
    };

  } catch (error) {
    return {
      templateName,
      success: false,
      error: error.message
    };
  }
}

async function testTemplateNames() {
  console.log('🧪 Testing Different Template Names for Order Placed...\n');
  
  // Common template names that might work
  const templateNamesToTest = [
    'order_placed',
    'order_created',
    'new_order',
    'order_confirmation',
    'order_received',
    'order_placed_confirmation',
    'order_placed_new',  // Current one (we know it fails)
    'order_confirmed',
    'order_success'
  ];
  
  const results = [];
  
  for (const templateName of templateNamesToTest) {
    console.log(`📱 Testing template: ${templateName}`);
    
    const result = await testTemplate(templateName);
    results.push(result);
    
    if (result.success) {
      console.log(`   ✅ SUCCESS! Template "${templateName}" works!`);
      console.log(`   Response: ${result.response}`);
    } else {
      console.log(`   ❌ Failed: ${result.error || result.response}`);
    }
    
    // Wait 2 seconds between tests to avoid rate limiting
    await new Promise(resolve => setTimeout(resolve, 2000));
    console.log('');
  }
  
  console.log('📊 Summary:');
  const workingTemplates = results.filter(r => r.success);
  const failedTemplates = results.filter(r => !r.success);
  
  console.log(`✅ Working templates (${workingTemplates.length}):`);
  workingTemplates.forEach(t => {
    console.log(`   - ${t.templateName}`);
  });
  
  console.log(`❌ Failed templates (${failedTemplates.length}):`);
  failedTemplates.forEach(t => {
    console.log(`   - ${t.templateName}`);
  });
  
  if (workingTemplates.length > 0) {
    console.log(`\n🎯 SOLUTION: Update your .env file:`);
    console.log(`TPL_ID_CREATED=${workingTemplates[0].templateName}`);
    console.log(`\n✅ Check your WhatsApp (9650973902) for test notifications!`);
  } else {
    console.log('\n❌ No working templates found. Please check your DotPe dashboard for available templates.');
  }
}

// Run the test
testTemplateNames();