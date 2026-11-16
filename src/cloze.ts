/** Voor cloze-zinnen: vervang het werkwoord in de Spaanse zin door "____". */
export function clozeSentence(sentence: string, answer: string): string {
  if (!answer) return sentence;
  // Probeer exacte match (gevoelig voor hoofdletters)
  if (sentence.includes(answer)) {
    return sentence.replace(answer, '____');
  }
  // Probeer match met hoofdletter aan het begin
  const capitalized = answer.charAt(0).toUpperCase() + answer.slice(1);
  if (sentence.includes(capitalized)) {
    return sentence.replace(capitalized, '____');
  }
  return sentence;
}
