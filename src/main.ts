import { loadVerbs, loadSentences, buildCards } from './cards';
import { nextCard } from './queue';
import { initState, state } from './state';
import { renderSafe, showErrorBoundary, showStatus } from './renderer';
import {
  downloadBackup,
  getStorageDiagnostics,
  isPrimaryStorageSafe,
  setStorageErrorHandler,
} from './storage';
import { storageErrorMessage } from './storageErrors';
import { registerSW } from 'virtual:pwa-register';
import { onSpeechVoicesChanged, preloadEspeak } from './audio';
import { speakCardPrompt } from './listenSpeech';
import { initInstallPrompt } from './installPrompt';
import { flushInsights, markAppStart, markFirstCard, recordSessionEnd } from './insights';
import { restoreSessionState, saveSessionState } from './sessionState';
import { stopActiveTracking, syncActiveTracking } from './activeTime';
import {
  hasRemoteChange,
  initTabSync,
  setBlockedActionListener,
  setRemoteChangeListener,
} from './tabSync';

// ---------- Globale error handlers (WCAG 4.1.3 Status Messages / robuustheid) ----------
window.addEventListener('error', (event) => {
  console.error('[Purrfecto] Onverwachte fout:', event.error);
});

window.addEventListener('unhandledrejection', (event) => {
  console.error('[Purrfecto] Onverwerkte promise-afwijzing:', event.reason);
});

// Opslagfouten (quota / IndexedDB) komen centraal binnen én worden zichtbaar
// gemaakt, met een directe export-actie als de primaire opslag faalt.
const exportAction = {
  label: 'Exporteer voortgang',
  onClick: () => downloadBackup(state.cards, state.settings),
};

setStorageErrorHandler((context, err, kind) => {
  console.error(`[Purrfecto] ${context}:`, err);
  if (kind === 'localstorage') {
    // Alleen geruststellen als de primaire opslag echt beschikbaar is. In de
    // fallback-modus is localStorage wél de opslag van de voortgang.
    const primarySafe = isPrimaryStorageSafe();
    showStatus(
      storageErrorMessage(primarySafe),
      primarySafe ? 6000 : 15_000,
      primarySafe ? undefined : exportAction
    );
    return;
  }
  showStatus(
    'Opslaan is mislukt. Exporteer je voortgang om niets te verliezen.',
    15_000,
    exportAction
  );
});

// Tabs delen opslag maar niet hun geheugen. Bij een remote write waarschuwen we
// en blokkeren we verdere acties tot de gebruiker opnieuw laadt.
let staleNoticeAt = 0;
function showStaleNotice(): void {
  // Zowel de oorspronkelijke wijziging als een later geblokkeerde klik moet
  // zichtbaar zijn, maar zonder een stroom identieke toasts.
  const now = Date.now();
  if (now - staleNoticeAt < 4000) return;
  staleNoticeAt = now;
  showStatus(
    'Deze tab is verouderd: er is in een ander tabblad voortgang gewijzigd. Laad de pagina opnieuw voordat je verder oefent.',
    60_000,
    { label: 'Opnieuw laden', onClick: () => window.location.reload() }
  );
}

initTabSync();
setRemoteChangeListener(showStaleNotice);
setBlockedActionListener(showStaleNotice);

// Dev-only diagnose voor de storage-acceptatiecriteria (kaartaantal, grootte,
// schrijfs tijd). In productie wordt niets op window gezet.
if (import.meta.env.DEV) {
  window.__purrfectoStorage = () => getStorageDiagnostics(state.cards.size);
}

// ---------- Service Worker registratie (PWA) ----------
const updateSW = registerSW({
  onNeedRefresh() {
    // Nieuwe versie beschikbaar — toon een melding
    const banner = document.createElement('div');
    banner.className = 'update-banner';
    banner.innerHTML = `
      <p>Er is een nieuwe versie beschikbaar.</p>
      <button id="btn-update" class="reveal">Opnieuw laden</button>
    `;
    document.body.prepend(banner);
    document.getElementById('btn-update')?.addEventListener('click', () => {
      updateSW(true);
    });
  },
  onOfflineReady() {
    console.log('[Purrfecto] App is klaar voor offline gebruik.');
  },
});

// De browser levert het installprompt-event asynchroon. Teken de instellingen
// en Over opnieuw als de knop beschikbaar komt of de app is geïnstalleerd.
initInstallPrompt(() => {
  if (state.view === 'settings' || state.view === 'about') renderSafe();
});

// De stemlijst kan pas ná het laden beschikbaar komen (voiceschanged).
onSpeechVoicesChanged(() => {
  if (state.view === 'settings') renderSafe();
});

// Lokale inzichten: één sessie-einde per pagina, ook bij tab-sluiten/pagehide.
// Daarbij ook de gebufferde dagactiviteit wegschrijven (geen write per kaart).
function flushOnExit(): void {
  // Een verouderd tabblad mag bij het sluiten geen stale snapshot teruitschrijven.
  if (hasRemoteChange()) return;
  // Werk de actieve tijd bij vóórdat de snapshot wordt weggeschreven.
  stopActiveTracking();
  recordSessionEnd(state.view, state.session?.answered ?? 0);
  flushInsights();
  saveSessionState();
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    flushOnExit();
  } else {
    syncActiveTracking();
  }
});
window.addEventListener('pagehide', flushOnExit);

// ---------- Init ----------
async function init(): Promise<void> {
  markAppStart();
  try {
    await initState();
    await loadVerbs();
    await loadSentences();
    await buildCards(false);
    restoreSessionState();
    // Een herstelde kaart (of samenvatting) mag niet door nextCard() worden
    // overschreven; alleen renderen als er al een zichtbare staat is.
    if (state.current || state.showSummaryView) {
      renderSafe();
      // Een herstelde luisterkaart krijgt opnieuw een uitgesproken opdracht.
      if (state.current) speakCardPrompt();
    } else nextCard();
    // Een herstelde oefensessie meet pas vanaf de eerste interactie; start de
    // tracking dus ook bij het laden, niet pas bij de eerste navigatie.
    syncActiveTracking();
    markFirstCard();
    // Audio is niet nodig voor de eerste kaart; uitstellen verlaagt de TBT.
    if (state.settings.audioEnabled) void preloadEspeak();
  } catch (err) {
    console.error('[Purrfecto] Fout bij initialiseren:', err);
    const message = err instanceof Error ? err.message : String(err);
    const app = document.getElementById('app');
    if (app) {
      showErrorBoundary(
        app,
        'Er ging iets mis bij het laden',
        'De app kon niet worden geladen.',
        message
      );
    }
  }
}

init();
