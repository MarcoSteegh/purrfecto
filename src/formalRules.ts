/** Formele grammaticale regels per tijd en per stamverandering type. */

/** Signalen die in het Spaans de aanvoegende wijs (subjuntivo) uitlokken. */
const SUBJUNTIVO_TRIGGERS_PRESENTE =
  ' Veelgebruikte triggers: espero que, quiero que, dudo que, para que, antes de que, ojalá (Espero que hables; Para que lo sepas).';
const SUBJUNTIVO_TRIGGERS_IMPERFECTO =
  ' Veelgebruikte triggers: si bij irreële voorwaarden (Si hablara…) en ojalá bij een onwaarschijnlijke wens.';

export const TENSE_RULES: Record<string, string> = {
  indicativo_presente:
    'Regelmatige vervoeging: stam + uitgangen (o, as, a, amos, áis, an voor -ar; o, es, e, emos, éis, en voor -er; o, es, e, imos, ís, en voor -ir). Stamveranderingen (e→ie, o→ue, enz.) gelden in alle personen behalve nosotros en vosotros.',
  indicativo_preterito_indefinido:
    'Regelmatige vervoeging: stam + uitgangen (é, aste, ó, amos, asteis, aron voor -ar; í, iste, ió, imos, isteis, ieron voor -er/-ir). Onregelmatige werkwoorden (ser/ir, hacer, decir, enz.) hebben eigen vormen. O→U en E→I stamveranderingen in 3s/3p bij dormir/morir en pedir/seguir.',
  indicativo_preterito_imperfecto:
    'Regelmatige vervoeging: stam + uitgangen (aba, abas, aba, ábamos, abais, aban voor -ar; ía, ías, ía, íamos, íais, ían voor -er/-ir). Volledig onregelmatig: ser (era, eras, ...), ir (iba, ibas, ...).',
  indicativo_futuro_simple:
    'Regelmatige vervoeging: infinitief + uitgangen (é, ás, á, emos, éis, án). Onregelmatige stammen: tener→tendr-, poner→pondr-, salir→saldr-, hacer→har-, poder→podr-, saber→sabr-, querer→querr-, venir→vendr-, decir→dir-, haber→habr-.',
  indicativo_futuro_proximo:
    'Perifrastische tijd: het hulpwerkwoord ir in het presente (voy, vas, va, vamos, vais, van) + "a" + de onveranderde infinitief (voy a hablar). Bij reflexieve werkwoorden komt het pronomen achter de infinitief, met behoud van de eind-r: voy a lavarme, vais a lavaros. Betekent "gaan … doen" en wordt in spreektaal vaak gebruikt in plaats van het futuro simple.',
  indicativo_condicional_simple:
    'Regelmatige vervoeging: infinitief + uitgangen (ía, ías, ía, íamos, íais, ían). Dezelfde onregelmatige stammen als het futuro (tendr-, pondr-, enz.).',
  subjuntivo_presente:
    'Regelmatige vervoeging: stam + uitgangen (e, es, e, emos, éis, en voor -ar; a, as, a, amos, áis, an voor -er/-ir). Stamveranderingen (e→ie, o→ue, enz.) gelden niet voor nosotros en vosotros bij -ar/-er; bij -ir wél, met de sterke stam (pedir → pidamos, dormir → durmamos, mentir → mintamos).' +
    SUBJUNTIVO_TRIGGERS_PRESENTE,
  subjuntivo_preterito_imperfecto_ra:
    'Regelmatige vervoeging: stam + uitgangen (ara, aras, ara, áramos, arais, aran voor -ar; iera, ieras, iera, iéramos, ierais, ieran voor -er/-ir). Wordt gevormd vanuit de 3p vorm van het indefinido (minus -ron + -ra).' +
    SUBJUNTIVO_TRIGGERS_IMPERFECTO,
  imperativo_afirmativo:
    'Regelmatige vervoeging: stam + uitgangen (a, e, emos, ad, en voor -ar; e, a, amos, id, an voor -er/-ir). Geen 1e persoon (yo). Onregelmatige vormen: ir (ve, vaya, vamos, id, vayan), ser (sé, sea, seamos, sed, sean), enz.',
  subjuntivo_futuro:
    'Gevormd uit de 3e persoon meervoud van het pretérito indefinido: stam (minus -ron) + uitgangen (e, es, e, emos, eis, en), met accent op de stam bij nosotros (habláremos). Zeldzaam in modern Spaans, voornamelijk in juridische/formele teksten.',
  // Samengestelde tijden
  indicativo_preterito_perfecto:
    'Samengestelde tijd: haber (presente) + participio. Participio regelmatig: -ar → -ado, -er/-ir → -ido. Onregelmatige participia: hecho, dicho, puesto, visto, escrito, muerto, roto, vuelto, etc.',
  indicativo_preterito_pluscuamperfecto:
    'Samengestelde tijd: haber (imperfecto) + participio. Zelfde participio-regels als het perfecto.',
  indicativo_futuro_perfecto:
    'Samengestelde tijd: haber (futuro) + participio. Zelfde participio-regels als het perfecto.',
  indicativo_condicional_perfecto:
    'Samengestelde tijd: haber (condicional) + participio. Zelfde participio-regels als het perfecto.',
  subjuntivo_presente_perfecto:
    'Samengestelde tijd: haber (subjuntivo presente) + participio. Zelfde participio-regels als het perfecto.' +
    SUBJUNTIVO_TRIGGERS_PRESENTE,
  'subjuntivo_preterito_pluscuamperfecto_(-ra)':
    'Samengestelde tijd: haber (subjuntivo imperfecto -ra) + participio. Zelfde participio-regels als het perfecto.',
  subjuntivo_preterito_imperfecto_se:
    'Regelmatige vervoeging: stam + uitgangen (ase, ases, ase, ásemos, aseis, asen voor -ar; iese, ieses, iese, iésemos, ieseis, iesen voor -er/-ir). Alternatieve vorm van het subjuntivo imperfecto (-ra).' +
    SUBJUNTIVO_TRIGGERS_IMPERFECTO,
  'subjuntivo_preterito_pluscuamperfecto_(-se)':
    'Samengestelde tijd: haber (subjuntivo imperfecto -se) + participio. Zelfde participio-regels als het perfecto.',
  imperativo_negativo:
    'Ontkennende gebiedende wijs: "no" + subjuntivo presente. Zelfde stamveranderingen als het subjuntivo presente.',
  // Progresieve tijden
  indicativo_presente_progresivo:
    'Samengestelde tijd: estar (presente) + gerundio. Gerundio: -ar → -ando, -er/-ir → -iendo (met stamveranderingen e→i, o→u).',
  indicativo_preterito_imperfecto_progresivo:
    'Samengestelde tijd: estar (imperfecto) + gerundio. Zelfde gerundio-regels als het presente progresivo.',
  indicativo_futuro_progresivo:
    'Samengestelde tijd: estar (futuro) + gerundio. Zelfde gerundio-regels als het presente progresivo.',
  indicativo_condicional_progresivo:
    'Samengestelde tijd: estar (condicional) + gerundio. Zelfde gerundio-regels als het presente progresivo.',
  subjuntivo_presente_progresivo:
    'Samengestelde tijd: estar (subjuntivo presente) + gerundio. Zelfde gerundio-regels als het presente progresivo.',
  'subjuntivo_preterito_imperfecto_progresivo_(-ra)':
    'Samengestelde tijd: estar (subjuntivo imperfecto -ra) + gerundio. Zelfde gerundio-regels als het presente progresivo.',
  indicativo_preterito_anterior:
    'Samengestelde tijd: haber (pretérito indefinido) + participio. Zeldzaam, voornamelijk in literaire teksten.',
  indicativo_futuro_perfecto_progresivo:
    'Samengestelde progressieve tijd: haber (futuro simple) + estado + gerundio (habré estado hablando).',
  gerundio_gerundio:
    'Onvoltooid deelwoord: stam + -ando (voor -ar) of -iendo (voor -er/-ir). Stamveranderingen: e→i (pedir → pidiendo), o→u (dormir → durmiendo). Onregelmatig: decir → diciendo, leer → leyendo, oír → oyendo, ir → yendo, poder → pudiendo.',
  imperativo_afirmativo_con_pronombre:
    'Imperativo afirmativo + enclitisch objectpronomen: één pronomen achter de tú-vorm — "me" bij gewone werkwoorden, het reflexieve pronomen bij reflexieve werkwoorden — met accent op de beklemtoonde lettergreep (háblame, dime, siéntate). Combinaties van twee pronomena (dímelo, háblanos) worden niet gevormd.',
  imperativo_negativo_con_pronombre:
    'Imperativo negativo + proclitisch objectpronomen: "no" + "me" (of het reflexieve pronomen) + subjuntivo presente (no me hables, no me digas). Ook hier wordt slechts één pronomen gebruikt.',
  // Ontbrekende C1-C2-tijden
  subjuntivo_futuro_perfecto:
    'Samengestelde tijd: haber (subjuntivo futuro) + participio (hubiere hablado). Zeer zeldzaam, voornamelijk in juridische en formele teksten.',
  indicativo_condicional_perfecto_progresivo:
    'Samengestelde progressieve tijd: haber (condicional simple) + estado + gerundio (habría estado hablando).',
  'subjuntivo_preterito_imperfecto_progresivo_(-se)':
    'Samengestelde tijd: estar (subjuntivo imperfecto -se) + gerundio (estuviese hablando). Alternatieve vorm van het -ra-progresief.',
  'subjuntivo_preterito_pluscuamperfecto_progresivo_(-se)':
    'Samengestelde progressieve tijd: haber (pretérito pluscuamperfecto de subjuntivo, -se) + estado + gerundio (hubiese estado hablando). Als variant met -ra: hubiera estado hablando. Zeldzaam en vooral literair/formeel.',
};

