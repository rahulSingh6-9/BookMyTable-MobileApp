import { postRaw } from '@/services/http/apiClient';

export interface OtpActionResult {
  success?: boolean;
  message?: string;
}

/** POST /verification/send-phone-otp — sends a 6-digit OTP to verify the phone number. */
export function sendPhoneOtp(
  phone: string,
  purpose: 'phone_verification' | 'restaurant_onboarding' | 'login_otp' = 'phone_verification',
): Promise<OtpActionResult> {
  return postRaw<OtpActionResult>('/verification/send-phone-otp', { phone, purpose });
}

/** POST /verification/verify-phone-otp — verifies OTP with backend. */
export function verifyPhoneOtp(
  phone: string,
  otp: string,
  purpose: 'phone_verification' | 'restaurant_onboarding' | 'login_otp' = 'phone_verification',
): Promise<OtpActionResult> {
  return postRaw<OtpActionResult>('/verification/verify-phone-otp', { phone, otp, purpose });
}
