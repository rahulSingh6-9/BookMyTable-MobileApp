import { get, post } from '@/services/http/apiClient';
import type { AuthResult } from './types';

export interface LoginPayload {
  email: string;
  password: string;
}

export interface SignupPayload {
  name: string;
  email: string;
  password: string;
  /** E.164 format, e.g. "+919876543210". */
  phone: string;
}

/** POST /auth/login/web — customer login (scope "web"). */
export function loginWeb(payload: LoginPayload): Promise<AuthResult> {
  return post<AuthResult>('/auth/login/web', payload);
}

/** POST /auth/signup — creates a customer account and returns a token. */
export function signup(payload: SignupPayload): Promise<AuthResult> {
  return post<AuthResult>('/auth/signup', payload);
}

export interface ForgotPasswordResult {
  message?: string;
}

/** POST /auth/forgot-password — always generic 202 for unknown emails. */
export function forgotPassword(email: string): Promise<ForgotPasswordResult> {
  return post<ForgotPasswordResult>('/auth/forgot-password', { email });
}

export interface ResetPasswordPayload {
  token: string;
  newPassword: string;
}

/** POST /auth/reset-password — invalid/expired tokens currently return HTTP 500. */
export function resetPassword(payload: ResetPasswordPayload): Promise<{ message?: string }> {
  return post<{ message?: string }>('/auth/reset-password', payload);
}

export interface VerifyResetTokenResult {
  success?: boolean;
  message?: string;
}

/** GET /auth/verify-reset-token?token=... */
export function verifyResetToken(token: string): Promise<VerifyResetTokenResult> {
  return get<VerifyResetTokenResult>('/auth/verify-reset-token', { params: { token } });
}
