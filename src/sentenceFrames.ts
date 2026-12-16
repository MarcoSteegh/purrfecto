/**
 * Frame-gebaseerde zingenerator.
 *
 * Eén frame per werkwoord (Spaans complement + Nederlandse principal parts)
 * wordt met de conjugatie-engine uitgebreid naar alle tijden en personen.
 * De familie bepaalt alleen waar de exacte vorm in de zin komt en welke
 * trigger nodig is; de vorm zelf komt altijd uit de engine.
 */

import { parseCsv, TENSES } from './data';
import { ConjugationEngine, tenseKey } from './engine/conjugation';
import { ALL_PERSONS, Person, type SentenceOrigin, type Tense, type Verb } from './types';

export type FrameFamily = 'F1' | 'F2' | 'F3a' | 'F3b' | 'F3c' | 'F4a' | 'F4b' | 'F5' | 'F6' | 'F7';

type DutchTemplate =
  | 'present'
  | 'past'
  | 'imperfect'
  | 'future'
  | 'conditional'
  | 'perfect'
  | 'pluperfect'
  | 'futurePerfect'
  | 'conditionalPerfect'
  | 'progressive'
  | 'progressivePast'
  | 'progressiveFuture'
  | 'progressiveConditional'
  | 'subjunctive'
  | 'subjunctivePast'
  | 'subjunctiveFuture'
  | 'subjunctivePerfect'
  | 'subjunctiveFuturePerfect'
  | 'subjunctivePerfectPast'
  | 'subjunctiveProgressive'
  | 'subjunctivePastProgressive'
  | 'subjunctivePerfectProgressive'
  | 'subjunctivePerfectProgressivePast'
  | 'imperative'
  | 'imperativeNeg'
  | 'gerund';

type PersonForms = [string, string, string, string, string, string];

export interface SentenceFrame {
  verb_id: number;
  infinitive: string;
  comp_es: string;
  comp_nl: string;
  nl_inf: string;
  nl_part: string;
  nl_aux_inf: string;
  nl_imp: string;
  nl_present: PersonForms;
  nl_past: PersonForms;
  nl_aux: PersonForms;
  nl_modal: boolean;
  notes?: string;
}

export interface GeneratedSentence {
  verb_id: number;
  infinitive: string;
  sentence_es: string;
  sentence_nl: string;
  tense_id: number;
  is_cloze: true;
  person_id: Person;
  origin: SentenceOrigin;
  family: FrameFamily;
}

interface TensePlan {
  family: FrameFamily;
  dutch: DutchTemplate;
  triggerEs?: string;
}

// Dé enige plek waar tijd -> familie -> Nederlandse template vastligt.
export const TENSE_PLANS: Record<number, TensePlan> = {
  1: { family: 'F1', dutch: 'present' },
  2: { family: 'F1', dutch: 'past' },
  3: { family: 'F1', dutch: 'imperfect' },
  4: { family: 'F1', dutch: 'future' },
  5: { family: 'F1', dutch: 'conditional' },
  6: { family: 'F3a', dutch: 'subjunctive', triggerEs: 'Espero que' },
  7: { family: 'F3b', dutch: 'subjunctivePast', triggerEs: 'Esperaba que' },
  8: { family: 'F5', dutch: 'imperative' },
  9: { family: 'F2', dutch: 'perfect' },
  10: { family: 'F2', dutch: 'pluperfect' },
  11: { family: 'F2', dutch: 'futurePerfect' },
  12: { family: 'F2', dutch: 'conditionalPerfect' },
  13: { family: 'F3a', dutch: 'subjunctivePerfect', triggerEs: 'Espero que' },
  14: { family: 'F3b', dutch: 'subjunctivePerfectPast', triggerEs: 'Esperaba que' },
  15: { family: 'F5', dutch: 'imperativeNeg' },
  16: { family: 'F3c', dutch: 'subjunctiveFuture', triggerEs: 'Si' },
  17: { family: 'F3b', dutch: 'subjunctivePast', triggerEs: 'Esperaba que' },
  18: { family: 'F3b', dutch: 'subjunctivePerfectPast', triggerEs: 'Esperaba que' },
  19: { family: 'F4a', dutch: 'progressive' },
  20: { family: 'F4a', dutch: 'progressivePast' },
  21: { family: 'F4a', dutch: 'progressiveFuture' },
  22: { family: 'F4a', dutch: 'progressiveConditional' },
  23: { family: 'F4b', dutch: 'subjunctiveProgressive', triggerEs: 'Espero que' },
  24: { family: 'F4b', dutch: 'subjunctivePastProgressive', triggerEs: 'Esperaba que' },
  25: { family: 'F2', dutch: 'pluperfect' },
  26: { family: 'F4a', dutch: 'progressiveFuture' },
  27: { family: 'F7', dutch: 'gerund' },
  28: { family: 'F6', dutch: 'imperative' },
  29: { family: 'F6', dutch: 'imperativeNeg' },
  30: { family: 'F3c', dutch: 'subjunctiveFuturePerfect', triggerEs: 'Si' },
  31: { family: 'F4a', dutch: 'progressiveConditional' },
  32: { family: 'F4b', dutch: 'subjunctivePastProgressive', triggerEs: 'Esperaba que' },
  33: { family: 'F4b', dutch: 'subjunctivePerfectProgressivePast', triggerEs: 'Esperaba que' },
  34: { family: 'F1', dutch: 'future' },
};

