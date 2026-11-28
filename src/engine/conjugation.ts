import { Person, Verb } from '../types';
import { lookupIrregular, getIrregularParticiple } from './irregular';
import { ORTHOGRAPHY_RULES, STEM_CHANGE_RULES, TENSE_RULES } from '../formalRules';

export type StemChangeType = 'e_ie' | 'o_ue' | 'e_i' | 'u_ue' | 'o_u' | 'go' | 'zc' | 'gu_g';

interface Endings {
  [person: number]: string;
}

const P = Person;

/** Verwijder accenten/diéresis zodat uitgangen betrouwbaar vergeleken kunnen worden
 *  (reír → reir, oír → oir). De infinitief zelf blijft ongewijzigd. */
const ACCENT_FOLD: Record<string, string> = {
  á: 'a',
  é: 'e',
  í: 'i',
  ó: 'o',
  ú: 'u',
  ü: 'u',
  Á: 'A',
  É: 'E',
  Í: 'I',
  Ó: 'O',
  Ú: 'U',
  Ü: 'U',
};

export function deaccent(value: string): string {
  return value.replace(/[áéíóúüÁÉÍÓÚÜ]/g, (c) => ACCENT_FOLD[c] ?? c);
}

/** Eerste klinker van een uitgang (accenten genegeerd): 'é' → 'e', 'ieron' → 'i'. */
function firstVowel(suffix: string): string {
  return deaccent(suffix).match(/[aeiou]/)?.[0] ?? '';
}

interface OrthographyResult {
  stem: string;
  /** Korte, leerlinggerichte uitleg inclusief de resulterende vorm. */
  note: string;
  /** Sleutel voor de formele regel in `formalRules.ts`. */
  ruleKey: string | null;
}

/**
 * Spellingaanpassingen van de stam vóór bepaalde uitgangen. Spaans houdt de
 * klank gelijk door de medeklinker te wisselen:
 *   -car → qu, -gar → gu, -zar → c, -guar → gü (vóór e)
 *   -ger/-gir → j, -cer/-cir → zc (na klinker) of z, -quir → c (vóór a/o)
 * Geldt alleen in de pretérito (1e persoon), de subjuntivo presente en de
 * gebiedende wijs — niet in bv. de indefinido 3s (cogió, niet cojó).
 *
 * De wissel wordt zowel in de korte als in de formele uitleg gemeld, anders
 * ziet de leerder "stam cog + o" naast "cojo" zonder de tussenstap.
 */
function applyOrthography(
  stem: string,
  d: string,
  tenseKey: string,
  person: Person,
  suffix: string
): OrthographyResult {
  const unchanged: OrthographyResult = { stem, note: '', ruleKey: null };
  const isPresYo = tenseKey === 'indicativo_presente' && person === P.Yo;
  const isIndefYo = tenseKey === 'indicativo_preterito_indefinido' && person === P.Yo;
  const isSubjPres = tenseKey === 'subjuntivo_presente';
  const isImp = tenseKey === 'imperativo_afirmativo';
  if (!(isPresYo || isIndefYo || isSubjPres || isImp)) return unchanged;

  const changed = (newStem: string, note: string, ruleKey: string): OrthographyResult => ({
    stem: newStem,
    note: `${note}: ${newStem}${suffix}.`,
    ruleKey,
  });

  const v = firstVowel(suffix);
  if (v === 'e') {
    if (d.endsWith('car')) return changed(stem.slice(0, -1) + 'qu', 'c vóór e → qu', 'car');
    if (d.endsWith('gar')) return changed(stem.slice(0, -1) + 'gu', 'g vóór e → gu', 'gar');
    if (d.endsWith('zar')) return changed(stem.slice(0, -1) + 'c', 'z vóór e → c', 'zar');
    if (d.endsWith('guar')) return changed(stem.slice(0, -2) + 'gü', 'gu vóór e → gü', 'guar');
  } else if (v === 'a' || v === 'o') {
    if (d.endsWith('ger') || d.endsWith('gir')) {
      return changed(stem.slice(0, -1) + 'j', 'g vóór a/o → j', 'ger_gir');
    }
    if (d.endsWith('cer') || d.endsWith('cir')) {
      const zc = /[aeiou]/.test(d.slice(-4, -3));
      return changed(
        stem.slice(0, -1) + (zc ? 'zc' : 'z'),
        zc ? 'c vóór a/o → zc' : 'c vóór a/o → z',
        'cer_cir'
      );
    }
    if (d.endsWith('quir')) return changed(stem.slice(0, -2) + 'c', 'qu vóór a/o → c', 'quir');
  }
  return unchanged;
}

/** -iar/-uar-werkwoorden met klemtoon op de i/u (enviar → envío, actuar → actúo). */
const IAR_UAR_ACCENT = new Set([
  'enviar',
  'esquiar',
  'guiar',
  'variar',
  'confiar',
  'criar',
  'vaciar',
  'liar',
  'actuar',
  'continuar',
  'efectuar',
  'evacuar',
  'graduar',
  'situar',
]);

/** Sterke pretérito-stam + uitgangen van -ducir-werkwoorden (conducir → conduje). */
const DUCIR_ENDINGS: Record<string, Record<number, string>> = {
  indicativo_preterito_indefinido: { 1: 'e', 2: 'iste', 3: 'o', 4: 'imos', 5: 'isteis', 6: 'eron' },
  subjuntivo_preterito_imperfecto_ra: {
    1: 'era',
    2: 'eras',
    3: 'era',
    4: 'éramos',
    5: 'erais',
    6: 'eran',
  },
  subjuntivo_preterito_imperfecto_se: {
    1: 'ese',
    2: 'eses',
    3: 'ese',
    4: 'ésemos',
    5: 'eseis',
    6: 'esen',
  },
};

