/**
 * PWA-installprompt.
 *
 * De browser levert `beforeinstallprompt` maar één keer per pagina en alleen op
 * platforms waar een installknop zinvol is (Chrome/Edge op desktop en Android).
 * We bewaren het event tot de gebruiker in Instellingen of Over op "Installeren"
 * klikt; iOS Safari heeft geen event en krijgt daarom een korte handleiding.
 */

export interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export type InstallAvailability = 'ready' | 'ios' | 'installed' | 'unavailable';

const DISMISS_KEY = 'conjugato.installDismissedUntil';

/** After a dismissal we do not nag again for a week. */
export const INSTALL_DISMISS_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;

let deferred: InstallPromptEvent | null = null;
let installed = false;
let dismissedUntil = 0;
let changeListener: (() => void) | null = null;
let initialized = false;
let standaloneQuery: MediaQueryList | null = null;

function readDismissedUntil(): number {
  try {
    const raw = localStorage.getItem(DISMISS_KEY);
    const value = raw === null ? 0 : Number(raw);
    return Number.isFinite(value) && value > 0 ? value : 0;
  } catch {
    return 0;
  }
}

function writeDismissedUntil(value: number): void {
  try {
    localStorage.setItem(DISMISS_KEY, String(value));
  } catch {
    // Opslag mag niet in de weg staan van de installprompt.
  }
}

function clearDismissedUntil(): void {
  try {
    localStorage.removeItem(DISMISS_KEY);
  } catch {
    // Zie writeDismissedUntil().
  }
}

function notifyChange(): void {
  changeListener?.();
}

/** iOS Safari (inclusief iPadOS in desktop-modus) kent geen beforeinstallprompt. */
export function isIosBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  const iosDevice = /iPad|iPhone|iPod/.test(ua);
  const touch = (navigator as Navigator & { maxTouchPoints?: number }).maxTouchPoints ?? 0;
  const ipadOs = /Macintosh/.test(ua) && touch > 1;
  return iosDevice || ipadOs;
}

function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const iosStandalone = (navigator as Navigator & { standalone?: boolean })?.standalone === true;
  return iosStandalone || window.matchMedia?.('(display-mode: standalone)')?.matches === true;
}

/**
 * Registreer de browser-events. `onChange` laat de app de knoppen opnieuw
 * tekenen zodra de browser een prompt aanbiedt of de app is geïnstalleerd.
 */
export function initInstallPrompt(onChange?: () => void): void {
  changeListener = onChange ?? null;
  if (initialized) {
    notifyChange();
    return;
  }
  initialized = true;
  dismissedUntil = readDismissedUntil();

  if (typeof window === 'undefined') return;
  window.addEventListener('beforeinstallprompt', (event) => {
    // Zonder preventDefault() toont Chrome zelf een mini-infobar; wij tonen de
    // knop op een plek die bij de app past.
    event.preventDefault();
    deferred = event as InstallPromptEvent;
    notifyChange();
  });
  window.addEventListener('appinstalled', () => {
    installed = true;
    deferred = null;
    clearDismissedUntil();
    notifyChange();
  });
  if (typeof window.matchMedia === 'function') {
    standaloneQuery = window.matchMedia('(display-mode: standalone)');
    standaloneQuery?.addEventListener?.('change', notifyChange);
  }
  notifyChange();
}

/** Wat de UI moet tonen: knop, iOS-uitleg, bevestiging of niets. */
export function getInstallAvailability(): InstallAvailability {
  if (installed || isStandalone()) return 'installed';
  if (typeof window === 'undefined') return 'unavailable';
  if (isIosBrowser()) return 'ios';
  if (!deferred || Date.now() < dismissedUntil) return 'unavailable';
  return 'ready';
}

/**
 * Toon de door de browser uitgestelde prompt. Geeft terug of de installatie is
 * geaccepteerd; een afwijzing start de cooldown, zodat de knop even weg blijft.
 */
export async function promptInstall(): Promise<boolean> {
  if (getInstallAvailability() !== 'ready' || !deferred) return false;
  const event = deferred;
  deferred = null;
  notifyChange();

  try {
    await event.prompt();
    const choice = await event.userChoice;
    if (choice.outcome === 'accepted') {
      installed = true;
      clearDismissedUntil();
    } else {
      dismissedUntil = Date.now() + INSTALL_DISMISS_COOLDOWN_MS;
      writeDismissedUntil(dismissedUntil);
    }
  } catch (err) {
    console.error('[Purrfecto] Installeren mislukt:', err);
    dismissedUntil = Date.now() + INSTALL_DISMISS_COOLDOWN_MS;
    writeDismissedUntil(dismissedUntil);
  }
  notifyChange();
  return installed;
}