export const STEM_CHANGE_RULES: Record<string, string> = {
  e_ie: 'Stamverandering e → ie: de e in de stam verandert in ie in alle personen behalve nosotros en vosotros (pensar → pienso, piensas, piensa, pensamos, pensáis, piensan).',
  o_ue: 'Stamverandering o → ue: de o in de stam verandert in ue in alle personen behalve nosotros en vosotros (poder → puedo, puedes, puede, podemos, podéis, pueden).',
  e_i: 'Stamverandering e → i: in het pretérito indefinido alleen in de 3e persoon enkelvoud en meervoud (pedir → pidió, pidieron); in het subjuntivo imperfecto in alle personen, vanuit de 3p-stam van het indefinido (pidiera, pidieras, pidiera, pidiéramos, pidierais, pidieran); in de andere tijden in alle personen behalve nosotros en vosotros (pedir → pido, pides, pide, pedimos, pedís, piden).',
  u_ue: 'Stamverandering u → ue: de u in de stam verandert in ue in alle personen behalve nosotros en vosotros (jugar → juego, juegas, juega, jugamos, jugáis, juegan).',
  o_u: 'Stamverandering o → u: in het pretérito indefinido alleen in de 3e persoon enkelvoud en meervoud (dormir → durmió, durmieron); in het subjuntivo imperfecto in alle personen, vanuit de 3p-stam van het indefinido (durmiera, durmieras, durmiera, durmiéramos, durmierais, durmieran).',
  go: 'Onregelmatige -go vervoeging: in de 1e persoon van de presente wordt de stam uitgebreid met -go (tener → tengo, poner → pongo, salir → salgo).',
  zc: 'c → zc vervoeging: in de 1e persoon van de presente krijgt de stam een z vóór de c (conocer → conozco). Bij empezar komt daar de e→ie stamverandering bij (empiezo).',
  gu_g: 'gu → g vervoeging bij -guirwerkwoorden: vóór a/o vervalt de stomme u en (waar aanwezig) verandert e in i (seguir → sigo, siga, maar sigues en seguimos).',
};

