import { API_URL } from '@/config/env';
import { apiClient } from '@/services/http/apiClient';
import { isApiError } from '@/services/http/ApiError';
import { tokenStore } from '@/services/http/tokenStore';
import { SseStreamParser } from './sseParser';
import {
  AI_CHAT_TIMEOUT_MS,
  AI_CONVERSATION_TIMEOUT_MS,
  AI_ERROR_MESSAGES,
  AI_MAX_MESSAGE_LENGTH,
  AI_STREAM_TIMEOUT_MS,
  isValidConversationId,
  type AiChatResponse,
  type AiClientContext,
  type AiConversationPayload,
  type AiErrorEvent,
  type AiRecommendation,
  type AiRestaurantEvent,
  type AiStatusEvent,
  type AiTokenEvent,
} from './types';

export class AiChatError extends Error {
  readonly code: string;
  readonly status?: number;
  readonly aborted: boolean;

  constructor(
    code: string,
    message: string,
    options?: { status?: number; aborted?: boolean },
  ) {
    super(message);
    this.name = 'AiChatError';
    this.code = code;
    this.status = options?.status;
    this.aborted = Boolean(options?.aborted);
    Object.setPrototypeOf(this, AiChatError.prototype);
  }
}

function normalizeCode(raw?: unknown): string {
  if (typeof raw !== 'string' || !raw.trim()) {
    return 'AI_UNAVAILABLE';
  }
  const upper = raw.trim().toUpperCase();
  if (AI_ERROR_MESSAGES[upper]) {
    return upper;
  }
  switch (raw.trim().toLowerCase()) {
    case 'rate_limited':
      return 'AI_RATE_LIMITED';
    case 'conversation_not_found':
      return 'CONVERSATION_NOT_FOUND';
    case 'invalid_request':
    case 'validation_error':
      return 'VALIDATION_ERROR';
    case 'ai_timeout':
      return 'AI_TIMEOUT';
    default:
      return upper;
  }
}

export function getAiErrorMessage(error: unknown): string {
  if (!error) {
    return AI_ERROR_MESSAGES.DEFAULT;
  }
  if (error instanceof AiChatError) {
    if (error.code === 'AI_STREAM_ABORTED') {
      return AI_ERROR_MESSAGES.AI_STREAM_ABORTED;
    }
    return AI_ERROR_MESSAGES[error.code] ?? error.message ?? AI_ERROR_MESSAGES.DEFAULT;
  }
  if (isApiError(error)) {
    const code = normalizeCode(error.code);
    if (error.status === 401) {
      return AI_ERROR_MESSAGES.AUTH_REQUIRED;
    }
    if (error.status === 429) {
      return AI_ERROR_MESSAGES.AI_RATE_LIMITED;
    }
    if (error.status === 404) {
      return AI_ERROR_MESSAGES.CONVERSATION_NOT_FOUND;
    }
    if (error.status === 400 || error.status === 422) {
      return error.message || AI_ERROR_MESSAGES.VALIDATION_ERROR;
    }
    if (error.status === 504) {
      return AI_ERROR_MESSAGES.AI_TIMEOUT;
    }
    if (error.status === 503) {
      return AI_ERROR_MESSAGES[code] ?? AI_ERROR_MESSAGES.AI_UNAVAILABLE;
    }
    if (error.isNetworkError || error.status === 0) {
      return AI_ERROR_MESSAGES.NETWORK_ERROR;
    }
    return AI_ERROR_MESSAGES[code] ?? error.message ?? AI_ERROR_MESSAGES.DEFAULT;
  }
  return AI_ERROR_MESSAGES.DEFAULT;
}

function buildRequestBody(params: {
  message: string;
  conversationId?: string | null;
  clientContext?: AiClientContext;
}): Record<string, unknown> {
  const cleanMessage = String(params.message ?? '').trim().slice(0, AI_MAX_MESSAGE_LENGTH);
  if (!cleanMessage) {
    throw new AiChatError('VALIDATION_ERROR', 'Please enter a message.', { status: 400 });
  }
  const body: Record<string, unknown> = { message: cleanMessage };
  if (isValidConversationId(params.conversationId)) {
    body.conversationId = params.conversationId;
  }
  if (params.clientContext) {
    const ctx: Record<string, string> = {};
    if (typeof params.clientContext.city === 'string' && params.clientContext.city.trim()) {
      ctx.city = params.clientContext.city.trim().slice(0, 80);
    }
    if (typeof params.clientContext.area === 'string' && params.clientContext.area.trim()) {
      ctx.area = params.clientContext.area.trim().slice(0, 120);
    }
    if (ctx.city || ctx.area) {
      body.clientContext = ctx;
    }
  }
  return body;
}

