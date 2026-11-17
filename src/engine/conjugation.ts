import { Person, Verb } from '../types';
import { lookupIrregular, getIrregularParticiple } from './irregular';
import { STEM_CHANGE_RULES, TENSE_RULES } from '../formalRules';

export type StemChangeType = 'e_ie' | 'o_ue' | 'e_i' | 'u_ue' | 'o_u' | 'go' | 'zc' | 'gu_g';

interface Endings {
  [person: number]: string;
}

const P = Person;

const PRESENT_ENDINGS: Record<'ar' | 'er' | 'ir', Endings> = {
  ar: {
    [P.Yo]: 'o',
    [P.Tu]: 'as',
    [P.El]: 'a',
    [P.Nosotros]: 'amos',
    [P.Vosotros]: 'áis',
    [P.Ellos]: 'an',
  },
  er: {
    [P.Yo]: 'o',
    [P.Tu]: 'es',
    [P.El]: 'e',
    [P.Nosotros]: 'emos',
    [P.Vosotros]: 'éis',
    [P.Ellos]: 'en',
  },
  ir: {
    [P.Yo]: 'o',
    [P.Tu]: 'es',
    [P.El]: 'e',
    [P.Nosotros]: 'imos',
    [P.Vosotros]: 'ís',
    [P.Ellos]: 'en',
  },
};
const SUBJ_PRES: Record<'ar' | 'er' | 'ir', Endings> = {
  ar: {
    [P.Yo]: 'e',
    [P.Tu]: 'es',
    [P.El]: 'e',
    [P.Nosotros]: 'emos',
    [P.Vosotros]: 'éis',
    [P.Ellos]: 'en',
  },
  er: {
    [P.Yo]: 'a',
    [P.Tu]: 'as',
    [P.El]: 'a',
    [P.Nosotros]: 'amos',
    [P.Vosotros]: 'áis',
    [P.Ellos]: 'an',
  },
  ir: {
    [P.Yo]: 'a',
    [P.Tu]: 'as',
    [P.El]: 'a',
    [P.Nosotros]: 'amos',
    [P.Vosotros]: 'áis',
    [P.Ellos]: 'an',
  },
};
const SUBJ_IMP_RA: Record<'ar' | 'er' | 'ir', Endings> = {
  ar: {
    [P.Yo]: 'ara',
    [P.Tu]: 'aras',
    [P.El]: 'ara',
    [P.Nosotros]: 'áramos',
    [P.Vosotros]: 'arais',
    [P.Ellos]: 'aran',
  },
  er: {
    [P.Yo]: 'iera',
    [P.Tu]: 'ieras',
    [P.El]: 'iera',
    [P.Nosotros]: 'iéramos',
    [P.Vosotros]: 'ierais',
    [P.Ellos]: 'ieran',
  },
  ir: {
    [P.Yo]: 'iera',
    [P.Tu]: 'ieras',
    [P.El]: 'iera',
    [P.Nosotros]: 'iéramos',
    [P.Vosotros]: 'ierais',
    [P.Ellos]: 'ieran',
  },
};
// Subjuntivo imperfecto (-se): alternatieve vorm van -ra
const SUBJ_IMP_SE: Record<'ar' | 'er' | 'ir', Endings> = {
  ar: {
    [P.Yo]: 'ase',
    [P.Tu]: 'ases',
    [P.El]: 'ase',
    [P.Nosotros]: 'ásemos',
    [P.Vosotros]: 'aseis',
    [P.Ellos]: 'asen',
  },
  er: {
    [P.Yo]: 'iese',
    [P.Tu]: 'ieses',
    [P.El]: 'iese',
    [P.Nosotros]: 'iésemos',
    [P.Vosotros]: 'ieseis',
    [P.Ellos]: 'iesen',
  },
  ir: {
    [P.Yo]: 'iese',
    [P.Tu]: 'ieses',
    [P.El]: 'iese',
    [P.Nosotros]: 'iésemos',
    [P.Vosotros]: 'ieseis',
    [P.Ellos]: 'iesen',
  },
};
const IMPERATIVO: Record<'ar' | 'er' | 'ir', Endings> = {
  ar: { [P.Tu]: 'a', [P.El]: 'e', [P.Nosotros]: 'emos', [P.Vosotros]: 'ad', [P.Ellos]: 'en' },
  er: { [P.Tu]: 'e', [P.El]: 'a', [P.Nosotros]: 'amos', [P.Vosotros]: 'id', [P.Ellos]: 'an' },
  ir: { [P.Tu]: 'e', [P.El]: 'a', [P.Nosotros]: 'amos', [P.Vosotros]: 'id', [P.Ellos]: 'an' },
};
const FUTURO: Endings = {
  [P.Yo]: 'é',
  [P.Tu]: 'ás',
  [P.El]: 'á',
  [P.Nosotros]: 'emos',
  [P.Vosotros]: 'éis',
  [P.Ellos]: 'án',
};
const CONDICIONAL: Endings = {
  [P.Yo]: 'ía',
  [P.Tu]: 'ías',
  [P.El]: 'ía',
  [P.Nosotros]: 'íamos',
  [P.Vosotros]: 'íais',
  [P.Ellos]: 'ían',
};
const INDEF_AR: Endings = {
  [P.Yo]: 'é',
  [P.Tu]: 'aste',
  [P.El]: 'ó',
  [P.Nosotros]: 'amos',
  [P.Vosotros]: 'asteis',
  [P.Ellos]: 'aron',
};
const INDEF_ERIR: Endings = {
  [P.Yo]: 'í',
  [P.Tu]: 'iste',
  [P.El]: 'ió',
  [P.Nosotros]: 'imos',
  [P.Vosotros]: 'isteis',
  [P.Ellos]: 'ieron',
};
const IMPERF_AR: Endings = {
  [P.Yo]: 'aba',
  [P.Tu]: 'abas',
  [P.El]: 'aba',
  [P.Nosotros]: 'ábamos',
  [P.Vosotros]: 'abais',
  [P.Ellos]: 'aban',
};
const IMPERF_ERIR: Endings = {
  [P.Yo]: 'ía',
  [P.Tu]: 'ías',
  [P.El]: 'ía',
  [P.Nosotros]: 'íamos',
  [P.Vosotros]: 'íais',
  [P.Ellos]: 'ían',
};
// Subjuntivo futuro wordt inline afgehandeld (zie conjugate methode).

