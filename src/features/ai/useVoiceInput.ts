import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AppState,
  Linking,
  NativeEventEmitter,
  NativeModules,
  PermissionsAndroid,
  Platform,
  type AppStateStatus,
} from 'react-native';

export type VoiceState =
  | 'idle'
  | 'requesting_permission'
  | 'listening'
  | 'transcribing'
  | 'error';

export type VoiceLanguage = 'en-IN' | 'hi-IN' | 'default';

export const VOICE_LANGUAGE_OPTIONS: ReadonlyArray<{
  code: VoiceLanguage;
  label: string;
  bcp47: string;
}> = [
  { code: 'en-IN', label: 'EN', bcp47: 'en-IN' },
  { code: 'hi-IN', label: 'HI', bcp47: 'hi-IN' },
  { code: 'default', label: 'Auto', bcp47: '' },
];

interface SpeechEventPayload {
  type: 'ready' | 'start' | 'partial' | 'result' | 'end' | 'error';
  transcript?: string;
  code?: string;
  message?: string;
}

interface NativeSpeechModule {
  isAvailable(): Promise<boolean>;
  startListening(language: string | null): Promise<boolean>;
  stopListening(): Promise<boolean>;
  cancelListening(): Promise<boolean>;
  destroyRecognizer(): Promise<boolean>;
  addListener(eventName: string): void;
  removeListeners(count: number): void;
}

const SpeechModule: NativeSpeechModule | undefined = NativeModules?.BMTSpeechRecognition;

export interface UseVoiceInputOptions {
  /** Called with interim or final transcript. Never auto-sends. */
  onTranscript: (transcript: string, isFinal: boolean) => void;
}

