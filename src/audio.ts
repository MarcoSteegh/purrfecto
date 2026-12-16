/** Audio: spreekt een Spaanse vorm uit via een gekozen Web Speech-stem of espeak-ng (WASM). */

import { createEspeak } from '@spelling-creator/spellophone/browser';
import { resolveVoice, spanishVoices, type VoiceOption } from './speechVoices';
import { state } from './state';

// ── Web Speech API ──

const voiceListeners = new Set<() => void>();

if (typeof speechSynthesis !== 'undefined') {
  speechSynthesis.addEventListener('voiceschanged', () => {
    voiceListeners.forEach((listener) => listener());
  });
}

/** Laat de UI de stemmenlijst vernieuwen zodra de browser die (laat) levert. */
export function onSpeechVoicesChanged(listener: () => void): () => void {
  voiceListeners.add(listener);
  return () => voiceListeners.delete(listener);
}

function browserVoices(): SpeechSynthesisVoice[] {
  if (typeof speechSynthesis === 'undefined') return [];
  return Array.from(speechSynthesis.getVoices());
}

/** Unieke Spaanse stemmen voor de keuzelijst in Instellingen. */
export function getSpeechVoices(): VoiceOption[] {
  return spanishVoices(browserVoices()).map(({ name, lang }) => ({ name, lang }));
}

function chosenVoice(): SpeechSynthesisVoice | null {
  return resolveVoice(browserVoices(), state.settings.speechVoice ?? { kind: 'auto' });
}

function speakViaWebSpeech(text: string, voice: SpeechSynthesisVoice): void {
  if (typeof speechSynthesis === 'undefined') return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.voice = voice;
  u.lang = voice.lang || 'es-ES';
  u.rate = 0.9;
  speechSynthesis.speak(u);
}

// ── espeak-ng (fallback, altijd beschikbaar) ──

let espeakInstance: Awaited<ReturnType<typeof createEspeak>> | null = null;
let espeakLoadPromise: Promise<void> | null = null;

async function loadEspeak(): Promise<void> {
  if (espeakInstance) return;
  if (espeakLoadPromise) return espeakLoadPromise;
  espeakLoadPromise = (async () => {
    try {
      const espeak = await createEspeak({ cdn: 'jsdelivr', languages: ['es'] });
      await espeak.loadVoice('es');
      espeakInstance = espeak;
    } catch (err) {
      espeakLoadPromise = null; // alleen op succes cachen; anders blijft de retry mogelijk
      console.error('[Purrfecto] espeak-ng laden mislukt:', err);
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
    const ctx = getAudioContext();
    const buffer = ctx.createBuffer(1, samples.length, sampleRate);
    const channelData = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) {
      channelData[i] = samples[i] / 32768; // 16-bit signed → float
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start();
  } catch (err) {
    console.error('[Purrfecto] espeak-ng uitspraak mislukt:', err);
  }
}

// Eén AudioContext voor de hele app (elke instantie kost een decoder-thread)
let audioCtx: AudioContext | null = null;
function getAudioContext(): AudioContext {
  if (!audioCtx) audioCtx = new AudioContext();
  if (audioCtx.state === 'suspended') void audioCtx.resume();
  return audioCtx;
}

// ── Publieke API ──

export function speakEs(text: string): void {
  const voice = chosenVoice();
  if (voice) {
    speakViaWebSpeech(text, voice);
  } else {
    // Geen (bruikbare) Spaanse stem: expliciete fallback of een verdwenen keuze.
    speakViaEspeak(text);
  }
}

export async function preloadEspeak(): Promise<void> {
  if (!chosenVoice()) {
    await loadEspeak();
  }
}
