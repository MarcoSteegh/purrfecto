/** Voor cloze-zinnen: vervang het werkwoord in de Spaanse zin door "____". */
export function clozeSentence(sentence: string, answer: string): string {
  if (!answer) return sentence;
  const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // Alleen hele woorden vervangen (niet een deel van een ander woord), en alleen de
  // eerste overeenkomst. Case-insensitive zodat "Hablo" ook matcht met "hablo".
  const re = new RegExp(`(?<![\\p{L}\\d])(${escapeRegExp(answer)})(?![\\p{L}\\d])`, 'iu');
  return re.test(sentence) ? sentence.replace(re, '____') : sentence;
}
