import { create } from 'zustand';
import type { AiRecommendation, ChatMessageItem } from './types';

interface AiChatState {
  ownerUserId: string | null;
  conversationId: string | null;
  messages: ChatMessageItem[];
  isSending: boolean;
  statusLabel: string | null;
  error: string | null;

  ensureOwner: (userId: string | null) => void;
  setConversationId: (id: string | null) => void;
  addMessage: (message: ChatMessageItem) => void;
  updateMessage: (id: string, patch: Partial<ChatMessageItem>) => void;
  appendTokenToMessage: (id: string, token: string) => void;
  appendRecommendationToMessage: (id: string, recommendation: AiRecommendation) => void;
  setSending: (isSending: boolean) => void;
  setStatusLabel: (label: string | null) => void;
  setError: (error: string | null) => void;
  resetChat: () => void;
}

/**
 * In-memory conversation state scoped strictly to the currently authenticated
 * `ownerUserId`. Switching users or logging out immediately clears messages and
 * `conversationId` so conversation data never leaks across accounts, and no
 * chat content is persisted to AsyncStorage.
 */
export const useAiChatStore = create<AiChatState>((set, get) => ({
  ownerUserId: null,
  conversationId: null,
  messages: [],
  isSending: false,
  statusLabel: null,
  error: null,

  ensureOwner: userId => {
    const current = get().ownerUserId;
    if (current !== userId) {
      set({
        ownerUserId: userId,
        conversationId: null,
        messages: [],
        isSending: false,
        statusLabel: null,
        error: null,
      });
    }
  },

  setConversationId: conversationId => set({ conversationId }),

  addMessage: message =>
    set(state => ({
      messages: [...state.messages, message],
    })),

  updateMessage: (id, patch) =>
    set(state => ({
      messages: state.messages.map(msg => (msg.id === id ? { ...msg, ...patch } : msg)),
    })),

  appendTokenToMessage: (id, token) =>
    set(state => ({
      messages: state.messages.map(msg =>
        msg.id === id ? { ...msg, content: `${msg.content}${token}` } : msg,
      ),
    })),

  appendRecommendationToMessage: (id, recommendation) =>
    set(state => ({
      messages: state.messages.map(msg => {
        if (msg.id !== id) {
          return msg;
        }
        const existing = msg.recommendations ?? [];
        const key = recommendation.restaurant_id || recommendation.slug || recommendation.name;
        const alreadyExists = existing.some(
          item => (item.restaurant_id || item.slug || item.name) === key,
        );
        if (alreadyExists) {
          return msg;
        }
        return { ...msg, recommendations: [...existing, recommendation] };
      }),
    })),

  setSending: isSending => set({ isSending }),
  setStatusLabel: statusLabel => set({ statusLabel }),
  setError: error => set({ error }),

  resetChat: () =>
    set({
      conversationId: null,
      messages: [],
      isSending: false,
      statusLabel: null,
      error: null,
    }),
}));
