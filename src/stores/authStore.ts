import { create } from 'zustand';
import type { AuthUser } from '@/api/types';

export type AuthStatus = 'bootstrapping' | 'signedOut' | 'signedIn';
export type BootstrapIssue = 'network' | null;

interface AuthState {
  status: AuthStatus;
  user: AuthUser | null;
  bootstrapIssue: BootstrapIssue;
  /** True once the initial session check has settled at least once. */
  initialized: boolean;
  setBootstrapping: () => void;
  setSignedOut: () => void;
  setSignedIn: (user: AuthUser) => void;
  setUser: (user: AuthUser) => void;
  setBootstrapIssue: (issue: BootstrapIssue) => void;
  reset: () => void;
}

export const useAuthStore = create<AuthState>(set => ({
  status: 'bootstrapping',
  user: null,
  bootstrapIssue: null,
  initialized: false,
  setBootstrapping: () => set({ status: 'bootstrapping', bootstrapIssue: null }),
  setSignedOut: () =>
    set({ status: 'signedOut', user: null, bootstrapIssue: null, initialized: true }),
  setSignedIn: user =>
    set({ status: 'signedIn', user, bootstrapIssue: null, initialized: true }),
  setUser: user =>
    set(state => (state.status === 'signedIn' ? { ...state, user } : state)),
  setBootstrapIssue: issue => set({ bootstrapIssue: issue }),
  reset: () =>
    set({ status: 'bootstrapping', user: null, bootstrapIssue: null, initialized: false }),
}));

export function isSignedIn(): boolean {
  return useAuthStore.getState().status === 'signedIn';
}
