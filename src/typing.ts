import { state } from './state';
import { renderPracticeCardSafe } from './renderer';
import { announce } from './liveRegion';

/** Kondig het resultaat aan via de permanente live region buiten #app. */
function announceResult(correct: boolean, close: boolean, typed: string, answer: string): void {
  if (correct) announce('Correct!');
  else if (close) announce(`Bijna! Jij typte: "${typed}". Juist is: ${answer}.`);
  else announce(`Niet goed. Jij typte: "${typed}". Juist is: ${answer}.`);
}

/**
 * Vergelijk getypt antwoord met correcte vorm; accenten zijn optioneel.
 *
 * Alleen diacritische accenten worden versoepeld. `ü` en `ñ` zijn in het
 * Spaans aparte letters (vergüenza, año) en worden daarom niet naar u/n
 * omgezet: wie `verguenza` of `ano` typt, moet fout krijgen.
 */
export function normalize(s: string): string {
  return s
    .trim()
    .toLowerCase()
    .replace(/[áa]/g, 'a')
    .replace(/[éè]/g, 'e')
    .replace(/[íì]/g, 'i')
    .replace(/[óò]/g, 'o')
    .replace(/[úù]/g, 'u')
    .replace(/\s+/g, ' ');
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
    announceResult(true, false, state.typedAnswer, state.current.form);
    return;
  }
  const dist = levenshtein(got, want);
  state.typingFeedback = dist <= 2 ? 'close' : 'wrong';
  state.revealed = true; // toon correcte vorm + gradatie-knoppen
  renderPracticeCardSafe();
  announceResult(false, dist <= 2, state.typedAnswer, state.current.form);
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
    announceResult(true, false, state.typedAnswer, wantAnswer);
    return;
  }
  const dist = levenshtein(got, want);
  state.typingFeedback = dist <= 2 ? 'close' : 'wrong';
  state.revealed = true;
  renderPracticeCardSafe();
  announceResult(false, dist <= 2, state.typedAnswer, wantAnswer);
}
