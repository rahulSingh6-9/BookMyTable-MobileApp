import { z } from 'zod';
import { INDIAN_MOBILE_REGEX } from './phone';

export const PASSWORD_MIN_LENGTH = 6;
export const PASSWORD_MAX_LENGTH = 50;

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Trimmed, lower-cased email validated client-side (mirrors backend Joi rule). */
export const emailField = z
  .string()
  .trim()
  .min(1, 'Email is required')
  .regex(EMAIL_REGEX, 'Enter a valid email address')
  .transform(value => value.toLowerCase());

export const passwordField = z
  .string()
  .min(1, 'Password is required')
  .min(PASSWORD_MIN_LENGTH, `Password must be at least ${PASSWORD_MIN_LENGTH} characters`)
  .max(PASSWORD_MAX_LENGTH, `Password must be ${PASSWORD_MAX_LENGTH} characters or fewer`);

export const newPasswordField = z
  .string()
  .min(1, 'New password is required')
  .min(PASSWORD_MIN_LENGTH, `Password must be at least ${PASSWORD_MIN_LENGTH} characters`)
  .max(PASSWORD_MAX_LENGTH, `Password must be ${PASSWORD_MAX_LENGTH} characters or fewer`);

/** 10-digit Indian mobile number (local part only; prefixed with +91 before sending). */
export const phoneLocalField = z
  .string()
  .trim()
  .min(1, 'Mobile number is required')
  .regex(INDIAN_MOBILE_REGEX, 'Enter a valid 10-digit mobile number');