const DUTCH_SUBJECTS = ['ik', 'je', 'hij', 'we', 'jullie', 'ze'] as const;
const GAAN: PersonForms = ['ga', 'gaat', 'gaat', 'gaan', 'gaan', 'gaan'];
const ZAL: PersonForms = ['zal', 'zal', 'zal', 'zullen', 'zullen', 'zullen'];
const ZOU: PersonForms = ['zou', 'zou', 'zou', 'zouden', 'zouden', 'zouden'];
const ZIJN: PersonForms = ['ben', 'bent', 'is', 'zijn', 'zijn', 'zijn'];
const WAS: PersonForms = ['was', 'was', 'was', 'waren', 'waren', 'waren'];
const HAD: PersonForms = ['had', 'had', 'had', 'hadden', 'hadden', 'hadden'];

function index(person: Person): number {
  return person - 1;
}

function cap(s: string): string {
  return s ? s[0].toUpperCase() + s.slice(1) : s;
}

function parseForms(raw: string | undefined, field: string, verbId: number): PersonForms {
  const parts = (raw ?? '').split('|').map((p) => p.trim());
  if (parts.length !== 6 || parts.some((p) => !p)) {
    throw new Error(`Frame voor werkwoord ${verbId}: ${field} moet 6 Nederlandse vormen bevatten`);
  }
  return parts as PersonForms;
}

export function parseFrames(text: string): Map<number, SentenceFrame> {
  const frames = new Map<number, SentenceFrame>();
  const rows = parseCsv(text);
  const header = rows[0] ?? [];
  const required = [
    'verb_id',
    'infinitive',
    'comp_es',
    'comp_nl',
    'nl_inf',
    'nl_part',
    'nl_aux_inf',
    'nl_imp',
    'nl_present',
    'nl_past',
    'nl_aux',
    'nl_modal',
  ];
  for (const name of required) {
    if (!header.includes(name)) throw new Error(`sentence_frames.csv mist kolom ${name}`);
  }
  const col = (name: string) => header.indexOf(name);

  for (const r of rows.slice(1)) {
    if (r.length < required.length || !r[col('verb_id')]?.trim()) continue;
    const verbId = parseInt(r[col('verb_id')], 10);
    const frame: SentenceFrame = {
      verb_id: verbId,
      infinitive: r[col('infinitive')].trim(),
      comp_es: r[col('comp_es')].trim(),
      comp_nl: r[col('comp_nl')].trim(),
      nl_inf: r[col('nl_inf')].trim(),
      nl_part: r[col('nl_part')].trim(),
      nl_aux_inf: r[col('nl_aux_inf')].trim(),
      nl_imp: r[col('nl_imp')].trim(),
      nl_present: parseForms(r[col('nl_present')], 'nl_present', verbId),
      nl_past: parseForms(r[col('nl_past')], 'nl_past', verbId),
      nl_aux: parseForms(r[col('nl_aux')], 'nl_aux', verbId),
      nl_modal: r[col('nl_modal')]?.trim() === 'true',
      notes: r[col('notes')]?.trim() || undefined,
    };
    frames.set(verbId, frame);
  }
  return frames;
}

