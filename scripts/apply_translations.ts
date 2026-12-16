/**
 * Past NL-vertalingen uit translations.ts toe op de CSV.
 * Vervangt ALLEEN vertalingen die nog Engels zijn.
 *
 * Run:  npx tsx scripts/apply_translations.ts
 */
import { readFileSync, writeFileSync } from 'fs';
import { NL_TRANSLATIONS } from './translations';

const PATH = 'public/content/verbs_new.csv';
const raw = readFileSync(PATH, 'utf-8');
const lines = raw.split(/\r?\n/);

function isEnglish(t: string): boolean {
  if (/^to /i.test(t)) return true;
  const hits = [
    /\boneself\b/i,
    /\byourself\b/i,
    /\bsomeone\b/i,
    /\bsomething\b/i,
    /\bget\b/i,
    /\bbecome\b/i,
    /\bmake\b/i,
    /\bones'?s\b/i,
    /\bup\b/i,
    /\bout\b/i,
    /\boff\b/i,
    /\binto\b/i,
    /\bor\b/i,
    /\bnot\b/i,
    /\bhave\b/i,
    /\bput\b/i,
    /\bgo\b/i,
    /\bused\b/i,
  ].filter((p) => p.test(t)).length;
  return hits >= 2;
}

/** quote-aware CSV-rij-parser */
function parseRow(line: string): string[] {
  const cells: string[] = [];
  let field = '',
    inQ = false;
  for (let j = 0; j < line.length; j++) {
    const ch = line[j];
    if (inQ) {
      if (ch === '"') {
        if (line[j + 1] === '"') {
          field += '"';
          j++;
        } else inQ = false;
      } else field += ch;
    } else if (ch === '"') inQ = true;
    else if (ch === ',') {
      cells.push(field);
      field = '';
    } else field += ch;
  }
  cells.push(field);
  return cells;
}

/** Zet een cel veilig in CSV: quote bij komma, quote of regeleinde; escape quotes. */
function toCsvCell(c: string): string {
  if (!/[",\r\n]/.test(c)) return c;
  return `"${c.replace(/"/g, '""')}"`;
}

let applied = 0,
  skipped = 0,
  missing = 0;
const missingList: string[] = [];
const outRows: string[] = [lines[0]];

for (let i = 1; i < lines.length; i++) {
  const line = lines[i];
  if (!line.trim()) continue;
  const cells = parseRow(line);
  if (cells.length < 7) {
    outRows.push(line);
    continue;
  }

  const inf = cells[1].trim();
  const nl = NL_TRANSLATIONS[inf];
  if (!nl) {
    missing++;
    missingList.push(inf);
    outRows.push(line);
    continue;
  }
  if (!isEnglish(cells[2])) {
    skipped++;
    outRows.push(line);
    continue;
  }

  cells[2] = nl;
  applied++;
  outRows.push(cells.map(toCsvCell).join(','));
}

writeFileSync(PATH, outRows.join('\n'));
console.log(`Toegepast: ${applied}, al NL: ${skipped}, geen vertaling in woordenboek: ${missing}`);
if (missingList.length) console.log('Ontbrekend: ' + missingList.slice(0, 30).join(', '));
