import { attachSentences, buildCards } from './cards';
import { nextCard, refillQueue } from './queue';
import { renderSafe } from './renderer';
import { state } from './state';
import * as storage from './storage';
import { isBlockedByRemoteChange } from './tabSync';
import type { UserSettings } from './types';

interface WorkWaiter {
  version: number;
  resolve: () => void;
  reject: (reason?: unknown) => void;
}

function cloneSettings(settings: UserSettings): UserSettings {
  return { ...settings, enabledTenseIds: [...settings.enabledTenseIds] };
}

function settleWaiters(
  waiters: WorkWaiter[],
  version: number,
  failed: boolean,
  error?: unknown
): void {
  const remaining: WorkWaiter[] = [];
  for (const waiter of waiters) {
    if (waiter.version > version) {
      remaining.push(waiter);
    } else if (failed) {
      waiter.reject(error);
    } else {
      waiter.resolve();
    }
  }
  waiters.splice(0, waiters.length, ...remaining);
}

function syncBusyUi(): void {
  const busy = persistRunning || rebuildRunning;
  if (state.settingsRebuilding === busy) return;
  state.settingsRebuilding = busy;

  const panel = state.app?.querySelector<HTMLElement>('.settings-panel');
  if (!panel) return;
  panel.toggleAttribute('aria-busy', busy);
  const status = panel.querySelector('#settings-status');
  if (busy && !status) {
    const element = document.createElement('p');
    element.id = 'settings-status';
    element.className = 'muted settings-status';
    element.setAttribute('role', 'status');
    element.setAttribute('aria-live', 'polite');
    element.textContent = 'Kaarten worden bijgewerkt…';
    // `insertBefore` vereist een direct kind van het paneel. De eerste <h3> kan
    // inmiddels in een sectie staan (de plaatsingstest), dus zoek expliciet
    // een directe kop; zonder kop voegt `null` de status veilig toe.
    const directHeading = [...panel.children].find((child) => child.tagName === 'H3');
    panel.insertBefore(element, directHeading ?? null);
  } else if (!busy) {
    status?.remove();
  }
}

// ── Settings-persistentie: coalesceert snelle wijzigingen tot één schrijfopdracht ──
let persistDesired = 0;
let persistCompleted = 0;
let persistScheduled = false;
let persistRunning = false;
const persistWaiters: WorkWaiter[] = [];

function requestPersist(): Promise<void> {
  const version = ++persistDesired;
  persistRunning = true;
  syncBusyUi();
  if (!persistScheduled) {
    persistScheduled = true;
    queueMicrotask(runPersistLoop);
  }
  return new Promise<void>((resolve, reject) => {
    persistWaiters.push({ version, resolve, reject });
  });
}

async function runPersistLoop(): Promise<void> {
  try {
    while (persistCompleted < persistDesired) {
      const target = persistDesired;
      try {
        await storage.persistSettings(cloneSettings(state.settings));
        persistCompleted = target;
        settleWaiters(persistWaiters, persistCompleted, false);
      } catch (err) {
        persistCompleted = target;
        settleWaiters(persistWaiters, target, true, err);
      }
    }
  } finally {
    persistScheduled = false;
    persistRunning = false;
    syncBusyUi();
  }
}

// ── Kaartopbouw: coalesceert snelle wijzigingen tot één rebuild ──
let rebuildDesired = 0;
let rebuildCompleted = 0;
let rebuildScheduled = false;
let rebuildRunning = false;
const rebuildWaiters: WorkWaiter[] = [];

function requestCardRebuild(): Promise<void> {
  const version = ++rebuildDesired;
  rebuildRunning = true;
  syncBusyUi();
  if (!rebuildScheduled) {
    rebuildScheduled = true;
    queueMicrotask(runRebuildLoop);
  }
  return new Promise<void>((resolve, reject) => {
    rebuildWaiters.push({ version, resolve, reject });
  });
}

async function performCardRebuild(): Promise<void> {
  await buildCards();
  state.queue = [];
  state.laterQueue = [];
  state.current = null;
  state.currentFromLater = false;
  // De gerichte selectie blijft staan: verdwenen kaarten filtert refillQueue()
  // zelf weg. Alleen een expliciete filterwijziging beëindigt de focus-sessie.
  nextCard();
}

async function runRebuildLoop(): Promise<void> {
  try {
    while (rebuildCompleted < rebuildDesired) {
      const target = rebuildDesired;
      try {
        await performCardRebuild();
        rebuildCompleted = target;
        settleWaiters(rebuildWaiters, rebuildCompleted, false);
      } catch (err) {
        rebuildCompleted = target;
        settleWaiters(rebuildWaiters, target, true, err);
      }
    }
  } finally {
    rebuildScheduled = false;
    rebuildRunning = false;
    syncBusyUi();
  }
}

export interface SettingsUpdateOptions {
  /** Tijden, PRO of reflexieve werkwoorden: bouw alle kaarten opnieuw op. */
  rebuildCards?: boolean;
  /** Cloze-modus: koppel voorbeeldzinnen opnieuw aan de bestaande kaarten. */
  reattachSentences?: boolean;
  /** Queue-filter: leeg de wachtrij en vul hem opnieuw. */
  refillQueue?: boolean;
  /** Toon direct een nieuwe kaart (bijv. bij typing-modus). */
  nextCard?: boolean;
  /** Volledige re-render (bijv. bij thema of voorbeeldzinnen). */
  render?: boolean;
}

/**
 * Centraal updatepad voor alle instellingen. De mutatie is direct zichtbaar in
 * `state.settings`; opslaan en eventueel kaartopbouw worden gecoalesceerd zodat
 * een intensieve gebruiker die snel meerdere opties wisselt niet tien volledige
 * rebuilds en tien IndexedDB-writes tegelijk start.
 */
export function updateSettings(
  mutate: (settings: UserSettings) => void,
  options: SettingsUpdateOptions = {}
): Promise<void> {
  if (isBlockedByRemoteChange()) return Promise.resolve();
  mutate(state.settings);
  const persist = requestPersist();

  if (options.reattachSentences) attachSentences();
  if (options.refillQueue) {
    state.queueFilter = state.settings.queueFilter;
    state.focusCardKeys = null;
    refillQueue();
  }
  if (options.nextCard) nextCard();
  if (options.render) renderSafe();
  if (options.rebuildCards) {
    // De rebuild en de overige opties kunnen samengaan; geen early return.
    return Promise.all([persist, requestCardRebuild()]).then(() => undefined);
  }
  return persist;
}

/** Vervang de volledige settings (import/undo) via hetzelfde write-pad. */
export function replaceSettings(settings: UserSettings): Promise<void> {
  if (isBlockedByRemoteChange()) return Promise.resolve();
  state.settings = settings;
  state.queueFilter = settings.queueFilter;
  return requestPersist();
}

/** Wijzig de lokale-cache-optie en schrijf de kaartset daarna opnieuw weg. */
export function saveCardsAfterSettingsChange(
  mutate?: (settings: UserSettings) => void
): Promise<void> {
  if (isBlockedByRemoteChange()) return Promise.resolve();
  if (mutate) mutate(state.settings);
  return Promise.all([
    requestPersist(),
    storage.saveCardsWithBackup(state.cards, state.settings),
  ]).then(() => undefined);
}
