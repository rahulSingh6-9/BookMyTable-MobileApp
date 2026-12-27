import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RotateCcw, Send, Sparkles, Square, WifiOff } from 'lucide-react-native';
import { useNetworkStatus } from '@/hooks/useNetworkStatus';
import { useAuthStore } from '@/stores/authStore';
import { useAuthFlowStore } from '@/stores/authFlowStore';
import { useLocationStore } from '@/stores/locationStore';
import { useRootNavigation } from '@/navigation/helpers';
import type { RestaurantStackParamList } from '@/navigation/types';
import { radius, spacing, useTheme } from '@/theme';
import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { FormErrorBanner } from '@/components/ui/FormErrorBanner';
import {
  AiChatError,
  getAiErrorMessage,
  sendAiChatMessage,
  sendAiChatMessageStream,
} from './ai.api';
import { useAiChatStore } from './aiChatStore';
import { ChatMessageBubble } from './components/ChatMessageBubble';
import {
  AI_ERROR_MESSAGES,
  AI_MAX_MESSAGE_LENGTH,
  AI_SUGGESTED_PROMPTS,
  type ChatMessageItem,
} from './types';

type Props = NativeStackScreenProps<RestaurantStackParamList, 'AiChat'>;

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function AiChatScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const rootNavigation = useRootNavigation();
  const { isOffline } = useNetworkStatus();
  const isConnected = !isOffline;

  const authStatus = useAuthStore(state => state.status);
  const userId = useAuthStore(state => state.user?.id ?? null);
  const setOrigin = useAuthFlowStore(state => state.setOrigin);

  const city = useLocationStore(state => state.city);
  const area = useLocationStore(state => state.area);

  const conversationId = useAiChatStore(state => state.conversationId);
  const messages = useAiChatStore(state => state.messages);
  const isSending = useAiChatStore(state => state.isSending);
  const statusLabel = useAiChatStore(state => state.statusLabel);
  const error = useAiChatStore(state => state.error);
  const ensureOwner = useAiChatStore(state => state.ensureOwner);
  const setConversationId = useAiChatStore(state => state.setConversationId);
  const addMessage = useAiChatStore(state => state.addMessage);
  const updateMessage = useAiChatStore(state => state.updateMessage);
  const appendTokenToMessage = useAiChatStore(state => state.appendTokenToMessage);
  const appendRecommendationToMessage = useAiChatStore(
    state => state.appendRecommendationToMessage,
  );
  const setSending = useAiChatStore(state => state.setSending);
  const setStatusLabel = useAiChatStore(state => state.setStatusLabel);
  const setError = useAiChatStore(state => state.setError);
  const resetChat = useAiChatStore(state => state.resetChat);

  const [inputText, setInputText] = useState('');
  const listRef = useRef<FlatList<ChatMessageItem>>(null);
  const abortRef = useRef<AbortController | null>(null);
  const sendingGuardRef = useRef(false);
  const mountedRef = useRef(true);

  const signedIn = authStatus === 'signedIn' && Boolean(userId);

  // Scope conversation state strictly to the authenticated user.
  useEffect(() => {
    ensureOwner(signedIn ? userId : null);
  }, [signedIn, userId, ensureOwner]);

  // Cancel any in-flight request on unmount.
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      abortRef.current?.abort();
      abortRef.current = null;
      sendingGuardRef.current = false;
    };
  }, []);

  const scrollToEnd = useCallback(() => {
    requestAnimationFrame(() => {
      listRef.current?.scrollToEnd({ animated: true });
    });
  }, []);

  useEffect(() => {
    if (messages.length > 0) {
      scrollToEnd();
    }
  }, [messages.length, scrollToEnd]);

  const handleStop = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
  }, []);

  const handleNewChat = useCallback(() => {
    handleStop();
    resetChat();
    setInputText('');
  }, [handleStop, resetChat]);

  const sendPrompt = useCallback(
    async (rawText: string, existingUserMsgId?: string) => {
      const cleanText = rawText.trim();
      if (!cleanText || sendingGuardRef.current) {
        return;
      }
      if (!signedIn) {
        setOrigin('browse');
        rootNavigation.navigate('Login', { origin: 'browse' });
        return;
      }
      if (!isConnected) {
        setError(AI_ERROR_MESSAGES.NETWORK_ERROR);
        return;
      }

      sendingGuardRef.current = true;
      setSending(true);
      setError(null);
      setStatusLabel('Connecting to BookMyTable AI…');

      const userMsgId = existingUserMsgId ?? makeId('user');
      if (existingUserMsgId) {
        updateMessage(existingUserMsgId, { failed: false, errorMessage: undefined });
      } else {
        setInputText('');
        addMessage({
          id: userMsgId,
          role: 'user',
          content: cleanText,
          createdAt: new Date().toISOString(),
        });
      }

      const assistantMsgId = makeId('assistant');
      addMessage({
        id: assistantMsgId,
        role: 'assistant',
        content: '',
        createdAt: new Date().toISOString(),
        recommendations: [],
        streaming: true,
      });

      const controller = new AbortController();
      abortRef.current = controller;

      const clientContext =
        city || area
          ? {
              ...(city ? { city } : {}),
              ...(area ? { area } : {}),
            }
          : undefined;

      try {
        let receivedAnyToken = false;
        let result;
        try {
          result = await sendAiChatMessageStream({
            message: cleanText,
            conversationId,
            clientContext,
            signal: controller.signal,
            onStatus: statusEvent => {
              if (mountedRef.current && statusEvent?.label) {
                setStatusLabel(statusEvent.label);
              }
            },
            onRestaurant: restaurantEvent => {
              if (mountedRef.current && restaurantEvent?.recommendation) {
                appendRecommendationToMessage(assistantMsgId, restaurantEvent.recommendation);
              }
            },
            onToken: tokenEvent => {
              if (mountedRef.current && typeof tokenEvent?.token === 'string') {
                receivedAnyToken = true;
                appendTokenToMessage(assistantMsgId, tokenEvent.token);
              }
            },
          });
        } catch (streamError) {
          // Do not fall back if the user cancelled or auth/validation/rate-limit failed.
          if (
            streamError instanceof AiChatError &&
            (streamError.aborted ||
              streamError.status === 401 ||
              streamError.status === 400 ||
              streamError.status === 429 ||
              streamError.code === 'CONVERSATION_NOT_FOUND')
          ) {
            throw streamError;
          }
          if (receivedAnyToken || controller.signal.aborted) {
            throw streamError;
          }
          // Fall back gracefully to non-streaming POST /api/ai/chat
          if (mountedRef.current) {
            setStatusLabel('Thinking…');
          }
          result = await sendAiChatMessage({
            message: cleanText,
            conversationId,
            clientContext,
            signal: controller.signal,
          });
        }

        if (!mountedRef.current) {
          return;
        }
        if (result.conversation_id) {
          setConversationId(result.conversation_id);
        }
        updateMessage(assistantMsgId, {
          content: result.message,
          recommendations: result.recommendations,
          followUpQuestion: result.follow_up_question ?? null,
          followUpSuggestions: result.follow_up_suggestions,
          degraded: Boolean(result.degraded),
          streaming: false,
        });
      } catch (err) {
        if (!mountedRef.current) {
          return;
        }
        const messageText = getAiErrorMessage(err);
        const aborted = err instanceof AiChatError && err.aborted;
        // Remove empty placeholder assistant bubble on failure/abort
        useAiChatStore.setState(state => ({
          messages: state.messages.filter(m =>
            m.id === assistantMsgId ? Boolean(m.content.trim()) : true,
          ),
        }));
        if (!aborted) {
          updateMessage(userMsgId, { failed: true, errorMessage: 'Failed to send' });
        }
        setError(messageText);
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
        }
        sendingGuardRef.current = false;
        if (mountedRef.current) {
          setSending(false);
          setStatusLabel(null);
        }
      }
    },
    [
      signedIn,
      isConnected,
      conversationId,
      city,
      area,
      rootNavigation,
      setOrigin,
      setSending,
      setError,
      setStatusLabel,
      addMessage,
      updateMessage,
      appendTokenToMessage,
      appendRecommendationToMessage,
      setConversationId,
    ],
  );

  const handleViewRestaurant = useCallback(
    (params: { slug: string; branchId?: string; name: string }) => {
      navigation.navigate('RestaurantDetail', {
        slug: params.slug,
        discoveryId: params.branchId,
      });
    },
    [navigation],
  );

  const handleBookRestaurant = useCallback(
    (params: { slug: string; branchId: string; name: string }) => {
      navigation.navigate('BookTable', {
        slug: params.slug,
        branchId: params.branchId,
        name: params.name,
      });
    },
    [navigation],
  );

  const header = (
    <ScreenHeader
      title="AI Dining Assistant"
      subtitle={city ? `Helping around ${city}` : 'Discover & book restaurants'}
      onBack={() => navigation.goBack()}
      right={
        messages.length > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Start a new chat"
            onPress={handleNewChat}
            hitSlop={8}
            style={styles.newChatBtn}
            testID="ai-new-chat">
            <RotateCcw size={18} color={colors.foreground} strokeWidth={2} />
          </Pressable>
        ) : undefined
      }
    />
  );

  if (!signedIn) {
    return (
      <Screen testID="ai-chat-screen">
        {header}
        <View style={styles.centerState} testID="ai-signed-out">
          <View style={[styles.iconWrap, { backgroundColor: colors.primaryTint }]}>
            <Sparkles size={32} color={colors.primary} strokeWidth={2} />
          </View>
          <AppText variant="h3" align="center">
            Sign in to chat with our AI assistant
          </AppText>
          <AppText variant="body" color={colors.mutedForeground} align="center">
            Get personalized restaurant recommendations and check availability using your
            BookMyTable account.
          </AppText>
          <View style={styles.authActions}>
            <Button
              title="Sign in"
              size="lg"
              onPress={() => {
                setOrigin('browse');
                rootNavigation.navigate('Login', { origin: 'browse' });
              }}
              testID="ai-signin"
            />
          </View>
        </View>
      </Screen>
    );
  }

  const visibleMessages = messages.filter(
    m => !(m.role === 'assistant' && m.streaming && !m.content && (m.recommendations?.length ?? 0) === 0),
  );

  return (
    <Screen testID="ai-chat-screen" edges={['top']}>
      {header}
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 12}>
        {!isConnected ? (
          <View style={[styles.offlineBanner, { backgroundColor: colors.warningBg }]}>
            <WifiOff size={14} color={colors.warningText} strokeWidth={2.2} />
            <AppText variant="caption" color={colors.warningText}>
              You appear to be offline. Reconnect to send messages.
            </AppText>
          </View>
        ) : null}

        <FlatList
          ref={listRef}
          data={visibleMessages}
          keyExtractor={item => item.id}
          contentContainerStyle={
            visibleMessages.length === 0 ? styles.emptyContainer : styles.messagesContent
          }
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          renderItem={({ item, index }) => (
            <ChatMessageBubble
              message={item}
              isLatest={index === visibleMessages.length - 1}
              disabled={isSending}
              onRetry={failedMsg => {
                void sendPrompt(failedMsg.content, failedMsg.id);
              }}
              onSuggestion={suggestion => {
                void sendPrompt(suggestion);
              }}
              onViewRestaurant={handleViewRestaurant}
              onBookRestaurant={handleBookRestaurant}
            />
          )}
          ListEmptyComponent={
            <View style={styles.emptyState} testID="ai-empty-state">
              <View style={[styles.iconWrap, { backgroundColor: colors.primaryTint }]}>
                <Sparkles size={30} color={colors.primary} strokeWidth={2} />
              </View>
              <AppText variant="h3" align="center">
                What are you craving today?
              </AppText>
              <AppText variant="body" color={colors.mutedForeground} align="center">
                Ask for cuisines, budgets, romantic dinners, or nearby spots. Bookings always go
                through BookMyTable&apos;s verified checkout.
              </AppText>
              <View style={styles.promptsWrap}>
                {AI_SUGGESTED_PROMPTS.map(prompt => (
                  <Pressable
                    key={prompt}
                    accessibilityRole="button"
                    disabled={isSending}
                    onPress={() => {
                      void sendPrompt(prompt);
                    }}
                    style={({ pressed }) => [
                      styles.promptChip,
                      {
                        backgroundColor: colors.card,
                        borderColor: colors.border,
                        opacity: pressed ? 0.8 : 1,
                      },
                    ]}>
                    <AppText variant="label" color={colors.foreground}>
                      {prompt}
                    </AppText>
                  </Pressable>
                ))}
              </View>
            </View>
          }
          ListFooterComponent={
            isSending ? (
              <View style={styles.typingRow} testID="ai-typing-indicator">
                <ActivityIndicator size="small" color={colors.primary} />
                <AppText variant="caption" color={colors.mutedForeground}>
                  {statusLabel || 'Thinking…'}
                </AppText>
              </View>
            ) : undefined
          }
        />

        {error ? (
          <View style={styles.errorWrap}>
            <FormErrorBanner message={error} />
          </View>
        ) : null}

        <View
          style={[
            styles.inputBar,
            {
              backgroundColor: colors.card,
              borderTopColor: colors.border,
              paddingBottom: Math.max(insets.bottom, spacing[3]),
            },
          ]}>
          <TextInput
            testID="ai-chat-input"
            value={inputText}
            onChangeText={setInputText}
            placeholder="Ask about restaurants, cuisines, budgets…"
            placeholderTextColor={colors.mutedForeground}
            selectionColor={colors.primary}
            multiline
            maxLength={AI_MAX_MESSAGE_LENGTH}
            editable={!isSending}
            style={[
              styles.input,
              {
                backgroundColor: colors.muted,
                color: colors.foreground,
                borderColor: colors.border,
              },
            ]}
            accessibilityLabel="Message BookMyTable AI assistant"
          />
          {isSending ? (
            <Pressable
              testID="ai-stop-button"
              accessibilityRole="button"
              accessibilityLabel="Stop waiting for response"
              onPress={handleStop}
              style={[styles.sendBtn, { backgroundColor: colors.destructive }]}>
              <Square size={16} color={colors.white} fill={colors.white} strokeWidth={0} />
            </Pressable>
          ) : (
            <Pressable
              testID="ai-send-button"
              accessibilityRole="button"
              accessibilityLabel="Send message"
              disabled={!inputText.trim() || !isConnected}
              onPress={() => {
                void sendPrompt(inputText);
              }}
              style={[
                styles.sendBtn,
                {
                  backgroundColor:
                    inputText.trim() && isConnected ? colors.primary : colors.muted,
                },
              ]}>
              <Send
                size={18}
                color={inputText.trim() && isConnected ? colors.primaryForeground : colors.mutedForeground}
                strokeWidth={2.2}
              />
            </Pressable>
          )}
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  newChatBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  offlineBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing[2],
    paddingVertical: spacing[1] + 2,
    paddingHorizontal: spacing[3],
  },
  messagesContent: {
    padding: spacing[4],
    gap: spacing[4],
    paddingBottom: spacing[6],
  },
  emptyContainer: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: spacing[5],
  },
  emptyState: {
    alignItems: 'center',
    gap: spacing[3],
  },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing[7],
    gap: spacing[3],
  },
  authActions: {
    alignSelf: 'stretch',
    marginTop: spacing[2],
  },
  iconWrap: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing[1],
  },
  promptsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: spacing[2],
    marginTop: spacing[2],
  },
  promptChip: {
    borderRadius: radius.full,
    borderWidth: StyleSheet.hairlineWidth * 2,
    paddingHorizontal: spacing[3] + 2,
    paddingVertical: spacing[2],
  },
  typingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    paddingVertical: spacing[2],
    paddingLeft: 36,
  },
  errorWrap: {
    paddingHorizontal: spacing[4],
    paddingBottom: spacing[2],
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing[2],
    paddingHorizontal: spacing[4],
    paddingTop: spacing[2] + 2,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 112,
    borderRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[2] + 2,
    fontSize: 15,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
