export const INDIA_DIAL_CODE = '+91';

export function digitsOnly(value: string): string {
  return value.replace(/\D+/g, '');
}

/** Converts a 10-digit local Indian mobile number into E.164 (`+91XXXXXXXXXX`). */
export function toE164India(localNumber: string): string {
  return `${INDIA_DIAL_CODE}${digitsOnly(localNumber).slice(0, 10)}`;
}

export const INDIAN_MOBILE_REGEX = /^[6-9]\d{9}$/;

export function isValidIndianMobile(localNumber: string): boolean {
  return INDIAN_MOBILE_REGEX.test(digitsOnly(localNumber));
}

/** "+919876543210" -> "+91 98765 43210"; returns the input when not recognised. */
export function formatIndianPhone(value: string | null | undefined): string {
  if (!value) {
    return '';
  }
  const digits = digitsOnly(value);
  const local = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;
  if (local.length === 10) {
    return `${INDIA_DIAL_CODE} ${local.slice(0, 5)} ${local.slice(5)}`;
  }
  return value;
}
