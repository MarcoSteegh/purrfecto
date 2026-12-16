/**
 * CSV-autofix: corrigeert wat betrouwbaar automatisch kan.
 *  - groep afleiden uit uitgang (reflexief -se → 4; ser/estar/ir uitzonderingen)
 *  - CJK-teken vervangen (許可 → toestemming)
 *  - bekende typos fixen
 *  - dubbele entry's dedupliceren (laagste id wint, goed irregularity_type bewaard)
 * Engelse vertalingen worden NIET automatisch vertaald en blijven dus staan;
 * scripts/validate.ts meldt ze als waarschuwing voor handmatige correctie.
 *
 * Run:  npx tsx scripts/fix.ts
 *       (maakt eerst een backup: verbs_new.csv.bak)
 */
import { readFileSync, writeFileSync, copyFileSync } from 'fs';

const PATH = 'public/content/verbs_new.csv';
copyFileSync(PATH, PATH + '.bak');

const raw = readFileSync(PATH, 'utf-8');
const lines = raw.split(/\r?\n/);
const header = lines[0];

// correcte vertalingen voor bekende problemen (id → vertaling)
const MANUAL_FIXES: Record<number, string> = {
  482: 'toestaan, toelaten', // bevatte 許可
  246: 'vernietigen', // "vernielen"
  421: 'opmaken (met make-up)', // maquillar
  392: 'weggaan', // irse
  17: 'slapen', // "slaoen"
  96: 'durven', // atreverse stond als "duren"
  636: 'liggen', // yacer "to lie"
  40: 'iemand naar bed brengen', // acostar
};

interface Row {
  id: number;
  cells: string[];
}

const rows: Row[] = [];
const seenInf = new Map<string, number>();
const dupIds: string[] = [];

for (let i = 1; i < lines.length; i++) {
  const line = lines[i];
  if (!line.trim()) continue;
  // parse één rij (velden kunnen quoted zijn met komma's)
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
  if (cells.length < 7) {
    // Nooit stilzwijgend een rij laten vallen bij het herschrijven van de CSV.
    throw new Error(`Regel ${i + 1}: verwacht minstens 7 kolommen, kreeg ${cells.length}`);
  }

  const id = parseInt(cells[0], 10);
  const inf = cells[1].trim();

  // deduplicatie op infinitief: eerste (laagste frequentie-rank) wint,
  // maar als de duplicaat een irregularity_type heeft en de eerste niet, neem die over
  if (seenInf.has(inf)) {
    const first = rows.find((r) => r.cells[1].trim() === inf)!;
    if (!first.cells[4].trim() && cells[4].trim()) first.cells[4] = cells[4];
    dupIds.push(`${id}=${inf} (dup of ${first.id})`);
    continue;
  }
  seenInf.set(inf, id);

  // --- groep herleiden ---
  let group = parseInt(cells[3], 10);
  if (!['ser', 'estar', 'ir'].includes(inf)) {
    if (inf.endsWith('se') && inf.length > 4) group = 4;
    else if (inf.endsWith('ar')) group = 1;
    else if (inf.endsWith('er')) group = 2;
    else if (inf.endsWith('ir')) group = 3;
  }
  cells[3] = String(group);

  // --- handmatige fixes ---
  if (MANUAL_FIXES[id]) cells[2] = MANUAL_FIXES[id];

  rows.push({ id, cells });
}

// normale id-volgorde niet afdwingen; sorteer op id voor stabiliteit
rows.sort((a, b) => a.id - b.id);

function toCsvCell(c: string): string {
  if (!/[",\r\n]/.test(c)) return c;
  return `"${c.replace(/"/g, '""')}"`;
}

const out = [
  header,
  ...rows.map((r) => {
    // quote velden met komma's, quotes of regeleinden (RFC 4180)
    return r.cells.map(toCsvCell).join(',');
  }),
].join('\n');

writeFileSync(PATH, out);
console.log(`Geschreven: ${rows.length} rijen`);
if (dupIds.length) console.log(`Verwijderde duplicaten:\n  ${dupIds.join('\n  ')}`);
console.log('Backup: verbs_new.csv.bak');
