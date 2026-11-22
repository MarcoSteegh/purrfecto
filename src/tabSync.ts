/**
 * Coördinatie tussen tabbladen. IndexedDB en localStorage zijn gedeeld, maar de
 * module-state in elk tabblad is dat niet. Zodra een ander tabblad voortgang
 * wegschrijft, verklaren we dit tabblad "verouderd": verdere acties worden
 * geblokkeerd en de gebruiker krijgt een reload-actie. Dat is veiliger dan
 * stilzwijgend een stale snapshot over iemands antwoorden heen te schrijven.
 */

const SYNC_KEY = 'conjugato.tabSync';
const CHANNEL_NAME = 'conjugato-sync';

export type WriteReason = 'settings' | 'cards' | 'snapshot' | 'undo' | 'cache';

interface SyncMessage {
  tabId: string;
  reason: WriteReason;
  at: number;
}

function createTabId(): string {
  const cryptoRef = globalThis.crypto as Crypto | undefined;
  if (cryptoRef && typeof cryptoRef.randomUUID === 'function') return cryptoRef.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

const TAB_ID = createTabId();

let channel: BroadcastChannel | null = null;
let remoteChange = false;
let lastReason: WriteReason = 'settings';
let listener: ((reason: WriteReason) => void) | null = null;
let blockedListener: (() => void) | null = null;
let started = false;

function addListener(type: string, handler: (event: Event) => void): void {
  const target = globalThis as unknown as {
    addEventListener?: (type: string, handler: (event: Event) => void) => void;
  };
  target.addEventListener?.(type, handler);
}

function isSyncMessage(value: unknown): value is SyncMessage {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<SyncMessage>;
  return (
    typeof candidate.tabId === 'string' &&
    typeof candidate.at === 'number' &&
    Number.isFinite(candidate.at) &&
    (candidate.reason === 'settings' ||
      candidate.reason === 'cards' ||
      candidate.reason === 'snapshot' ||
      candidate.reason === 'undo' ||
      candidate.reason === 'cache')
  );
}

function markRemote(reason: WriteReason): void {
  if (remoteChange) return;
  remoteChange = true;
  lastReason = reason;
  listener?.(reason);
}

function handleMessage(data: unknown): void {
  if (!isSyncMessage(data) || data.tabId === TAB_ID) return;
  // Cache-hydratatie (settings uit IDB terug naar localStorage) verandert geen
  // gedeelde voortgang en mag een ander tabblad niet verouderd verklaren.
  if (data.reason === 'cache') return;
  markRemote(data.reason);
}

/** Start de synchronisatie. Mag meerdere keren aangeroepen worden. */
export function initTabSync(): void {
  if (started) return;
  started = true;

  if (typeof BroadcastChannel !== 'undefined') {
    channel = new BroadcastChannel(CHANNEL_NAME);
    channel.onmessage = (event: MessageEvent<unknown>) => handleMessage(event.data);
  }

  // Fallback (en extra beveiliging): localStorage-events komen ook aan zonder
  // BroadcastChannel, en vangen tabbladen op die net na het schrijven starten.
  addListener('storage', (event) => {
    const storageEvent = event as StorageEvent;
    if (storageEvent.key === SYNC_KEY) {
      if (!storageEvent.newValue) return;
      try {
        handleMessage(JSON.parse(storageEvent.newValue));
      } catch {
        // Corrupte sync-key negeren; de data zelf staat in de echte stores.
      }
      return;
    }
    // Data-sleutels (settings/cards/undo) worden bewust níet rechtstreeks
    // gecontroleerd: elke echte write gaat via markLocalWrite() en dus via de
    // SYNC_KEY hierboven, met de juiste reden. Een directe check kan niet
    // onderscheiden tussen een echte wijziging en cache-hydratatie en zou het
    // openen van een tweede tab een valse "verouderd"-melding geven.
  });
}

/** Meld dat dit tabblad iets heeft weggeschreven en waarschuw de andere tabbladen. */
export function markLocalWrite(reason: WriteReason): void {
  if (!started) initTabSync();
  const message: SyncMessage = { tabId: TAB_ID, reason, at: Date.now() };
  try {
    localStorage.setItem(SYNC_KEY, JSON.stringify(message));
  } catch {
    // De BroadcastChannel hieronder is dan nog steeds een geldig kanaal.
  }
  channel?.postMessage(message);
}

export function hasRemoteChange(): boolean {
  return remoteChange;
}

/**
 * Guard voor acties die in een verouderd tabblad worden geblokkeerd. De UI
 * toont opnieuw een reload-melding als de eerdere toast inmiddels verdwenen
 * is; een klik mag nooit meer stilzwijgend niets doen.
 */
export function isBlockedByRemoteChange(): boolean {
  if (!remoteChange) return false;
  blockedListener?.();
  return true;
}

export function setBlockedActionListener(next: () => void): void {
  blockedListener = next;
}

export function getRemoteReason(): WriteReason {
  return lastReason;
}

/**
 * Registreer de UI-melding. Wordt direct aangeroepen als er al een remote
 * wijziging bekend was voordat de listener werd ingesteld.
 */
export function setRemoteChangeListener(next: (reason: WriteReason) => void): void {
  listener = next;
  if (remoteChange) next(lastReason);
}

/** Werp een duidelijke fout als dit tabblad niet meer mag schrijven. */
export function assertLocalWritable(): void {
  if (remoteChange) {
    throw new Error('De gegevens zijn in een ander tabblad gewijzigd. Laad de pagina opnieuw.');
  }
}
