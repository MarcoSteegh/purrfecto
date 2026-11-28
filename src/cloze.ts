const WORD_CHAR = /[\p{L}\d]/u;

function isWordChar(ch: string): boolean {
  return ch !== '' && WORD_CHAR.test(ch);
}

/**
 * Oude, regex-gebaseerde weg. Alleen nodig als `toLowerCase()` de tekenlengte
 * verandert (bijv. Turkse `İ`); dan zijn indexes in de originele string niet
 * meer bruikbaar en moet de Unicode-regex de correcte keuze blijven.
 */
function legacyCloze(sentence: string, answer: string): string {
  const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`(?<![\\p{L}\\d])(${escapeRegExp(answer)})(?![\\p{L}\\d])`, 'iu');
  return re.test(sentence) ? sentence.replace(re, '____') : sentence;
}

/**
 * Voor cloze-zinnen: vervang het werkwoord in de Spaanse zin door "____".
 *
 * Bij het opstarten worden tienduizenden kaarten aan een zin gekoppeld. Een
 * Unicode-regex met lookbehind per kaart bouwen en uitvoeren kostte seconden;
 * `indexOf` op lowercased strings vindt dezelfde hele woorden veel sneller.
 * Alleen de eerste overeenkomst wordt vervangen, case-insensitive, en zonder
 * een woorddeel te raken — net als de eerdere regex.
 */
export function clozeSentence(sentence: string, answer: string): string {
  if (!answer) return sentence;

  const haystack = sentence.toLowerCase();
  const needle = answer.toLowerCase();
  if (haystack.length !== sentence.length || needle.length !== answer.length) {
    return legacyCloze(sentence, answer);
  }

  let from = 0;
  for (;;) {
    const i = haystack.indexOf(needle, from);
    if (i < 0) return sentence;
    const before = i > 0 ? haystack[i - 1] : '';
    const after = haystack[i + needle.length] ?? '';
    if (!isWordChar(before) && !isWordChar(after)) {
      return sentence.slice(0, i) + '____' + sentence.slice(i + needle.length);
    }
    from = i + 1;
  }
}
