export const AI_CHAT_TIMEOUT_MS = 150_000;
export const AI_STREAM_TIMEOUT_MS = 155_000;
export const AI_CONVERSATION_TIMEOUT_MS = 20_000;
export const AI_MAX_MESSAGE_LENGTH = 2000;
export const AI_CONVERSATION_ID_RE = /^[A-Za-z0-9_-]{8,64}$/;

export const AI_SUGGESTED_PROMPTS = [
  'Find a romantic Italian dinner in Jaipur',
  'Best budget-friendly places in Kota',
  'Recommend something based on my taste',
  'Show me top-rated restaurants in Mumbai',
  'Check table availability for 4 this Friday',
  'Help me book a table for two tonight',
] as const;

export const AI_ERROR_MESSAGES: Record<string, string> = {
  AI_NOT_CONFIGURED:
    "The AI assistant isn't set up on this server yet. You can still browse and book restaurants normally.",
  AI_UNAVAILABLE:
    'The AI assistant is temporarily unavailable. Please try again in a moment — regular search and booking still work.',
  AI_TIMEOUT:
    "That took a little too long. Please try again — your message wasn't lost.",
  AI_RATE_LIMITED:
    "You're sending messages a bit quickly. Please wait a few seconds and try again.",
  CONVERSATION_NOT_FOUND:
    'That conversation is no longer available. Start a new chat to continue.',
  VALIDATION_ERROR: 'Please check your message and try again.',
  NETWORK_ERROR:
    "Couldn't reach BookMyTable. Check your connection and try again.",
  AI_STREAM_ABORTED: 'Stopped waiting for response on this device.',
  AUTH_REQUIRED: 'Your session has expired. Please sign in again to keep chatting.',
  DEFAULT: 'Something went wrong while talking to the assistant. Please try again.',
};

export interface AiClientContext {
  city?: string | null;
  area?: string | null;
}

export interface AiRecommendation {
  restaurant_id?: string;
  slug?: string;
  name: string;
  image?: string | null;
  cuisines?: string[];
  average_rating?: number | null;
  total_reviews?: number | null;
  cost_for_two?: number | null;
  area?: string | null;
  city?: string | null;
  reason?: string | null;
  matched_preferences?: string[];
  detail_url?: string | null;
  booking_url?: string | null;
  reservation_enabled?: boolean;
}

export interface AiChatResponse {
  message: string;
  conversation_id: string | null;
  recommendations: AiRecommendation[];
  follow_up_question?: string | null;
  follow_up_suggestions: string[];
  degraded?: boolean;
}

export interface AiStatusEvent {
  stage?: string;
  status?: string;
  label?: string;
}

export interface AiRestaurantEvent {
  index?: number;
  recommendation?: AiRecommendation;
}

export interface AiTokenEvent {
  token?: string;
  index?: number;
}

export interface AiErrorEvent {
  success?: boolean;
  code?: string;
  message?: string;
  correlationId?: string;
}

export interface ChatMessageItem {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  recommendations?: AiRecommendation[];
  followUpQuestion?: string | null;
  followUpSuggestions?: string[];
  degraded?: boolean;
  failed?: boolean;
  errorMessage?: string;
  streaming?: boolean;
}

export interface AiConversationPayload {
  conversation_id: string;
  messages: Array<{
    role: 'user' | 'assistant';
    content?: string;
    message?: string;
    created_at?: string;
    recommendations?: AiRecommendation[];
    follow_up_question?: string | null;
    follow_up_suggestions?: string[];
  }>;
}

export function isValidConversationId(value: unknown): value is string {
  return typeof value === 'string' && AI_CONVERSATION_ID_RE.test(value);
}

/**
 * Extracts a usable navigation slug or branch ID from an AI recommendation
 * without fabricating missing values.
 */
export function resolveRecommendationTarget(rec: AiRecommendation): {
  slug?: string;
  branchId?: string;
} {
  const fromSlug = typeof rec.slug === 'string' && rec.slug.trim() ? rec.slug.trim() : undefined;
  const fromId =
    typeof rec.restaurant_id === 'string' && rec.restaurant_id.trim()
      ? rec.restaurant_id.trim()
      : undefined;

  let urlSlug: string | undefined;
  const candidateUrl = rec.detail_url || rec.booking_url || '';
  if (typeof candidateUrl === 'string' && candidateUrl.trim()) {
    const match = candidateUrl.match(/\/(?:restaurants?|restaurant|book|reserve)\/([^/?#]+)/i);
    if (match?.[1]) {
      urlSlug = decodeURIComponent(match[1]);
    }
  }

  return {
    slug: fromSlug ?? urlSlug ?? fromId,
    branchId: fromId ?? fromSlug ?? urlSlug,
  };
}
