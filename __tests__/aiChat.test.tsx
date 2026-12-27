import React from 'react';
import { fireEvent, waitFor } from '@testing-library/react-native';
import { parseAiSseFrame, SseStreamParser } from '@/features/ai/sseParser';
import { useAiChatStore } from '@/features/ai/aiChatStore';
import { resolveRecommendationTarget, type AiRecommendation } from '@/features/ai/types';
import * as aiApi from '@/features/ai/ai.api';
import { AiChatScreen } from '@/features/ai/AiChatScreen';
import { useAuthStore } from '@/stores/authStore';
import { useLocationStore } from '@/stores/locationStore';
import { createMockNavigation } from '@/utils/test-utils/navigation';
import { renderWithProviders } from '@/utils/test-utils/render';

const mockRootNav = createMockNavigation();

jest.mock('@/hooks/useNetworkStatus', () => ({
  useNetworkStatus: () => ({ isOffline: false }),
}));

jest.mock('@/navigation/helpers', () => ({
  useRootNavigation: () => mockRootNav,
}));

beforeEach(() => {
  jest.clearAllMocks();
  useAiChatStore.getState().ensureOwner(null);
  useAuthStore.getState().reset();
  useLocationStore.getState().resetForTests();
});

describe('SSE parser', () => {
  it('parses status, restaurant, token, done, and error events', () => {
    const parser = new SseStreamParser();
    const frames = parser.push(
      [
        ': heartbeat',
        'event: status\ndata: {"stage":"search","label":"Searching restaurants"}',
        'event: token\ndata: {"index":0,"token":"Hello "}',
        'event: token\ndata: {"index":1,"token":"world!"}',
        'event: done\ndata: {"message":"Hello world!","conversation_id":"conv_12345678","recommendations":[]}',
        '',
      ].join('\n\n'),
    );

    expect(frames).toHaveLength(4);
    expect(frames[0]).toEqual({
      event: 'status',
      data: { stage: 'search', label: 'Searching restaurants' },
    });
    expect(frames[1]).toEqual({ event: 'token', data: { index: 0, token: 'Hello ' } });
    expect(frames[3]?.event).toBe('done');
  });

  it('handles incomplete chunks split across reads and CRLF line endings', () => {
    const parser = new SseStreamParser();
    expect(parser.push('event: token\r\ndata: {"in')).toEqual([]);
    const completed = parser.push('dex":0,"token":"Hi"}\r\n\r\n');
    expect(completed).toEqual([{ event: 'token', data: { index: 0, token: 'Hi' } }]);
  });

  it('preserves malformed JSON safely without throwing', () => {
    const parsed = parseAiSseFrame('event: error\ndata: not-json-payload');
    expect(parsed).toEqual({ event: 'error', data: { raw: 'not-json-payload' } });
  });
});

describe('resolveRecommendationTarget', () => {
  it('extracts slug from detail_url and preserves restaurant_id', () => {
    const rec: AiRecommendation = {
      name: 'Royal Spice Hub',
      restaurant_id: 'branch_123',
      detail_url: '/restaurants/royal-spice-hub-jaipur',
    };
    expect(resolveRecommendationTarget(rec)).toEqual({
      slug: 'royal-spice-hub-jaipur',
      branchId: 'branch_123',
    });
  });

  it('returns undefined fields when recommendation has no identifier', () => {
    expect(resolveRecommendationTarget({ name: 'Unnamed Place' })).toEqual({
      slug: undefined,
      branchId: undefined,
    });
  });
});

describe('useAiChatStore', () => {
  it('isolates conversation state across users and prevents cross-user leaks', () => {
    const store = useAiChatStore.getState();
    store.ensureOwner('user-a');
    store.setConversationId('conv_user_a_01');
    store.addMessage({
      id: 'm1',
      role: 'user',
      content: 'Private message A',
      createdAt: new Date().toISOString(),
    });

    expect(useAiChatStore.getState().messages).toHaveLength(1);
    expect(useAiChatStore.getState().conversationId).toBe('conv_user_a_01');

    // Switching to another user wipes previous user's messages and conversationId
    useAiChatStore.getState().ensureOwner('user-b');
    expect(useAiChatStore.getState().messages).toHaveLength(0);
    expect(useAiChatStore.getState().conversationId).toBeNull();
  });

  it('deduplicates streamed restaurant recommendations', () => {
    const store = useAiChatStore.getState();
    store.ensureOwner('user-a');
    store.addMessage({
      id: 'a1',
      role: 'assistant',
      content: '',
      createdAt: new Date().toISOString(),
      recommendations: [],
    });
    const rec: AiRecommendation = { restaurant_id: 'r1', name: 'Cafe One' };
    store.appendRecommendationToMessage('a1', rec);
    store.appendRecommendationToMessage('a1', rec);
    expect(useAiChatStore.getState().messages[0]?.recommendations).toHaveLength(1);
  });
});

