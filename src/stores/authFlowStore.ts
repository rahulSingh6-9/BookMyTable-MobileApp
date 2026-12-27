import { create } from 'zustand';
import type { AuthUser } from '@/api/types';
import { isSignedIn, useAuthStore } from './authStore';

export type AuthOrigin = 'welcome' | 'browse';

interface AuthFlowState {
  /** Where the current Login/Signup flow was started from. */
  origin: AuthOrigin;
  setOrigin: (origin: AuthOrigin) => void;
  reset: () => void;
}

export const useAuthFlowStore = create<AuthFlowState>(set => ({
  origin: 'welcome',
  setOrigin: origin => set({ origin }),
  reset: () => set({ origin: 'welcome' }),
}));

export function toAuthUser(user: {
  _id?: string;
  id?: string;
  name: string;
  email: string;
  roles?: string[];
  avatar?: string | null;
}): AuthUser {
  return {
    id: user.id ?? user._id ?? '',
    name: user.name,
    email: user.email,
    roles: user.roles ?? ['customer'],
    avatar: user.avatar ?? null,
  };
}

export { isSignedIn, useAuthStore };
