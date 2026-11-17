import { loadVerbs, loadSentences, buildCards } from './cards';
import { nextCard } from './queue';
import { initState, state } from './state';
import { escapeHtml } from './renderer';
import { registerSW } from 'virtual:pwa-register';
import { preloadEspeak } from './audio';

// ---------- Globale error handlers (WCAG 4.1.3 Status Messages / robuustheid) ----------
window.addEventListener('error', (event) => {
  console.error('[Purrfecto] Onverwachte fout:', event.error);
});

window.addEventListener('unhandledrejection', (event) => {
  console.error('[Purrfecto] Onverwerkte promise-afwijzing:', event.reason);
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
      app.innerHTML = `
        <nav class="topbar"><h1>Purrfecto</h1></nav>
        <main id="main-content">
          <div class="error-boundary">
            <h2>Er ging iets mis bij het laden</h2>
            <p>De app kon niet worden geladen.</p>
            <p class="muted">${escapeHtml(message)}</p>
            <button id="btn-reload" class="reveal" onclick="location.reload()">Opnieuw laden</button>
          </div>
        </main>`;
    }
  }
}

init();