/**
 * Spellingwissels die de klank behouden. De engine voegt de passende regel
 * toe aan de formele uitleg en een korte variant aan de gewone uitleg, zodat
 * "stam cog + o" altijd vergezeld gaat van de verklaring voor "cojo".
 */
export const ORTHOGRAPHY_RULES: Record<string, string> = {
  car: 'c → qu vóór e: de qu houdt de /k/-klank van de c vóór a/o (buscar → busqué).',
  gar: 'g → gu vóór e: de stomme u houdt de /g/-klank van de g vóór a/o (pagar → pagué).',
  zar: 'z → c vóór e: de c houdt dezelfde klank als de z in het Spaans (empezar → empecé).',
  guar: 'gu → gü vóór e: de trema maakt de u hoorbaar, anders zou de g als /k/ klinken (averiguar → averigüé).',
  ger_gir:
    'g → j vóór a/o: de j houdt de /x/-klank die g vóór e/i heeft (coger → cojo, coja; maar coges, cogió).',
  cer_cir:
    'c → zc of z vóór a/o: na een klinker wordt zc, na een medeklinker z (conocer → conozco, ejercer → ejerzo).',
  quir: 'qu → c vóór a/o: de u van qu is daar stom en vervalt (delinquir → delinco, delinca).',
};