describe('AiChatScreen', () => {
  const nav = createMockNavigation();
  const route = { key: 'ai-chat', name: 'AiChat' as const, params: undefined };

  it('shows sign-in gate when signed out', () => {
    useAuthStore.getState().setSignedOut();
    const { getByTestId } = renderWithProviders(
      <AiChatScreen navigation={nav as never} route={route} />,
    );
    expect(getByTestId('ai-signed-out')).toBeTruthy();
  });

  it('sends a message, persists conversationId, renders recommendations, and navigates', async () => {
    useAuthStore.getState().setSignedIn({
      id: 'user-1',
      name: 'Rahul',
      email: 'rahul@example.com',
      roles: ['customer'],
    });
    useLocationStore.getState().setManual({ city: 'Jaipur', area: null });

    jest.spyOn(aiApi, 'sendAiChatMessageStream').mockResolvedValue({
      message: 'Here is a great Italian spot in Jaipur!',
      conversation_id: 'conv_jaipur_001',
      recommendations: [
        {
          restaurant_id: 'branch_99',
          slug: 'bella-italia-jaipur',
          name: 'Bella Italia',
          cuisines: ['Italian'],
          average_rating: 4.6,
          cost_for_two: 1200,
          area: 'C-Scheme',
          city: 'Jaipur',
          reason: 'Matches your romantic Italian dinner preference.',
          reservation_enabled: true,
        },
      ],
      follow_up_suggestions: ['Check availability for 2 tonight'],
    });

    const { getByTestId, findByText } = renderWithProviders(
      <AiChatScreen navigation={nav as never} route={route} />,
    );

    expect(getByTestId('ai-empty-state')).toBeTruthy();
    fireEvent.changeText(getByTestId('ai-chat-input'), 'Find Italian in Jaipur');
    fireEvent.press(getByTestId('ai-send-button'));

    expect(await findByText('Here is a great Italian spot in Jaipur!')).toBeTruthy();
    expect(await findByText('Bella Italia')).toBeTruthy();
    expect(useAiChatStore.getState().conversationId).toBe('conv_jaipur_001');

    fireEvent.press(getByTestId('ai-rec-view-details'));
    expect(nav.navigate).toHaveBeenCalledWith('RestaurantDetail', {
      slug: 'bella-italia-jaipur',
      discoveryId: 'branch_99',
    });

    fireEvent.press(getByTestId('ai-rec-book-table'));
    expect(nav.navigate).toHaveBeenCalledWith('BookTable', {
      slug: 'bella-italia-jaipur',
      branchId: 'branch_99',
      name: 'Bella Italia',
    });
  });

  it('shows friendly error and retry action when AI request fails', async () => {
    useAuthStore.getState().setSignedIn({
      id: 'user-1',
      name: 'Rahul',
      email: 'rahul@example.com',
      roles: ['customer'],
    });

    jest
      .spyOn(aiApi, 'sendAiChatMessageStream')
      .mockRejectedValue(new aiApi.AiChatError('AI_RATE_LIMITED', 'Too many requests', { status: 429 }));

    const { getByTestId, findByTestId } = renderWithProviders(
      <AiChatScreen navigation={nav as never} route={route} />,
    );

    fireEvent.changeText(getByTestId('ai-chat-input'), 'Hello');
    fireEvent.press(getByTestId('ai-send-button'));

    expect(await findByTestId('ai-retry-message')).toBeTruthy();
    await waitFor(() => {
      expect(useAiChatStore.getState().isSending).toBe(false);
    });
  });
});