/**
 * Werkwoorden met een klinker-eindigende stam die in de pretérito een 'y'
 * invoegen (-eer, -aer en -uir, maar niet -iar/-uar). creer → creyó/creyeron,
 * construir → construyó/construyeron, caer → cayó/cayeron.
 */
const VOWEL_INDEF: Record<number, string> = {
  1: 'í',
  2: 'iste',
  3: 'yó',
  4: 'imos',
  5: 'isteis',
  6: 'yeron',
};
const VOWEL_SUBJ_RA: Record<number, string> = {
  1: 'yera',
  2: 'yeras',
  3: 'yera',
  4: 'yéramos',
  5: 'yerais',
  6: 'yeran',
};
const VOWEL_SUBJ_SE: Record<number, string> = {
  1: 'yese',
  2: 'yeses',
  3: 'yese',
  4: 'yésemos',
  5: 'yeseis',
  6: 'yesen',
};

/** -uir (niet -guir): invoeging van 'y' in presente/subjuntivo/imperativo. */
function isUirVerb(inf: string): boolean {
  return inf.endsWith('uir') && !inf.endsWith('guir');
}

/** -eer/-aer/-uir: 'y' in de pretérito (3s/3p) en het subjuntivo imperfecto. */
function isYVowelVerb(inf: string): boolean {
  return isUirVerb(inf) || inf.endsWith('eer') || inf.endsWith('aer');
}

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
  er: { [P.Tu]: 'e', [P.El]: 'a', [P.Nosotros]: 'amos', [P.Vosotros]: 'ed', [P.Ellos]: 'an' },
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
/** Sterke pretérito-op sterke stam: tuve/tuvo, vine/vino, hice/hizo. */
const INDEF_STRONG: Endings = {
  [P.Yo]: 'e',
  [P.Tu]: 'iste',
  [P.El]: 'o',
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
    tenseKey === 'imperativo_afirmativo' ||
    tenseKey === 'imperativo_negativo';
  const isIndef = tenseKey === 'indicativo_preterito_indefinido';
  const isSubjPreterito =
    tenseKey === 'subjuntivo_preterito_imperfecto_ra' ||
    tenseKey === 'subjuntivo_preterito_imperfecto_se';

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

  // De expliciete orthografie-tags (gir_verb, uir_verb, ducir_verb, guar_verb)
  // vallen bewust buiten deze keten: hun vormen komen uit applyOrthography()
  // en de -ducir-stamregel, niet uit een stamverandering. zc_verb matcht
  // wél op 'zc' hierboven en gedraagt zich dus als de legacy go_verb_zc-tag.

  // In de pretérito (indefinido én subjuntivo imperfecto) geldt de
  // stamverandering uitsluitend bij -ir-werkwoorden (groep 3): pensar → pensó
  // (geen verandering), maar sentir → sintió/sintiera en dormir →
  // durmió/durmiera.
  if (isIndef || isSubjPreterito) {
    if (verbGroup !== 3) return undefined;
    if (base === 'o_ue') return 'o_u';
    if (base === 'e_ie') return 'e_i';
    if (base === 'e_i' || base === 'gu_g') return 'e_i';
    return undefined;
  }
  if (!isPresentLike) return undefined;
  return base;
}

/**
 * Stam voor -guir-werkwoorden (seguir, conseguir, distinguir, ...).
 * De stomme 'u' van 'gu' vervalt vóór a/o; de e→i-verandering (waar aanwezig)
 * treedt op in de personen die de stam veranderen. Geeft null voor andere werkwoorden.
 */