export const IRREGULAR_PARTICIPLE_RULES: string =
  'Onregelmatige participia: abierto (abrir), cubierto (cubrir), descubierto (descubrir), escrito (escribir), frito (freír), impreso (imprimir), muerto (morir), resuelto (resolver), roto (romper), vuelto (volver), deshecho (deshacer), rehecho (rehacer), compuesto (componer), descompuesto (descomponer), propuesto (proponer), supuesto (suponer), opuesto (oponer), maldito (maldecir), bendito (bendecir), predicho (predecir), contradicho (contradecir), satisfecho (satisfacer), encubierto (encubrir), corrupto (corromper), devuelto (devolver), envuelto (envolver), revuelto (revolver), dispuesto (disponer), expuesto (exponer), impuesto (imponer), hecho (hacer), dicho (decir), puesto (poner), visto (ver), oído (oír), leído (leer), traído (traer), sido (ser), ido (ir), estado (estar), habido (haber), podido (poder), querido (querer), sabido (saber), salido (salir).';

/** Tabel van onregelmatige participia (voltooid deelwoorden) voor de UI. */
export const IRREGULAR_PARTICIPLE_TABLE: { infinitive: string; participle: string }[] = [
  { infinitive: 'abrir', participle: 'abierto' },
  { infinitive: 'bendecir', participle: 'bendito' },
  { infinitive: 'componer', participle: 'compuesto' },
  { infinitive: 'contradecir', participle: 'contradicho' },
  { infinitive: 'corromper', participle: 'corrupto' },
  { infinitive: 'cubrir', participle: 'cubierto' },
  { infinitive: 'descubrir', participle: 'descubierto' },
  { infinitive: 'descomponer', participle: 'descompuesto' },
  { infinitive: 'deshacer', participle: 'deshecho' },
  { infinitive: 'devolver', participle: 'devuelto' },
  { infinitive: 'decir', participle: 'dicho' },
  { infinitive: 'disponer', participle: 'dispuesto' },
  { infinitive: 'encubrir', participle: 'encubierto' },
  { infinitive: 'envolver', participle: 'envuelto' },
  { infinitive: 'escribir', participle: 'escrito' },
  { infinitive: 'estar', participle: 'estado' },
  { infinitive: 'exponer', participle: 'expuesto' },
  { infinitive: 'freír', participle: 'frito' },
  { infinitive: 'haber', participle: 'habido' },
  { infinitive: 'hacer', participle: 'hecho' },
  { infinitive: 'imponer', participle: 'impuesto' },
  { infinitive: 'imprimir', participle: 'impreso' },
  { infinitive: 'ir', participle: 'ido' },
  { infinitive: 'leer', participle: 'leído' },
  { infinitive: 'maldecir', participle: 'maldito' },
  { infinitive: 'morir', participle: 'muerto' },
  { infinitive: 'oír', participle: 'oído' },
  { infinitive: 'oponer', participle: 'opuesto' },
  { infinitive: 'poder', participle: 'podido' },
  { infinitive: 'poner', participle: 'puesto' },
  { infinitive: 'predecir', participle: 'predicho' },
  { infinitive: 'proponer', participle: 'propuesto' },
  { infinitive: 'querer', participle: 'querido' },
  { infinitive: 'rehacer', participle: 'rehecho' },
  { infinitive: 'resolver', participle: 'resuelto' },
  { infinitive: 'revolver', participle: 'revuelto' },
  { infinitive: 'romper', participle: 'roto' },
  { infinitive: 'saber', participle: 'sabido' },
  { infinitive: 'salir', participle: 'salido' },
  { infinitive: 'satisfacer', participle: 'satisfecho' },
  { infinitive: 'ser', participle: 'sido' },
  { infinitive: 'suponer', participle: 'supuesto' },
  { infinitive: 'traer', participle: 'traído' },
  { infinitive: 'ver', participle: 'visto' },
  { infinitive: 'volver', participle: 'vuelto' },
];

