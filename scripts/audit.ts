/**
 * Consistentie-audit voor data, tijden en formele regels.
 * Draai met: npx tsx scripts/audit.ts  (of npm run audit)
 */
import { existsSync, readFileSync, statSync } from 'fs';
import { clozeSentence } from '../src/cloze';
import { IRREGULARITY_TYPES, parseCsv, parseSentences, parseVerbs, TENSES } from '../src/data';
import { personsForTense, TENSE_PLANS } from '../src/sentenceFrames';
import { ConjugationEngine, tenseKey } from '../src/engine/conjugation';
import {
  EXAMPLE_CONJUGATION_TABLES,
  IRREGULAR_PARTICIPLE_TABLE,
  STEM_CHANGE_RULES,
  TENSE_RULES,
} from '../src/formalRules';
import {
  ALL_PERSONS,
  Person,
  STANDARD_TENSE_IDS,
  TENSE_LEVELS,
  TENSE_REGISTERS,
} from '../src/types';
import { checkGoldenForms, loadGoldenForms } from './goldenForms';
import { MAX_PRECACHE_BYTES } from './precacheLimit';

const errors: string[] = [];
const checks: string[] = [];

function check(condition: boolean, message: string): void {
  if (condition) checks.push(message);
  else errors.push(message);
}

const verbsText = readFileSync('public/content/verbs_new.csv', 'utf-8');
const sentencesText = readFileSync('public/content/example_sentences.csv', 'utf-8');
const verbs = parseVerbs(verbsText);
const sentences = parseSentences(sentencesText);
const engine = new ConjugationEngine();

// ── Tijden ──
const ids = TENSES.map((t) => t.id);
check(new Set(ids).size === ids.length, 'TENSES: ids zijn uniek');
check(
  ids.every((id, i) => id === i + 1),
  'TENSES: ids zijn opeenvolgend (1..N)'
);
check(
  new Set(TENSES.map((t) => `${t.mood}|${t.name_es}`)).size === TENSES.length,
  'TENSES: (mood, naam) combinaties zijn uniek'
);
check(
  TENSES.every((t) => TENSE_RULES[tenseKey(t.mood, t.name_es)] !== undefined),
  'TENSE_RULES: elke tijd heeft een formele regel'
);
check(
  Object.keys(TENSE_RULES).length === TENSES.length,
  `TENSE_RULES: aantal regels (${Object.keys(TENSE_RULES).length}) == aantal tijden (${TENSES.length})`
);
check(
  TENSES.every((t) => TENSE_LEVELS.includes(t.level) && TENSE_REGISTERS.includes(t.register)),
  'TENSES: alle tijden hebben een geldig ERK-niveau en register'
);
const levels: readonly string[] = TENSE_LEVELS;
check(
  TENSES.every((t) => levels.includes(t.stage ?? '') && levels.includes(t.mastery ?? '')),
  'TENSES: alle tijden hebben introductiefase en beheersingsniveau'
);
check(
  TENSES.every(
    (t) => TENSE_LEVELS.indexOf(t.stage ?? 'A1') <= TENSE_LEVELS.indexOf(t.mastery ?? 'C2')
  ),
  'TENSES: introductiefase ligt niet na beheersingsniveau'
);
check(
  TENSES.filter((t) => t.register === 'literair')
    .map((t) => t.id)
    .join(',') === '16,17,18,25,30,32,33',
  'TENSES: literaire/archaïsche vormen zijn expliciet gelabeld'
);
check(
  STANDARD_TENSE_IDS.every((id) => {
    const tense = TENSES.find((t) => t.id === id);
    return tense && !tense.is_pro_only && ['A1', 'A2', 'B1'].includes(tense.level);
  }),
  `TENSES: standaardset is A1–B1 en bevat geen PRO-tijden (${STANDARD_TENSE_IDS.length} tijden)`
);
check(Object.keys(STEM_CHANGE_RULES).length === 8, 'STEM_CHANGE_RULES: 8 stamveranderingstypes');

// ── Engine: elke tijd/persoon combinatie levert een vorm op ──
const sample = verbs.find((v) => v.infinitive === 'hablar') ?? verbs[0];
let missing = 0;
for (const t of TENSES) {
  for (const p of ALL_PERSONS) {
    if (t.mood === 'imperativo' && p === Person.Yo) continue;
    if (t.mood === 'gerundio' && p !== Person.Yo) continue;
    if (t.name_es.includes('con pronombre') && p !== Person.Tu) continue;
    if (!engine.conjugate(sample, tenseKey(t.mood, t.name_es), p)) missing += 1;
  }
}
check(missing === 0, `Engine: alle tijd/persoon combinaties hebben een vorm (${missing} missend)`);

