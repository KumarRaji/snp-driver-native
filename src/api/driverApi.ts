import AsyncStorage from '@react-native-async-storage/async-storage';
import { Alert } from 'react-native';

const BASE_URL = 'https://api.makecallsnp.com/api';
let isLoggingOut = false;
let consecutiveTokenFailures = 0;

export const resetLogoutFlag = () => {
  isLoggingOut = false;
  consecutiveTokenFailures = 0;
};

const getHeaders = async () => {
  try {
    const token = await AsyncStorage.getItem('auth-token');
    if (!token) {
      return null;
    }
    return {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    };
  } catch {
    return null;
  }
};

// 🔥 GLOBAL API CALL WRAPPER (Handles Deactivation & Errors)
export const apiCall = async (url: string, options: any = {}, retryCount = 0): Promise<any> => {
  const MAX_RETRIES = 2;
  const headers = await getHeaders();
  if (!headers) {
    return {
      logout: true,
      message: 'Please login again.',
    };
  }

  try {
    const res = await fetch(url, { ...options, headers });
    const text = await res.text();

    try {
      const data = JSON.parse(text);

      // Detect deactivated or unauthorized states
      const isDeactivated =
        data?.status === 'INACTIVE' ||
        (typeof data?.message === 'string' && data.message.toLowerCase().includes('deactivated'));

      if (isDeactivated) {
        return { logout: true, message: 'Your account has been deactivated by admin. Please contact support.' };
      }

      // Only logout on specific, known token errors
      const isTokenError =
        data?.error === 'Access token required' ||
        data?.error === 'Invalid token' ||
        data?.error === 'Token expired' ||
        (typeof data?.message === 'string' && (
          data.message.toLowerCase().includes('invalid token') ||
          data.message.toLowerCase().includes('access token') ||
          data.message.toLowerCase().includes('token expired') ||
          data.message.toLowerCase().includes('jwt expired') ||
          data.message.toLowerCase().includes('unauthorized') ||
          data.message.toLowerCase().includes('authentication failed')
        ));

      // Retry on 403 with "Invalid token" (transient backend issue)
      if (res.status === 403 && isTokenError && retryCount < MAX_RETRIES) {
        await new Promise(resolve => setTimeout(resolve, 500));
        return apiCall(url, options, retryCount + 1);
      }

      // Retry transient token errors first. Only force logout after repeated failures.
      if (isTokenError && (res.status === 401 || res.status === 403)) {
        consecutiveTokenFailures += 1;

        if (retryCount < MAX_RETRIES) {
          await new Promise(resolve => setTimeout(resolve, 500));
          return apiCall(url, options, retryCount + 1);
        }

        if (consecutiveTokenFailures >= 2) {
          return { logout: true, message: data?.message || 'Your session expired. Please login again.' };
        }

        return { error: true, message: data?.message || 'Your session is temporarily unavailable. Please try again.' };
      }

      // For other 401/403 errors, return them as normal errors (not logout)
      if (res.status === 401 || res.status === 403) {
        return { error: true, message: data?.message || 'Authentication error. Please try again.' };
      }

      consecutiveTokenFailures = 0;
      return data;
    } catch {
      // HTML response (server error, account blocked, or gateway issue)
      // Do not force logout on temporary server errors (500/502/503) caused by fast tab switching
      if (res.status === 401 || res.status === 403) {
        // If we can't parse JSON but got 401/403, it's likely a server issue
        return { error: true, message: 'Temporary authentication issue. Please try again.' };
      }
      if (res.status >= 500) {
        return { error: true, message: 'Server error. Please try again later.' };
      }
      return { error: true, message: 'Server not responding. Please try again later.' };
    }
  } catch {
    return { error: true, message: 'Server not responding. Please check your connection.' };
  }
};

export const handleLogoutIfRequired = async (data: any, navigation: any) => {
  if (!data?.logout) return false;

  if (isLoggingOut) return true;
  isLoggingOut = true;

  const isDeactivated =
    data.message?.toLowerCase().includes('deactivated') ||
    data.message?.toLowerCase().includes('contact support');

  Alert.alert(
    isDeactivated ? 'Account Disabled' : 'Session Expired',
    data.message || 'Your session expired. Please login again.',
    [
      {
        text: 'OK',
        onPress: async () => {
          await AsyncStorage.removeItem('auth-token');
          navigation.reset({
            index: 0,
            routes: [{ name: 'Login' }],
          });
        },
      },
    ],
    {
      cancelable: false,
    }
  );

  return true;
};