export function useVoiceInput({ onTranscript }: UseVoiceInputOptions) {
  const [voiceState, setVoiceState] = useState<VoiceState>('idle');
  const [language, setLanguage] = useState<VoiceLanguage>('en-IN');
  const [partialTranscript, setPartialTranscript] = useState('');
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [permissionBlocked, setPermissionBlocked] = useState(false);

  const onTranscriptRef = useRef(onTranscript);
  const activeSessionRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    onTranscriptRef.current = onTranscript;
  }, [onTranscript]);

  const isSupported = Platform.OS === 'android' && Boolean(SpeechModule);

  const clearError = useCallback(() => {
    setVoiceError(null);
    setPermissionBlocked(false);
    setVoiceState(prev => (prev === 'error' ? 'idle' : prev));
  }, []);

  const cancelListening = useCallback(async () => {
    activeSessionRef.current = false;
    setPartialTranscript('');
    if (SpeechModule) {
      try {
        await SpeechModule.cancelListening();
      } catch {
        // ignore native cancel errors
      }
    }
    if (mountedRef.current) {
      setVoiceState('idle');
    }
  }, []);

  const stopListening = useCallback(async () => {
    if (!SpeechModule) {
      activeSessionRef.current = false;
      setVoiceState('idle');
      return;
    }
    try {
      await SpeechModule.stopListening();
    } catch {
      activeSessionRef.current = false;
      if (mountedRef.current) {
        setVoiceState('idle');
      }
    }
  }, []);

  const openSettings = useCallback(() => {
    void Linking.openSettings();
  }, []);

  // Subscribe to native speech events and release resources on unmount / background.
  useEffect(() => {
    mountedRef.current = true;
    if (!SpeechModule || Platform.OS !== 'android') {
      return () => {
        mountedRef.current = false;
      };
    }

    const emitter = new NativeEventEmitter(SpeechModule);
    const sub = emitter.addListener('bmtSpeechEvent', (rawEvent: unknown) => {
      const event = rawEvent as SpeechEventPayload | null;
      if (!mountedRef.current || !event?.type) {
        return;
      }
      switch (event.type) {
        case 'ready':
        case 'start':
          setVoiceError(null);
          setVoiceState('listening');
          break;
        case 'partial': {
          const text = String(event.transcript ?? '').trim();
          if (text) {
            setPartialTranscript(text);
            setVoiceState('transcribing');
            onTranscriptRef.current(text, false);
          }
          break;
        }
        case 'result': {
          activeSessionRef.current = false;
          const text = String(event.transcript ?? '').trim();
          setPartialTranscript('');
          if (text) {
            setVoiceError(null);
            setVoiceState('idle');
            onTranscriptRef.current(text, true);
          } else {
            setVoiceError("Didn't catch anything. Please tap the mic and try again.");
            setVoiceState('error');
          }
          break;
        }
        case 'end':
          break;
        case 'error':
          activeSessionRef.current = false;
          setPartialTranscript('');
          if (event.code === 'client') {
            setVoiceState('idle');
            return;
          }
          setVoiceError(event.message || 'Voice recognition failed. Please try again.');
          setVoiceState('error');
          break;
        default:
          break;
      }
    });

    const handleAppState = (nextState: AppStateStatus) => {
      if (nextState !== 'active' && activeSessionRef.current) {
        void cancelListening();
      }
    };
    const appStateSub = AppState.addEventListener('change', handleAppState);

    return () => {
      mountedRef.current = false;
      activeSessionRef.current = false;
      sub.remove();
      appStateSub.remove();
      void SpeechModule.destroyRecognizer().catch(() => {});
    };
  }, [cancelListening]);

  const startListening = useCallback(async () => {
    // Prevent duplicate concurrent sessions
    if (activeSessionRef.current || voiceState === 'requesting_permission') {
      return;
    }

    setVoiceError(null);
    setPermissionBlocked(false);

    if (!isSupported || !SpeechModule) {
      setVoiceError(
        Platform.OS === 'ios'
          ? 'Voice input on iOS requires the native speech recognizer module.'
          : 'Voice recognition is not available on this device.',
      );
      setVoiceState('error');
      return;
    }

    setVoiceState('requesting_permission');

    try {
      const granted = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO, {
        title: 'Microphone permission',
        message: 'BookMyTable needs microphone access so you can speak your dining requests.',
        buttonPositive: 'Allow',
        buttonNegative: 'Cancel',
      });

      if (!mountedRef.current) {
        return;
      }

      if (granted !== PermissionsAndroid.RESULTS.GRANTED) {
        const permanentlyDenied = granted === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN;
        setPermissionBlocked(permanentlyDenied);
        setVoiceError(
          permanentlyDenied
            ? 'Microphone permission is blocked. Open Settings to enable voice input.'
            : 'Microphone permission was denied.',
        );
        setVoiceState('error');
        return;
      }

      const available = await SpeechModule.isAvailable();
      if (!available) {
        setVoiceError('No speech recognition service is available on this device.');
        setVoiceState('error');
        return;
      }

      const selectedOption = VOICE_LANGUAGE_OPTIONS.find(opt => opt.code === language);
      const bcp47 = selectedOption?.bcp47 || null;

      activeSessionRef.current = true;
      setPartialTranscript('');
      setVoiceState('listening');
      await SpeechModule.startListening(bcp47);
    } catch (err: unknown) {
      activeSessionRef.current = false;
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'Could not start voice recognition. Please try again.';
      setVoiceError(message);
      setVoiceState('error');
    }
  }, [isSupported, language, voiceState]);

  const toggleListening = useCallback(() => {
    if (voiceState === 'listening' || voiceState === 'transcribing') {
      void stopListening();
    } else {
      void startListening();
    }
  }, [voiceState, stopListening, startListening]);

  return {
    isSupported,
    voiceState,
    isListening: voiceState === 'listening' || voiceState === 'transcribing',
    language,
    setLanguage,
    partialTranscript,
    voiceError,
    permissionBlocked,
    startListening,
    stopListening,
    cancelListening,
    toggleListening,
    clearError,
    openSettings,
  };
}
