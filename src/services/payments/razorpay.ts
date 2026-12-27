import RazorpayCheckout from 'react-native-razorpay';

export interface RazorpayOpenOptions {
  key: string;
  order_id: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  prefill?: {
    name?: string;
    email?: string;
    contact?: string;
  };
  theme?: {
    color?: string;
  };
}

export interface RazorpaySuccessPayload {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

export interface RazorpayErrorPayload {
  code?: number;
  description?: string;
  error?: {
    code?: string;
    description?: string;
    reason?: string;
  };
}

/**
 * Opens the native Razorpay checkout sheet.
 * IMPORTANT: Never treat a resolved promise from this call as final booking
 * confirmation — always verify the signature server-side via POST /payments/verify.
 */
export async function openRazorpayCheckout(
  options: RazorpayOpenOptions,
): Promise<RazorpaySuccessPayload> {
  const result = (await RazorpayCheckout.open(
    options as unknown as Record<string, unknown>,
  )) as RazorpaySuccessPayload;
  if (
    !result?.razorpay_order_id ||
    !result?.razorpay_payment_id ||
    !result?.razorpay_signature
  ) {
    throw new Error('Payment gateway returned an incomplete response.');
  }
  return result;
}