function normalizeChatResponse(raw: unknown): AiChatResponse {
  if (!raw || typeof raw !== 'object') {
    throw new AiChatError('AI_UNAVAILABLE', AI_ERROR_MESSAGES.AI_UNAVAILABLE, { status: 503 });
  }
  const data = raw as Partial<AiChatResponse>;
  if (typeof data.message !== 'string') {
    throw new AiChatError('AI_UNAVAILABLE', AI_ERROR_MESSAGES.AI_UNAVAILABLE, { status: 503 });
  }
  return {
    message: data.message,
    conversation_id: isValidConversationId(data.conversation_id) ? data.conversation_id : null,
    response_type: typeof data.response_type === 'string' ? data.response_type : undefined,
    recommendations: Array.isArray(data.recommendations)
      ? (data.recommendations.filter(r => r && typeof r === 'object') as AiRecommendation[])
      : [],
    menu_items: Array.isArray(data.menu_items)
      ? data.menu_items.filter(m => m && typeof m === 'object')
      : [],
    tables: Array.isArray(data.tables)
      ? data.tables.filter(t => t && typeof t === 'object')
      : [],
    timings: data.timings && typeof data.timings === 'object' ? data.timings : null,
    availability:
      data.availability && typeof data.availability === 'object' ? data.availability : null,
    follow_up_question:
      typeof data.follow_up_question === 'string' ? data.follow_up_question : null,
    follow_up_suggestions: Array.isArray(data.follow_up_suggestions)
      ? data.follow_up_suggestions.filter((s): s is string => typeof s === 'string' && Boolean(s.trim()))
      : [],
    degraded: Boolean(data.degraded),
  };
}

/**
 * POST /api/ai/chat — standard JSON chat turn via the existing Express proxy.
 * Uses the authenticated user's Bearer JWT from `apiClient`. Never sends `user_id`.
 */
export async function sendAiChatMessage(params: {
  message: string;
  conversationId?: string | null;
  clientContext?: AiClientContext;
  signal?: AbortSignal;
}): Promise<AiChatResponse> {
  const body = buildRequestBody(params);
  const response = await apiClient.post<{ success?: boolean; data?: unknown }>('/ai/chat', body, {
    timeout: AI_CHAT_TIMEOUT_MS,
    signal: params.signal,
  });
  return normalizeChatResponse(response?.data?.data);
}

/**
 * GET /api/ai/conversations — list the authenticated user's saved conversations.
 */
export async function listAiConversations(limit = 20): Promise<
  Array<{
    conversation_id: string;
    title: string;
    preview?: string;
    message_count?: number;
    updated_at?: string;
  }>
> {
  const response = await apiClient.get<{
    success?: boolean;
    data?: {
      conversations?: Array<{
        conversation_id: string;
        title: string;
        preview?: string;
        message_count?: number;
        updated_at?: string;
      }>;
    };
  }>('/ai/conversations', {
    params: { limit },
    timeout: AI_CONVERSATION_TIMEOUT_MS,
  });
  return Array.isArray(response?.data?.data?.conversations)
    ? response.data.data.conversations
    : [];
}

/**
 * GET /api/ai/conversations/:id — retrieve an owned conversation from backend.
 */
export async function getAiConversation(conversationId: string): Promise<AiConversationPayload> {
  if (!isValidConversationId(conversationId)) {
    throw new AiChatError('VALIDATION_ERROR', 'Invalid conversation id', { status: 400 });
  }
  const response = await apiClient.get<{ success?: boolean; data?: AiConversationPayload }>(
    `/ai/conversations/${encodeURIComponent(conversationId)}`,
    { timeout: AI_CONVERSATION_TIMEOUT_MS },
  );
  const data = response?.data?.data;
  if (!data || typeof data !== 'object' || !Array.isArray(data.messages)) {
    throw new AiChatError('AI_UNAVAILABLE', AI_ERROR_MESSAGES.AI_UNAVAILABLE, { status: 503 });
  }
  return data;
}

/**
 * DELETE /api/ai/conversations/:id — delete an owned conversation on backend.
 */
export async function deleteAiConversation(
  conversationId: string,
): Promise<{ conversation_id: string; deleted: boolean }> {
  if (!isValidConversationId(conversationId)) {
    throw new AiChatError('VALIDATION_ERROR', 'Invalid conversation id', { status: 400 });
  }
  const response = await apiClient.delete<{
    success?: boolean;
    data?: { conversation_id: string; deleted: boolean };
  }>(`/ai/conversations/${encodeURIComponent(conversationId)}`, {
    timeout: AI_CONVERSATION_TIMEOUT_MS,
  });
  return response?.data?.data ?? { conversation_id: conversationId, deleted: true };
}

