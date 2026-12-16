import { reportStorageErrorOnce } from './storageErrors';
import type { View } from './state';
import { Grade } from './types';

/**
 * Lokale, privacy-vriendelijke inzichten. Alles blijft op dit apparaat in
 * localStorage; er worden geen netwerkverzoeken gedaan en niets wordt
 * automatisch gedeeld. De cijfers zijn door de gebruiker inzichtelijk in de
 * stats-view en gaan alléén mee als die de statistieken zelf exporteert.
 */
const INSIGHTS_KEY = 'conjugato.insights';
/** Bewaar maximaal 30 dagen dagactiviteit; ouder is voor trends niet nodig. */
const ACTIVITY_HISTORY_DAYS = 30;

export interface DailyActivity {
  /** Alle beoordelingen van die dag (ook Again en herhalingen). */
  answered: number;
  /** Juiste antwoorden van die dag: alles behalve Again (dus ook Hard). */
  correct: number;
  /** Again-beoordelingen van die dag. */
  again: number;
  /** Gestarte sessies van die dag. */
  sessions: number;
  /** Actieve oefentijd van die dag in ms (zonder pauzes). */
  activeMs: number;
}

export interface DailyActivityPoint extends DailyActivity {
  /** Lokale datum in YYYY-MM-DD. */
  date: string;
}

export interface LocalInsights {
  appStartedAt: number;
  timeToFirstCardMs: number | null;
  viewCounts: Record<View, number>;
  sessionsStarted: number;
  sessionsEnded: number;
  lastSessionEndedIn: View | null;
  lastSessionAnswered: number;
  lastActivityAt: number;
  /** Dagelijkse activiteit voor trends, keyed op lokale YYYY-MM-DD. */
  dailyActivity: Record<string, DailyActivity>;
}

function nonNegativeCount(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0;
}

function finiteTime(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : 0;
}

function emptyInsights(): LocalInsights {
  return {
    appStartedAt: 0,
    timeToFirstCardMs: null,
    viewCounts: {
      practice: 0,
      settings: 0,
      stats: 0,
      tables: 0,
      about: 0,
    },
    sessionsStarted: 0,
    sessionsEnded: 0,
    lastSessionEndedIn: null,
    lastSessionAnswered: 0,
    lastActivityAt: 0,
    dailyActivity: {},
  };
}

/**
 * Normaliseer inzichten uit een backup/herstelpunt. Corrupte of extreem grote
 * objecten mogen nooit direct als interne state worden overgenomen.
 */
export function parseInsights(value: unknown): LocalInsights | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const raw = value as Partial<LocalInsights>;
  const empty = emptyInsights();
  const viewCounts = { ...empty.viewCounts };
  const rawCounts = (raw.viewCounts ?? {}) as Record<string, unknown>;
  for (const view of Object.keys(viewCounts) as View[]) {
    viewCounts[view] = nonNegativeCount(rawCounts[view]);
  }

  const dailyActivity: Record<string, DailyActivity> = {};
  const rawDays = raw.dailyActivity;
  if (rawDays && typeof rawDays === 'object' && !Array.isArray(rawDays)) {
    for (const [date, day] of Object.entries(rawDays).slice(0, ACTIVITY_HISTORY_DAYS)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !day || typeof day !== 'object') continue;
      const entry = day as Partial<DailyActivity>;
      dailyActivity[date] = {
        answered: nonNegativeCount(entry.answered),
        correct: nonNegativeCount(entry.correct),
        again: nonNegativeCount(entry.again),
        sessions: nonNegativeCount(entry.sessions),
        activeMs: nonNegativeCount(entry.activeMs),
      };
    }
  }

  return {
    ...empty,
    appStartedAt: finiteTime(raw.appStartedAt),
    timeToFirstCardMs:
      typeof raw.timeToFirstCardMs === 'number' && Number.isFinite(raw.timeToFirstCardMs)
        ? Math.max(0, raw.timeToFirstCardMs)
        : null,
    viewCounts,
    sessionsStarted: nonNegativeCount(raw.sessionsStarted),
    sessionsEnded: nonNegativeCount(raw.sessionsEnded),
    lastSessionEndedIn:
      typeof raw.lastSessionEndedIn === 'string' && raw.lastSessionEndedIn in viewCounts
        ? (raw.lastSessionEndedIn as View)
        : null,
    lastSessionAnswered: nonNegativeCount(raw.lastSessionAnswered),
    lastActivityAt: finiteTime(raw.lastActivityAt),
    dailyActivity,
  };
}

let current: LocalInsights | null = null;
let firstCardMarked = false;
let sessionEnded = false;
/** Dagactiviteit wordt gebufferd en pas bij flushInsights() weggeschreven. */
let activityDirty = false;

/** Lokale datum als YYYY-MM-DD (zomertijd-vriendelijk, in tegenstelling tot toISOString). */
export function localDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function addDaily(key: string, update: (day: DailyActivity) => void): void {
  const insights = load();
  const day = insights.dailyActivity[key] ?? {
    answered: 0,
    correct: 0,
    again: 0,
    sessions: 0,
    activeMs: 0,
  };
  update(day);
  insights.dailyActivity[key] = day;
  activityDirty = true;
}