export function personsForTense(tense: Tense): Person[] {
  if (tense.mood === 'gerundio') return [Person.Yo];
  if (tense.name_es === 'Afirmativo con pronombre' || tense.name_es === 'Negativo con pronombre') {
    return [Person.Tu];
  }
  return tense.mood === 'imperativo'
    ? ALL_PERSONS.filter((p) => p !== Person.Yo)
    : [...ALL_PERSONS];
}

function spanishSentence(frame: SentenceFrame, form: string, plan: TensePlan): string {
  switch (plan.family) {
    case 'F3a':
    case 'F3b':
    case 'F4b':
      return `${plan.triggerEs} ${form} ${frame.comp_es}.`;
    // Futuro de subjuntivo staat in voorwaardelijke bijzinnen (si ...), niet na
    // "espero que" (dat vraagt de presente de subjuntivo).
    case 'F3c':
      return `${plan.triggerEs} ${form} ${frame.comp_es}, será mejor.`;
    case 'F5':
      return `${cap(form)} ${frame.comp_es}.`;
    case 'F6':
      return `${cap(form)}.`;
    case 'F7':
      return `Estoy ${form} ${frame.comp_es}.`;
    case 'F1':
    case 'F2':
    case 'F4a':
    default:
      return `${cap(form)} ${frame.comp_es}.`;
  }
}