// 👤 Profile
export const getProfile = () => apiCall(`${BASE_URL}/auth/profile`);

// 🗑️ Delete Account
export const deleteAccount = async () => {
  const headers = await getHeaders();
  if (!headers) return { logout: true };

  const endpoints = [
    `${BASE_URL}/auth/delete`,
    `${BASE_URL}/auth/delete-account`,
  ];

  for (const endpoint of endpoints) {
    try {
      const res = await fetch(endpoint, { method: 'DELETE', headers });
      const text = await res.text();

      try {
        const data = JSON.parse(text);
        if (res.ok) return data;
        if (res.status !== 404) return data;
      } catch {
        if (res.ok) {
          return { success: true, message: 'Account deleted successfully.' };
        }
        if (res.status !== 404) {
          return { error: true, message: 'Unable to delete account. Please try again later.' };
        }
      }
    } catch {
    }
  }

  return { error: true, message: 'Unable to delete account. Please contact support.' };
};

// 📦 Packages
export const getPackages = () => apiCall(`${BASE_URL}/subscriptions/active-packages`);

// 👤 Subscription
export const getSubscription = () => apiCall(`${BASE_URL}/subscriptions/driver`);

// 🚗 Trips
export const getTrips = () => apiCall(`${BASE_URL}/trips/driver`);

// 📥 Booking Requests
export const getRequests = (type: 'PENDING' | 'HISTORY' = 'PENDING') =>
  apiCall(`${BASE_URL}/booking-workflow/driver/pending-requests?type=${type}`);

// 📢 Free Listing
export const getFreeListingRides = () =>
  apiCall(`${BASE_URL}/booking-workflow/driver/free-listing`);

export const claimFreeListingRide = (
  id: string,
  paymentMethod: 'UPI' | 'ONLINE' | 'CASH',
  paymentReference?: string
) =>
  apiCall(`${BASE_URL}/booking-workflow/driver/claim-free-listing/${id}`, {
    method: 'POST',
    body: JSON.stringify({
      paymentMethod,
      paymentReference: paymentReference || `FL_PAY_${Date.now()}`,
    }),
  });

//purchage subscription
export const purchaseSubscription = (
  planId: string,
  paymentMethod: string,
  paidAmount?: number,
  transactionId?: string
) =>
  apiCall(`${BASE_URL}/subscriptions/purchase`, {
    method: 'POST',
    body: JSON.stringify({ planId, paymentMethod, ...(paidAmount !== undefined && { paidAmount }), ...(transactionId && { transactionId }) }),
  });

export const payRemainingSubscription = (
  id: string,
  paidAmount: number,
  paymentMethod: string,
  transactionId?: string
) =>
  apiCall(`${BASE_URL}/subscriptions/pay-remaining/${id}`, {
    method: 'POST',
    body: JSON.stringify({ paidAmount, paymentMethod, ...(transactionId && { transactionId }) }),
  });

export const getActiveSubscription = () => apiCall(`${BASE_URL}/subscriptions/driver`);

export const getPackageBills = () => apiCall(`${BASE_URL}/subscriptions/driver/bills`);

// 📋 Driver Bookings
export const getDriverBookings = () => apiCall(`${BASE_URL}/bookings/driver-bookings`);

// ✅ Accept / Reject
export const respondRequest = (id: string, action: string) =>
  apiCall(`${BASE_URL}/booking-workflow/driver/respond/${id}`, {
    method: 'PUT',
    body: JSON.stringify({ action }),
  });

// 🏁 Complete Trip
export const completeTripAPI = (id: string, body: any) =>
  apiCall(`${BASE_URL}/trips/${id}/complete`, {
    method: 'POST',
    body: JSON.stringify(body),
  });

// 🔐 Send End Trip OTP
export const sendEndOTP = (id: string) =>
  apiCall(`${BASE_URL}/trips/${id}/send-end-otp`, { method: 'POST' });

// 🚀 Send Start OTP
export const sendStartOTP = (id: string) =>
  apiCall(`${BASE_URL}/trips/${id}/send-start-otp`, { method: 'POST' });

// ✅ Start Trip (verify OTP)
export const startTripAPI = (id: string, otp: string, photos?: { carFrontPhoto?: string; carBackPhoto?: string }) =>
  apiCall(`${BASE_URL}/trips/${id}/start`, {
    method: 'POST',
    body: JSON.stringify({ otp, ...photos }),
  });

// ❌ Request Cancel
export const requestCancelAPI = (id: string) =>
  apiCall(`${BASE_URL}/trips/${id}/request-cancel`, { method: 'POST' });
