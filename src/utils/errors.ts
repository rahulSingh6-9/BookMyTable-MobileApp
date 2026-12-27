import { isApiError, SessionStorageError } from '@/services/http/ApiError';

const CODE_MESSAGES: Record<string, string> = {
  DATABASE_UNAVAILABLE: 'BookMyTable is temporarily unavailable. Please try again in a moment.',
  PHONE_VERIFICATION_REQUIRED: 'Verify your phone number to continue.',
  RATE_LIMITED: 'Too many attempts. Please wait a moment and try again.',
  OTP_DISPATCH_FAILED: 'We could not send a verification code right now. Please try again later.',
  TABLE_UNAVAILABLE: 'Those tables were just taken. Please choose again.',
  PLAN_LIMIT_EXCEEDED: 'This restaurant cannot accept more reservations right now.',
  PAYMENT_VERIFICATION_FAILED:
    'We could not verify your payment. If money was deducted it will be refunded automatically.',
  TABLE_UNAVAILABLE_REFUND_PENDING:
    'Payment was received after the hold expired. A refund is being processed.',
};

/**
 * Known backend defects that surface as generic HTTP 500 / 404 / 401
 * responses (audit Q-01) are translated into clear, specific messages.
 */
const MESSAGE_PATTERNS: Array<[RegExp, string]> = [
  [/^user already exists$/i, 'An account with this email already exists. Try signing in instead.'],
  [
    /duplicate.*phone|phone.*already (exists|registered|in use)/i,
    'This mobile number is already registered with another account.',
  ],
  [
    /invalid or expired reset token/i,
    'This reset link is invalid or has expired. Please request a new one.',
  ],
  [/invalid phone number format/i, 'Enter a valid 10-digit mobile number.'],
  [/^user not found$/i, 'No account was found with that email.'],
  [/^invalid credentials$/i, 'Incorrect email or password.'],
  [/^user is blocked$/i, 'This account has been blocked. Please contact support.'],
  [/^not authorized for admin panel$/i, 'This account cannot sign in to the customer app.'],
  [/^validation error$/i, 'Please check the highlighted fields and try again.'],
  [/cannot (release|modify)/i, 'This action can no longer be completed.'],
  [/^restaurant is already in your favorites$/i, 'This restaurant is already in your favorites.'],
  [/^favorite restaurant not found$/i, 'This restaurant is no longer in your favorites.'],
  [/^restaurant not found$/i, 'This restaurant is no longer available.'],
];

const GENERIC_MESSAGES: RegExp[] = [
  /^network error$/i,
  /^request failed with status code \d+$/i,
  /^timeout of \d+ms exceeded$/i,
  /^internal server error$/i,
  /^failed to fetch$/i,
  /^something went wrong\.?$/i,
];

export const GENERIC_ERROR_MESSAGE = 'Something went wrong. Please try again.';

/** Maps any error into a user-facing message. Backend specifics are preserved. */
export function getErrorMessage(error: unknown, fallback: string = GENERIC_ERROR_MESSAGE): string {
  if (error instanceof SessionStorageError) {
    return "Couldn't save your session securely on this device. Please try again.";
  }

  if (isApiError(error)) {
    if (error.code && CODE_MESSAGES[error.code]) {
      return CODE_MESSAGES[error.code] as string;
    }
    if (error.status === 0) {
      if (error.code === 'TIMEOUT') {
        return 'The request timed out. Please try again.';
      }
      return "Can't reach BookMyTable. Check your internet connection and try again.";
    }
    const message = (error.message ?? '').trim();
    if (message) {
      for (const [pattern, friendly] of MESSAGE_PATTERNS) {
        if (pattern.test(message)) {
          return friendly;
        }
      }
      if (!GENERIC_MESSAGES.some(pattern => pattern.test(message))) {
        return message;
      }
      if (error.status >= 500) {
        return 'Something went wrong on our side. Please try again in a moment.';
      }
    }
    return fallback;
  }

  if (error instanceof Error) {
    const message = error.message.trim();
    if (
      message &&
      !GENERIC_MESSAGES.some(pattern => pattern.test(message)) &&
      !/^typescript|^cannot read propert|^undefined is not/i.test(message)
    ) {
      return message;
    }
  }
  return fallback;
}
