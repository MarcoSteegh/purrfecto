import { loadVerbs, loadSentences, buildCards } from './cards';
import { nextCard } from './queue';
import { initState, state } from './state';
import { showErrorBoundary, showStatus } from './renderer';
import { setStorageErrorHandler } from './storage';
import { registerSW } from 'virtual:pwa-register';
import { preloadEspeak } from './audio';

// ---------- Globale error handlers (WCAG 4.1.3 Status Messages / robuustheid) ----------
window.addEventListener('error', (event) => {
  console.error('[Purrfecto] Onverwachte fout:', event.error);
});

window.addEventListener('unhandledrejection', (event) => {
  console.error('[Purrfecto] Onverwerkte promise-afwijzing:', event.reason);
});

// Opslagfouten (quota / IndexedDB) komen centraal binnen én worden zichtbaar
// gemaakt, in plaats van alleen in de console te verdwijnen.
setStorageErrorHandler((context, err) => {
  console.error(`[Purrfecto] ${context}:`, err);
  showStatus('Opslaan is mislukt. Je voortgang is mogelijk niet veilig opgeslagen.');
});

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

// ---------- Init ----------
async function init(): Promise<void> {
  try {
    await initState();
    if (state.settings.audioEnabled) void preloadEspeak();
    await loadVerbs();
    await loadSentences();
    await buildCards();
    nextCard();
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