function guirStem(inf: string, tenseKey: string, person: Person): string | null {
  if (!inf.endsWith('guir')) return null;
  const stem = inf.slice(0, -2); // 'segu', 'consegu', 'distingu'
  const eIndex = stem.lastIndexOf('e');
  const switched = eIndex === -1 ? stem : stem.slice(0, eIndex) + 'i' + stem.slice(eIndex + 1);
  const hardG = switched.replace(/gu$/, 'g');

  switch (tenseKey) {
    case 'indicativo_presente':
      if (person === Person.Nosotros || person === Person.Vosotros) return stem;
      return person === Person.Yo ? hardG : switched;
    case 'subjuntivo_presente':
      return hardG;
    case 'imperativo_afirmativo':
      if (person === Person.Vosotros) return stem;
      return person === Person.Tu ? switched : hardG;
    default:
      return null;
  }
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

/** Reflexieve pronomen per persoon (lavarse → me lavo, te lavas, ...). */
const REFLEXIVE_PRONOUNS: Record<Person, string> = {
  [Person.Yo]: 'me',
  [Person.Tu]: 'te',
  [Person.El]: 'se',
  [Person.Nosotros]: 'nos',
  [Person.Vosotros]: 'os',
  [Person.Ellos]: 'se',
};

function reflexivePronounFor(person: Person): string {
  return REFLEXIVE_PRONOUNS[person] ?? '';
}

function isReflexive(verb: Verb): boolean {
  return verb.infinitive.endsWith('se');
}

/** Infinitief zonder reflexieve 'se' (lavarse → lavar). */
function bareInfinitive(verb: Verb): string {
  return isReflexive(verb) ? verb.infinitive.slice(0, -2) : verb.infinitive;
}

const ACCENTED_VOWELS: Record<string, string> = {
  a: 'á',
  e: 'é',
  i: 'í',
  o: 'ó',
  u: 'ú',
};

/** Zet een accent op de klinker op de gegeven positie (indien aanwezig). */
function accentAt(word: string, index: number): string {
  const ch = word[index]?.toLowerCase();
  if (!ch || !ACCENTED_VOWELS[ch]) return word;
  return word.slice(0, index) + ACCENTED_VOWELS[ch] + word.slice(index + 1);
}

/** Accentueer de laatste klinker van de stam (lavemo → lavémo). */
function accentLastStemVowel(stem: string): string {
  for (let i = stem.length - 1; i >= 0; i--) {
    if (ACCENTED_VOWELS[stem[i].toLowerCase()]) return accentAt(stem, i);
  }
  return stem;
}

/** Reflexief gerundium: lavando → lavándose, comiendo → comiéndose. */
function reflexiveGerundio(gerundio: string): string {
  return accentAt(gerundio, Math.max(0, gerundio.length - 4)) + 'se';
}

/** Accentueer de klinker van de voorlaatste lettergreep van een imperatiefvorm.
 *  Tweeklanken (ie/ue, ai/au, …) tellen als één lettergreep; naast elkaar
 *  staande sterke klinkers (lee, tra-e) vormen een hiatus en tellen als twee. */
function accentForEnclitic(form: string): string {
  // Een bestaand accent (está, sé, …) markeert de klemtoon al.
  if (/[áéíóúÁÉÍÓÚ]/.test(form)) return form;

  const isStrong = (c: string) => 'aeo'.includes(c.toLowerCase());
  const groups: { text: string; index: number }[] = [];
  const re = /[aeiou]+/gi;
  let match: RegExpExecArray | null;
  while ((match = re.exec(form)) !== null) {
    const run = match[0];
    let partStart = 0;
    for (let i = 1; i <= run.length; i++) {
      const prev = run[i - 1].toLowerCase();
      const cur = i < run.length ? run[i].toLowerCase() : '';
      // Hiatus: gelijke klinkers of twee sterke klinkers naast elkaar.
      if (i === run.length || prev === cur || (isStrong(prev) && isStrong(cur))) {
        groups.push({ text: run.slice(partStart, i), index: match.index + partStart });
        partStart = i;
      }
    }
  }
  if (groups.length < 2) return form; // één lettergreep: geen accent (di, ve, pon)

  const target = groups[groups.length - 2];
  // In ie/ue ligt de klemtoon op de tweede (sterke) klinker: siénta, cuénta.
  const offset = ['ie', 'ue'].includes(target.text.toLowerCase()) ? 1 : 0;
  return accentAt(form, target.index + offset);
}

/** Gebiedende wijs met enclitisch reflexief pronomen (lávate, lavémonos, lavaos). */
function reflexiveImperative(person: Person, form: string): string {
  switch (person) {
    case Person.Tu:
    case Person.El:
    case Person.Ellos:
      return accentForEnclitic(form) + reflexivePronounFor(person);
    case Person.Nosotros:
      // form eindigt op -mos: lavemos → lavémonos, vamos → vámonos
      return accentAt(form, form.length - 4).slice(0, -1) + 'nos';
    case Person.Vosotros: {
      // form eindigt op -d: lavad → lavaos, comed → comeos, id → íos
      const bareStem = form.slice(0, -1);
      return bareStem.endsWith('i')
        ? accentAt(bareStem, bareStem.length - 1) + 'os'
        : bareStem + 'os';
    }
    default:
      return form;
  }
}

/** Voeg het reflexieve pronomen op de juiste plek toe. */
function withReflexive(verb: Verb, tenseKey: string, person: Person, form: string): string {
  if (!isReflexive(verb)) return form;
  if (tenseKey === 'gerundio_gerundio') return reflexiveGerundio(form);
  if (tenseKey === 'imperativo_afirmativo') return reflexiveImperative(person, form);
  return `${reflexivePronounFor(person)} ${form}`;
}

/**
 * Infinitief met enclitisch reflexief pronomen (lavarse → lavarme, lavaros).
 * De eind-r van de infinitief blijft altijd staan, ook bij `os`: lavaros, iros.
 * De r vervalt wél in de gebiedende wijs (lavaos), maar dat is de aparte
 * `reflexiveImperative`-codepath en mag hier niet worden toegepast.
 */
function infinitiveWithReflexiveEnclitic(verb: Verb, person: Person): string {
  return `${bareInfinitive(verb)}${reflexivePronounFor(person)}`;
}

/** Hulpwerkwoord-object voor tijden waarvoor geen irregulariteitstabel bestaat
 *  (bijv. haber in het subjuntivo futuro van het futuro perfecto). */
const HABER_VERB: Verb = {
  id: 0,
  infinitive: 'haber',
  translation_nl: '',
  group: 2,
  irregularity_type: 'fully_irregular',
  frequency_rank: 0,
  is_pro: false,
};

/** Map van samengestelde tenseKey → tenseKey van het hulpwerkwoord "haber". */
const COMPOUND_TENSE_MAP: Record<string, string> = {
  indicativo_preterito_perfecto: 'indicativo_presente', // he hablado
  indicativo_preterito_pluscuamperfecto: 'indicativo_preterito_imperfecto', // había hablado
  indicativo_futuro_perfecto: 'indicativo_futuro_simple', // habré hablado
  indicativo_condicional_perfecto: 'indicativo_condicional_simple', // habría hablado
  subjuntivo_presente_perfecto: 'subjuntivo_presente', // haya hablado
  subjuntivo_futuro_perfecto: 'subjuntivo_futuro', // hubiere hablado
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
  'subjuntivo_preterito_imperfecto_progresivo_(-se)': 'subjuntivo_preterito_imperfecto_se', // estuviese hablando
};

/** Bereken het participio van een regelmatig werkwoord. */
function getParticiple(infinitive: string): string | null {
  // Strip optionele reflexieve 'se' voor participio-berekening (lavarse → lavar → lavado)
  const base = infinitive.endsWith('se') ? infinitive.slice(0, -2) : infinitive;
  const stem = base.slice(0, -2);
  const ending = deaccent(base.slice(-2));
  if (ending === 'ar') return stem + 'ado';
  if (ending === 'er' || ending === 'ir') {
    // -aer/-eer/-oír/-eír krijgen een accent op de i (caído, leído, oído, reído);
    // -uir-werkwoorden niet (construido, huido).
    if (!base.endsWith('uir') && /([aeo]er|[eo]ír)$/.test(base)) return stem + 'ído';
    return stem + 'ido';
  }
  return null;
}

/** Bereken het gerundio (ook voor de progresieve tijden), inclusief onregelmatige vormen. */
function gerundioFor(verb: Verb): string | null {
  const base = bareInfinitive(verb);
  const stem = base.slice(0, -2);
  const ending = deaccent(base.slice(-2));
  if (ending === 'ar') return stem + 'ando';
  if (ending !== 'er' && ending !== 'ir') return null;

  if (base === 'ir') return 'yendo';
  if (base === 'ser') return 'siendo';
  if (base === 'poder') return 'pudiendo';
  // reír → riendo, freír → friendo, sonreír → sonriendo (e→i + -endo)
  if (base.endsWith('eír')) return stem.slice(0, -1) + 'iendo';

  const irr = verb.irregularity_type ?? '';
  let gStem = stem;
  // e→i en o→u gelden uitsluitend bij -ir-werkwoorden (pensar → pensando,
  // volver → volviendo, oler → oliendo blijven onveranderd).
  if (ending === 'ir') {
    if (irr.includes('e_i') || irr.includes('e_ie') || base === 'decir' || base.endsWith('venir')) {
      const idx = gStem.lastIndexOf('e');
      if (idx !== -1) gStem = gStem.slice(0, idx) + 'i' + gStem.slice(idx + 1);
    } else if (irr.includes('o_ue') || base === 'morir') {
      const idx = gStem.lastIndexOf('o');
      if (idx !== -1) gStem = gStem.slice(0, idx) + 'u' + gStem.slice(idx + 1);
    }
  }
  // -guir-werkwoorden houden de stomme u vóór de -iendo (seguir → siguiendo,
  // distinguir → distinguiendo); de 'u' is geen echte klinkeruitgang.
  if (base.endsWith('guir')) return gStem + 'iendo';
  // Werkwoorden op een klinker krijgen een 'y' tussen stam en -endo
  // (leer → leyendo, traer → trayendo, oír → oyendo, construir → construyendo).
  if (/[aeiouáéíóú]$/i.test(gStem)) return gStem + 'yendo';
  return gStem + 'iendo';
}

/** Onregelmatige stammen van de tener-/venir-familie (ook met prefix). */
function tenerVenirStem(base: string): { preterite: string; subj: string } | null {
  if (base.endsWith('tener')) {
    const prefix = base.slice(0, -5);
    return { preterite: `${prefix}tuv`, subj: `${prefix}teng` };
  }
  if (base.endsWith('venir')) {
    const prefix = base.slice(0, -5);
    return { preterite: `${prefix}vin`, subj: `${prefix}veng` };
  }
  return null;
}

/** Onregelmatige futuro-stam (ook voor afgeleide werkwoorden: contener → contendr-). */
const FUTURO_STEM_EXACT: Record<string, string> = {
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
  valer: 'valdr',
  caber: 'cabr',
  satisfacer: 'satisfar',
};

function futureStem(base: string): string | undefined {
  const exact = FUTURO_STEM_EXACT[base];
  if (exact) return exact;
  // Let op: decir-afgeleiden (bendecir, predecir) hebben een *regelmatige*
  // futuro (bendeciré) en staan daarom bewust niet in deze suffixlijst.
  const suffixes: [string, string][] = [
    ['tener', 'tendr'],
    ['venir', 'vendr'],
    ['poner', 'pondr'],
    ['hacer', 'har'],
    ['poder', 'podr'],
    ['saber', 'sabr'],
    ['querer', 'querr'],
    ['salir', 'saldr'],
    ['haber', 'habr'],
    ['valer', 'valdr'],
    ['caber', 'cabr'],
  ];
  for (const [suffix, stem] of suffixes) {
    if (base.endsWith(suffix) && base.length > suffix.length) {
      return base.slice(0, -suffix.length) + stem;
    }
  }
  return undefined;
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
    // `haber` heeft in het standaardspaans geen imperatief. Zonder deze guard
    // levert de oude tabel "he/habed" op, of via de reguliere fallback "habe".
    // Ook de pronominaal-varianten en de ontkennende imperatief vallen hierdoor
    // weg; het hulpwerkwoord in samengestelde tijden blijft ongewijzigd werken.
    if (verb.infinitive === 'haber' && tenseKey.startsWith('imperativo')) return null;

    // 0. Gerundio (onpersoonlijke vorm: -ando/-iendo)
    if (tenseKey === 'gerundio_gerundio') {
      const gerundio = gerundioFor(verb);
      if (!gerundio) return null;
      const form = withReflexive(verb, tenseKey, person, gerundio);
      return {
        form,
        explanation: `Gerundio van "${verb.infinitive}": ${form}.`,
        formalExplanation: 'Onvoltooid deelwoord (-ando voor -ar, -iendo voor -er/-ir).',
      };
    }

    // 0a. Progresieve tijden: estar + gerundio
    const estarTenseKey = COMPOUND_TENSE_MAP[tenseKey];
    if (estarTenseKey && tenseKey.includes('progresivo')) {
      const gerundio = gerundioFor(verb);
      if (!gerundio) return null;
      const estarLookup = lookupIrregular('estar', estarTenseKey, person);
      if (!estarLookup) return null;
      // Reflexieve werkwoorden: voeg het reflexief pronomen toe (lavarse → me estoy lavando)
      const pron = isReflexive(verb) ? `${reflexivePronounFor(person)} ` : '';
      const form = `${pron}${estarLookup.form} ${gerundio}`;
      return {
        form,
        explanation: `Progresieve tijd: "${estarLookup.form}" + gerundio "${gerundio}".`,
        formalExplanation: `${TENSE_RULES[tenseKey] ?? ''}`,
      };
    }

    // 0b. Condicional (perfecto/compuesto) progresivo: haber + estado + gerundio
    if (
      tenseKey === 'indicativo_condicional_perfecto_progresivo' ||
      tenseKey === 'indicativo_condicional_compuesto_progresivo' || // legacy-key van oude kaarten
      tenseKey === 'indicativo_futuro_perfecto_progresivo'
    ) {
      const gerundio = gerundioFor(verb);
      const haberTense =
        tenseKey === 'indicativo_futuro_perfecto_progresivo'
          ? 'indicativo_futuro_simple'
          : 'indicativo_condicional_simple';
      const haberForm = lookupIrregular('haber', haberTense, person)?.form;
      if (!gerundio || !haberForm) return null;
      const form = withReflexive(verb, tenseKey, person, `${haberForm} estado ${gerundio}`);
      return {
        form,
        explanation: `Samengestelde progressieve tijd: "${haberForm}" + "estado" + gerundio "${gerundio}".`,
        formalExplanation: `${TENSE_RULES[tenseKey] ?? ''}`,
      };
    }

    // 0c. Pluscuamperfecto progresivo (-se): hubiese + estado + gerundio.
    // Gebruikt hetzelfde onregelmatige haber-paradigma als het subjuntivo
    // pluscuamperfecto (-se), zodat ook de accenten (hubiésemos) kloppen.
    if (tenseKey === 'subjuntivo_preterito_pluscuamperfecto_progresivo_(-se)') {
      const gerundio = gerundioFor(verb);
      const haberForm = lookupIrregular(
        'haber',
        'subjuntivo_preterito_imperfecto_se',
        person
      )?.form;
      if (!gerundio || !haberForm) return null;
      const form = withReflexive(verb, tenseKey, person, `${haberForm} estado ${gerundio}`);
      return {
        form,
        explanation: `Samengestelde progressieve tijd (-se): "${haberForm}" + "estado" + gerundio "${gerundio}".`,
        formalExplanation: `${TENSE_RULES[tenseKey] ?? ''}`,
      };
    }

    // 0d. Futuro próximo: ir (presente) + a + infinitief.
    if (tenseKey === 'indicativo_futuro_proximo') {
      const auxiliary = lookupIrregular('ir', 'indicativo_presente', person)?.form;
      if (!auxiliary) return null;
      const infinitive = isReflexive(verb)
        ? infinitiveWithReflexiveEnclitic(verb, person)
        : bareInfinitive(verb);
      return {
        form: `${auxiliary} a ${infinitive}`,
        explanation: `Futuro próximo: "${auxiliary}" + "a" + infinitief "${infinitive}".`,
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
      // Voor het subjuntivo futuro bestaat geen tabel: leid het hulpwerkwoord
      // dan via de gewone engine af (hubieron → hubiere, hubieres, ...).
      const haberForm =
        lookupIrregular('haber', haberTenseKey, person)?.form ??
        this.conjugate(HABER_VERB, haberTenseKey, person)?.form;
      if (!haberForm) return null;
      // Reflexieve werkwoorden: voeg het reflexief pronomen toe (lavarse → me he lavado, ...)
      const form = withReflexive(verb, tenseKey, person, `${haberForm} ${participle}`);
      return {
        form,
        explanation: `Samengestelde tijd: "${haberForm}" + participio "${participle}".`,
        formalExplanation: `${TENSE_RULES[tenseKey] ?? ''}`,
      };
    }

    // Futuro simple & Condicional simple: uitgangen worden toegevoegd aan de volledige infinitief (niet de stam)
    if (tenseKey === 'indicativo_futuro_simple' || tenseKey === 'indicativo_condicional_simple') {
      const endings = tenseKey === 'indicativo_futuro_simple' ? FUTURO : CONDICIONAL;
      const suffix = endings[person];
      if (suffix === undefined) return null;
      // Onregelmatige stammen voor futuro/condicional (ook bij afgeleide werkwoorden)
      const irregularStem = futureStem(bareInfinitive(verb));
      // De infinitief is de futuro-stam; bij -ír-werkwoorden (oír, reír) vervalt
      // het accent (oiré, reiré).
      const base = irregularStem ?? deaccent(bareInfinitive(verb));
      const form = withReflexive(verb, tenseKey, person, `${base}${suffix}`);
      return {
        form,
        explanation: `${tenseKey === 'indicativo_futuro_simple' ? 'Futuro simple' : 'Condicional simple'}: "${base}" + "${suffix}".${isReflexive(verb) ? ` Reflexief: ${reflexivePronounFor(person)}.` : ''}`,
        formalExplanation: `${TENSE_RULES[tenseKey] ?? ''}`,
      };
    }

    // Subjuntivo futuro: gevormd uit de 3e persoon meervoud van het pretérito indefinido
    if (
      tenseKey === 'subjuntivo_futuro' ||
      tenseKey === 'subjuntivo_futuro_(-ra)' // legacy-key van oude kaarten
    ) {
      const base = bareInfinitive(verb);
      // Leid de 3p van het indefinido af via de gewone conjugatie, zodat ook
      // stamveranderingen (pedir → pidieron, dormir → durmieron, seguir →
      // siguieron) hier worden meegenomen.
      const bareVerb: Verb = { ...verb, infinitive: base };
      const preterite3pl =
        this.conjugate(bareVerb, 'indicativo_preterito_indefinido', Person.Ellos)?.form ?? null;
      if (!preterite3pl) return null;
      const stem = preterite3pl.replace(/ron$/, '');
      let bareForm: string;
      switch (person) {
        case Person.Yo:
        case Person.El:
          bareForm = stem + 're';
          break;
        case Person.Tu:
          bareForm = stem + 'res';
          break;
        case Person.Nosotros:
          bareForm = accentLastStemVowel(stem) + 'remos';
          break;
        case Person.Vosotros:
          bareForm = stem + 'reis';
          break;
        case Person.Ellos:
          bareForm = stem + 'ren';
          break;
        default:
          return null;
      }
      const form = withReflexive(verb, tenseKey, person, bareForm);
      return {
        form,
        explanation:
          'Subjuntivo futuro: uit pretérito indefinido 3pl ' + preterite3pl + ' -> ' + form + '.',
        formalExplanation: `${TENSE_RULES[tenseKey] ?? TENSE_RULES['subjuntivo_futuro'] ?? ''}`,
      };
    }

    // 1. Volledig onregelmatige werkwoorden (ser/estar/ir/haber) uit tabellen
    const irrLookup = lookupIrregular(verb.infinitive, tenseKey, person);
    if (irrLookup) {
      return { ...irrLookup, form: withReflexive(verb, tenseKey, person, irrLookup.form) };
    }
    // Geen tabel voor deze tijd/persoon: val terug op de reguliere logica.
    // (Belangrijk voor bijv. de ontkennende imperatief van ser/estar/ir, die via
    // het subjuntivo presente wordt gevormd.)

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
      // Bij reflexieve werkwoorden is het enclitische pronomen al het reflexieve
      // pronomen (lavarse → lávate), dus de uitkomst is identiek aan de gewone
      // imperativo. Bij andere werkwoorden plakken we 'me' achteraan.
      const form = isReflexive(verb) ? impResult.form : `${accentForEnclitic(impResult.form)}me`;
      return {
        form,
        explanation: `Imperativo afirmativo con pronombre: "${impResult.form}" + enclitisch "${isReflexive(verb) ? reflexivePronounFor(person) : 'me'}" → "${form}".`,
        formalExplanation: `${TENSE_RULES['imperativo_afirmativo_con_pronombre'] ?? ''}`,
      };
    }

    // Imperativo negativo con pronombre: "no" + pronomen + subjuntivo presente
    if (tenseKey === 'imperativo_negativo_con_pronombre') {
      if (person !== Person.Tu) return null; // alleen tú-vorm
      const subjResult = this.conjugate(verb, 'subjuntivo_presente', person);
      if (!subjResult) return null;
      const pron = isReflexive(verb) ? '' : 'me '; // reflexief pronomen zit al in subjResult.form
      return {
        form: `no ${pron}${subjResult.form}`,
        explanation: `Imperativo negativo con pronombre: "no" + "${pron.trim()}" + subjuntivo presente ("${subjResult.form}").`,
        formalExplanation: `${TENSE_RULES['imperativo_negativo_con_pronombre'] ?? ''}`,
      };
    }

    // reflexieven van ser/estar/ir (serse bestaat niet, maar evt. toekomst)
    const baseInf = bareInfinitive(verb);
    if (baseInf !== verb.infinitive) {
      const reflLookup = lookupIrregular(baseInf, tenseKey, person);
      if (reflLookup) {
        return {
          ...reflLookup,
          form: withReflexive(verb, tenseKey, person, reflLookup.form),
        };
      }
    }
    // Groep bepalen op basis van de werkelijke uitgang (CSV-groep is soms fout,
    // bijv. empezar staat op groep 2 maar eindigt op -ar, reflexieven op 4).
    const inf = baseInf;
    let group = 0;
    const infEnding = deaccent(inf);
    if (infEnding.endsWith('ar')) group = 1;
    else if (infEnding.endsWith('er')) group = 2;
    else if (infEnding.endsWith('ir')) group = 3;
    const kind = KIND_BY_VERB_GROUP[group];
    if (!kind) return null;

    const endings = ENDINGS_FOR[tenseKey]?.[kind];
    if (!endings) return null;
    let suffix = endings[person];
    if (suffix === undefined) return null; // bv. imperativo yo

    const change = changeFor(verb.irregularity_type, tenseKey, group);
    const tv = tenerVenirStem(inf);
    // De pretérito van tener/venir (en afgeleiden) gebruikt sterke uitgangen
    // op de tuv-/vin-stam: tuve/tuviste/tuvo, vine/viniste/vino.
    if (tv && tenseKey === 'indicativo_preterito_indefinido') {
      suffix = INDEF_STRONG[person];
    }
    let stem = inf.slice(0, -2);

    const isYo = person === Person.Yo;
    const noChangePerson = person === Person.Nosotros || person === Person.Vosotros;

    // De tener-/venir-familie heeft twee onregelmatige stammen:
    // pretérito (tuv-/vin-) en subjuntivo/imperativo (teng-/veng-).
    if (tv) {
      if (
        tenseKey === 'indicativo_preterito_indefinido' ||
        tenseKey.startsWith('subjuntivo_preterito_imperfecto')
      ) {
        stem = tv.preterite;
      } else if (
        tenseKey === 'subjuntivo_presente' ||
        tenseKey === 'imperativo_afirmativo' ||
        tenseKey === 'imperativo_negativo'
      ) {
        stem = tv.subj;
        // "ten", "ven", "tened", "venid" gebruiken de gewone stam.
        // De tú-vorm heeft géén -e uitgang (apocope): ten/ven, maar contén/obtén/…
        if (tenseKey === 'imperativo_afirmativo' && person === Person.Tu) {
          stem = inf.slice(0, -2);
          suffix = '';
          // Afgeleide vormen (prefix) zijn meerlettergrepig en krijgen een accent.
          if (inf.length > 5) stem = accentLastStemVowel(stem);
        } else if (tenseKey === 'imperativo_afirmativo' && person === Person.Vosotros) {
          stem = inf.slice(0, -2);
        }
      }
    }

    // -guir-werkwoorden hebben een eigen stamregel (gu→g vóór a/o, e→i waar van toepassing).
    const gStem = guirStem(inf, tenseKey, person);
    if (gStem !== null) stem = gStem;

    // 1. Stamverandering (e_ie/o_ue/e_i/u_ue/o_u) — meestal niet in nosotros/vosotros.
    // In het pretérito indefinido geldt de e→i/o→u uitsluitend in 3s en 3p.
    // In de subjuntivo presente van -ir-werkwoorden geldt in 1p/2p wél de sterke
    // stam: dormir → durmamos/durmáis, mentir → mintamos/mintáis, pedir → pidamos.
    // Bij -ar/-er werkwoorden blijft het juist pensemos/volvamos (zwakke stam).
    const vowelChangeBase =
      change && ['e_ie', 'o_ue', 'e_i', 'u_ue', 'o_u'].includes(change) ? change : undefined;
    const subjPresentIrWe =
      tenseKey === 'subjuntivo_presente' && inf.endsWith('ir') && noChangePerson;
    const vowelChange =
      subjPresentIrWe && vowelChangeBase === 'o_ue'
        ? 'o_u'
        : subjPresentIrWe && vowelChangeBase === 'e_ie'
          ? 'e_i'
          : vowelChangeBase;
    if (vowelChange && !tv && gStem === null) {
      const isIndef = tenseKey === 'indicativo_preterito_indefinido';
      const isSubjPreterito =
        tenseKey === 'subjuntivo_preterito_imperfecto_ra' ||
        tenseKey === 'subjuntivo_preterito_imperfecto_se';
      // In de indefinido geldt de verandering alleen in 3s/3p; in het
      // subjuntivo imperfecto en in de subjuntivo presente van -ir-werkwoorden
      // in alle personen; elders in alle personen behalve nosotros/vosotros.
      const onlyThirdPerson = isIndef && (vowelChange === 'e_i' || vowelChange === 'o_u');
      const apply = onlyThirdPerson
        ? person === Person.El || person === Person.Ellos
        : isSubjPreterito || subjPresentIrWe
          ? true
          : !noChangePerson;
      if (apply) stem = applyStemChange(stem, vowelChange, person);
    }

    // go-verben met stem change (tener→tienes, venir→vienes): e_ie in 2s/3s/3p
    // Alleen in de presente; de andere tijden gebruiken de tv-stammen hierboven.
    if (tenseKey === 'indicativo_presente' && GO_WITH_E_IE.has(inf) && !noChangePerson && !isYo) {
      stem = applyStemChange(stem, 'e_ie', person);
    }

    // -ducir-werkwoorden: sterke pretérito-stam op -j (conducir → conduje).
    const ducirEndings = inf.endsWith('ducir') ? DUCIR_ENDINGS[tenseKey] : undefined;
    if (ducirEndings) stem = stem.slice(0, -1) + 'j';

    // Klinker-eindigende stammen (-eer/-aer/-uir): 'y' in de pretérito (3s/3p)
    // en het subjuntivo imperfecto (creyó, cayeron, construyó, construyera).
    let yEndings: Record<number, string> | undefined;
    if (isYVowelVerb(inf)) {
      if (tenseKey === 'indicativo_preterito_indefinido') yEndings = VOWEL_INDEF;
      else if (tenseKey === 'subjuntivo_preterito_imperfecto_ra') yEndings = VOWEL_SUBJ_RA;
      else if (tenseKey === 'subjuntivo_preterito_imperfecto_se') yEndings = VOWEL_SUBJ_SE;
    }

    // -iar/-uar met klemtoon op de i/u (enviar → envío, actuar → actúo);
    // niet in nosotros/vosotros (enviamos, actuáis).
    if (
      IAR_UAR_ACCENT.has(inf) &&
      !noChangePerson &&
      (tenseKey === 'indicativo_presente' ||
        tenseKey === 'subjuntivo_presente' ||
        tenseKey === 'imperativo_afirmativo')
    ) {
      stem = accentLastStemVowel(stem);
    }

    // 2. 1s-afwijkingen: go / zc (combinatie met stamverandering mogelijk)
    let finalSuffix = ducirEndings?.[person] ?? yEndings?.[person] ?? suffix;
    // -uir: 'y' invoegen vóór klinkeruitgangen (construyo, construya, construyamos).
    if (
      isUirVerb(inf) &&
      (tenseKey === 'indicativo_presente' ||
        tenseKey === 'subjuntivo_presente' ||
        tenseKey === 'imperativo_afirmativo') &&
      firstVowel(finalSuffix) !== 'i'
    ) {
      finalSuffix = 'y' + finalSuffix;
    }

    // go-verben: caer/traer → -igo, overige → -go (ook in subjuntivo/imperativo).
    const vowelStemGo = /[aeiouáéíóú]er$/i.test(inf);

    // Spellingwissels vóór de uitleg toepassen, zodat ook de voorbeeldvormen
    // in de uitleg kloppen. `baseStem` blijft de abstracte stam voor de korte
    // "stam + uitgang"-uitleg (cog + o → cojo, niet "stam coj").
    const baseStem = stem;
    const ortho = applyOrthography(stem, inf, tenseKey, person, finalSuffix);
    stem = ortho.stem;

    let explanation = '';
    if (ducirEndings) {
      explanation = `Onregelmatige -ducir-stam (${verb.infinitive} → ${stem}${finalSuffix}).`;
    } else if (yEndings) {
      explanation = `Klinkerstam met 'y' (${verb.infinitive} → ${stem}${finalSuffix}).`;
    } else if (gStem !== null) {
      explanation = `-guirwerkwoord: stam "${stem}" + "${finalSuffix}" (${inf} → ${stem}${finalSuffix}).`;
    } else if (change === 'go' && isYo && tenseKey === 'indicativo_presente') {
      finalSuffix = vowelStemGo ? 'igo' : 'go';
      explanation = `Onregelmatige -go vervoeging in 1e persoon (${verb.infinitive} → ${stem}${finalSuffix}).`;
    } else if (
      change === 'go' &&
      !tv &&
      (tenseKey === 'subjuntivo_presente' ||
        (tenseKey === 'imperativo_afirmativo' &&
          person !== Person.Tu &&
          person !== Person.Vosotros))
    ) {
      stem += vowelStemGo ? 'ig' : 'g';
      explanation = `Onregelmatige -g-stam (${verb.infinitive} → ${stem}${finalSuffix}).`;
    } else {
      explanation = explanationFor(
        verb,
        tenseKey,
        person,
        vowelChange ?? change,
        finalSuffix,
        stem,
        baseStem
      );
    }
    if (ortho.note) explanation += ` ${ortho.note}`;

    const orthoRule = ortho.ruleKey ? ORTHOGRAPHY_RULES[ortho.ruleKey] : '';
    const formalExplanation =
      `${STEM_CHANGE_RULES[change ?? ''] ?? ''} ${orthoRule} ${TENSE_RULES[tenseKey] ?? ''}`.trim();
    const form = withReflexive(verb, tenseKey, person, stem + finalSuffix);
    return { form, explanation, formalExplanation };
  }
}