const ENDINGS_FOR: Record<string, Record<'ar' | 'er' | 'ir', Endings>> = {
  indicativo_presente: PRESENT_ENDINGS,
  indicativo_preterito_indefinido: { ar: INDEF_AR, er: INDEF_ERIR, ir: INDEF_ERIR },
  indicativo_preterito_imperfecto: { ar: IMPERF_AR, er: IMPERF_ERIR, ir: IMPERF_ERIR },
  subjuntivo_presente: SUBJ_PRES,
  subjuntivo_preterito_imperfecto_ra: SUBJ_IMP_RA,
  subjuntivo_preterito_imperfecto_se: SUBJ_IMP_SE,
  imperativo_afirmativo: IMPERATIVO,
};

/** Welke stamverandering hoort bij irregularity_type + tijd. */
function changeFor(
  irr: string | null,
  tenseKey: string,
  verbGroup: number
): StemChangeType | undefined {
  if (!irr) return undefined;
  const isPresentLike =
    tenseKey === 'indicativo_presente' ||
    tenseKey === 'subjuntivo_presente' ||
    tenseKey === 'subjuntivo_preterito_imperfecto_ra' ||
    tenseKey === 'subjuntivo_preterito_imperfecto_se' ||
    tenseKey === 'imperativo_afirmativo' ||
    tenseKey === 'imperativo_negativo';
  const isIndef = tenseKey === 'indicativo_preterito_indefinido';

  // genieksleutel: welk soort stamverandering
  // (gu_g alleen bij echte gu-verben zoals seguir/conseguir — type bevat 'gu'
  //  als onderdeel van 'stem_change_e_i_gu'; 'go' matcht anders ook in 'go_verb'!)
  let base: StemChangeType | undefined;
  if (irr.includes('e_i_gu')) base = 'gu_g';
  else if (irr.includes('e_ie')) base = 'e_ie';
  else if (irr.includes('u_ue')) base = 'u_ue';
  else if (irr.includes('o_ue')) base = 'o_ue';
  else if (irr.includes('e_i')) base = 'e_i';
  else if (irr.includes('zc')) base = 'zc';
  else if (irr.includes('go_verb')) base = 'go';

  if (isIndef) {
    if (verbGroup !== 3 && !(base === 'o_ue' || base === 'e_i')) return undefined;
    // dormir/morir → o→u ; pedir/... → e→i (alleen 3s/3p)
    if (base === 'o_ue') return 'o_u';
    if (base === 'e_i') return 'e_i';
    if (base === 'gu_g') return 'e_i';
    return undefined;
  }
  if (!isPresentLike) return undefined;
  return base;
}

