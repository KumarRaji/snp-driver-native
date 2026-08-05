// src/api/auth.ts
import { API_BASE_URL } from './config';

export const driverLogin = async (phone: string, password: string) => {
  const url = `${API_BASE_URL}/api/driver/auth/login`;
  const requestBody = { phone, password };
  
  console.log('Login URL:', url);
  console.log('Login Request Body:', requestBody);
  
  try {
    const response = await fetch(
      url,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          accept: 'application/json',
        },
        body: JSON.stringify(requestBody),
      }
    );

    console.log('Login Status:', response.status);
    console.log('Login Content-Type:', response.headers.get('content-type'));
    
    const text = await response.text();
    console.log('Login Raw Response:', text.substring(0, 500));
    
    // Check if it's HTML
    const isHtml = text && text.trim().startsWith('<');
    console.log('Is HTML response:', isHtml);
    
    if (isHtml) {
      console.log('Server returned HTML error page');
      if (text.includes('404') || text.includes('Not Found')) {
        return {
          error: true,
          message: 'Login endpoint not found (404). Please check API configuration.',
          status: response.status,
          ok: response.ok
        };
      } else if (text.includes('500') || text.includes('Internal Server Error')) {
        return {
          error: true,
          message: 'Server error (500). Please try again later.',
          status: response.status,
          ok: response.ok
        };
      } else {
        return {
          error: true,
          message: 'Server returned HTML instead of JSON.',
          status: response.status,
          ok: response.ok,
          rawResponse: text.substring(0, 200)
        };
      }
    }
    
    // Try to parse JSON
    try {
      const data = JSON.parse(text);
      console.log('Login Parsed JSON:', data);
      
      return { 
        ...data, 
        status: response.status, 
        ok: response.ok 
      };
    } catch (parseError) {
      console.error('Login JSON parse error:', parseError);
      return {
        error: true,
        message: 'Server returned non-JSON response',
        rawResponse: text.substring(0, 200),
        status: response.status,
        ok: response.ok
      };
    }
  } catch (fetchError: any) {
    console.error('Login Fetch error:', fetchError);
    return {
      error: true,
      message: fetchError.message || 'Network error',
      status: 0,
      ok: false
    };
  }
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

  // Use the correct endpoint from web app
  const endpoint = `${API_BASE_URL}/api/auth/send-otp`;
  const requestBody = { phone: cleanPhone };
  
  console.log(`Sending OTP to endpoint: ${endpoint}`);
  console.log(`Request body:`, requestBody);
  
  try {
    const response = await fetch(
      endpoint,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          accept: 'application/json',
        },
        body: JSON.stringify(requestBody),
      }
    );

    const text = await response.text();
    console.log(`Response Status:`, response.status);
    console.log(`Response:`, text);
    
    try {
      const data = JSON.parse(text);
      return { 
        ...data, 
        status: response.status, 
        ok: response.ok,
        endpointUsed: endpoint
      };
    } catch (parseError) {
      console.error(`JSON parse error:`, parseError);
      return {
        error: true,
        message: 'Server returned non-JSON response',
        rawResponse: text.substring(0, 200),
        status: response.status,
        ok: response.ok,
        endpointUsed: endpoint
      };
    }
  } catch (fetchError: any) {
    console.error(`Fetch error:`, fetchError);
    return {
      error: true,
      message: fetchError.message || 'Network error',
      status: 0,
      ok: false,
      endpointUsed: endpoint
    };
  }
};

export const resetPassword = async (phone: string, password: string) => {
  const url = `${API_BASE_URL}/api/driver/auth/reset-password`;
  const requestBody = { phone, password };
  
  console.log('Reset Password URL:', url);
  console.log('Request Body:', requestBody);
  
  try {
    const response = await fetch(
      url,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          accept: 'application/json',
        },
        body: JSON.stringify(requestBody),
      }
    );

    console.log('Status:', response.status);
    console.log('Content-Type:', response.headers.get('content-type'));
    
    const text = await response.text();
    console.log('Raw Response:', text);
    
    let data;
    try {
      data = JSON.parse(text);
      console.log('Parsed JSON:', data);
      
      return { 
        ...data, 
        status: response.status, 
        ok: response.ok 
      };
    } catch (parseError) {
      console.error('JSON parse error:', parseError);
      console.log('Non JSON Response:', text);
      
      return {
        ok: false,
        status: response.status,
        message: text,
        error: true,
        rawResponse: text.substring(0, 200)
      };
    }
  } catch (fetchError: any) {
    console.error('Fetch error:', fetchError);
    return {
      error: true,
      message: fetchError.message || 'Network error',
      status: 0,
      ok: false
    };
  }
};

export const verifyOTPOnly = async (phone: string, otp: string) => {
  try {
    const response = await fetch(
      `${API_BASE_URL}/api/auth/verify-otp-only`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          accept: 'application/json',
        },
        body: JSON.stringify({ phone, otp }),
      }
    );

    const text = await response.text();
    console.log('verifyOTPOnly - Status:', response.status);
    console.log('verifyOTPOnly - Response:', text);

    try {
      const data = JSON.parse(text);
      return { 
        ...data, 
        status: response.status, 
        ok: response.ok 
      };
    } catch (parseError) {
      console.error('verifyOTPOnly - JSON parse error:', parseError);
      return {
        error: true,
        message: 'Server returned non-JSON response',
        rawResponse: text.substring(0, 200),
        status: response.status,
        ok: response.ok
      };
    }
  } catch (fetchError: any) {
    console.error('verifyOTPOnly - Fetch error:', fetchError);
    return {
      error: true,
      message: fetchError.message || 'Network error',
      status: 0,
      ok: false
    };
  }
};