// Onafhankelijke taalkundige referentie: deze vormen komen niet uit de engine.
const goldenProblems = checkGoldenForms(engine);
check(
  goldenProblems.length === 0,
  goldenProblems.length === 0
    ? `Golden forms: alle ${loadGoldenForms().length} handmatige vormen kloppen`
    : `Golden forms: ${goldenProblems.join('; ')}`
);

// ── Werkwoorden ──
const verbIds = verbs.map((v) => v.id);
const infinitives = verbs.map((v) => v.infinitive);
check(new Set(verbIds).size === verbIds.length, 'Verbs: ids zijn uniek');
check(new Set(infinitives).size === infinitives.length, 'Verbs: infinitieven zijn uniek');
check(
  verbs.every((v) => [1, 2, 3, 4].includes(v.group)),
  'Verbs: group is 1, 2, 3 of 4'
);
const badIrregularity = verbs.filter((v) => !IRREGULARITY_TYPES.has(v.irregularity_type ?? ''));
check(
  badIrregularity.length === 0,
  `Verbs: irregularity_type is een bekende categorie (${badIrregularity.length} onbekend)`
);
check(
  verbs.every((v) => v.frequency_rank > 0),
  'Verbs: frequency_rank is positief'
);
const ranks = verbs.map((v) => v.frequency_rank).sort((a, b) => a - b);
check(
  ranks.every((rank, index) => rank === index + 1),
  `Verbs: frequency_rank is uniek en aaneengesloten 1..${verbs.length}`
);

// ── Voorbeeldzinnen ──
const verbIdsSet = new Set(verbIds);
const tenseIdsSet = new Set(ids);
const verbById = new Map(verbs.map((v) => [v.id, v]));
const csvSentences = parseCsv(sentencesText);
check(
  csvSentences[0]?.join(',') === 'verb_id,infinitive,sentence_es,sentence_nl,tense_id,is_cloze',
  'Sentences: header is correct'
);
check(
  csvSentences.slice(1).every((r) => r.length === 6),
  'Sentences: elke rij heeft 6 velden'
);
const orphanSentences = [...sentences.values()].flat().filter((s) => !verbIdsSet.has(s.verb_id));
check(
  orphanSentences.length === 0,
  `Sentences: alle verb_ids bestaan (${orphanSentences.length} wees)`
);
const badTenseIds = csvSentences.slice(1).filter((r) => r[4] && !tenseIdsSet.has(Number(r[4])));
check(
  badTenseIds.length === 0,
  `Sentences: alle tense_ids bestaan (${badTenseIds.length} ongeldig)`
);
check(
  csvSentences.slice(1).every((r) => r[5] === 'true' || r[5] === 'false'),
  'Sentences: is_cloze is true/false'
);

// ── Gegenereerde zinnen (frame-gebaseerd) ──
const GENERATED_HEADER =
  'verb_id,infinitive,sentence_es,sentence_nl,tense_id,is_cloze,person_id,origin,family';
const GENERATED_PATH = 'public/content/example_sentences.generated.csv';
const generatedText = existsSync(GENERATED_PATH) ? readFileSync(GENERATED_PATH, 'utf-8') : '';
const generatedRows = parseCsv(generatedText);
const generatedBody = generatedRows.slice(1);
check(generatedRows[0]?.join(',') === GENERATED_HEADER, 'Generated: header is correct');
check(
  generatedBody.length > 0 && generatedBody.every((r) => r.length === 9),
  `Generated: elke rij heeft 9 velden (${generatedBody.length} rijen)`
);
const generatedBytes = existsSync(GENERATED_PATH) ? statSync(GENERATED_PATH).size : 0;
check(
  generatedBytes > 0 && generatedBytes < MAX_PRECACHE_BYTES,
  `Generated: CSV past binnen de precachelimiet (${(generatedBytes / 1024 / 1024).toFixed(2)} MiB van ${(MAX_PRECACHE_BYTES / 1024 / 1024).toFixed(0)} MiB)`
);

const generatedSentences = parseSentences(generatedText);
const generatedCount = [...generatedSentences.values()].reduce((n, list) => n + list.length, 0);
const generatedKeys = new Set<string>();
const badGeneratedMeta: string[] = [];
const badGeneratedPlaceholders: string[] = [];
const badGeneratedFamily: string[] = [];

