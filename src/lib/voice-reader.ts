"use client";

/**
 * OWNER: Person C.
 * Natural 3-language Privacy Voice Reader (English, Hindi, Kannada).
 * Plays pre-recorded studio MP3 files from `/audio/privacy-{en|hi|kn}.mp3` first,
 * and gracefully falls back to `window.speechSynthesis` only if the MP3 is unavailable.
 * Enforces single-track playback so audio streams never overlap.
 */

export type VoiceLanguage = "en" | "hi" | "kn";

export const PRIVACY_AUDIO_PATHS: Readonly<Record<VoiceLanguage, string>> = {
  en: "/audio/privacy-en.mp3",
  hi: "/audio/privacy-hi.mp3",
  kn: "/audio/privacy-kn.mp3",
};

export const SPEECH_LOCALES: Readonly<Record<VoiceLanguage, string>> = {
  en: "en-IN",
  hi: "hi-IN",
  kn: "kn-IN",
};

type PlaybackListener = (playingId: string | null) => void;

let activeAudio: HTMLAudioElement | null = null;
let activeId: string | null = null;
const listeners = new Set<PlaybackListener>();

function notifyListeners(): void {
  for (const listener of listeners) {
    listener(activeId);
  }
}

export function getActiveVoiceId(): string | null {
  return activeId;
}

export function subscribeVoicePlayback(listener: PlaybackListener): () => void {
  listeners.add(listener);
  listener(activeId);
  return () => {
    listeners.delete(listener);
  };
}

export function stopVoicePlayback(): void {
  if (activeAudio) {
    activeAudio.onended = null;
    activeAudio.onerror = null;
    try {
      activeAudio.pause();
      activeAudio.currentTime = 0;
      activeAudio.src = "";
    } catch {
      // Ignore cleanup errors on already-disposed audio elements.
    }
    activeAudio = null;
  }

  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore speechSynthesis cancellation errors in restricted browsers.
    }
  }

  if (activeId !== null) {
    activeId = null;
    notifyListeners();
  }
}

function speakWithBrowserFallback(id: string, language: VoiceLanguage, text: string): void {
  if (activeId !== id) return;
  if (typeof window === "undefined" || !("speechSynthesis" in window) || !text.trim()) {
    activeId = null;
    notifyListeners();
    return;
  }

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = SPEECH_LOCALES[language];
    utterance.rate = 0.98;
    utterance.onend = () => {
      if (activeId === id) {
        activeId = null;
        notifyListeners();
      }
    };
    utterance.onerror = () => {
      if (activeId === id) {
        activeId = null;
        notifyListeners();
      }
    };
    window.speechSynthesis.speak(utterance);
  } catch {
    if (activeId === id) {
      activeId = null;
      notifyListeners();
    }
  }
}

export interface ToggleVoiceOptions {
  id: string;
  language: VoiceLanguage;
  fallbackText: string;
}

/**
 * Toggles voice playback cleanly:
 * - If `id` is already playing, stops playback.
 * - Otherwise stops any active track, tries `/audio/privacy-{lang}.mp3` first,
 *   and falls back once to `window.speechSynthesis` if the MP3 cannot play.
 */
export function toggleVoicePlayback({ id, language, fallbackText }: ToggleVoiceOptions): void {
  if (typeof window === "undefined") return;

  if (activeId === id) {
    stopVoicePlayback();
    return;
  }

  stopVoicePlayback();
  activeId = id;
  notifyListeners();

  let fallbackTriggered = false;
  const triggerFallback = () => {
    if (fallbackTriggered || activeId !== id) return;
    fallbackTriggered = true;
    if (activeAudio) {
      activeAudio.onended = null;
      activeAudio.onerror = null;
      activeAudio = null;
    }
    speakWithBrowserFallback(id, language, fallbackText);
  };

  try {
    const audio = new Audio(PRIVACY_AUDIO_PATHS[language]);
    audio.preload = "auto";
    activeAudio = audio;

    audio.onended = () => {
      if (activeId === id) {
        activeAudio = null;
        activeId = null;
        notifyListeners();
      }
    };

    audio.onerror = () => {
      triggerFallback();
    };

    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch(() => {
        triggerFallback();
      });
    }
  } catch {
    triggerFallback();
  }
}

