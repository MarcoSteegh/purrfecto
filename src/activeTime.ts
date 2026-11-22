import { recordActiveTime } from './insights';
import { state } from './state';

/**
 * Actieve oefentijd meten — niet de kloktijd sinds de sessie startte.
 *
 * Er wordt alleen geteld zolang de gebruiker recent iets heeft gedaan in de
 * oefenview. Een tick voegt het verstrekke actieve interval toe aan
 * `session.activeMs`; pauzes, een verborgen tab en een achterstallige wake-up
 * vallen eruit. De deltas worden gebundeld in de bestaande sessie-snapshot
 * bewaard, dus een herladen telt de tijd vóór de herlading wél mee.
 */

/** Interval tussen twee metingen. Klein genoeg voor een redelijke resolutie. */
export const ACTIVE_TICK_MS = 5_000;
/** Na deze tijd zonder input is de gebruiker niet meer actief. */
export const ACTIVE_IDLE_MS = 45_000;
/** Plafond per flush, zodat een wake-up of achterstallige tick niet uit de hand loopt. */
export const ACTIVE_MAX_DELTA_MS = 30_000;

const ACTIVITY_EVENTS = ['pointerdown', 'keydown', 'input'] as const;

let intervalId: ReturnType<typeof setInterval> | null = null;
let listening = false;
let tracking = false;
/** Begin van het huidige actieve interval; null betekent dat we idle zijn. */
let runningSince: number | null = null;
let lastActivityAt = 0;

function onActivity(): void {
  if (!tracking || !state.session) return;
  noteActivity();
}

/** Registreer interactie. De eerste interactie na een pauze start een nieuw interval. */
export function noteActivity(now = Date.now()): void {
  if (!state.session) return;
  if (runningSince === null) runningSince = now;
  lastActivityAt = now;
}

/**
 * Schrijf het opgebouwde actieve interval weg. De actieve periode eindigt
 * uiterlijk `ACTIVE_IDLE_MS` na de laatste interactie; een enkele delta is
 * maximaal `ACTIVE_MAX_DELTA_MS`.
 */
export function flushActiveTime(now = Date.now()): void {
  const session = state.session;
  if (!session || runningSince === null) return;

  const idleEnd = lastActivityAt + ACTIVE_IDLE_MS;
  const activeEnd = Math.min(now, idleEnd);
  const delta = Math.min(Math.max(0, activeEnd - runningSince), ACTIVE_MAX_DELTA_MS);
  session.activeMs += delta;
  recordActiveTime(delta);

  if (now >= idleEnd) {
    runningSince = null;
  } else {
    runningSince = activeEnd;
  }
}

/** Start de heartbeat en de input-listeners voor de huidige sessie. */
export function startActiveTracking(): void {
  if (tracking || !state.session) return;
  tracking = true;
  // Na een pauze (of een herstelde sessie) begint de klok pas bij de eerste
  // interactie; de tijd daarbovenop wordt niet meegeteld.
  runningSince = null;
  lastActivityAt = Date.now();

  if (!listening && typeof document !== 'undefined') {
    for (const event of ACTIVITY_EVENTS) {
      document.addEventListener(event, onActivity, { passive: true });
    }
    listening = true;
  }
  if (intervalId === null) intervalId = setInterval(flushActiveTime, ACTIVE_TICK_MS);
}

/** Start of stop op basis van de huidige view; aanroepen na navigatie. */
export function syncActiveTracking(): void {
  if (state.view === 'practice' && state.session && !state.showSummaryView) {
    startActiveTracking();
  } else {
    stopActiveTracking();
  }
}

/**
 * Flush en stop de meting. Wordt gebruikt bij pauzes (samenvatting, verborgen
 * tab, pagina verlaten), zodat stilstand niet meetelt.
 */
export function stopActiveTracking(): void {
  if (!tracking) return;
  flushActiveTime();
  tracking = false;
  runningSince = null;
  if (intervalId !== null) {
    clearInterval(intervalId);
    intervalId = null;
  }
}

/** Toon seconden voor korte sessies en uren alleen bij meer dan een uur. */
export function formatActiveTime(ms: number): string {
  const totalSeconds = Math.max(0, Math.round(ms / 1000));
  if (totalSeconds < 60) return `${totalSeconds} s`;
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) return `${hours} u ${minutes} min`;
  return `${seconds >= 30 ? minutes + 1 : minutes} min`;
}
