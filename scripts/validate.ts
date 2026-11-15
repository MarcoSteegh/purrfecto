/**
 * CSV-validator voor verbs_new.csv
 * Detecteert: groep-vs-uitgang mismatches, Engelse vertalingen, verdachte
 * tekens, dubbele id's/infinitieven, onbekende irregularity_types.
 *
 * Run:  npx tsx scripts/validate.ts
 */
import { parseVerbs } from '../src/data';
import { readFileSync } from 'fs';

const csv = readFileSync('public/content/verbs_new.csv', 'utf-8');
const verbs = parseVerbs(csv);

const problems: string[] = [];

// --- 1. Groep vs. werkelijke uitgang ---
function expectedGroup(inf: string): number | null {
  if (inf.endsWith('ar')) return 1;
  if (inf.endsWith('er')) return 2;
  if (inf.endsWith('ir')) return 3;
  return null; // niet-standaard uitgang
}

// reflexieve vormen (-se) → groep 4 in de CSV-conventie
const isReflexive = (inf: string) => inf.endsWith('se') && inf.length > 4;

// Werkwoorden die terecht groep 4 zijn ondanks hun uitgang (volledig onregelmatig)
const LEGIT_GROUP4 = new Set(['ser', 'estar', 'ir', 'irse', 'reír', 'sonreír', 'freír', 'oír']);

const KNOWN_IRR_TYPES = new Set([
  'regular',
  'go_verb',
  'go_verb_zc',
  'stem_change_e_ie',
  'stem_change_o_ue',
  'stem_change_e_i',
  'stem_change_e_ie_zc',
  'stem_change_e_i_gu',
  'stem_change_u_ue',
  'fully_irregular',
]);

const seenIds = new Map<number, string>();
const seenInfs = new Map<string, number>();

// Veelvoorkomende Engelse patronen in vertalingen
const ENGLISH_PATTERNS = [
  /^to /i,
  /\bto be\b/i,
  /\boneself\b/i,
  /\bthe\b/i,
  /\byourself\b/i,
  /\bsomeone\b/i,
  /\bsomething\b/i,
  /\bget\b/i,
  /\bbecome\b/i,
  /\bmake\b/i,
  /\bfor\b/i,
  /\bwith\b/i,
  /\bfrom\b/i,
  /\bup\b/i,
  /\bdown\b/i,
  /\bout\b/i,
  /\boff\b/i,
  /\bone'?s\b/i,
  /\binto\b/i,
  /\bof\b/i,
  /\bor\b/i,
  /\bnot\b/i,
  /\bin\b/i,
  /\bon\b/i,
  /\bhave\b/i,
  /\bdo\b/i,
  /\ba\b\s/,
  /\ban\b\s/,
  /\band\b/i,
  /\bbe\b/i,
  /\bused\b/i,
  /\btake\b/i,
  /\bgive\b/i,
  /\bput\b/i,
  /\bgo\b/i,
  /\bcome\b/i,
  /\bfrom\b/i,
  /\bthat\b/i,
  /\bwhich\b/i,
  /\bwho\b/i,
];

for (const v of verbs) {
  const tag = `regel ${v.id} (${v.infinitive})`;

  // dubbele id's
  if (seenIds.has(v.id))
    problems.push(`${tag}: dubbel id ${v.id}, ook gebruikt voor "${seenIds.get(v.id)}"`);
  seenIds.set(v.id, v.infinitive);

  // dubbele infinitieven
  if (seenInfs.has(v.infinitive))
    problems.push(`${tag}: duplicaat — ook regel ${seenInfs.get(v.infinitive)}`);
  seenInfs.set(v.infinitive, v.id);

  // groep-check
  const legitGroup4 = LEGIT_GROUP4.has(v.infinitive);
  const exp = expectedGroup(v.infinitive);
  if (exp !== null && v.group !== exp && !legitGroup4) {
    problems.push(
      `${tag}: groep=${v.group} maar uitgang zegt groep=${exp} (-${v.infinitive.slice(-2)})`
    );
  }
  if (v.group === 4 && !isReflexive(v.infinitive) && !legitGroup4) {
    problems.push(`${tag}: groep=4 maar is geen reflexief (-se)`);
  }
  if (isReflexive(v.infinitive) && v.group !== 4) {
    problems.push(`${tag}: reflexief maar groep=${v.group} (verwacht 4)`);
  }

  // Engelse vertaling?
  const engHits = ENGLISH_PATTERNS.filter((p) => p.test(v.translation_nl)).length;
  if (engHits >= 2 || /^to /i.test(v.translation_nl)) {
    problems.push(`${tag}: waarschijnlijk ENGELSE vertaling: "${v.translation_nl}"`);
  }

  // verdachte tekens (CJK, dubbele spaties, trailing puntkomma's)
  if (/[\u4e00-\u9fff\u3040-\u30ff]/.test(v.translation_nl)) {
    problems.push(`${tag}: CJK-teken in vertaling: "${v.translation_nl}"`);
  }
  if (/\s{2,}/.test(v.translation_nl)) {
    problems.push(`${tag}: dubbele spatie in vertaling`);
  }

  // onbekende irregularity_type
  if (v.irregularity_type && !KNOWN_IRR_TYPES.has(v.irregularity_type)) {
    problems.push(`${tag}: onbekend irregularity_type "${v.irregularity_type}"`);
  }

  // expliciet "regular" maar geen gemeenschappelijke stam?? — informatief
  if (v.irregularity_type === 'fully_irregular') {
    // ok, heeft aparte tabellen nodig
  }
}

console.log(`Gecontroleerd: ${verbs.length} werkwoorden`);
if (problems.length === 0) {
  console.log('✓ Geen problemen gevonden');
} else {
  console.log(`\n${problems.length} problemen:\n`);
  for (const p of problems) console.log('  • ' + p);
}

// groepeer problemen per categorie voor het rapport
const cats = new Map<string, number>();
for (const p of problems) {
  const c = p.includes('ENGELSE')
    ? 'Engelse vertaling'
    : p.includes('groep=')
      ? 'groep mismatch'
      : p.includes('dubbel') || p.includes('duplicaat')
        ? 'duplicaat'
        : p.includes('CJK')
          ? 'CJK-teken'
          : p.includes('onbekend')
            ? 'onbekend irr-type'
            : 'overig';
  cats.set(c, (cats.get(c) ?? 0) + 1);
}
console.log('\nSamenvatting:', Object.fromEntries(cats));
