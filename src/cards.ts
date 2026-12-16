import { Person, ALL_PERSONS, Card } from './types';
import { ConjugationEngine, tenseKey as tenseKeyOf } from './engine/conjugation';
import { ExampleSentence, parseSentences, parseVerbs, TENSES } from './data';
import { clozeSentence } from './cloze';
import * as storage from './storage';
import { state } from './state';

const engine = new ConjugationEngine();

/**
 * Content staat in `public/content`. Vite prefixet assets bij een nonzero
 * base (GitHub Pagesproject-site), maar een runtime-`fetch('/content/…')`
 * wijst naar de domeinroot en geeft daar 404. BASE_URL eindigt op een slash.
 */
export function contentUrl(file: string): string {
  return `${import.meta.env.BASE_URL}content/${file}`;
}

export async function loadVerbs(): Promise<void> {
  const res = await fetch(contentUrl('verbs_new.csv'));
  if (!res.ok) throw new Error(`verbs_new.csv laden mislukt (HTTP ${res.status})`);
  const text = await res.text();
  state.verbs = parseVerbs(text);
}

export async function loadSentences(): Promise<void> {
  const load = async (path: string): Promise<string> => {
    const res = await fetch(path);
    if (!res.ok) throw new Error(`HTTP ${res.status} voor ${path}`);
    return res.text();
  };
  try {
    const curated = parseSentences(await load(contentUrl('example_sentences.csv')));
    let generated = new Map<number, ExampleSentence[]>();
    try {
      generated = parseSentences(await load(contentUrl('example_sentences.generated.csv')));
    } catch {
      // Optionele content: zonder gegenereerd bestand werkt de app gewoon door.
    }
    for (const [verbId, sentences] of generated) {
      curated.set(verbId, [...(curated.get(verbId) ?? []), ...sentences]);
    }
    state.sentences = curated;
  } catch {
    state.sentences = new Map();
  }
}

/**
 * Kies de beste passende zin voor een kaart: exacte tijd, anders een tijdloze zin.
 *
 * In cloze-modus kiezen we een cloze-zin waarvan het verwachte antwoord ook
 * écht in de zin staat; anders blijft het gat gevuld terwijl de input om een
 * andere vorm vraagt. Zonder cloze-modus gaat een gewone zin voor.
 */
function pickSentence(verbId: number, tenseId: number, card?: Card): ExampleSentence | undefined {
  const sentences = state.sentences.get(verbId);
  if (!sentences || sentences.length === 0) return undefined;
  // Gegenereerde zinnen zijn persoonsspecifiek; oude content zonder person_id
  // blijft als persoononafhankelijk werken.
  // Prioriteiten: (1) exacte tijd + persoon, (2) tijdloos + persoon, daarna
  // pas oude/curated zinnen zonder person_id (exacte tijd eerst). Zo krijgt
  // een vosotros-kaart geen ik-vorm zin zolang er een passend alternatief is.
  const strict = (list: ExampleSentence[]): ExampleSentence[] =>
    card === undefined ? [] : list.filter((s) => s.person_id === card.person);
  const loose = (list: ExampleSentence[]): ExampleSentence[] =>
    card === undefined ? list : list.filter((s) => s.person_id === undefined);

  const exact = sentences.filter((s) => s.tense_id === tenseId);
  const timeless = sentences.filter((s) => s.tense_id === undefined);
  const pools = [strict(exact), strict(timeless), loose(timeless), loose(exact)];
  const pool = pools.find((candidates) => candidates.length > 0);
  if (!pool) return undefined;

  if (state.settings.clozeMode && card) {
    // Eerst een cloze-zin waarvan het gat ook echt om deze vorm vraagt.
    // Als die ontbreekt, blijft een gewone voorbeeldzin zichtbaar. Geen
    // fallback naar een cloze-zin van een ándere persoon: die laat het gat
    // gevuld terwijl de input om een andere vorm vraagt.
    return (
      pool.find((s) => s.is_cloze && clozeSentence(s.sentence_es, card.form) !== s.sentence_es) ??
      pool.find((s) => !s.is_cloze)
    );
  }
  return pool.find((s) => !s.is_cloze) ?? pool[0];
}

/** Koppel voorbeeldzinnen aan een kaart (wordt bij nieuwe kaarten en bij herbuild gebruikt). */
export function attachSentences(): void {
  for (const card of state.cards.values()) {
    attachSentenceToCard(card);
  }
}