function load(): LocalInsights {
  if (current) return current;
  const empty = emptyInsights();
  try {
    const raw = localStorage.getItem(INSIGHTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LocalInsights>;
      current = {
        ...empty,
        ...parsed,
        viewCounts: { ...empty.viewCounts, ...(parsed.viewCounts ?? {}) },
        dailyActivity: { ...empty.dailyActivity, ...(parsed.dailyActivity ?? {}) },
      };
      return current;
    }
  } catch {
    // Corrupte of ontoegankelijke inzichten mogen de app niet breken.
  }
  current = empty;
  return current;
}

function save(): void {
  try {
    localStorage.setItem(INSIGHTS_KEY, JSON.stringify(load()));
    activityDirty = false;
  } catch (err) {
    // Inzichten zijn niet-kritiek, maar een volle/opslotbare opslag mag niet
    // stilzwijgend verdwijnen: meld hem via de centrale, gedempte handler.
    reportStorageErrorOnce('Lokale inzichten opslaan mislukt (quota?)', err, 'localstorage');
  }
}

/** Start van een paginalading; (her)meet de tijd tot de eerste kaart. */
export function markAppStart(): void {
  const insights = load();
  insights.appStartedAt = Date.now();
  insights.timeToFirstCardMs = null;
  firstCardMarked = false;
  save();
}

/** De eerste oefenkaart is zichtbaar. */
export function markFirstCard(): void {
  if (firstCardMarked) return;
  const insights = load();
  firstCardMarked = true;
  insights.timeToFirstCardMs = Math.max(0, Date.now() - insights.appStartedAt);
  save();
}

/** Tel een view-bezoek (alleen echte navigaties, niet elke render). */
export function recordView(view: View): void {
  const insights = load();
  insights.viewCounts[view] += 1;
  insights.lastActivityAt = Date.now();
  save();
}

/**
 * Tel één beoordeling voor vandaag. Dit gebeurt bij elke kaart, dus er wordt
 * bewust níét per kaart weggeschreven; flushInsights() doet dat gebundeld.
 */
export function recordGradeActivity(grade: Grade): void {
  addDaily(localDateKey(), (day) => {
    day.answered += 1;
    if (grade !== Grade.Again) day.correct += 1;
    if (grade === Grade.Again) day.again += 1;
  });
}

/** Tel actieve oefentijd voor vandaag. Gebufferd, net als de beoordelingen. */
export function recordActiveTime(ms: number): void {
  if (!Number.isFinite(ms) || ms <= 0) return;
  addDaily(localDateKey(), (day) => {
    day.activeMs += ms;
  });
}

export function recordSessionStart(): void {
  const insights = load();
  insights.sessionsStarted += 1;
  insights.lastActivityAt = Date.now();
  addDaily(localDateKey(), (day) => {
    day.sessions += 1;
  });
  sessionEnded = false;
  save();
}

/** Eén keer per sessie: waar en na hoeveel antwoorden de gebruiker stopte. */
export function recordSessionEnd(view: View, answered: number): void {
  if (sessionEnded || load().sessionsStarted === 0) return;
  const insights = load();
  sessionEnded = true;
  insights.sessionsEnded += 1;
  insights.lastSessionEndedIn = view;
  insights.lastSessionAnswered = answered;
  insights.lastActivityAt = Date.now();
  save();
}

/**
 * Schrijf gebufferde activiteit weg en bewaar alleen de laatste 30 dagen.
 * Aanroepen bij het openen van de statistieken en bij het verlaten van de pagina.
 */
export function flushInsights(): void {
  const insights = load();
  const keys = Object.keys(insights.dailyActivity);
  if (!activityDirty && keys.length <= ACTIVITY_HISTORY_DAYS) return;
  // Oudste dagen verwijderen; de nieuwste 30 blijven (alles ná de laatste 30 is te oud).
  const sorted = keys.sort();
  for (const key of sorted.slice(0, sorted.length - ACTIVITY_HISTORY_DAYS)) {
    delete insights.dailyActivity[key];
  }
  save();
}

/** Laatste `days` dagen, inclusief vandaag, met nullen aangevuld voor lege dagen. */
export function getDailyActivity(days = 14): DailyActivityPoint[] {
  const activity = load().dailyActivity;
  const today = new Date();
  const result: DailyActivityPoint[] = [];
  for (let offset = days - 1; offset >= 0; offset--) {
    const date = new Date(today);
    date.setDate(today.getDate() - offset);
    const key = localDateKey(date);
    const day = activity[key] ?? { answered: 0, correct: 0, again: 0, sessions: 0, activeMs: 0 };
    result.push({ date: key, ...day });
  }
  return result;
}

/** Kopie voor weergave/export, zodat callers de interne state niet kunnen muteren. */
export function getInsights(): LocalInsights {
  const insights = load();
  return {
    ...insights,
    viewCounts: { ...insights.viewCounts },
    dailyActivity: Object.fromEntries(
      Object.entries(insights.dailyActivity).map(([date, day]) => [date, { ...day }])
    ),
  };
}

/** Herstel inzichten uit een herstelpunt (undo van import/reset). */
export function replaceInsights(insights: LocalInsights): void {
  current = parseInsights(insights) ?? emptyInsights();
  activityDirty = false;
  save();
}

/** Wis alle lokale inzichten (o.a. bij "Reset voortgang"). */
export function resetInsights(): void {
  current = emptyInsights();
  firstCardMarked = false;
  sessionEnded = false;
  save();
}
