import { ConjugationEngine, tenseKey } from './src/engine/conjugation';
import { parseVerbs } from './src/data';
import { readFileSync } from 'fs';

const verbs = parseVerbs(readFileSync('public/content/verbs_new.csv', 'utf-8'));
const eng = new ConjugationEngine();
const K = tenseKey('indicativo', 'Presente');
const KI = tenseKey('indicativo', 'Pretérito indefinido');
const find = (inf: string) =>
  verbs.find((v) => v.infinitive === inf) ?? {
    id: -1,
    infinitive: inf,
    translation_nl: '',
    group: 1,
    irregularity_type: null,
    frequency_rank: 9999,
    is_pro: false,
  };
const g = (inf: string, p: number, t = K) => eng.conjugate(find(inf), t, p as any)?.form; // eslint-disable-line @typescript-eslint/no-explicit-any

const cases: [string, string | undefined, string][] = [
  ['hablar yo', g('hablar', 1), 'hablo'],
  ['comer tú', g('comer', 2), 'comes'],
  ['vivir él', g('vivir', 3), 'vive'],
  ['pensar yo', g('pensar', 1), 'pienso'],
  ['pensar nosotros', g('pensar', 4), 'pensamos'],
  ['poder yo', g('poder', 1), 'puedo'],
  ['dormir yo', g('dormir', 1), 'duermo'],
  ['dormir nosotros', g('dormir', 4), 'dormimos'],
  ['pedir yo', g('pedir', 1), 'pido'],
  ['tener yo', g('tener', 1), 'tengo'],
  ['tener tú', g('tener', 2), 'tienes'],
  ['venir yo', g('venir', 1), 'vengo'],
  ['seguir yo', g('seguir', 1), 'sigo'],
  ['empezar yo', g('empezar', 1), 'empiezo'],
  ['empezar tú', g('empezar', 2), 'empiezas'],
  ['jugar yo', g('jugar', 1), 'juego'],
  ['contar ellos', g('contar', 6), 'cuentan'],
  ['conocer yo', g('conocer', 1), 'conozco'],
  ['pedir él indef', g('pedir', 3, KI), 'pidió'],
  ['dormir él indef', g('dormir', 3, KI), 'durmió'],
  ['hablar él indef', g('hablar', 3, KI), 'habló'],
  // volledig onregelmatig
  ['ser yo', g('ser', 1), 'soy'],
  ['ser nosotros', g('ser', 4), 'somos'],
  ['estar yo', g('estar', 1), 'estoy'],
  ['estar ellos', g('estar', 6), 'están'],
  ['ir yo', g('ir', 1), 'voy'],
  ['ir indef yo', g('ir', 1, KI), 'fui'],
  ['ser indef ellos', g('ser', 6, KI), 'fueron'],
  ['ir imperfecto yo', g('ir', 1, KI.replace('indefinido', 'imperfecto')), 'iba'],
  [
    'ser subj yo',
    g('ser', 1, KI.replace('indicativo_preterito_indefinido', 'subjuntivo_presente')),
    'sea',
  ],
  ['haber yo', g('haber', 1), 'he'],
  ['haber indef ellos', g('haber', 6, KI), 'hubieron'],
];

let fail = 0;
for (const [name, got, want] of cases) {
  const ok = got === want;
  if (!ok) fail++;
  console.log(`${ok ? '✓' : '✗'} ${name}: got=${got} want=${want}`);
}
console.log(fail === 0 ? 'ALL PASS' : `${fail} FAILURES`);
process.exit(fail === 0 ? 0 : 1);