export const EXAMPLE_CONJUGATION_TABLES: {
  tense: string;
  groups: { label: string; infinitive: string; forms: string[] }[];
}[] = [
  {
    tense: 'Presente (indicativo)',
    groups: [
      {
        label: '-ar (hablar)',
        infinitive: 'hablar',
        forms: ['hablo', 'hablas', 'habla', 'hablamos', 'habláis', 'hablan'],
      },
      {
        label: '-er (comer)',
        infinitive: 'comer',
        forms: ['como', 'comes', 'come', 'comemos', 'coméis', 'comen'],
      },
      {
        label: '-ir (vivir)',
        infinitive: 'vivir',
        forms: ['vivo', 'vives', 'vive', 'vivimos', 'vivís', 'viven'],
      },
    ],
  },
  {
    tense: 'Pretérito perfecto (indicativo)',
    groups: [
      {
        label: 'Todos (hablar/comer/vivir)',
        infinitive: 'hablar',
        forms: [
          'he hablado',
          'has hablado',
          'ha hablado',
          'hemos hablado',
          'habéis hablado',
          'han hablado',
        ],
      },
    ],
  },
  {
    tense: 'Pretérito pluscuamperfecto (indicativo)',
    groups: [
      {
        label: 'Todos (hablar/comer/vivir)',
        infinitive: 'hablar',
        forms: [
          'había hablado',
          'habías hablado',
          'había hablado',
          'habíamos hablado',
          'habíais hablado',
          'habían hablado',
        ],
      },
    ],
  },
  {
    tense: 'Presente progresivo (indicativo)',
    groups: [
      {
        label: 'Todos (hablar/comer/vivir)',
        infinitive: 'hablar',
        forms: [
          'estoy hablando',
          'estás hablando',
          'está hablando',
          'estamos hablando',
          'estáis hablando',
          'están hablando',
        ],
      },
    ],
  },
  {
    tense: 'Pretérito imperfecto progresivo (indicativo)',
    groups: [
      {
        label: 'Todos (hablar/comer/vivir)',
        infinitive: 'hablar',
        forms: [
          'estaba hablando',
          'estabas hablando',
          'estaba hablando',
          'estábamos hablando',
          'estabais hablando',
          'estaban hablando',
        ],
      },
    ],
  },
  {
    tense: 'Futuro perfecto (indicativo)',
    groups: [
      {
        label: 'Todos (hablar/comer/vivir)',
        infinitive: 'hablar',
        forms: [
          'habré hablado',
          'habrás hablado',
          'habrá hablado',
          'habremos hablado',
          'habréis hablado',
          'habrán hablado',
        ],
      },
    ],
  },
  {
    tense: 'Condicional perfecto (indicativo)',
    groups: [
      {
        label: 'Todos (hablar/comer/vivir)',
        infinitive: 'hablar',
        forms: [
          'habría hablado',
          'habrías hablado',
          'habría hablado',
          'habríamos hablado',
          'habríais hablado',
          'habrían hablado',
        ],
      },
    ],
  },
  {
    tense: 'Pretérito anterior (indicativo)',
    groups: [
      {
        label: 'Todos (hablar/comer/vivir)',
        infinitive: 'hablar',
        forms: [
          'hube hablado',
          'hubiste hablado',
          'hubo hablado',
          'hubimos hablado',
          'hubisteis hablado',
          'hubieron hablado',
        ],
      },
    ],
  },
  {
    tense: 'Presente (subjuntivo)',
    groups: [
      {
        label: '-ar (hablar)',
        infinitive: 'hablar',
        forms: ['hable', 'hables', 'hable', 'hablemos', 'habléis', 'hablen'],
      },
      {
        label: '-er/-ir (comer/vivir)',
        infinitive: 'comer',
        forms: ['coma', 'comas', 'coma', 'comamos', 'comáis', 'coman'],
      },
    ],
  },
  {
    tense: 'Presente perfecto (subjuntivo)',
    groups: [
      {
        label: 'Todos (hablar/comer/vivir)',
        infinitive: 'hablar',
        forms: [
          'haya hablado',
          'hayas hablado',
          'haya hablado',
          'hayamos hablado',
          'hayáis hablado',
          'hayan hablado',
        ],
      },
    ],
  },
  {
    tense: 'Pretérito imperfecto (-ra) (subjuntivo)',
    groups: [
      {
        label: '-ar (hablar)',
        infinitive: 'hablar',
        forms: ['hablara', 'hablaras', 'hablara', 'habláramos', 'hablarais', 'hablaran'],
      },
      {
        label: '-er/-ir (comer/vivir)',
        infinitive: 'comer',
        forms: ['comiera', 'comieras', 'comiera', 'comiéramos', 'comierais', 'comieran'],
      },
    ],
  },
  {
    tense: 'Pretérito imperfecto (-se) (subjuntivo)',
    groups: [
      {
        label: '-ar (hablar)',
        infinitive: 'hablar',
        forms: ['hablase', 'hablases', 'hablase', 'hablásemos', 'hablaseis', 'hablasen'],
      },
      {
        label: '-er/-ir (comer/vivir)',
        infinitive: 'comer',
        forms: ['comiese', 'comieses', 'comiese', 'comiésemos', 'comieseis', 'comiesen'],
      },
    ],
  },
  {
    tense: 'Pretérito pluscuamperfecto (-ra) (subjuntivo)',
    groups: [
      {
        label: 'Todos (hablar/comer/vivir)',
        infinitive: 'hablar',
        forms: [
          'hubiera hablado',
          'hubieras hablado',
          'hubiera hablado',
          'hubiéramos hablado',
          'hubierais hablado',
          'hubieran hablado',
        ],
      },
    ],
  },
  {
    tense: 'Pretérito pluscuamperfecto (-se) (subjuntivo)',
    groups: [
      {
        label: 'Todos (hablar/comer/vivir)',
        infinitive: 'hablar',
        forms: [
          'hubiese hablado',
          'hubieses hablado',
          'hubiese hablado',
          'hubiésemos hablado',
          'hubieseis hablado',
          'hubiesen hablado',
        ],
      },
    ],
  },
  {
    tense: 'Subjuntivo futuro (subjuntivo)',
    groups: [
      {
        label: 'Todos (hablar/comer/vivir)',
        infinitive: 'hablar',
        forms: ['hablare', 'hablares', 'hablare', 'habláremos', 'hablareis', 'hablaren'],
      },
    ],
  },
  {
    tense: 'Imperativo afirmativo',
    groups: [
      {
        label: '-ar (hablar)',
        infinitive: 'hablar',
        forms: ['—', 'habla', 'hable', 'hablemos', 'hablad', 'hablen'],
      },
      {
        label: '-er (comer)',
        infinitive: 'comer',
        forms: ['—', 'come', 'coma', 'comamos', 'comed', 'coman'],
      },
      {
        label: '-ir (vivir)',
        infinitive: 'vivir',
        forms: ['—', 'vive', 'viva', 'vivamos', 'vivid', 'vivan'],
      },
    ],
  },
  {
    tense: 'Imperativo negativo',
    groups: [
      {
        label: '-ar (hablar)',
        infinitive: 'hablar',
        forms: ['—', 'no hables', 'no hable', 'no hablemos', 'no habléis', 'no hablen'],
      },
      {
        label: '-er (comer)',
        infinitive: 'comer',
        forms: ['—', 'no comas', 'no coma', 'no comamos', 'no comáis', 'no coman'],
      },
      {
        label: '-ir (vivir)',
        infinitive: 'vivir',
        forms: ['—', 'no vivas', 'no viva', 'no vivamos', 'no viváis', 'no vivan'],
      },
    ],
  },
  {
    tense: 'Pretérito indefinido (indicativo)',
    groups: [
      {
        label: '-ar (hablar)',
        infinitive: 'hablar',
        forms: ['hablé', 'hablaste', 'habló', 'hablamos', 'hablasteis', 'hablaron'],
      },
      {
        label: '-er/-ir (comer/vivir)',
        infinitive: 'comer',
        forms: ['comí', 'comiste', 'comió', 'comimos', 'comisteis', 'comieron'],
      },
    ],
  },
  {
    tense: 'Pretérito imperfecto (indicativo)',
    groups: [
      {
        label: '-ar (hablar)',
        infinitive: 'hablar',
        forms: ['hablaba', 'hablabas', 'hablaba', 'hablábamos', 'hablabais', 'hablaban'],
      },
      {
        label: '-er/-ir (comer/vivir)',
        infinitive: 'comer',
        forms: ['comía', 'comías', 'comía', 'comíamos', 'comíais', 'comían'],
      },
    ],
  },
  {
    tense: 'Futuro simple (indicativo)',
    groups: [
      {
        label: 'Todos (hablar/comer/vivir)',
        infinitive: 'hablar',
        forms: ['hablaré', 'hablarás', 'hablará', 'hablaremos', 'hablaréis', 'hablarán'],
      },
    ],
  },
  {
    tense: 'Futuro próximo (indicativo)',
    groups: [
      {
        label: '-ar (hablar)',
        infinitive: 'hablar',
        forms: [
          'voy a hablar',
          'vas a hablar',
          'va a hablar',
          'vamos a hablar',
          'vais a hablar',
          'van a hablar',
        ],
      },
      {
        label: '-er (comer)',
        infinitive: 'comer',
        forms: [
          'voy a comer',
          'vas a comer',
          'va a comer',
          'vamos a comer',
          'vais a comer',
          'van a comer',
        ],
      },
      {
        label: '-ir (vivir)',
        infinitive: 'vivir',
        forms: [
          'voy a vivir',
          'vas a vivir',
          'va a vivir',
          'vamos a vivir',
          'vais a vivir',
          'van a vivir',
        ],
      },
      {
        label: 'reflexief (lavarse)',
        infinitive: 'lavarse',
        forms: [
          'voy a lavarme',
          'vas a lavarte',
          'va a lavarse',
          'vamos a lavarnos',
          'vais a lavaros',
          'van a lavarse',
        ],
      },
    ],
  },
  {
    tense: 'Condicional simple (indicativo)',
    groups: [
      {
        label: 'Todos (hablar/comer/vivir)',
        infinitive: 'hablar',
        forms: ['hablaría', 'hablarías', 'hablaría', 'hablaríamos', 'hablaríais', 'hablarían'],
      },
    ],
  },
];