function explanationFor(
  verb: Verb,
  tense: string,
  person: Person,
  change: StemChangeType | undefined,
  suffix: string,
  stem: string,
  baseStem: string
): string {
  const isIndef = tense === 'indicativo_preterito_indefinido';
  const isSubjImperfecto = tense.startsWith('subjuntivo_preterito_imperfecto');
  const noChangePerson = person === Person.Nosotros || person === Person.Vosotros;
  const subjPresentIr = tense === 'subjuntivo_presente' && verb.infinitive.endsWith('ir');
  // Het subjuntivo imperfecto gaat uit van de 3p-stam van het indefinido:
  // e→i en o→u gelden daar in álle personen. In de subjuntivo presente geldt
  // datzelfde voor -ir-werkwoorden (durmamos, mintamos); bij -ar/-er niet.
  if (change && (isSubjImperfecto || subjPresentIr || !noChangePerson)) {
    const e_i = isIndef
      ? `Stamverandering e → i in 3s/3p van het pretérito indefinido (${verb.infinitive} → ${stem}${suffix}).`
      : isSubjImperfecto
        ? `Stamverandering e → i in alle personen van het subjuntivo imperfecto, vanuit de 3p-stam (${verb.infinitive} → ${stem}${suffix}).`
        : subjPresentIr
          ? `Stamverandering e → i in het subjuntivo presente bij -ir-werkwoorden, ook in nosotros/vosotros (${verb.infinitive} → ${stem}${suffix}).`
          : `Stamverandering e → i (${verb.infinitive} → ${stem}${suffix}). Geldt niet voor nosotros/vosotros.`;
    const o_u = isIndef
      ? `Stamverandering o → u in 3s/3p van het pretérito indefinido (${verb.infinitive} → ${stem}${suffix}).`
      : isSubjImperfecto
        ? `Stamverandering o → u in alle personen van het subjuntivo imperfecto, vanuit de 3p-stam (${verb.infinitive} → ${stem}${suffix}).`
        : subjPresentIr
          ? `Stamverandering o → u in het subjuntivo presente bij -ir-werkwoorden, ook in nosotros/vosotros (${verb.infinitive} → ${stem}${suffix}).`
          : `Stamverandering o → u (${verb.infinitive} → ${stem}${suffix}).`;
    const map: Record<string, string> = {
      e_ie: subjPresentIr
        ? `Stamverandering e → ie in het subjuntivo presente bij -ir-werkwoorden; in nosotros/vosotros e → i (${verb.infinitive} → ${stem}${suffix}).`
        : `Stamverandering e → ie (${verb.infinitive} → ${stem}${suffix}). Geldt niet voor nosotros/vosotros.`,
      o_ue: subjPresentIr
        ? `Stamverandering o → ue in het subjuntivo presente bij -ir-werkwoorden; in nosotros/vosotros o → u (${verb.infinitive} → ${stem}${suffix}).`
        : `Stamverandering o → ue (${verb.infinitive} → ${stem}${suffix}). Geldt niet voor nosotros/vosotros.`,
      e_i,
      u_ue: `Stamverandering u → ue (${verb.infinitive} → ${stem}${suffix}). Geldt niet voor nosotros/vosotros.`,
      o_u,
    };
    return map[change] ?? `${verb.infinitive}: stam + ${suffix}.`;
  }
  return `${verb.infinitive}: stam "${baseStem}" + ${suffix}.`;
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