const KIND_BY_VERB_GROUP: Record<number, 'ar' | 'er' | 'ir'> = { 1: 'ar', 2: 'er', 3: 'ir' };

/** Go-verben die óók een e→ie stamverandering hebben (tener → tienes). */
const GO_WITH_E_IE = new Set([
  'tener',
  'venir',
  'contener',
  'mantener',
  'obtener',
  'detener',
  'convenir',
  'entretener',
  'preterver',
  'prever',
]);

/** Map van samengestelde tenseKey → tenseKey van het hulpwerkwoord "haber". */
const COMPOUND_TENSE_MAP: Record<string, string> = {
  indicativo_preterito_perfecto: 'indicativo_presente', // he hablado
  indicativo_preterito_pluscuamperfecto: 'indicativo_preterito_imperfecto', // había hablado
  indicativo_futuro_perfecto: 'indicativo_futuro_simple', // habré hablado
  indicativo_condicional_perfecto: 'indicativo_condicional_simple', // habría hablado
  subjuntivo_presente_perfecto: 'subjuntivo_presente', // haya hablado
  'subjuntivo_preterito_pluscuamperfecto_(-ra)': 'subjuntivo_preterito_imperfecto_ra', // hubiera hablado
  'subjuntivo_preterito_pluscuamperfecto_(-se)': 'subjuntivo_preterito_imperfecto_se', // hubiese hablado
  indicativo_preterito_anterior: 'indicativo_preterito_indefinido', // hube hablado
  // Progresieve tijden: estar + gerundio
  indicativo_presente_progresivo: 'indicativo_presente', // estoy hablando
  indicativo_preterito_imperfecto_progresivo: 'indicativo_preterito_imperfecto', // estaba hablando
  indicativo_futuro_progresivo: 'indicativo_futuro_simple', // estaré hablando
  indicativo_condicional_progresivo: 'indicativo_condicional_simple', // estaría hablando
  subjuntivo_presente_progresivo: 'subjuntivo_presente', // esté hablando
  'subjuntivo_preterito_imperfecto_progresivo_(-ra)': 'subjuntivo_preterito_imperfecto_ra', // estuviera hablando
};

/** Bereken het participio van een regelmatig werkwoord. */
function getParticiple(infinitive: string): string | null {
  // Strip optionele reflexieve 'se' voor participio-berekening (lavarse → lavar → lavado)
  const base = infinitive.endsWith('se') ? infinitive.slice(0, -2) : infinitive;
  const stem = base.slice(0, -2);
  const ending = base.slice(-2);
  if (ending === 'ar') return stem + 'ado';
  if (ending === 'er' || ending === 'ir') return stem + 'ido';
  return null;
}

export function tenseKey(mood: string, nameEs: string): string {
  return `${mood}_${nameEs
    .toLowerCase()
    .replace(/ /g, '_')
    .replace(/é/g, 'e')
    .replace(/í/g, 'i')
    .replace(/ó/g, 'o')
    .replace(/ú/g, 'u')}`;
}

