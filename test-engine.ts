import { ConjugationEngine, tenseKey } from './src/engine/conjugation.ts';
import { parseVerbs } from './src/data';
import { readFileSync } from 'fs';

const verbs = parseVerbs(readFileSync('public/content/verbs_new.csv', 'utf-8'));
const eng = new ConjugationEngine();
const K = tenseKey('indicativo', 'Presente');
const KI = tenseKey('indicativo', 'Pretérito indefinido');
const KP = tenseKey('indicativo', 'Pretérito perfecto');
const KPPC = tenseKey('indicativo', 'Pretérito pluscuamperfecto');
const KFP = tenseKey('indicativo', 'Futuro perfecto');
const KCP = tenseKey('indicativo', 'Condicional perfecto');
const KSPP = tenseKey('subjuntivo', 'Presente perfecto');
const KSMP = tenseKey('subjuntivo', 'Pretérito pluscuamperfecto (-ra)');
const KIN = tenseKey('imperativo', 'Negativo');
const KSF = tenseKey('subjuntivo', 'Futuro');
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
  // samengestelde tijden (haber + participio)
  ['hablar presente perfecto yo', g('hablar', 1, KP), 'he hablado'],
  ['hablar pluscuamperfecto yo', g('hablar', 1, KPPC), 'había hablado'],
  ['hablar futuro perfecto yo', g('hablar', 1, KFP), 'habré hablado'],
  ['hablar condicional perfecto yo', g('hablar', 1, KCP), 'habría hablado'],
  ['hablar subj presente perfecto yo', g('hablar', 1, KSPP), 'haya hablado'],
  ['hablar subj pluscuamperfecto yo', g('hablar', 1, KSMP), 'hubiera hablado'],
  ['comer presente perfecto yo', g('comer', 1, KP), 'he comido'],
  ['vivir presente perfecto yo', g('vivir', 1, KP), 'he vivido'],
  ['ser presente perfecto yo', g('ser', 1, KP), 'he sido'],
  // imperativo negativo
  ['hablar imperativo negativo tú', g('hablar', 2, KIN), 'no hables'],
  ['comer imperativo negativo tú', g('comer', 2, KIN), 'no comas'],
  ['poder imperativo negativo tú', g('poder', 2, KIN), 'no puedas'],
  // subjuntivo futuro
  ['hablar subj futuro yo', g('hablar', 1, KSF), 'hablare'],
  // nieuwe onregelmatige werkwoorden
  ['hacer yo', g('hacer', 1), 'hago'],
  ['hacer tú', g('hacer', 2), 'haces'],
  ['hacer él indef', g('hacer', 3, KI), 'hizo'],
  ['hacer nosotros', g('hacer', 4), 'hacemos'],
  ['decir yo', g('decir', 1), 'digo'],
  ['decir tú', g('decir', 2), 'dices'],
  ['decir él indef', g('decir', 3, KI), 'dijo'],
  ['poder yo', g('poder', 1), 'puedo'],
  ['poder tú', g('poder', 2), 'puedes'],
  ['poder él indef', g('poder', 3, KI), 'pudo'],
  ['querer yo', g('querer', 1), 'quiero'],
  ['querer tú', g('querer', 2), 'quieres'],
  ['querer él indef', g('querer', 3, KI), 'quiso'],
  ['saber yo', g('saber', 1), 'sé'],
  ['saber tú', g('saber', 2), 'sabes'],
  ['saber él indef', g('saber', 3, KI), 'supo'],
  ['poner yo', g('poner', 1), 'pongo'],
  ['poner tú', g('poner', 2), 'pones'],
  ['poner él indef', g('poner', 3, KI), 'puso'],
  ['salir yo', g('salir', 1), 'salgo'],
  ['salir tú', g('salir', 2), 'sales'],
  ['salir él indef', g('salir', 3, KI), 'salió'],
  ['traer yo', g('traer', 1), 'traigo'],
  ['traer tú', g('traer', 2), 'traes'],
  ['traer él indef', g('traer', 3, KI), 'trajo'],
  ['ver yo', g('ver', 1), 'veo'],
  ['ver tú', g('ver', 2), 'ves'],
  ['ver él indef', g('ver', 3, KI), 'vio'],
  ['oír yo', g('oír', 1), 'oigo'],
  ['oír tú', g('oír', 2), 'oyes'],
  ['oír él indef', g('oír', 3, KI), 'oyó'],
  ['leer yo', g('leer', 1), 'leo'],
  ['leer tú', g('leer', 2), 'lees'],
  ['leer él indef', g('leer', 3, KI), 'leyó'],
  // samengestelde tijden met onregelmatig participio
  ['hacer presente perfecto yo', g('hacer', 1, KP), 'he hecho'],
  ['decir presente perfecto yo', g('decir', 1, KP), 'he dicho'],
  ['ser presente perfecto yo', g('ser', 1, KP), 'he sido'],
  ['ver pluscuamperfecto yo', g('ver', 1, KPPC), 'había visto'],
  ['poner futuro perfecto yo', g('poner', 1, KFP), 'habré puesto'],
  ['querer condicional perfecto yo', g('querer', 1, KCP), 'habría querido'],
  ['salir subj presente perfecto yo', g('salir', 1, KSPP), 'haya salido'],
  ['traer subj pluscuamperfecto yo', g('traer', 1, KSMP), 'hubiera traído'],
  // reflexieve werkwoorden in samengestelde tijden (se moet worden gestript)
  ['lavarse presente perfecto yo', g('lavarse', 1, KP), 'me he lavado'],
  ['lavarse pluscuamperfecto yo', g('lavarse', 1, KPPC), 'me había lavado'],
  ['despertarse presente perfecto yo', g('despertarse', 1, KP), 'me he despertado'],
  ['acostarse presente perfecto tú', g('acostarse', 2, KP), 'te has acostado'],
  // onregelmatige participia
  ['abrir presente perfecto yo', g('abrir', 1, KP), 'he abierto'],
  ['escribir presente perfecto yo', g('escribir', 1, KP), 'he escrito'],
  ['morir presente perfecto yo', g('morir', 1, KP), 'he muerto'],
  ['romper presente perfecto yo', g('romper', 1, KP), 'he roto'],
  ['volver presente perfecto yo', g('volver', 1, KP), 'he vuelto'],
  ['freír presente perfecto yo', g('freír', 1, KP), 'he frito'],
  ['imprimir presente perfecto yo', g('imprimir', 1, KP), 'he impreso'],
  ['resolver presente perfecto yo', g('resolver', 1, KP), 'he resuelto'],
  ['cubrir presente perfecto yo', g('cubrir', 1, KP), 'he cubierto'],
  ['descubrir presente perfecto yo', g('descubrir', 1, KP), 'he descubierto'],
  ['abrir pluscuamperfecto yo', g('abrir', 1, KPPC), 'había abierto'],
  ['volver futuro perfecto yo', g('volver', 1, KFP), 'habré vuelto'],
  ['morir subj presente perfecto yo', g('morir', 1, KSPP), 'haya muerto'],
  // extra onregelmatige participia
  ['abrir presente perfecto yo', g('abrir', 1, KP), 'he abierto'],
  ['escribir presente perfecto yo', g('escribir', 1, KP), 'he escrito'],
  ['morir presente perfecto yo', g('morir', 1, KP), 'he muerto'],
  ['romper presente perfecto yo', g('romper', 1, KP), 'he roto'],
  ['volver presente perfecto yo', g('volver', 1, KP), 'he vuelto'],
  ['freír presente perfecto yo', g('freír', 1, KP), 'he frito'],
  ['imprimir presente perfecto yo', g('imprimir', 1, KP), 'he impreso'],
  ['resolver presente perfecto yo', g('resolver', 1, KP), 'he resuelto'],
  ['cubrir presente perfecto yo', g('cubrir', 1, KP), 'he cubierto'],
  ['descubrir presente perfecto yo', g('descubrir', 1, KP), 'he descubierto'],
  ['maldito presente perfecto yo', g('maldecir', 1, KP), 'he maldito'],
  ['bendito presente perfecto yo', g('bendecir', 1, KP), 'he bendito'],
  ['predicho presente perfecto yo', g('predecir', 1, KP), 'he predicho'],
  ['satisfecho presente perfecto yo', g('satisfacer', 1, KP), 'he satisfecho'],
  ['encubierto presente perfecto yo', g('encubrir', 1, KP), 'he encubierto'],
  ['corrupto presente perfecto yo', g('corromper', 1, KP), 'he corrupto'],
  ['devuelto presente perfecto yo', g('devolver', 1, KP), 'he devuelto'],
  ['envuelto presente perfecto yo', g('envolver', 1, KP), 'he envuelto'],
  ['revuelto presente perfecto yo', g('revolver', 1, KP), 'he revuelto'],
  ['dispuesto presente perfecto yo', g('disponer', 1, KP), 'he dispuesto'],
  ['expuesto presente perfecto yo', g('exponer', 1, KP), 'he expuesto'],
  ['impuesto presente perfecto yo', g('imponer', 1, KP), 'he impuesto'],
  ['contradicho presente perfecto yo', g('contradecir', 1, KP), 'he contradicho'],
  // C1-C2 tijden
  // -se varianten
  [
    'hablar subj imperfecto se yo',
    g('hablar', 1, tenseKey('subjuntivo', 'Pretérito imperfecto se')),
    'hablase',
  ],
  [
    'hablar subj pluscuamperfecto se yo',
    g('hablar', 1, tenseKey('subjuntivo', 'Pretérito pluscuamperfecto (-se)')),
    'hubiese hablado',
  ],
  // Progresieve tijden
  [
    'hablar presente progresivo yo',
    g('hablar', 1, tenseKey('indicativo', 'Presente progresivo')),
    'estoy hablando',
  ],
  [
    'comer presente progresivo yo',
    g('comer', 1, tenseKey('indicativo', 'Presente progresivo')),
    'estoy comiendo',
  ],
  [
    'vivir presente progresivo yo',
    g('vivir', 1, tenseKey('indicativo', 'Presente progresivo')),
    'estoy viviendo',
  ],
  [
    'pedir presente progresivo yo',
    g('pedir', 1, tenseKey('indicativo', 'Presente progresivo')),
    'estoy pidiendo',
  ],
  [
    'dormir presente progresivo yo',
    g('dormir', 1, tenseKey('indicativo', 'Presente progresivo')),
    'estoy durmiendo',
  ],
  [
    'hablar imperfecto progresivo yo',
    g('hablar', 1, tenseKey('indicativo', 'Pretérito imperfecto progresivo')),
    'estaba hablando',
  ],
  [
    'hablar futuro progresivo yo',
    g('hablar', 1, tenseKey('indicativo', 'Futuro progresivo')),
    'estaré hablando',
  ],
  [
    'hablar condicional progresivo yo',
    g('hablar', 1, tenseKey('indicativo', 'Condicional progresivo')),
    'estaría hablando',
  ],
  [
    'hablar subj presente progresivo yo',
    g('hablar', 1, tenseKey('subjuntivo', 'Presente progresivo')),
    'esté hablando',
  ],
  [
    'hablar subj imperfecto progresivo yo',
    g('hablar', 1, tenseKey('subjuntivo', 'Pretérito imperfecto progresivo (-ra)')),
    'estuviera hablando',
  ],
  // Pretérito anterior
  [
    'hablar preterito anterior yo',
    g('hablar', 1, tenseKey('indicativo', 'Pretérito anterior')),
    'hube hablado',
  ],
  [
    'ser preterito anterior yo',
    g('ser', 1, tenseKey('indicativo', 'Pretérito anterior')),
    'hube sido',
  ],
  // Subjuntivo futuro (-ra)
  ['hablar subj futuro ra yo', g('hablar', 1, tenseKey('subjuntivo', 'Futuro (-ra)')), 'hablare'],
  // Futuro simple & Condicional simple (infinitief + eindingen)
  ['hablar futuro yo', g('hablar', 1, tenseKey('indicativo', 'Futuro simple')), 'hablaré'],
  ['hablar futuro tú', g('hablar', 2, tenseKey('indicativo', 'Futuro simple')), 'hablarás'],
  ['hablar futuro él', g('hablar', 3, tenseKey('indicativo', 'Futuro simple')), 'hablará'],
  ['hablar futuro nosotros', g('hablar', 4, tenseKey('indicativo', 'Futuro simple')), 'hablaremos'],
  ['comer futuro yo', g('comer', 1, tenseKey('indicativo', 'Futuro simple')), 'comeré'],
  ['vivir futuro yo', g('vivir', 1, tenseKey('indicativo', 'Futuro simple')), 'viviré'],
  [
    'hablar condicional yo',
    g('hablar', 1, tenseKey('indicativo', 'Condicional simple')),
    'hablaría',
  ],
  [
    'hablar condicional tú',
    g('hablar', 2, tenseKey('indicativo', 'Condicional simple')),
    'hablarías',
  ],
  [
    'hablar condicional él',
    g('hablar', 3, tenseKey('indicativo', 'Condicional simple')),
    'hablaría',
  ],
  ['comer condicional yo', g('comer', 1, tenseKey('indicativo', 'Condicional simple')), 'comería'],
  ['vivir condicional yo', g('vivir', 1, tenseKey('indicativo', 'Condicional simple')), 'viviría'],
  // Futuro simple onregelmatige stammen
  ['tener futuro yo', g('tener', 1, tenseKey('indicativo', 'Futuro simple')), 'tendré'],
  ['poner futuro yo', g('poner', 1, tenseKey('indicativo', 'Futuro simple')), 'pondré'],
  ['salir futuro yo', g('salir', 1, tenseKey('indicativo', 'Futuro simple')), 'saldré'],
  ['hacer futuro yo', g('hacer', 1, tenseKey('indicativo', 'Futuro simple')), 'haré'],
  ['poder futuro yo', g('poder', 1, tenseKey('indicativo', 'Futuro simple')), 'podré'],
  ['saber futuro yo', g('saber', 1, tenseKey('indicativo', 'Futuro simple')), 'sabré'],
  ['querer futuro yo', g('querer', 1, tenseKey('indicativo', 'Futuro simple')), 'querré'],
  ['venir futuro yo', g('venir', 1, tenseKey('indicativo', 'Futuro simple')), 'vendré'],
  ['decir futuro yo', g('decir', 1, tenseKey('indicativo', 'Futuro simple')), 'diré'],
  ['haber futuro yo', g('haber', 1, tenseKey('indicativo', 'Futuro simple')), 'habré'],
  // Condicional onregelmatige stammen
  ['tener condicional yo', g('tener', 1, tenseKey('indicativo', 'Condicional simple')), 'tendría'],
  ['hacer condicional yo', g('hacer', 1, tenseKey('indicativo', 'Condicional simple')), 'haría'],
  // Subjuntivo futuro: preterite-stam + accent bij nosotros (RAE: habláremos)
  ['hablar subj futuro nosotros', g('hablar', 4, KSF), 'habláremos'],
  ['tener subj futuro nosotros', g('tener', 4, KSF), 'tuviéremos'],
  // Reflexieve werkwoorden in eenvoudige tijden (groep 4 in de CSV)
  ['lavarse presente yo', g('lavarse', 1, K), 'me lavo'],
  ['lavarse indef yo', g('lavarse', 1, KI), 'me lavé'],
  [
    'lavarse imperfecto nosotros',
    g('lavarse', 4, tenseKey('indicativo', 'Pretérito imperfecto')),
    'nos lavábamos',
  ],
  ['lavarse subj presente tú', g('lavarse', 2, tenseKey('subjuntivo', 'Presente')), 'te laves'],
  ['lavarse futuro yo', g('lavarse', 1, tenseKey('indicativo', 'Futuro simple')), 'me lavaré'],
  ['lavarse gerundio', g('lavarse', 1, tenseKey('gerundio', 'Gerundio')), 'lavándose'],
  ['lavarse imperativo tú', g('lavarse', 2, tenseKey('imperativo', 'Afirmativo')), 'lávate'],
  [
    'lavarse imperativo nosotros',
    g('lavarse', 4, tenseKey('imperativo', 'Afirmativo')),
    'lavémonos',
  ],
  ['lavarse imperativo vosotros', g('lavarse', 5, tenseKey('imperativo', 'Afirmativo')), 'lavaos'],
  [
    'lavarse imperativo negativo tú',
    g('lavarse', 2, tenseKey('imperativo', 'Negativo')),
    'no te laves',
  ],
  [
    'lavarse imperativo con pronombre tú',
    g('lavarse', 2, tenseKey('imperativo', 'Afirmativo con pronombre')),
    'lávate',
  ],
  [
    'lavarse imperativo negativo con pronombre tú',
    g('lavarse', 2, tenseKey('imperativo', 'Negativo con pronombre')),
    'no te laves',
  ],
  ['lavarse subj futuro nosotros', g('lavarse', 4, KSF), 'nos laváremos'],
  // Gerundio-vormen met y en onregelmatige stammen (ook in progresieve tijden)
  [
    'leer presente progresivo yo',
    g('leer', 1, tenseKey('indicativo', 'Presente progresivo')),
    'estoy leyendo',
  ],
  [
    'traer presente progresivo yo',
    g('traer', 1, tenseKey('indicativo', 'Presente progresivo')),
    'estoy trayendo',
  ],
  [
    'oír presente progresivo yo',
    g('oír', 1, tenseKey('indicativo', 'Presente progresivo')),
    'estoy oyendo',
  ],
  // -se vormen van volledig onregelmatige werkwoorden
  [
    'ser subj imperfecto se nosotros',
    g('ser', 4, tenseKey('subjuntivo', 'Pretérito imperfecto se')),
    'fuésemos',
  ],
  [
    'estar subj imperfecto se nosotros',
    g('estar', 4, tenseKey('subjuntivo', 'Pretérito imperfecto se')),
    'estuviésemos',
  ],
];

let fail = 0;
for (const [name, got, want] of cases) {
  const ok = got === want;
  if (!ok) fail++;
  console.log(`${ok ? '✓' : '✗'} ${name}: got=${got} want=${want}`);
}
console.log(fail === 0 ? 'ALL PASS' : `${fail} FAILURES`);
process.exit(fail === 0 ? 0 : 1);