for (const r of generatedBody) {
  if (r.length !== 9) continue;
  const [
    verbRaw,
    infinitive,
    sentenceEs,
    sentenceNl,
    tenseRaw,
    clozeRaw,
    personRaw,
    originRaw,
    familyRaw,
  ] = r;
  const verbId = Number(verbRaw);
  const tenseId = Number(tenseRaw);
  const person = Number(personRaw);
  const tense = TENSES.find((t) => t.id === tenseId);
  const label = `${infinitive} / tijd ${tenseRaw} / persoon ${personRaw}`;

  const key = `${verbId}:${tenseId}:${person}`;
  if (generatedKeys.has(key)) badGeneratedMeta.push(`dubbel: ${label}`);
  generatedKeys.add(key);

  if (
    !verbIdsSet.has(verbId) ||
    !tense ||
    !Number.isInteger(person) ||
    !personsForTense(tense).includes(person as Person) ||
    clozeRaw !== 'true' ||
    originRaw !== 'generated'
  ) {
    badGeneratedMeta.push(label);
  }
  if (!infinitive.trim() || !sentenceEs.trim() || !sentenceNl.trim()) {
    badGeneratedPlaceholders.push(label);
  }
  // Placeholders mogen nooit in de output terechtkomen; het gat zelf wordt
  // pas runtime door clozeSentence() gezet en staat dus niet in de CSV.
  if (/\{[^}]*\}|____/.test(sentenceEs) || /\{[^}]*\}|____/.test(sentenceNl)) {
    badGeneratedPlaceholders.push(label);
  }
  const expected = TENSE_PLANS[tenseId];
  if (!expected || expected.family !== familyRaw) {
    badGeneratedFamily.push(`${label}: ${familyRaw} ≠ ${expected?.family ?? 'geen plan'}`);
  }
}
check(
  badGeneratedMeta.length === 0,
  `Generated: geldige verwijzingen, personen en cloze-markering (${badGeneratedMeta.length} fout${
    badGeneratedMeta.length ? `: ${badGeneratedMeta.slice(0, 3).join(' | ')}` : ''
  })`
);
check(
  badGeneratedPlaceholders.length === 0,
  `Generated: geen lege velden of placeholders (${badGeneratedPlaceholders.length} fout${
    badGeneratedPlaceholders.length ? `: ${badGeneratedPlaceholders.slice(0, 3).join(' | ')}` : ''
  })`
);
check(
  badGeneratedFamily.length === 0,
  `Generated: familie komt overeen met TENSE_PLANS (${badGeneratedFamily.length} fout${
    badGeneratedFamily.length ? `: ${badGeneratedFamily.slice(0, 3).join(' | ')}` : ''
  })`
);

const badGeneratedVerbRef = [...generatedSentences.values()]
  .flat()
  .filter((s) => verbById.get(s.verb_id)?.infinitive !== s.infinitive);
check(
  badGeneratedVerbRef.length === 0,
  `Generated: infinitief komt overeen met verb_id (${badGeneratedVerbRef.length} fout)`
);

const badGeneratedForms: string[] = [];
for (const s of [...generatedSentences.values()].flat()) {
  const v = verbById.get(s.verb_id);
  const t = TENSES.find((x) => x.id === s.tense_id);
  if (!v || !t || !s.person_id) continue;
  const form = engine.conjugate(v, tenseKey(t.mood, t.name_es), s.person_id)?.form;
  if (!form || clozeSentence(s.sentence_es, form) === s.sentence_es) {
    badGeneratedForms.push(`${v.infinitive} / tijd ${t.id} / persoon ${s.person_id}`);
  }
}
check(
  badGeneratedForms.length === 0,
  `Generated: cloze-vorm staat als heel woord in de zin (${badGeneratedForms.length} fout${
    badGeneratedForms.length ? `: ${badGeneratedForms.slice(0, 3).join(' | ')}` : ''
  })`
);

// ── Content-audit (Fase 3) ──
const normTokens = (value: string): string[] =>
  value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zñ]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

// Encoding: geen vervangingskarakters of stuurtekens in de contentbestanden.
for (const [label, text] of [
  ['Verbs', verbsText],
  ['Sentences', sentencesText],
  ['Generated', generatedText],
] as const) {
  const bad = [...text].filter(
    (c) => c === '\uFFFD' || (c.charCodeAt(0) < 32 && !'\r\n\t'.includes(c))
  );
  check(
    bad.length === 0,
    `${label}: UTF-8 schoon, geen vervangings- of stuurtekens (${bad.length})`
  );
}