export interface StreamAiChatCallbacks {
  onStatus?: (event: AiStatusEvent) => void;
  onRestaurant?: (event: AiRestaurantEvent) => void;
  onToken?: (event: AiTokenEvent) => void;
}

/**
 * POST /api/ai/chat/stream — React Native / Hermes compatible SSE client using
 * XMLHttpRequest progressive `onprogress` reads + `SseStreamParser`.
 *
 * NOTE on backend behavior:
 * - Current Express/FastAPI SSE emits application-level `token` chunks from the
 *   completed response text (NOT provider-side Gemini token streaming).
 * - Aborting `signal` cancels the mobile XHR request and triggers disconnect
 *   handling on Express, which aborts its upstream fetch, though provider-side
 *   Gemini work already in flight may still finish.
 */
export function sendAiChatMessageStream(
  params: {
    message: string;
    conversationId?: string | null;
    clientContext?: AiClientContext;
    signal?: AbortSignal;
    timeoutMs?: number;
  } & StreamAiChatCallbacks,
): Promise<AiChatResponse> {
  const body = buildRequestBody(params);
  const timeoutMs = Math.max(1000, Number(params.timeoutMs) || AI_STREAM_TIMEOUT_MS);

  return new Promise<AiChatResponse>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const parser = new SseStreamParser();
    const seenTokenIndices = new Set<number>();
    let lastProcessedIndex = 0;
    let settled = false;
    let receivedDone = false;
    let finalPayload: AiChatResponse | null = null;
    let timedOut = false;
    let callerAborted = Boolean(params.signal?.aborted);

    const cleanup = () => {
      clearTimeout(timer);
      if (params.signal) {
        params.signal.removeEventListener('abort', onAbort);
      }
    };

    const fail = (error: AiChatError) => {
      if (settled) {
        return;
      }
      settled = true;
      cleanup();
      reject(error);
    };

    const succeed = (payload: AiChatResponse) => {
      if (settled) {
        return;
      }
      settled = true;
      cleanup();
      resolve(payload);
    };

    const onAbort = () => {
      callerAborted = true;
      try {
        xhr.abort();
      } catch {
        // Ignore abort errors on already-closed XHR
      }
      fail(
        new AiChatError('AI_STREAM_ABORTED', AI_ERROR_MESSAGES.AI_STREAM_ABORTED, {
          status: 499,
          aborted: true,
        }),
      );
    };

    if (callerAborted) {
      fail(
        new AiChatError('AI_STREAM_ABORTED', AI_ERROR_MESSAGES.AI_STREAM_ABORTED, {
          status: 499,
          aborted: true,
        }),
      );
      return;
    }

    const timer = setTimeout(() => {
      timedOut = true;
      try {
        xhr.abort();
      } catch {
        // ignore
      }
      fail(new AiChatError('AI_TIMEOUT', AI_ERROR_MESSAGES.AI_TIMEOUT, { status: 504 }));
    }, timeoutMs);

    if (params.signal) {
      params.signal.addEventListener('abort', onAbort, { once: true });
    }

    const processFrames = (frames: ReturnType<SseStreamParser['push']>) => {
      for (const frame of frames) {
        if (!frame.data || typeof frame.data !== 'object') {
          continue;
        }
        if (frame.event === 'status') {
          params.onStatus?.(frame.data as AiStatusEvent);
        } else if (frame.event === 'restaurant') {
          params.onRestaurant?.(frame.data as AiRestaurantEvent);
        } else if (frame.event === 'token') {
          const tokenData = frame.data as AiTokenEvent;
          if (typeof tokenData.index === 'number') {
            if (seenTokenIndices.has(tokenData.index)) {
              continue;
            }
            seenTokenIndices.add(tokenData.index);
          }
          params.onToken?.(tokenData);
        } else if (frame.event === 'done') {
          try {
            finalPayload = normalizeChatResponse(frame.data);
            receivedDone = true;
          } catch (err) {
            fail(
              err instanceof AiChatError
                ? err
                : new AiChatError('AI_UNAVAILABLE', AI_ERROR_MESSAGES.AI_UNAVAILABLE, {
                    status: 503,
                  }),
            );
            return;
          }
        } else if (frame.event === 'error') {
          const errEvent = frame.data as AiErrorEvent;
          const code = normalizeCode(errEvent.code);
          const status =
            code === 'AI_RATE_LIMITED'
              ? 429
              : code === 'CONVERSATION_NOT_FOUND'
                ? 404
                : code === 'VALIDATION_ERROR'
                  ? 400
                  : code === 'AI_TIMEOUT'
                    ? 504
                    : 503;
          fail(
            new AiChatError(
              code,
              typeof errEvent.message === 'string' && errEvent.message.trim()
                ? errEvent.message
                : AI_ERROR_MESSAGES[code] ?? AI_ERROR_MESSAGES.DEFAULT,
              { status },
            ),
          );
          return;
        }
      }
    };

    const consumeProgress = () => {
      if (settled) {
        return;
      }
      const responseText = typeof xhr.responseText === 'string' ? xhr.responseText : '';
      if (responseText.length <= lastProcessedIndex) {
        return;
      }
      const delta = responseText.slice(lastProcessedIndex);
      lastProcessedIndex = responseText.length;
      processFrames(parser.push(delta));
    };

    xhr.open('POST', `${API_URL}/ai/chat/stream`);
    xhr.setRequestHeader('Content-Type', 'application/json');
    xhr.setRequestHeader('Accept', 'text/event-stream');
    const token = tokenStore.getCachedToken();
    if (token) {
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    }

    xhr.onprogress = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        const contentType = String(xhr.getResponseHeader('content-type') || '').toLowerCase();
        if (contentType.includes('text/event-stream')) {
          consumeProgress();
        }
      }
    };

    xhr.onerror = () => {
      if (callerAborted) {
        return;
      }
      fail(new AiChatError('NETWORK_ERROR', AI_ERROR_MESSAGES.NETWORK_ERROR));
    };

    xhr.onabort = () => {
      if (settled) {
        return;
      }
      if (timedOut) {
        fail(new AiChatError('AI_TIMEOUT', AI_ERROR_MESSAGES.AI_TIMEOUT, { status: 504 }));
      } else if (callerAborted) {
        fail(
          new AiChatError('AI_STREAM_ABORTED', AI_ERROR_MESSAGES.AI_STREAM_ABORTED, {
            status: 499,
            aborted: true,
          }),
        );
      } else {
        fail(new AiChatError('AI_UNAVAILABLE', AI_ERROR_MESSAGES.AI_UNAVAILABLE, { status: 503 }));
      }
    };

    xhr.onload = () => {
      if (settled) {
        return;
      }
      if (xhr.status < 200 || xhr.status >= 300) {
        let parsed: { code?: string; message?: string } | null = null;
        try {
          parsed = xhr.responseText ? JSON.parse(xhr.responseText) : null;
        } catch {
          parsed = null;
        }
        if (xhr.status === 401) {
          fail(new AiChatError('AUTH_REQUIRED', AI_ERROR_MESSAGES.AUTH_REQUIRED, { status: 401 }));
          return;
        }
        const fallbackCode =
          xhr.status === 429
            ? 'AI_RATE_LIMITED'
            : xhr.status === 404
              ? 'CONVERSATION_NOT_FOUND'
              : xhr.status === 400 || xhr.status === 422
                ? 'VALIDATION_ERROR'
                : xhr.status === 504
                  ? 'AI_TIMEOUT'
                  : 'AI_UNAVAILABLE';
        const code = normalizeCode(parsed?.code ?? fallbackCode);
        fail(
          new AiChatError(
            code,
            typeof parsed?.message === 'string' && parsed.message.trim()
              ? parsed.message
              : AI_ERROR_MESSAGES[code] ?? AI_ERROR_MESSAGES.DEFAULT,
            { status: xhr.status },
          ),
        );
        return;
      }

      const contentType = String(xhr.getResponseHeader('content-type') || '').toLowerCase();
      if (!contentType.includes('text/event-stream')) {
        // Handle unexpected non-SSE JSON response cleanly
        try {
          const parsed = xhr.responseText ? JSON.parse(xhr.responseText) : null;
          if (parsed?.data) {
            succeed(normalizeChatResponse(parsed.data));
            return;
          }
        } catch {
          // fall through
        }
        fail(new AiChatError('AI_UNAVAILABLE', AI_ERROR_MESSAGES.AI_UNAVAILABLE, { status: 503 }));
        return;
      }

      consumeProgress();
      processFrames(parser.flush());
      if (settled) {
        return;
      }
      if (receivedDone && finalPayload) {
        succeed(finalPayload);
        return;
      }
      fail(
        new AiChatError(
          'AI_UNAVAILABLE',
          'The AI stream ended unexpectedly. Please try again.',
          { status: 503 },
        ),
      );
    };

    xhr.send(JSON.stringify(body));
  });
}
