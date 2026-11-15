/** speechSynthesis-audio: spreekt een Spaanse vorm uit. */

let voiceCache: SpeechSynthesisVoice | null = null;

function pickVoice(): SpeechSynthesisVoice | null {
  if (voiceCache) return voiceCache;
  const voices = speechSynthesis.getVoices();
  // voorkeur: es-ES, dan welke es-*, dan null
  voiceCache =
    voices.find((v) => v.lang === 'es-ES') ?? voices.find((v) => v.lang.startsWith('es')) ?? null;
  return voiceCache;
}

// voices laden async in sommige browsers
if (typeof speechSynthesis !== 'undefined') {
  speechSynthesis.addEventListener('voiceschanged', () => {
    voiceCache = null;
    pickVoice();
  });
}

export function speakEs(text: string): void {
  if (!('speechSynthesis' in window)) return;
  speechSynthesis.cancel(); // stop vorige
  const u = new SpeechSynthesisUtterance(text);
  const v = pickVoice();
  if (v) u.voice = v;
  u.lang = 'es-ES';
  u.rate = 0.9;
  speechSynthesis.speak(u);
}

export function hasEsVoice(): boolean {
  return pickVoice() !== null;
}