export class ConjugationEngine {
  /** irregularity_type → extra 1s-vervoeging (go/zc) of stamverandering */
  conjugate(
    verb: Verb,
    tenseKey: string,
    person: Person
  ): { form: string; explanation: string; formalExplanation: string } | null {
    // 0. Gerundio (onpersoonlijke vorm: -ando/-iendo)
    if (tenseKey === 'gerundio_gerundio') {
      const base = verb.infinitive.endsWith('se') ? verb.infinitive.slice(0, -2) : verb.infinitive;
      const stem = base.slice(0, -2);
      const ending = base.slice(-2);
      let gerundio: string | null = null;
      if (ending === 'ar') {
        gerundio = stem + 'ando';
      } else if (ending === 'er' || ending === 'ir') {
        const irr = verb.irregularity_type ?? '';
        let gStem = stem;
        if (irr.includes('e_i') || irr.includes('e_i_gu')) {
          const idx = gStem.lastIndexOf('e');
          if (idx !== -1) gStem = gStem.slice(0, idx) + 'i' + gStem.slice(idx + 1);
        } else if (irr.includes('o_ue')) {
          const idx = gStem.lastIndexOf('o');
          if (idx !== -1) gStem = gStem.slice(0, idx) + 'u' + gStem.slice(idx + 1);
        }
        // Onregelmatige gerundia
        if (verb.infinitive === 'decir') gerundio = 'diciendo';
        else if (verb.infinitive === 'leer') gerundio = 'leyendo';
        else if (verb.infinitive === 'oír') gerundio = 'oyendo';
        else if (verb.infinitive === 'ir') gerundio = 'yendo';
        else if (verb.infinitive === 'poder') gerundio = 'pudiendo';
        else gerundio = gStem + 'iendo';
      }
      if (!gerundio) return null;
      return {
        form: gerundio,
        explanation: `Gerundio van "${verb.infinitive}": ${gerundio}.`,
        formalExplanation: 'Onvoltooid deelwoord (-ando voor -ar, -iendo voor -er/-ir).',
      };
    }

    // 0a. Progresieve tijden: estar + gerundio
    const estarTenseKey = COMPOUND_TENSE_MAP[tenseKey];
    if (estarTenseKey && tenseKey.includes('progresivo')) {
      const base = verb.infinitive.endsWith('se') ? verb.infinitive.slice(0, -2) : verb.infinitive;
      const stem = base.slice(0, -2);
      const ending = base.slice(-2);
      let gerundio: string | null = null;
      if (ending === 'ar') {
        gerundio = stem + 'ando';
      } else if (ending === 'er' || ending === 'ir') {
        const irr = verb.irregularity_type ?? '';
        let gStem = stem;
        if (irr.includes('e_i') || irr.includes('e_i_gu')) {
          // pedir → pidiendo, seguir → siguiendo
          const idx = gStem.lastIndexOf('e');
          if (idx !== -1) gStem = gStem.slice(0, idx) + 'i' + gStem.slice(idx + 1);
        } else if (irr.includes('o_ue')) {
          // dormir → durmiendo, morir → muriendo
          const idx = gStem.lastIndexOf('o');
          if (idx !== -1) gStem = gStem.slice(0, idx) + 'u' + gStem.slice(idx + 1);
        }
        gerundio = gStem + 'iendo';
      }
      if (!gerundio) return null;
      const estarLookup = lookupIrregular('estar', estarTenseKey, person);
      if (!estarLookup) return null;
      // Reflexieve werkwoorden: voeg het reflexief pronomen toe (lavarse → me estoy lavando)
      const isReflexive = verb.infinitive.endsWith('se');
      const reflexivePronoun = isReflexive
        ? ({
            [Person.Yo]: 'me',
            [Person.Tu]: 'te',
            [Person.El]: 'se',
            [Person.Nosotros]: 'nos',
            [Person.Vosotros]: 'os',
            [Person.Ellos]: 'se',
          }[person] ?? '')
        : '';
      const form = reflexivePronoun
        ? `${reflexivePronoun} ${estarLookup.form} ${gerundio}`
        : `${estarLookup.form} ${gerundio}`;
      return {
        form,
        explanation: `Progresieve tijd: "${estarLookup.form}" + gerundio "${gerundio}".`,
        formalExplanation: `${TENSE_RULES[tenseKey] ?? ''}`,
      };
    }

    // 0. Samengestelde tijden: haber + participio
    const haberTenseKey = COMPOUND_TENSE_MAP[tenseKey];
    if (haberTenseKey) {
      const bareInf = verb.infinitive.replace(/se$/, '');
      let participle = getIrregularParticiple(bareInf);
      if (!participle) participle = getParticiple(bareInf);
      if (!participle) return null;
      const haberLookup = lookupIrregular('haber', haberTenseKey, person);
      if (!haberLookup) return null;
      // Reflexieve werkwoorden: voeg het reflexief pronomen toe (lavarse → me he lavado, te has lavado, se ha lavado, enz.)
      const isReflexive = verb.infinitive.endsWith('se');
      const reflexivePronoun = isReflexive
        ? ({
            [Person.Yo]: 'me',
            [Person.Tu]: 'te',
            [Person.El]: 'se',
            [Person.Nosotros]: 'nos',
            [Person.Vosotros]: 'os',
            [Person.Ellos]: 'se',
          }[person] ?? '')
        : '';
      const form = reflexivePronoun
        ? `${reflexivePronoun} ${haberLookup.form} ${participle}`
        : `${haberLookup.form} ${participle}`;
      return {
        form,
        explanation: `Samengestelde tijd: "${haberLookup.form}" + participio "${participle}".`,
        formalExplanation: `${TENSE_RULES[tenseKey] ?? ''}`,
      };
    }

    // Futuro simple & Condicional simple: eindingen worden toegevoegd aan de volledige infinitief (niet de stam)
    if (tenseKey === 'indicativo_futuro_simple' || tenseKey === 'indicativo_condicional_simple') {
      const endings = tenseKey === 'indicativo_futuro_simple' ? FUTURO : CONDICIONAL;
      const suffix = endings[person];
      if (suffix === undefined) return null;
      // Onregelmatige stammen voor futuro/condicional
      const FUTURO_STEMS: Record<string, string> = {
        tener: 'tendr',
        poner: 'pondr',
        salir: 'saldr',
        hacer: 'har',
        poder: 'podr',
        saber: 'sabr',
        querer: 'querr',
        venir: 'vendr',
        decir: 'dir',
        haber: 'habr',
      };
      const irregularStem = FUTURO_STEMS[verb.infinitive];
      const base = irregularStem ? irregularStem : verb.infinitive;
      return {
        form: `${base}${suffix}`,
        explanation: `${tenseKey === 'indicativo_futuro_simple' ? 'Futuro simple' : 'Condicional simple'}: "${base}" + "${suffix}".`,
        formalExplanation: `${TENSE_RULES[tenseKey] ?? ''}`,
      };
    }

    // Subjuntivo futuro: eindingen worden toegevoegd aan de volledige infinitive (niet de stem)
    if (tenseKey === 'subjuntivo_futuro' || tenseKey === 'subjuntivo_futuro_(-ra)') {
      const SUBJ_FUT_ENDINGS: Endings = {
        [P.Yo]: 'e',
        [P.Tu]: 'es',
        [P.El]: 'e',
        [P.Nosotros]: 'emos',
        [P.Vosotros]: 'eis',
        [P.Ellos]: 'en',
      };
      const suffix = SUBJ_FUT_ENDINGS[person];
      if (suffix === undefined) return null;
      return {
        form: `${verb.infinitive}${suffix}`,
        explanation: `Subjuntivo futuro: "${verb.infinitive}" + "${suffix}".`,
        formalExplanation: `${TENSE_RULES[tenseKey] ?? TENSE_RULES['subjuntivo_futuro'] ?? ''}`,
      };
    }

    // 1. Volledig onregelmatige werkwoorden (ser/estar/ir/haber) uit tabellen
    const irrLookup = lookupIrregular(verb.infinitive, tenseKey, person);
    if (irrLookup) return irrLookup;
    if (verb.irregularity_type === 'fully_irregular') return null; // geen tabel → overslaan

    // Imperativo negativo: "no" + subjuntivo presente
    if (tenseKey === 'imperativo_negativo') {
      if (person === Person.Yo) return null; // imperativo heeft geen 1e persoon
      const subjResult = this.conjugate(verb, 'subjuntivo_presente', person);
      if (!subjResult) return null;
      return {
        form: `no ${subjResult.form}`,
        explanation: `Imperativo negativo: "no" + subjuntivo presente ("${subjResult.form}").`,
        formalExplanation: `${TENSE_RULES['imperativo_negativo'] ?? ''}`,
      };
    }

    // Imperativo afirmativo con pronombre: imperativo tú + enclitisch pronomen (háblame)
    if (tenseKey === 'imperativo_afirmativo_con_pronombre') {
      if (person !== Person.Tu) return null; // alleen tú-vorm
      const impResult = this.conjugate(verb, 'imperativo_afirmativo', person);
      if (!impResult) return null;
      // Voeg accent toe op de beklemtoonde lettergreep en plak 'me' erachter
      const base = impResult.form;
      let accented = base;
      // Heuristiek: als het woord 2+ lettergrepen heeft, accent op de eerste lettergreep
      // (habla → háblame, come → cómeme, vive → víveme)
      // Bij 1 lettergreep (di, da, ve) accent op die lettergreep (dime → dímelo)
      const vowels = 'aeiouáéíóú';
      let firstVowelIdx = -1;
      for (let i = 0; i < base.length; i++) {
        if (vowels.includes(base[i].toLowerCase())) {
          firstVowelIdx = i;
          break;
        }
      }
      if (firstVowelIdx !== -1 && base.length > 2) {
        // Accent op de eerste klinker als het woord 2+ lettergrepen heeft
        const ch = base[firstVowelIdx];
        const accentedCh = { a: 'á', e: 'é', i: 'í', o: 'ó', u: 'ú' }[ch.toLowerCase()] ?? ch;
        accented = base.slice(0, firstVowelIdx) + accentedCh + base.slice(firstVowelIdx + 1);
      } else if (firstVowelIdx !== -1) {
        // 1 lettergreep: accent op die klinker
        const ch = base[firstVowelIdx];
        const accentedCh = { a: 'á', e: 'é', i: 'í', o: 'ó', u: 'ú' }[ch.toLowerCase()] ?? ch;
        accented = base.slice(0, firstVowelIdx) + accentedCh + base.slice(firstVowelIdx + 1);
      }
      return {
        form: `${accented}me`,
        explanation: `Imperativo afirmativo con pronombre: "${impResult.form}" + enclitisch "me" → "${accented}me".`,
        formalExplanation: `${TENSE_RULES['imperativo_afirmativo_con_pronombre'] ?? ''}`,
      };
    }

    // Imperativo negativo con pronombre: "no" + pronomen + subjuntivo presente
    if (tenseKey === 'imperativo_negativo_con_pronombre') {
      if (person !== Person.Tu) return null; // alleen tú-vorm
      const subjResult = this.conjugate(verb, 'subjuntivo_presente', person);
      if (!subjResult) return null;
      return {
        form: `no me ${subjResult.form}`,
        explanation: `Imperativo negativo con pronombre: "no" + "me" + subjuntivo presente ("${subjResult.form}").`,
        formalExplanation: `${TENSE_RULES['imperativo_negativo_con_pronombre'] ?? ''}`,
      };
    }

    // reflexieven van ser/estar/ir (serse bestaat niet, maar evt. toekomst)
    const baseInf = verb.infinitive.replace(/se$/, '');
    if (baseInf !== verb.infinitive) {
      const reflLookup = lookupIrregular(baseInf, tenseKey, person);
      if (reflLookup) return reflLookup; // pronomen vangt UI op
    }
    // Groep bepalen op basis van de werkelijke uitgang (CSV-groep is soms fout,
    // bijv. empezar staat op groep 2 maar eindigt op -ar).
    const inf = verb.infinitive;
    let group = verb.group;
    if (group !== 4) {
      if (inf.endsWith('ar')) group = 1;
      else if (inf.endsWith('er')) group = 2;
      else if (inf.endsWith('ir')) group = 3;
    }
    const kind = KIND_BY_VERB_GROUP[group];
    if (!kind) return null;

    const endings = ENDINGS_FOR[tenseKey]?.[kind];
    if (!endings) return null;
    const suffix = endings[person];
    if (suffix === undefined) return null; // bv. imperativo yo

    const change = changeFor(verb.irregularity_type, tenseKey, group);
    const irr = verb.irregularity_type ?? '';
    let stem = inf.slice(0, -2);

    const isYo = person === Person.Yo;
    const noChangePerson = person === Person.Nosotros || person === Person.Vosotros;

    // 1. Stamverandering (e_ie/o_ue/e_i/u_ue/o_u) — niet in nosotros/vosotros
    const vowelChange =
      change && ['e_ie', 'o_ue', 'e_i', 'u_ue', 'o_u'].includes(change) ? change : undefined;
    if (vowelChange && !noChangePerson) {
      stem = applyStemChange(stem, vowelChange, person);
    }

    // go-verben met stem change (tener→tienes, venir→vienes): e_ie in 2s/3s/3p
    if (change === 'go' && GO_WITH_E_IE.has(inf) && !noChangePerson && !isYo) {
      stem = applyStemChange(stem, 'e_ie', person);
    }

    // 2. 1s-afwijkingen: go / zc (combinatie met stamverandering mogelijk)
    let finalSuffix = suffix;
    let explanation = '';
    if (change === 'go' && isYo && tenseKey === 'indicativo_presente') {
      finalSuffix = 'go';
      explanation = `Onregelmatige -go vervoeging in 1e persoon (${verb.infinitive} → ${stem}go).`;
    } else if (
      irr.includes('zc') &&
      isYo &&
      tenseKey === 'indicativo_presente' &&
      /c[eé]r$|cir$/.test(inf)
    ) {
      // z→c: conocer → conozco (stam 'conoc' + z + c)
      stem = stem.slice(0, -1) + 'zc';
      explanation = `z → c voor 1e persoon (${verb.infinitive} → ${stem}o).`;
    } else if (change === 'gu_g' && isYo && tenseKey === 'indicativo_presente') {
      // seguir → sigo: gu→g en e→i (stam is al 'sig' door vowelChange e_i? nee:
      // changeFor geeft gu_g, dus vowelChange was undefined — doe beide hier)
      const s = stem.replace(/gu$/, 'g');
      const idx = s.lastIndexOf('e');
      stem = idx === -1 ? s : s.slice(0, idx) + 'i' + s.slice(idx + 1);
      explanation = `gu → g en e → i voor 1e persoon (${inf} → ${stem}o).`;
    } else {
      explanation = explanationFor(
        verb,
        tenseKey,
        person,
        vowelChange ?? change,
        finalSuffix,
        stem
      );
    }

    const formalExplanation =
      `${STEM_CHANGE_RULES[change ?? ''] ?? ''} ${TENSE_RULES[tenseKey] ?? ''}`.trim();
    return { form: stem + finalSuffix, explanation, formalExplanation };
  }
}