// Metadata: -guir-werkwoorden horen bij de gu→g-categorie.
const badGuir = verbs.filter(
  (v) => v.infinitive.endsWith('guir') && v.irregularity_type !== 'stem_change_e_i_gu'
);
check(
  badGuir.length === 0,
  `Verbs: -guirwerkwoorden zijn stem_change_e_i_gu (${badGuir.length} fout${
    badGuir.length ? `: ${badGuir.map((v) => v.infinitive).join(', ')}` : ''
  })`
);

// Voorbeeldzinnen: infinitief hoort bij het verb_id en de vervoeging staat in de zin.
const allSentences = [...sentences.values()].flat();
const badVerbRef = allSentences.filter((s) => verbById.get(s.verb_id)?.infinitive !== s.infinitive);
check(
  badVerbRef.length === 0,
  `Sentences: infinitief komt overeen met verb_id (${badVerbRef.length} fout)`
);

const badForms: string[] = [];
for (const s of allSentences) {
  const v = verbById.get(s.verb_id);
  const t = TENSES.find((x) => x.id === s.tense_id);
  if (!v || !t) continue;
  const tk = tenseKey(t.mood, t.name_es);
  const forms = ALL_PERSONS.map((p) => engine.conjugate(v, tk, p)?.form ?? '')
    .filter(Boolean)
    .map((f) => normTokens(f).join(' '));
  const haystack = ` ${normTokens(s.sentence_es).join(' ')} `;
  if (!forms.some((f) => haystack.includes(` ${f} `))) {
    badForms.push(`${v.infinitive}: "${s.sentence_es}"`);
  }
}
check(
  badForms.length === 0,
  `Sentences: vervoegde vorm komt overeen met de engine (${badForms.length} fout${
    badForms.length ? `: ${badForms.slice(0, 5).join(' | ')}` : ''
  })`
);

// Engine-output sanity: geen lege of corrupte vormen over de volledige dataset.
const badOutput: string[] = [];
for (const v of verbs) {
  for (const t of TENSES) {
    const tk = tenseKey(t.mood, t.name_es);
    for (const p of ALL_PERSONS) {
      const form = engine.conjugate(v, tk, p)?.form;
      if (form === undefined) continue; // bv. imperativo yo bestaat niet
      if (
        !form.trim() ||
        form.includes('\uFFFD') ||
        form.includes('undefined') ||
        form.includes('null')
      ) {
        badOutput.push(`${v.infinitive} ${tk} ${p} => ${JSON.stringify(form)}`);
      }
    }
  }
}
check(
  badOutput.length === 0,
  `Engine: geen lege/corrupte vormen over ${verbs.length} werkwoorden (${badOutput.length} fout${
    badOutput.length ? `: ${badOutput.slice(0, 3).join(' | ')}` : ''
  })`
);

// Dekking (informatief — Fase 4 breidt dit uit).
const covered = new Set(allSentences.map((s) => s.verb_id));
const perTense: Record<number, number> = {};
for (const s of allSentences) {
  const id = s.tense_id ?? 0;
  perTense[id] = (perTense[id] ?? 0) + 1;
}
console.log(
  `ℹ Dekking: ${covered.size}/${verbs.length} werkwoorden, ${allSentences.length} handmatige + ${generatedCount} gegenereerde zinnen, per tijd ${JSON.stringify(perTense)}`
);
console.log('ℹ Volledige kaartdekking (alle 34 tijden): npm run audit:coverage');

// ── Formele tabellen ──
check(
  EXAMPLE_CONJUGATION_TABLES.every((t) => t.groups.every((g) => g.forms.length === 6)),
  'Example tables: elke groep heeft 6 vormen'
);
check(
  IRREGULAR_PARTICIPLE_TABLE.every((p) => p.infinitive && p.participle),
  'Participles: alle regels hebben infinitief en participio'
);
check(
  new Set(IRREGULAR_PARTICIPLE_TABLE.map((p) => p.infinitive)).size ===
    IRREGULAR_PARTICIPLE_TABLE.length,
  'Participles: infinitieven zijn uniek'
);

// ── Rapport ──
for (const ok of checks) console.log(`✓ ${ok}`);
for (const err of errors) console.error(`✗ ${err}`);
console.log(`\n${checks.length} checks geslaagd, ${errors.length} fouten.`);
if (errors.length > 0) process.exitCode = 1;
