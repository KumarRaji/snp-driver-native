import AsyncStorage from '@react-native-async-storage/async-storage';
import RazorpayCheckout from 'react-native-razorpay';
import { API_BASE_URL } from '../api/config';

interface RazorpayOptions {
  amount: number;
  purpose: 'DRIVER_PACKAGE' | 'DRIVER_PACKAGE_REMAINING';
  referenceId?: string;
  description: string;
  prefill?: { name?: string; email?: string; contact?: string };
  onSuccess: (result: { orderId: string; paymentId: string }) => Promise<void> | void;
  onError?: (message: string) => void;
}

export const openRazorpayCheckout = async (options: RazorpayOptions) => {
  const token = await AsyncStorage.getItem('auth-token');
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  try {
    const orderResponse = await fetch(`${API_BASE_URL}/api/payments/razorpay/order`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        amount: options.amount,
        purpose: options.purpose,
        referenceId: options.referenceId || '',
      }),
    });
    const orderData = await orderResponse.json();
    if (!orderResponse.ok || !orderData?.success) {
      throw new Error(orderData?.error || 'Failed to initiate Razorpay payment');
    }

    const paymentData = await RazorpayCheckout.open({
      key: orderData.keyId,
      amount: orderData.amountPaise,
      currency: orderData.currency || 'INR',
      name: 'SNP Drivers',
      description: options.description,
      order_id: orderData.orderId,
      prefill: options.prefill || {},
      theme: { color: '#0B192C' },
    });

    const verifyResponse = await fetch(`${API_BASE_URL}/api/payments/razorpay/verify`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        razorpay_order_id: paymentData.razorpay_order_id || orderData.orderId,
        razorpay_payment_id: paymentData.razorpay_payment_id,
        razorpay_signature: paymentData.razorpay_signature || '',
        amount: options.amount,
        purpose: options.purpose,
      }),
    });
    const verifyData = await verifyResponse.json();
    if (!verifyResponse.ok || !verifyData?.success) {
      throw new Error(verifyData?.error || 'Razorpay payment verification failed');
    }

    await options.onSuccess({
      orderId: paymentData.razorpay_order_id || orderData.orderId,
      paymentId: paymentData.razorpay_payment_id,
    });
  } catch (error: any) {
    const message = error?.description || error?.message || 'Razorpay payment failed';
    options.onError?.(message);
  }
};
