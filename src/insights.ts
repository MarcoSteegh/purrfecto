import type { View } from './state';

/**
 * Lokale, privacy-vriendelijke inzichten. Alles blijft op dit apparaat in
 * localStorage; er worden geen netwerkverzoeken gedaan en niets wordt
 * automatisch gedeeld. De cijfers zijn door de gebruiker inzichtelijk in de
 * stats-view en gaan alléén mee als die de statistieken zelf exporteert.
 */
const INSIGHTS_KEY = 'conjugato.insights';

export interface LocalInsights {
  appStartedAt: number;
  timeToFirstCardMs: number | null;
  viewCounts: Record<View, number>;
  sessionsStarted: number;
  sessionsEnded: number;
  lastSessionEndedIn: View | null;
  lastSessionAnswered: number;
  lastActivityAt: number;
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
  };
}

let current: LocalInsights | null = null;
let firstCardMarked = false;
let sessionEnded = false;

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
  } catch {
    // Inzichten zijn niet-kritiek: bij quota-gebrek gewoon doorslaan.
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

export function recordSessionStart(): void {
  const insights = load();
  insights.sessionsStarted += 1;
  insights.lastActivityAt = Date.now();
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

/** Kopie voor weergave/export, zodat callers de interne state niet kunnen muteren. */
export function getInsights(): LocalInsights {
  const insights = load();
  return { ...insights, viewCounts: { ...insights.viewCounts } };
}

/** Wis alle lokale inzichten (o.a. bij "Reset voortgang"). */
export function resetInsights(): void {
  current = emptyInsights();
  firstCardMarked = false;
  sessionEnded = false;
  save();
}
