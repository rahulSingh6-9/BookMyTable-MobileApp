import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  History,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Settings,
  Sparkles,
  Square,
  Trash2,
  WifiOff,
  X,
} from 'lucide-react-native';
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
  deleteAiConversation,
  getAiConversation,
  getAiErrorMessage,
  listAiConversations,
  sendAiChatMessage,
  sendAiChatMessageStream,
} from './ai.api';
import { useAiChatStore } from './aiChatStore';
import { useVoiceInput, VOICE_LANGUAGE_OPTIONS } from './useVoiceInput';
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
  const [historyVisible, setHistoryVisible] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyItems, setHistoryItems] = useState<
    Array<{
      conversation_id: string;
      title: string;
      preview?: string;
      message_count?: number;
      updated_at?: string;
    }>
  >([]);
  const [historyError, setHistoryError] = useState<string | null>(null);

  const listRef = useRef<FlatList<ChatMessageItem>>(null);
  const abortRef = useRef<AbortController | null>(null);
  const sendingGuardRef = useRef(false);
  const mountedRef = useRef(true);
  const voiceBaseTextRef = useRef('');
  const pulseAnim = useRef(new Animated.Value(1)).current;

  const voice = useVoiceInput({
    onTranscript: (transcript, isFinal) => {
      const base = voiceBaseTextRef.current.trim();
      const combined = base ? `${base} ${transcript}` : transcript;
      setInputText(combined.slice(0, AI_MAX_MESSAGE_LENGTH));
      if (isFinal) {
        voiceBaseTextRef.current = '';
      }
    },
  });

  // Subtle pulsing scale animation while listening / transcribing
  useEffect(() => {
    if (!voice.isListening) {
      pulseAnim.setValue(1);
      return undefined;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.18,
          duration: 600,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 600,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [voice.isListening, pulseAnim]);

  const handleToggleVoice = useCallback(() => {
    if (voice.isListening) {
      void voice.stopListening();
    } else {
      voiceBaseTextRef.current = inputText;
      void voice.startListening();
    }
  }, [voice, inputText]);

  const openHistory = useCallback(async () => {
    setHistoryVisible(true);
    setHistoryError(null);
    setHistoryLoading(true);
    try {
      const items = await listAiConversations(25);
      if (mountedRef.current) {
        setHistoryItems(items);
      }
    } catch (err) {
      if (mountedRef.current) {
        setHistoryError(getAiErrorMessage(err));
      }
    } finally {
      if (mountedRef.current) {
        setHistoryLoading(false);
      }
    }
  }, []);

  const loadConversation = useCallback(
    async (convId: string) => {
      handleStop();
      void voice.cancelListening();
      setHistoryLoading(true);
      setHistoryError(null);
      try {
        const detail = await getAiConversation(convId);
        resetChat();
        setConversationId(convId);
        detail.messages.forEach(msg => {
          addMessage({
            id: msg.id || makeId(msg.role),
            role: msg.role,
            content: String(msg.content ?? msg.message ?? ''),
            createdAt: msg.at || msg.created_at || new Date().toISOString(),
            recommendations: msg.recommendations,
            menuItems: msg.menu_items,
            tables: msg.tables,
            timings: msg.timings,
            availability: msg.availability,
            responseType: msg.response_type,
            followUpQuestion: msg.follow_up_question,
            followUpSuggestions: msg.follow_up_suggestions,
          });
        });
        setHistoryVisible(false);
      } catch (err) {
        setHistoryError(getAiErrorMessage(err));
      } finally {
        setHistoryLoading(false);
      }
    },
    [addMessage, resetChat, setConversationId, voice],
  );

  const removeConversation = useCallback(
    async (convId: string) => {
      try {
        await deleteAiConversation(convId);
        setHistoryItems(prev => prev.filter(item => item.conversation_id !== convId));
        if (conversationId === convId) {
          resetChat();
        }
      } catch (err) {
        setHistoryError(getAiErrorMessage(err));
      }
    },
    [conversationId, resetChat],
  );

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
          responseType: result.response_type,
          recommendations: result.recommendations,
          menuItems: result.menu_items ?? [],
          tables: result.tables ?? [],
          timings: result.timings ?? null,
          availability: result.availability ?? null,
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
      title="BookMyTable AI"
      subtitle={city ? `Helping around ${city}` : 'Discover & book restaurants'}
      onBack={() => {
        void voice.cancelListening();
        navigation.goBack();
      }}
      right={
        <View style={styles.headerActions}>
          {signedIn ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Conversation history"
              onPress={() => {
                void openHistory();
              }}
              hitSlop={8}
              style={styles.newChatBtn}
              testID="ai-history-button">
              <History size={18} color={colors.foreground} strokeWidth={2} />
            </Pressable>
          ) : null}
          {messages.length > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Start a new chat"
              onPress={() => {
                void voice.cancelListening();
                handleNewChat();
              }}
              hitSlop={8}
              style={styles.newChatBtn}
              testID="ai-new-chat">
              <RotateCcw size={18} color={colors.foreground} strokeWidth={2} />
            </Pressable>
          ) : null}
        </View>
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

        {/* Voice error banner with Retry / Open Settings */}
        {voice.voiceError ? (
          <View
            style={[
              styles.voiceErrorBanner,
              { backgroundColor: colors.destructiveBg, borderColor: colors.destructive },
            ]}
            testID="ai-voice-error">
            <MicOff size={14} color={colors.destructiveText} strokeWidth={2.2} />
            <AppText variant="caption" color={colors.destructiveText} style={styles.flex}>
              {voice.voiceError}
            </AppText>
            {voice.permissionBlocked ? (
              <Pressable
                accessibilityRole="button"
                onPress={voice.openSettings}
                style={[styles.voiceActionChip, { backgroundColor: colors.card }]}>
                <Settings size={12} color={colors.primary} />
                <AppText variant="caption" color={colors.primary}>
                  Settings
                </AppText>
              </Pressable>
            ) : (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  voiceBaseTextRef.current = inputText;
                  void voice.startListening();
                }}
                style={[styles.voiceActionChip, { backgroundColor: colors.card }]}>
                <AppText variant="caption" color={colors.primary}>
                  Retry
                </AppText>
              </Pressable>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Dismiss voice error"
              onPress={voice.clearError}
              hitSlop={8}>
              <X size={14} color={colors.destructiveText} />
            </Pressable>
          </View>
        ) : null}

        {/* Active voice listening / transcribing bar */}
        {voice.isListening || voice.voiceState === 'requesting_permission' ? (
          <View
            style={[
              styles.voiceStatusBar,
              { backgroundColor: colors.primaryTint, borderTopColor: colors.border },
            ]}
            testID="ai-voice-listening-bar">
            <Animated.View
              style={[
                styles.voicePulseDot,
                { backgroundColor: colors.primary, transform: [{ scale: pulseAnim }] },
              ]}
            />
            <AppText variant="caption" color={colors.primary} style={styles.flex} numberOfLines={1}>
              {voice.voiceState === 'requesting_permission'
                ? 'Requesting microphone permission…'
                : voice.partialTranscript
                  ? voice.partialTranscript
                  : 'Listening… speak now'}
            </AppText>
            <View style={styles.langRow}>
              {VOICE_LANGUAGE_OPTIONS.map(opt => {
                const active = voice.language === opt.code;
                return (
                  <Pressable
                    key={opt.code}
                    accessibilityRole="button"
                    onPress={() => voice.setLanguage(opt.code)}
                    style={[
                      styles.langChip,
                      {
                        backgroundColor: active ? colors.primary : colors.card,
                        borderColor: active ? colors.primary : colors.border,
                      },
                    ]}>
                    <AppText
                      variant="caption"
                      color={active ? colors.primaryForeground : colors.foreground}
                      style={styles.langChipText}>
                      {opt.label}
                    </AppText>
                  </Pressable>
                );
              })}
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cancel voice input"
              onPress={() => {
                void voice.cancelListening();
                setInputText(voiceBaseTextRef.current);
                voiceBaseTextRef.current = '';
              }}
              hitSlop={8}
              testID="ai-voice-cancel">
              <X size={16} color={colors.foreground} />
            </Pressable>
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
          <Pressable
            testID="ai-mic-button"
            accessibilityRole="button"
            accessibilityLabel={voice.isListening ? 'Stop voice input' : 'Start voice input'}
            disabled={isSending}
            onPress={handleToggleVoice}
            style={[
              styles.micBtn,
              {
                backgroundColor: voice.isListening ? colors.primary : colors.muted,
                borderColor: voice.isListening ? colors.primary : colors.border,
              },
            ]}>
            {voice.isListening ? (
              <Square size={15} color={colors.primaryForeground} fill={colors.primaryForeground} strokeWidth={0} />
            ) : (
              <Mic size={18} color={colors.foreground} strokeWidth={2.1} />
            )}
          </Pressable>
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
                if (voice.isListening) {
                  void voice.stopListening();
                }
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

      {/* Conversation History Modal */}
      <Modal
        visible={historyVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setHistoryVisible(false)}>
        <View style={[styles.modalBackdrop, { backgroundColor: colors.overlay }]}>
          <View
            style={[
              styles.historySheet,
              {
                backgroundColor: colors.background,
                paddingBottom: Math.max(insets.bottom, spacing[4]),
              },
            ]}>
            <View style={[styles.historyHeader, { borderBottomColor: colors.border }]}>
              <AppText variant="h3">Conversation History</AppText>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close history"
                onPress={() => setHistoryVisible(false)}
                hitSlop={8}>
                <X size={20} color={colors.foreground} />
              </Pressable>
            </View>
            {historyError ? (
              <View style={styles.historyErrorWrap}>
                <FormErrorBanner message={historyError} />
              </View>
            ) : null}
            {historyLoading ? (
              <View style={styles.historyCenter}>
                <ActivityIndicator color={colors.primary} />
              </View>
            ) : historyItems.length === 0 ? (
              <View style={styles.historyCenter}>
                <AppText variant="body" color={colors.mutedForeground} align="center">
                  No saved conversations yet.
                </AppText>
              </View>
            ) : (
              <FlatList
                data={historyItems}
                keyExtractor={item => item.conversation_id}
                contentContainerStyle={styles.historyList}
                renderItem={({ item }) => (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      void loadConversation(item.conversation_id);
                    }}
                    style={[
                      styles.historyItem,
                      {
                        backgroundColor:
                          item.conversation_id === conversationId
                            ? colors.primaryTint
                            : colors.card,
                        borderColor: colors.border,
                      },
                    ]}>
                    <View style={styles.flex}>
                      <AppText variant="label" numberOfLines={1}>
                        {item.title || 'Conversation'}
                      </AppText>
                      {item.preview ? (
                        <AppText
                          variant="caption"
                          color={colors.mutedForeground}
                          numberOfLines={1}>
                          {item.preview}
                        </AppText>
                      ) : null}
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Delete ${item.title || 'conversation'}`}
                      onPress={() => {
                        void removeConversation(item.conversation_id);
                      }}
                      hitSlop={8}>
                      <Trash2 size={16} color={colors.mutedForeground} />
                    </Pressable>
                  </Pressable>
                )}
              />
            )}
          </View>
        </View>
      </Modal>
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
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[1],
  },
  micBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  voiceStatusBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[2],
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  voicePulseDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  voiceErrorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    marginHorizontal: spacing[4],
    marginBottom: spacing[2],
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[2],
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  voiceActionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing[2],
    paddingVertical: 4,
    borderRadius: radius.full,
  },
  langRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  langChip: {
    borderRadius: radius.full,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  langChipText: {
    fontSize: 10,
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  historySheet: {
    maxHeight: '72%',
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    overflow: 'hidden',
  },
  historyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[3] + 2,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  historyErrorWrap: {
    paddingHorizontal: spacing[4],
    paddingTop: spacing[2],
  },
  historyCenter: {
    paddingVertical: spacing[10],
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyList: {
    padding: spacing[4],
    gap: spacing[2],
  },
  historyItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    paddingHorizontal: spacing[3] + 2,
    paddingVertical: spacing[3],
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
  },
});
