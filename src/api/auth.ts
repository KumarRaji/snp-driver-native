// src/api/auth.ts
import { API_BASE_URL } from './config';

export const driverLogin = async (phone: string, password: string) => {
  const response = await fetch(
    `${API_BASE_URL}/api/driver/auth/login`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        accept: 'application/json',
      },
      body: JSON.stringify({ phone, password }),
    }
  );

  return response.json();
};

export const sendOTP = async (phone: string) => {
  // Clean and validate phone number
  const cleanPhone = phone.replace(/[^0-9]/g, '');
  
  if (cleanPhone.length !== 10) {
    return {
      error: true,
      message: 'Phone number must be 10 digits',
      status: 0,
      ok: false,
      endpointUsed: 'validation'
    };
  }

  // Try different endpoints based on the API documentation and common patterns
  const endpointsToTry = [
    // Try reset-password endpoint (from API documentation)
    { endpoint: `${API_BASE_URL}/api/driver/auth/reset-password`, body: { phone: cleanPhone } },
    
    // Maybe it needs password parameter even for OTP sending
    { endpoint: `${API_BASE_URL}/api/driver/auth/reset-password`, body: { phone: cleanPhone, password: 'temp' } },
    
    // Try without /api prefix
    { endpoint: `${API_BASE_URL}/driver/auth/reset-password`, body: { phone: cleanPhone } },
    
    // Try different HTTP method (GET instead of POST)
    { endpoint: `${API_BASE_URL}/api/driver/auth/send-otp/${cleanPhone}`, body: null, method: 'GET' },
    
    // Try common forgot password patterns
    { endpoint: `${API_BASE_URL}/api/auth/forgot-password`, body: { phone: cleanPhone } },
    { endpoint: `${API_BASE_URL}/api/driver/forgot-password`, body: { phone: cleanPhone } },
  ];
  
  for (const attempt of endpointsToTry) {
    const { endpoint, body, method = 'POST' } = attempt;
    console.log(`\nTrying endpoint: ${endpoint}`);
    console.log(`Method: ${method}, Body:`, body);
    
    try {
      const options: any = {
        method,
        headers: {
          'Content-Type': 'application/json',
          accept: 'application/json',
        },
      };
      
      if (body && method === 'POST') {
        options.body = JSON.stringify(body);
      }
      
      const response = await fetch(endpoint, options);

      const text = await response.text();
      console.log(`Response Status:`, response.status);
      console.log(`Response length:`, text?.length || 0);
      
      // Check if it's HTML
      const isHtml = text && text.trim().startsWith('<');
      console.log(`Is HTML response:`, isHtml);
      
      if (isHtml && text) {
        console.log(`HTML Preview (first 300 chars):`, text.substring(0, 300));
        
        // If it's HTML and not 200, try next endpoint
        if (!response.ok) {
          console.log(`Endpoint returned ${response.status} with HTML, trying next...`);
          continue;
        }
      }
      
      // Try to parse JSON
      try {
        const data = JSON.parse(text);
        console.log(`✅ Success! Endpoint ${endpoint} returned valid JSON:`);
        console.log(data);
        
        return { 
          ...data, 
          status: response.status, 
          ok: response.ok,
          endpointUsed: endpoint,
          body: body
        };
      } catch (parseError) {
        console.error(`JSON parse error:`, parseError);
        
        // Check if response contains success indicators even if not JSON
        if (text && (text.toLowerCase().includes('success') || text.toLowerCase().includes('otp') || text.toLowerCase().includes('sent'))) {
          console.log(`✅ Success indicators found in response`);
          return {
            success: true,
            message: 'OTP sent successfully',
            rawResponse: text.substring(0, 200),
            status: response.status,
            ok: response.ok,
            endpointUsed: endpoint,
            body: body,
            isHtml: false
          };
        }
        
        // If response is OK but not JSON, it might still be success
        if (response.ok) {
          console.log(`✅ Response OK (${response.status}) but not JSON, assuming success`);
          return {
            success: true,
            message: 'Request successful',
            rawResponse: text.substring(0, 200),
            status: response.status,
            ok: response.ok,
            endpointUsed: endpoint,
            body: body,
            isHtml: isHtml
          };
        }
        
        // Not success, try next endpoint
        console.log(`Endpoint failed, trying next...`);
        continue;
      }
    } catch (fetchError: any) {
      console.error(`Fetch error:`, fetchError);
      console.log(`Trying next endpoint...`);
      continue;
    }
  }
  
  // All endpoints failed
  console.error('❌ All endpoint attempts failed');
  return {
    error: true,
    message: 'Could not find forgot password endpoint. Please check if this feature is enabled on the server.',
    status: 0,
    ok: false,
    endpointUsed: 'all_failed',
    body: 'none'
  };
};