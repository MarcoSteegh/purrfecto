import { loadVerbs, loadSentences, buildCards } from './cards';
import { nextCard } from './queue';

// ---------- Globale error handlers (WCAG 4.1.3 Status Messages / robuustheid) ----------
window.addEventListener('error', (event) => {
  console.error('[Purrfecto] Onverwachte fout:', event.error);
});

window.addEventListener('unhandledrejection', (event) => {
  console.error('[Purrfecto] Onverwerkte promise-afwijzing:', event.reason);
});

// ---------- Init ----------
async function init(): Promise<void> {
  try {
    await loadVerbs();
    await loadSentences();
    buildCards();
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
            <p class="muted">${message}</p>
            <button id="btn-reload" class="reveal" onclick="location.reload()">Opnieuw laden</button>
          </div>
        </main>`;
    }
  }
}

init();
