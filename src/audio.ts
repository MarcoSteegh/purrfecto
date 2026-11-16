/** Audio: spreekt een Spaanse vorm uit via Web Speech API of espeak-ng (WASM). */

import { createEspeak } from '@spelling-creator/spellophone/browser';

// ── Web Speech API (primary, als Spaanse stem beschikbaar) ──

let voiceCache: SpeechSynthesisVoice | null = null;

function pickVoice(): SpeechSynthesisVoice | null {
  if (voiceCache) return voiceCache;
  const voices = speechSynthesis.getVoices();
  voiceCache =
    voices.find((v) => v.lang === 'es-ES') ?? voices.find((v) => v.lang.startsWith('es')) ?? null;
  return voiceCache;
}

if (typeof speechSynthesis !== 'undefined') {
  speechSynthesis.addEventListener('voiceschanged', () => {
    voiceCache = null;
    pickVoice();
  });
}

function hasWebSpeechEsVoice(): boolean {
  return pickVoice() !== null;
}

function speakViaWebSpeech(text: string): void {
  if (!('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  const v = pickVoice();
  if (v) u.voice = v;
  u.lang = 'es-ES';
  u.rate = 0.9;
  speechSynthesis.speak(u);
}

// ── espeak-ng (fallback, altijd beschikbaar) ──

let espeakInstance: Awaited<ReturnType<typeof createEspeak>> | null = null;
let espeakLoading = false;
let espeakLoadPromise: Promise<void> | null = null;

async function loadEspeak(): Promise<void> {
  if (espeakInstance) return;
  if (espeakLoadPromise) return espeakLoadPromise;
  espeakLoading = true;
  espeakLoadPromise = (async () => {
    try {
      const espeak = await createEspeak({ cdn: 'jsdelivr', languages: ['es'] });
      await espeak.loadVoice('es');
      espeakInstance = espeak;
    } catch (err) {
      console.error('[Purrfecto] espeak-ng laden mislukt:', err);
    } finally {
      espeakLoading = false;
    }
  })();
  return espeakLoadPromise;
}

function speakViaEspeak(text: string): void {
  if (!espeakInstance) {
    // Laad espeak-ng en spreek daarna
    loadEspeak().then(() => {
      if (espeakInstance) speakViaEspeak(text);
    });
    return;
  }
  try {
    const { samples, sampleRate } = espeakInstance.synthesize(text);
    const audioContext = new AudioContext();
    const buffer = audioContext.createBuffer(1, samples.length, sampleRate);
    const channelData = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) {
      channelData[i] = samples[i] / 32768; // 16-bit signed → float
    }
    const source = audioContext.createBufferSource();
    source.buffer = buffer;
    source.connect(audioContext.destination);
    source.start();
  } catch (err) {
    console.error('[Purrfecto] espeak-ng uitspraak mislukt:', err);
  }
}

// ── Publieke API ──

export function speakEs(text: string): void {
  if (hasWebSpeechEsVoice()) {
    speakViaWebSpeech(text);
  } else {
    speakViaEspeak(text);
  }
}

export function hasEsVoice(): boolean {
  return true; // espeak-ng is altijd beschikbaar (na download)
}

export function isEspeakLoading(): boolean {
  return espeakLoading;
}

export async function preloadEspeak(): Promise<void> {
  if (!hasWebSpeechEsVoice()) {
    await loadEspeak();
  }
}
