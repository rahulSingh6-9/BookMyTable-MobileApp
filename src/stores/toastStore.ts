import { create } from 'zustand';

export type ToastType = 'success' | 'error' | 'info';

export interface ToastItem {
  id: string;
  type: ToastType;
  message: string;
  durationMs: number;
}

interface ToastState {
  toasts: ToastItem[];
  show: (message: string, type?: ToastType, durationMs?: number) => string;
  dismiss: (id: string) => void;
  clear: () => void;
}

let counter = 0;
const MAX_VISIBLE = 3;

export const useToastStore = create<ToastState>(set => ({
  toasts: [],
  show: (message, type = 'info', durationMs = 3500) => {
    counter += 1;
    const id = `toast_${Date.now()}_${counter}`;
    const toast: ToastItem = { id, type, message, durationMs };
    set(state => ({ toasts: [...state.toasts, toast].slice(-MAX_VISIBLE) }));
    return id;
  },
  dismiss: id => set(state => ({ toasts: state.toasts.filter(item => item.id !== id) })),
  clear: () => set({ toasts: [] }),
}));

export const toast = {
  success(message: string, durationMs?: number) {
    return useToastStore.getState().show(message, 'success', durationMs);
  },
  error(message: string, durationMs?: number) {
    return useToastStore.getState().show(message, 'error', durationMs);
  },
  info(message: string, durationMs?: number) {
    return useToastStore.getState().show(message, 'info', durationMs);
  },
  dismiss(id: string) {
    useToastStore.getState().dismiss(id);
  },
};