/** Koppel de best passende zin aan één kaart (geen match → zin velden wissen). */
function attachSentenceToCard(card: Card): void {
  const sentence = pickSentence(card.verb.id, card.tense.id, card);
  // Cloze-zinnen: alleen koppelen als de verborgen vorm daadwerkelijk in de zin staat,
  // anders blijft het gat gevuld terwijl het verwachte antwoord een andere vorm is.
  if (
    sentence &&
    (sentence.is_cloze
      ? clozeSentence(sentence.sentence_es, card.form) !== sentence.sentence_es
      : true)
  ) {
    card.sentence_es = sentence.sentence_es;
    card.sentence_nl = sentence.sentence_nl;
    card.is_cloze = sentence.is_cloze;
    card.cloze_answer = sentence.is_cloze ? card.form : undefined;
  } else {
    delete card.sentence_es;
    delete card.sentence_nl;
    delete card.is_cloze;
    delete card.cloze_answer;
  }
}

/**
 * Bouw kaarten voor alle verb×tense×person combinaties (met SR-state).
 * Bij de eerste load hoeft de volledige, uit content afleidbare set nog niet
 * weggeschreven te worden; alleen SR-state van beoordeelde kaarten is uniek.
 */
export async function buildCards(persist = true, strictPersist = false): Promise<void> {
  const now = Date.now();
  const validKeys = new Set<string>();
  for (const v of state.verbs) {
    if (v.is_pro && !state.settings.proOnly) continue;
    // Reflexieve werkwoorden herken je aan de uitgang 'se' op de infinitief —
    // de CSV-groep is niet betrouwbaar (staat soms op 1/2/3 in plaats van 4).
    if (!state.settings.includeReflexive && v.infinitive.endsWith('se')) continue;
    for (const t of TENSES) {
      if (!state.settings.enabledTenseIds.includes(t.id)) continue;
      // Geavanceerde (C1/C2-)tijden zijn alleen actief als PRO aanstaat.
      // Anders is de "Pro"-toggle een dode schakelaar en zijn de tijden
      // wel aan te vinken maar worden ze nergens gebruikt.
      if (t.is_pro_only && !state.settings.proOnly) continue;
      const tenseKey = tenseKeyOf(t.mood, t.name_es);
      for (const p of ALL_PERSONS) {
        // Imperativo heeft geen 1e persoon
        if (t.mood === 'imperativo' && p === Person.Yo) continue;
        // Gerundio is onpersoonlijk: alleen één kaart per werkwoord
        if (t.mood === 'gerundio' && p !== Person.Yo) continue;
        // Imperativo con pronombre: alleen tú-vorm
        if (t.name_es === 'Afirmativo con pronombre' && p !== Person.Tu) continue;
        if (t.name_es === 'Negativo con pronombre' && p !== Person.Tu) continue;
        const result = engine.conjugate(v, tenseKey, p);
        if (!result) continue;
        const key = `${v.id}:${t.id}:${p}`;
        let card = state.cards.get(key);
        if (!card) {
          card = {
            key,
            verb: v,
            tense: t,
            person: p,
            form: result.form,
            explanation: result.explanation,
            formalExplanation: result.formalExplanation,
            easeFactor: 2.5,
            intervalDays: 0,
            repetitions: 0,
            lastReviewed: null,
            nextReview: now,
            totalCorrect: 0,
            totalIncorrect: 0,
            streakCorrect: 0,
          };
          state.cards.set(key, card);
        } else {
          card.form = result.form;
          card.explanation = result.explanation;
          card.formalExplanation = result.formalExplanation;
          card.verb = v;
          card.tense = t;
          // person zit niet in de SR-state-opslag; zet het expliciet zodat
          // kaarten die uit localStorage/IndexedDB komen geldig blijven.
          card.person = p;
        }
        validKeys.add(key);
      }
    }
  }
  // Verwijder kaarten die niet meer geldig zijn (uitgeschakelde tijden/werkwoorden)
  for (const k of [...state.cards.keys()]) {
    if (!validKeys.has(k)) state.cards.delete(k);
  }
  attachSentences();
  if (persist) await storage.saveCardsWithBackup(state.cards, state.settings, strictPersist);
}
