import { state } from './state';
import { renderPracticeCardSafe, personEs } from './renderer';
import { speakEs } from './audio';
import { announce } from './liveRegion';
import { ConjugationEngine, tenseKey } from './engine/conjugation';
import type { Card, TypingFeedback } from './types';

type AnswerFeedback = Exclude<TypingFeedback, 'none'>;

/** Spreek de correcte vorm uit na onthulling (instelling: autoSpeakOnReveal). */
function autoSpeakRevealed(): void {
  if (!state.settings.audioEnabled || !state.settings.autoSpeakOnReveal) return;
  if (!state.current) return;
  speakEs(`${personEs(state.current.person)} ${state.current.form}`);
}

/** Kondig het resultaat aan via de permanente live region buiten #app. */
function announceResult(feedback: AnswerFeedback, typed: string, answer: string): void {
  if (feedback === 'correct') announce('Correct!');
  else if (feedback === 'wrongMood')
    announce(`Verkeerde wijs. Jij typte: "${typed}". Juist is: ${answer}.`);
  else if (feedback === 'close') announce(`Bijna! Jij typte: "${typed}". Juist is: ${answer}.`);
  else announce(`Niet goed. Jij typte: "${typed}". Juist is: ${answer}.`);
}

/**
 * Vergelijk getypt antwoord met correcte vorm; accenten zijn optioneel.
 *
 * Eerst naar NFC: een accent dat als los teken wordt getypt (bijv. `a` + ´)
 * moet hetzelfde resultaat geven als de vooraf samengestelde vorm (`á`).
 * Daarna worden alléén acute/grave accenten op a/e/i/o/u gevouwen. `ü` en `ñ`
 * zijn in het Spaans aparte letters (vergüenza, año) en blijven behouden: wie
 * `verguenza` of `ano` typt, krijgt fout — ook via een toetsenbord dat de
 * tekens decomposed aanlevert.
 */
export function normalize(s: string): string {
  return s
    .normalize('NFC')
    .trim()
    .toLowerCase()
    .replace(/[áà]/g, 'a')
    .replace(/[éè]/g, 'e')
    .replace(/[íì]/g, 'i')
    .replace(/[óò]/g, 'o')
    .replace(/[úù]/g, 'u')
    .replace(/\s+/g, ' ');
}

/**
 * Tijden met een herkenbare tegenhanger in de andere wijs, voor dezelfde
 * persoon. Zo kan `habla` worden herkend als de indicatief van `hable`.
 */
const MOOD_COUNTERPARTS: Record<string, string[]> = {
  subjuntivo_presente: ['indicativo_presente'],
  indicativo_presente: ['subjuntivo_presente'],
  subjuntivo_preterito_imperfecto_ra: ['indicativo_preterito_imperfecto'],
  subjuntivo_preterito_imperfecto_se: ['indicativo_preterito_imperfecto'],
  indicativo_preterito_imperfecto: [
    'subjuntivo_preterito_imperfecto_ra',
    'subjuntivo_preterito_imperfecto_se',
  ],
  subjuntivo_presente_perfecto: ['indicativo_preterito_perfecto'],
  indicativo_preterito_perfecto: ['subjuntivo_presente_perfecto'],
  'subjuntivo_preterito_pluscuamperfecto_(-ra)': ['indicativo_preterito_pluscuamperfecto'],
  'subjuntivo_preterito_pluscuamperfecto_(-se)': ['indicativo_preterito_pluscuamperfecto'],
  indicativo_preterito_pluscuamperfecto: [
    'subjuntivo_preterito_pluscuamperfecto_(-ra)',
    'subjuntivo_preterito_pluscuamperfecto_(-se)',
  ],
};

const conjugationEngine = new ConjugationEngine();

/**
 * Detecteer een antwoord in de juiste tijd maar de verkeerde wijs. Zo krijgt
 * `habla` waar `hable` verwacht wordt "Verkeerde wijs" in plaats van "Bijna!".
 */
export function isWrongMood(card: Card, typed: string): boolean {
  const counterparts = MOOD_COUNTERPARTS[tenseKey(card.tense.mood, card.tense.name_es)];
  if (!counterparts) return false;
  return counterparts.some((key) => {
    const form = conjugationEngine.conjugate(card.verb, key, card.person)?.form;
    return form !== undefined && normalize(form) === normalize(typed);
  });
}

/** Levenshtein-afstand voor "bijna goed"-feedback. */
export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  const m = a.length,
    n = b.length;
  if (!m || !n) return Math.max(m, n);
  let prev = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[n];
}

export function submitTyped(): void {
  if (!state.current) return;
  const input = state.app.querySelector<HTMLInputElement>('#type-input');
  state.typedAnswer = input?.value ?? state.typedAnswer;
  if (!state.typedAnswer.trim()) return;

  const got = normalize(state.typedAnswer);
  const want = normalize(state.current.form);
  if (got === want) {
    state.typingFeedback = 'correct';
    state.revealed = true;
    renderPracticeCardSafe(); // toon de "✓ Correct!"-feedback + uitleg; gebruiker beoordeelt zelf
    announceResult('correct', state.typedAnswer, state.current.form);
    autoSpeakRevealed();
    return;
  }
  const dist = levenshtein(got, want);
  const feedback: AnswerFeedback = isWrongMood(state.current, got)
    ? 'wrongMood'
    : dist <= 2
      ? 'close'
      : 'wrong';
  state.typingFeedback = feedback;
  state.revealed = true; // toon correcte vorm + gradatie-knoppen
  renderPracticeCardSafe();
  announceResult(feedback, state.typedAnswer, state.current.form);
  autoSpeakRevealed();
}

export function submitCloze(): void {
  if (!state.current) return;
  const input = state.app.querySelector<HTMLInputElement>('#cloze-input');
  const answer = input?.value ?? '';
  if (!answer.trim()) return;

  state.typedAnswer = answer;
  const wantAnswer = state.current.cloze_answer ?? state.current.form;
  const got = normalize(answer);
  const want = normalize(wantAnswer);
  if (got === want) {
    state.typingFeedback = 'correct';
    state.revealed = true;
    renderPracticeCardSafe(); // toon de "✓ Correct!"-feedback + uitleg; gebruiker beoordeelt zelf
    announceResult('correct', state.typedAnswer, wantAnswer);
    return;
  }
  const dist = levenshtein(got, want);
  const feedback: AnswerFeedback = isWrongMood(state.current, got)
    ? 'wrongMood'
    : dist <= 2
      ? 'close'
      : 'wrong';
  state.typingFeedback = feedback;
  state.revealed = true;
  renderPracticeCardSafe();
  announceResult(feedback, state.typedAnswer, wantAnswer);
  autoSpeakRevealed();
}