function explanationFor(
  verb: Verb,
  _tense: string,
  person: Person,
  change: StemChangeType | undefined,
  suffix: string,
  stem: string
): string {
  if (change && person !== Person.Nosotros && person !== Person.Vosotros) {
    const map: Record<string, string> = {
      e_ie: `Stamverandering e → ie (${verb.infinitive} → ${stem}${suffix}). Geldt niet voor nosotros/vosotros.`,
      o_ue: `Stamverandering o → ue (${verb.infinitive} → ${stem}${suffix}). Geldt niet voor nosotros/vosotros.`,
      e_i: `Stamverandering e → i (${verb.infinitive} → ${stem}${suffix}). Geldt niet voor nosotros/vosotros.`,
      u_ue: `Stamverandering u → ue (${verb.infinitive} → ${stem}${suffix}). Geldt niet voor nosotros/vosotros.`,
      o_u: `Stamverandering o → u in 3s/3p van de indefinido (${verb.infinitive}).`,
    };
    return map[change] ?? `${verb.infinitive}: stam + ${suffix}.`;
  }
  return `${verb.infinitive}: stam "${stem}" + ${suffix}.`;
}

export function applyStemChange(
  stem: string,
  change: StemChangeType | string,
  _person?: Person
): string {
  // Vervang de LAATSTE klinker in de stam (pensar → piens-o, poder → pued-o, pedir → pid-o)
  const swapVowel = (vowel: string, to: string) => {
    const idx = stem.lastIndexOf(vowel);
    if (idx === -1) return stem;
    return stem.slice(0, idx) + to + stem.slice(idx + 1);
  };
  switch (change) {
    case 'e_ie':
      return swapVowel('e', 'ie');
    case 'e_i':
      return swapVowel('e', 'i');
    case 'o_ue':
      return swapVowel('o', 'ue');
    case 'u_ue':
      return swapVowel('u', 'ue');
    case 'o_u':
      return swapVowel('o', 'u');
    default:
      return stem;
  }
}