function dutchSentence(frame: SentenceFrame, person: Person, plan: TensePlan): string {
  const i = index(person);
  const s = DUTCH_SUBJECTS[i];
  const present = frame.nl_present[i];
  const past = frame.nl_past[i];
  const aux = frame.nl_aux[i];
  const part = frame.nl_part;
  const comp = frame.comp_nl;
  const modal = frame.nl_modal;

  switch (plan.dutch) {
    case 'present':
      return `${cap(s)} ${present} ${comp}.`;
    case 'past':
      return `${cap(s)} ${past} ${comp}.`;
    case 'imperfect':
      return `${cap(s)} ${past} vroeger ${comp}.`;
    case 'future':
      return `${cap(s)} ${GAAN[i]} ${comp} ${frame.nl_inf}.`;
    case 'conditional':
      return `${cap(s)} ${ZOU[i]} ${comp} ${frame.nl_inf}.`;
    case 'perfect':
      return modal ? `${cap(s)} ${aux} ${part} ${comp}.` : `${cap(s)} ${aux} ${comp} ${part}.`;
    case 'pluperfect':
      return modal
        ? `${cap(s)} ${HAD[i]} ${part} ${comp}.`
        : `${cap(s)} ${HAD[i]} ${comp} ${part}.`;
    case 'futurePerfect':
      return modal
        ? `${cap(s)} ${ZAL[i]} ${frame.nl_aux_inf} ${part} ${comp}.`
        : `${cap(s)} ${ZAL[i]} ${comp} ${frame.nl_aux_inf} ${part}.`;
    case 'progressive':
      // "Ik ben helpen aan het kunnen" is geen Nederlands; bij hulpwerkwoorden
      // gebruiken we de gewone finite vorm ("Ik kan helpen").
      return modal
        ? `${cap(s)} ${present} ${comp}.`
        : `${cap(s)} ${ZIJN[i]} ${comp} aan het ${frame.nl_inf}.`;
    case 'progressivePast':
      return modal
        ? `${cap(s)} ${past} ${comp}.`
        : `${cap(s)} ${WAS[i]} ${comp} aan het ${frame.nl_inf}.`;
    case 'progressiveFuture':
      return modal
        ? `${cap(s)} ${ZAL[i]} ${frame.nl_inf} ${comp}.`
        : `${cap(s)} ${ZAL[i]} ${comp} aan het ${frame.nl_inf} zijn.`;
    case 'progressiveConditional':
      return modal
        ? `${cap(s)} ${ZOU[i]} ${frame.nl_inf} ${comp}.`
        : `${cap(s)} ${ZOU[i]} ${comp} aan het ${frame.nl_inf} zijn.`;
    case 'conditionalPerfect':
      return modal
        ? `${cap(s)} ${ZOU[i]} ${part} ${comp}.`
        : `${cap(s)} ${ZOU[i]} ${comp} ${frame.nl_aux_inf} ${part}.`;
    case 'subjunctive':
      return `Ik hoop dat ${s} ${comp} ${present}.`;
    case 'subjunctivePast':
      return `Ik hoopte dat ${s} ${comp} ${past}.`;
    case 'subjunctiveFuture':
      return `Als ${s} ${comp} ${present}, is dat beter.`;
    case 'subjunctiveFuturePerfect':
      return modal
        ? `Als ${s} ${aux} ${frame.nl_inf} ${comp}, is dat beter.`
        : `Als ${s} ${comp} ${aux} ${part}, is dat beter.`;
    case 'subjunctivePerfect':
      return modal
        ? `Ik hoop dat ${s} ${comp} ${present}.`
        : `Ik hoop dat ${s} ${comp} ${aux} ${part}.`;
    case 'subjunctivePerfectPast':
      return modal
        ? `Ik hoopte dat ${s} ${comp} ${past}.`
        : `Ik hoopte dat ${s} ${comp} ${HAD[i]} ${part}.`;
    case 'subjunctiveProgressive':
      return modal
        ? `Ik hoop dat ${s} ${comp} ${present}.`
        : `Ik hoop dat ${s} ${comp} aan het ${frame.nl_inf} ${ZIJN[i]}.`;
    case 'subjunctivePastProgressive':
      return modal
        ? `Ik hoopte dat ${s} ${comp} ${past}.`
        : `Ik hoopte dat ${s} ${comp} aan het ${frame.nl_inf} ${WAS[i]}.`;
    case 'subjunctivePerfectProgressive':
      return `Ik hoop dat ${s} ${comp} aan het ${frame.nl_inf} zijn geweest.`;
    case 'subjunctivePerfectProgressivePast':
      return `Ik hoopte dat ${s} ${comp} aan het ${frame.nl_inf} zijn geweest.`;
    case 'imperative':
      return plan.family === 'F6' ? `${cap(frame.nl_imp)}!` : `${cap(frame.nl_imp)} ${comp}!`;
    case 'imperativeNeg':
      return plan.family === 'F6'
        ? `${cap(frame.nl_imp)} niet!`
        : `${cap(frame.nl_imp)} ${comp} niet!`;
    case 'gerund':
      return `Door ${comp} te ${frame.nl_inf} leer je sneller.`;
    default:
      return `${cap(s)} ${present} ${comp}.`;
  }
}

/** Genereer één cloze-zin per frame × tijd × persoon. */
export function generateSentences(
  frames: Map<number, SentenceFrame>,
  verbs: Verb[]
): GeneratedSentence[] {
  const engine = new ConjugationEngine();
  const out: GeneratedSentence[] = [];

  for (const verb of verbs) {
    const frame = frames.get(verb.id);
    if (!frame) continue;
    for (const tense of TENSES) {
      const plan = TENSE_PLANS[tense.id];
      if (!plan) continue;
      const key = tenseKey(tense.mood, tense.name_es);
      for (const person of personsForTense(tense)) {
        const result = engine.conjugate(verb, key, person);
        if (!result?.form) continue;
        out.push({
          verb_id: verb.id,
          infinitive: frame.infinitive,
          sentence_es: spanishSentence(frame, result.form, plan),
          sentence_nl: dutchSentence(frame, person, plan),
          tense_id: tense.id,
          is_cloze: true,
          person_id: person,
          origin: 'generated',
          family: plan.family,
        });
      }
    }
  }
  return out;
}
