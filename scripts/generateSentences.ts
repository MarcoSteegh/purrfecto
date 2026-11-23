/** Genereert example_sentences.generated.csv uit de frame-catalogus. */

import { readFileSync, writeFileSync } from 'node:fs';
import { parseVerbs } from '../src/data';
import { generateSentences, parseFrames } from '../src/sentenceFrames';

const frames = parseFrames(readFileSync('public/content/sentence_frames.csv', 'utf8'));
const verbs = parseVerbs(readFileSync('public/content/verbs_new.csv', 'utf8'));
const sentences = generateSentences(frames, verbs);

const escape = (value: string | number): string => {
  const s = String(value);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

const header =
  'verb_id,infinitive,sentence_es,sentence_nl,tense_id,is_cloze,person_id,origin,family';
const rows = sentences.map((s) =>
  [
    s.verb_id,
    s.infinitive,
    s.sentence_es,
    s.sentence_nl,
    s.tense_id,
    'true',
    s.person_id,
    s.origin,
    s.family,
  ]
    .map(escape)
    .join(',')
);

writeFileSync(
  'public/content/example_sentences.generated.csv',
  [header, ...rows].join('\n') + '\n',
  'utf8'
);

const families = [...new Set(sentences.map((s) => s.family))].sort().join(', ');
console.log(
  `Gegenereerd: ${sentences.length} zinnen voor ${frames.size} werkwoorden (families: ${families}).`
);
