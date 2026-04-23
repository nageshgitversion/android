import { useState, useEffect, useCallback } from 'react';
import { Capacitor } from '@capacitor/core';

interface UseVoiceRecognitionReturn {
  isListening: boolean;
  transcript: string;
  startListening: () => void;
  stopListening: () => void;
  resetTranscript: () => void;
  browserSupportsSpeechRecognition: boolean;
}

export const useVoiceRecognition = (): UseVoiceRecognitionReturn => {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [recognition, setRecognition] = useState<any>(null);
  const [nativeSpeech, setNativeSpeech] = useState<any>(null);
  const isNative = Capacitor.isNativePlatform();

  // Web Speech API setup (for browser)
  useEffect(() => {
    if (isNative) return; // Skip on native — we use the Capacitor plugin
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      const instance = new SpeechRecognition();
      instance.continuous = false;
      instance.interimResults = true;
      instance.lang = 'en-IN';

      instance.onresult = (event: any) => {
        const text = Array.from(event.results)
          .map((result: any) => result[0].transcript)
          .join('');
        setTranscript(text);
      };

      instance.onend = () => setIsListening(false);
      instance.onerror = (event: any) => {
        console.error('Speech recognition error:', event.error);
        setIsListening(false);
      };

      setRecognition(instance);
    }
  }, [isNative]);

  // Native Capacitor Speech Recognition setup (for Android)
  useEffect(() => {
    if (!isNative) return;
    // Dynamically import to avoid breaking web builds
    import('@capacitor-community/speech-recognition').then(({ SpeechRecognition }) => {
      setNativeSpeech(SpeechRecognition);
    }).catch(err => {
      console.warn('Native speech recognition not available:', err);
    });
  }, [isNative]);

  const startListening = useCallback(async () => {
    setTranscript('');

    if (isNative && nativeSpeech) {
      try {
        const { available } = await nativeSpeech.available();
        if (!available) {
          alert('Speech recognition is not available on this device.');
          return;
        }
        await nativeSpeech.requestPermissions();
        setIsListening(true);
        await nativeSpeech.start({
          language: 'en-IN',
          maxResults: 1,
          prompt: 'Speak your transaction (e.g. "Paid 500 for groceries")',
          partialResults: true,
          popup: false,
        });
        const { matches } = await nativeSpeech.stop();
        if (matches && matches.length > 0) {
          setTranscript(matches[0]);
        }
      } catch (err) {
        console.error('Native speech error:', err);
      } finally {
        setIsListening(false);
      }
    } else if (recognition) {
      recognition.start();
      setIsListening(true);
    }
  }, [isNative, nativeSpeech, recognition]);

  const stopListening = useCallback(async () => {
    if (isNative && nativeSpeech) {
      await nativeSpeech.stop().catch(() => {});
    } else if (recognition) {
      recognition.stop();
    }
    setIsListening(false);
  }, [isNative, nativeSpeech, recognition]);

  const resetTranscript = useCallback(() => {
    setTranscript('');
  }, []);

  const isSupported = isNative ? !!nativeSpeech : !!recognition;

  return {
    isListening,
    transcript,
    startListening,
    stopListening,
    resetTranscript,
    browserSupportsSpeechRecognition: isSupported,
  };
};
