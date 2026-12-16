import { dailyGoalTarget, sessionAccuracyPercent, state, type View } from './state';
import { byLearningOrder, errorCategory, tenseLabel, tenseLevelAria, TENSES } from './data';
import { clozeSentence } from './cloze';
import { EXAMPLE_CONJUGATION_TABLES, IRREGULAR_PARTICIPLE_TABLE } from './formalRules';
import { Grade, APP_NAME, APP_VERSION, Verb, personEs } from './types';
import { isDue } from './engine/spacedRepetition';
import { bindEvents } from './events';
import { nextCard } from './queue';
import { cancelGradeTransition, restoreCancelledGradeTransition } from './transition';
import { flushInsights, getDailyActivity, getInsights } from './insights';
import { buildVerbLookup, LOOKUP_RESULT_LIMIT, searchVerbsDetailed } from './lookup';
import { ACCENT_KEYS } from './accents';
import { getUndoMeta } from './dataSafety';
import { isFallbackStorage } from './storage';
import { formatActiveTime } from './activeTime';
import { getInstallAvailability } from './installPrompt';
import { getSpeechVoices } from './audio';
import { voiceKey } from './speechVoices';
import { cardPromptText, isListeningPromptActive } from './listenSpeech';
import { PLACEMENT_QUESTIONS, type PlacementResult, type PlacementSession } from './placement';

// Bestaande importen blijven werken; de definitie staat nu in types.ts zodat
// ook audio-gerelateerde modules de persoonsnaam kunnen gebruiken.
export { personEs };

const PERSON_LABELS = ['yo', 'tú', 'él/ella', 'nosotros', 'vosotros', 'ellos/ellas'];

export { clozeSentence } from './cloze';

export function escapeHtml(s: string): string {
  return s.replace(
    /[&<>"']/g,
    (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!
  );
}

/** Assets in `public/` volgen de Vite-base (lokaal `/`, Pages `/purrfecto/`). */
export function assetUrl(file: string): string {
  return `${import.meta.env.BASE_URL}${file}`;
}

/** Maakt `code`-notaties in didactische teksten visueel, zonder HTML-injectie. */
function inlineCode(s: string): string {
  return escapeHtml(s).replace(/`([^`]+)`/g, '<code>$1</code>');
}

const icons = {
  practice:
    '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>',
  settings:
    '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
  stats:
    '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>',
  tables:
    '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="3" y1="15" x2="21" y2="15"/><line x1="9" y1="3" x2="9" y2="21"/></svg>',
  audio:
    '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>',
  correct:
    '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>',
  wrong:
    '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
  star: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
  export:
    '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
  import:
    '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 9 12 4 17 9"/><line x1="12" y1="4" x2="12" y2="16"/></svg>',
  reset:
    '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>',
  install:
    '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12"/><polyline points="7 10 12 15 17 10"/><path d="M4 17v3h16v-3"/></svg>',
};

// ── Kat-mascotte SVG's ──
const mascots = {
  sleeping: `<svg viewBox="0 0 120 120" width="120" height="120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" class="mascot">
    <circle cx="60" cy="60" r="50" fill="var(--accent)" opacity="0.15"/>
    <ellipse cx="60" cy="70" rx="30" ry="25" fill="var(--accent)"/>
    <circle cx="45" cy="60" r="8" fill="var(--panel)"/>
    <circle cx="75" cy="60" r="8" fill="var(--panel)"/>
    <path d="M40 45 L45 35 L50 45" fill="var(--accent)" stroke="var(--accent)" stroke-width="2"/>
    <path d="M70 45 L75 35 L80 45" fill="var(--accent)" stroke="var(--accent)" stroke-width="2"/>
    <path d="M55 75 Q60 80 65 75" fill="none" stroke="var(--panel)" stroke-width="2" stroke-linecap="round"/>
    <text x="90" y="40" font-size="20" fill="var(--accent)">z</text>
    <text x="100" y="30" font-size="14" fill="var(--accent)">z</text>
  </svg>`,
  celebrating: `<svg viewBox="0 0 120 120" width="120" height="120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" class="mascot">
    <circle cx="60" cy="60" r="50" fill="var(--accent)" opacity="0.15"/>
    <ellipse cx="60" cy="70" rx="30" ry="25" fill="var(--accent)"/>
    <circle cx="45" cy="58" r="8" fill="var(--panel)"/>
    <circle cx="75" cy="58" r="8" fill="var(--panel)"/>
    <circle cx="45" cy="58" r="4" fill="var(--text)"/>
    <circle cx="75" cy="58" r="4" fill="var(--text)"/>
    <path d="M40 43 L45 33 L50 43" fill="var(--accent)" stroke="var(--accent)" stroke-width="2"/>
    <path d="M70 43 L75 33 L80 43" fill="var(--accent)" stroke="var(--accent)" stroke-width="2"/>
    <path d="M50 78 Q60 88 70 78" fill="none" stroke="var(--panel)" stroke-width="2" stroke-linecap="round"/>
    <text x="20" y="30" font-size="18" fill="var(--accent)">★</text>
    <text x="95" y="30" font-size="18" fill="var(--accent)">★</text>
    <text x="15" y="95" font-size="14" fill="var(--accent)">★</text>
    <text x="95" y="95" font-size="14" fill="var(--accent)">★</text>
  </svg>`,
  sad: `<svg viewBox="0 0 120 120" width="120" height="120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" class="mascot">
    <circle cx="60" cy="60" r="50" fill="var(--danger)" opacity="0.1"/>
    <ellipse cx="60" cy="70" rx="30" ry="25" fill="var(--accent)"/>
    <circle cx="45" cy="58" r="8" fill="var(--panel)"/>
    <circle cx="75" cy="58" r="8" fill="var(--panel)"/>
    <circle cx="45" cy="60" r="4" fill="var(--text)"/>
    <circle cx="75" cy="60" r="4" fill="var(--text)"/>
    <path d="M40 43 L45 33 L50 43" fill="var(--accent)" stroke="var(--accent)" stroke-width="2"/>
    <path d="M70 43 L75 33 L80 43" fill="var(--accent)" stroke="var(--accent)" stroke-width="2"/>
    <path d="M50 82 Q60 75 70 82" fill="none" stroke="var(--panel)" stroke-width="2" stroke-linecap="round"/>
  </svg>`,
  happy: `<svg viewBox="0 0 120 120" width="120" height="120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" class="mascot">
    <circle cx="60" cy="60" r="50" fill="var(--ok)" opacity="0.1"/>
    <ellipse cx="60" cy="70" rx="30" ry="25" fill="var(--accent)"/>
    <circle cx="45" cy="58" r="8" fill="var(--panel)"/>
    <circle cx="75" cy="58" r="8" fill="var(--panel)"/>
    <circle cx="45" cy="56" r="4" fill="var(--text)"/>
    <circle cx="75" cy="56" r="4" fill="var(--text)"/>
    <path d="M40 43 L45 33 L50 43" fill="var(--accent)" stroke="var(--accent)" stroke-width="2"/>
    <path d="M70 43 L75 33 L80 43" fill="var(--accent)" stroke="var(--accent)" stroke-width="2"/>
    <path d="M50 76 Q60 86 70 76" fill="none" stroke="var(--panel)" stroke-width="2" stroke-linecap="round"/>
  </svg>`,
  offline: `<svg viewBox="0 0 120 120" width="120" height="120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" class="mascot">
    <circle cx="60" cy="60" r="50" fill="var(--muted)" opacity="0.1"/>
    <ellipse cx="60" cy="70" rx="30" ry="25" fill="var(--accent)"/>
    <circle cx="45" cy="58" r="8" fill="var(--panel)"/>
    <circle cx="75" cy="58" r="8" fill="var(--panel)"/>
    <circle cx="45" cy="60" r="4" fill="var(--text)"/>
    <circle cx="75" cy="60" r="4" fill="var(--text)"/>
    <path d="M40 43 L45 33 L50 43" fill="var(--accent)" stroke="var(--accent)" stroke-width="2"/>
    <path d="M70 43 L75 33 L80 43" fill="var(--accent)" stroke="var(--accent)" stroke-width="2"/>
    <path d="M50 80 Q60 75 70 80" fill="none" stroke="var(--panel)" stroke-width="2" stroke-linecap="round"/>
    <path d="M95 30 Q100 20 105 30" fill="none" stroke="var(--muted)" stroke-width="2"/>
    <line x1="100" y1="30" x2="100" y2="50" stroke="var(--muted)" stroke-width="2"/>
  </svg>`,
};

const viewIcons: Record<View, string> = {
  practice: icons.practice,
  tables: icons.tables,
  settings: icons.settings,
  stats: icons.stats,
  about: icons.star,
};

function btn(label: string, v: View): string {
  const active = state.view === v;
  return `<button data-view="${v}" class="${active ? 'active' : ''}"${active ? ' aria-current="page"' : ''}>${viewIcons[v]} ${label}</button>`;
}

function renderNav(): string {
  const streak = state.settings.currentStreak ?? 0;
  const streakBadge =
    streak > 0
      ? `<span class="streak-badge" title="${streak} dag${streak === 1 ? '' : 'en'} op rij geoefend">🔥 ${streak}</span>`
      : '';
  return `
    <nav class="topbar">
      <img class="logo" src="${assetUrl('Purrfecto.ico')}" alt="${APP_NAME} logo" width="32" height="32" />
      <h1>${APP_NAME}</h1>
      ${streakBadge}
      <div class="navbtns">
        ${btn('Oefenen', 'practice')}
        ${btn('Tabellen', 'tables')}
        ${btn('Instellingen', 'settings')}
        ${btn('Statistieken', 'stats')}
        ${btn('Over', 'about')}
      </div>
    </nav>`;
}

export function render(): void {
  document.documentElement.dataset.theme =
    state.settings.theme === 'system'
      ? matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light'
      : state.settings.theme;

  const nav = renderNav();
  let body = '';
  if (state.view === 'practice') body = renderPractice();
  else if (state.view === 'tables') body = renderTables();
  else if (state.view === 'about') body = renderAbout();
  else if (state.view === 'settings') body = renderSettings();
  else body = renderStats();

  const offlineBanner = `<div class="offline-banner ${state.isOnline ? '' : 'visible'}" role="alert" aria-live="assertive">
    Je bent offline — de app werkt nog, maar nieuwe zinnen worden niet geladen.
  </div>`;

  // Blijft staan bij kaartwissels en view-wissels: in fallback-modus is
  // localStorage de enige plek waar voortgang staat, en die kan worden gewist.
  // Geen aria-live: de eenmalige foutmelding kondigt de oorzaak al aan, en een
  // live region die bij elke render opnieuw wordt ingevoegd geeft herhaalgeluid.
  const storageBanner = isFallbackStorage()
    ? `<div class="storage-banner" id="storage-banner">
        <span>Je voortgang staat nu alleen in deze browser (localStorage), omdat IndexedDB niet beschikbaar is. Exporteer een backup om niets te verliezen.</span>
        <button type="button" id="btn-storage-export">Exporteer voortgang</button>
      </div>`
    : '';

  state.app.innerHTML = `${offlineBanner}${storageBanner}${nav}<main id="main-content" tabindex="-1">${body}</main>`;
  try {
    bindEvents();
  } catch (err) {
    console.error('[Purrfecto] Fout bij het binden van events:', err);
  }
}

export interface StatusAction {
  label: string;
  onClick: () => void;
}

/** Toon een niet-blokkerende statusmelding buiten #app (bijv. bij opslagfouten). */
export function showStatus(message: string, durationMs = 6000, action?: StatusAction): void {
  let container = document.getElementById('status-toasts');
  if (!container) {
    container = document.createElement('div');
    container.id = 'status-toasts';
    container.className = 'status-toasts';
    container.setAttribute('role', 'status');
    container.setAttribute('aria-live', 'polite');
    document.body.appendChild(container);
  }
  const toast = document.createElement('div');
  toast.className = 'status-toast';
  const text = document.createElement('span');
  text.textContent = message;
  toast.appendChild(text);
  if (action) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'status-action';
    button.textContent = action.label;
    button.addEventListener('click', () => {
      action.onClick();
      toast.remove();
    });
    toast.appendChild(button);
  }
  container.appendChild(toast);
  window.setTimeout(() => toast.remove(), durationMs);
}

/**
 * Gedeelde error boundary voor init- en renderfouten.
 * De reload-knop krijgt een gewone event listener i.p.v. inline onclick (CSP),
 * en blijft werken ook al zijn de gedelegeerde events nog niet gebonden.
 */
export function showErrorBoundary(
  app: HTMLElement,
  title: string,
  description: string,
  detail: string
): void {
  app.innerHTML = `
    <nav class="topbar"><h1>${APP_NAME}</h1></nav>
    <main id="main-content" tabindex="-1">
      <div class="error-boundary">
        <h2>${escapeHtml(title)}</h2>
        <p>${escapeHtml(description)}</p>
        <p class="muted">${escapeHtml(detail)}</p>
        <button id="btn-reload" class="reveal" data-action="reload">Opnieuw laden</button>
      </div>
    </main>`;
  app.querySelector('#btn-reload')?.addEventListener('click', () => window.location.reload());
}

/** Veilige wrapper rond render() — toont een nette foutmelding bij onverwachte fouten. */
export function renderSafe(): void {
  // Elke render betekent dat de zichtbare state verandert: een nog lopende
  // grade-animatie mag daarna niet alsnog een oude kaart doorschakelen.
  const wasPending = cancelGradeTransition();
  try {
    render();
  } catch (err) {
    console.error('[Purrfecto] Onverwachte fout bij renderen:', err);
    const message = err instanceof Error ? err.message : String(err);
    showErrorBoundary(
      state.app,
      'Er ging iets mis',
      'De app kon niet correct worden weergegeven.',
      message
    );
    return;
  }
  restoreCancelledGradeTransition(wasPending, nextCard);
}

/**
 * Vervang alleen het oefenpaneel bij een kaartwissel of reveal. Nav, offline-
 * banner en event-listeners blijven staan; dat scheelt een volledige DOM-rebuild
 * per kaart bij hoge doorzet.
 */
export function renderPracticeCardSafe(): void {
  if (state.view !== 'practice') {
    renderSafe();
    return;
  }
  const main = state.app.querySelector<HTMLElement>('#main-content');
  // De statische index.html heeft ook een #main-content, maar nog geen echte
  // nav. Alleen na een volledige render is een gerichte kaartwissel veilig.
  if (!main || !state.app.querySelector('[data-view]')) {
    renderSafe();
    return;
  }
  const wasPending = cancelGradeTransition();
  try {
    main.innerHTML = renderPractice();
    // De nav blijft staan; alleen de actieve markering moet mee met de view.
    state.app.querySelectorAll<HTMLElement>('[data-view]').forEach((button) => {
      const active = button.dataset.view === state.view;
      button.classList.toggle('active', active);
      if (active) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    });
    bindEvents();
  } catch (err) {
    console.error('[Purrfecto] Onverwachte fout bij kaartweergave:', err);
    const message = err instanceof Error ? err.message : String(err);
    showErrorBoundary(
      state.app,
      'Er ging iets mis',
      'De kaart kon niet correct worden weergegeven.',
      message
    );
    return;
  }
  restoreCancelledGradeTransition(wasPending, nextCard);
}

/** Accentknoppen met zichtbare sneltoets (Altgr-combinaties worden vermeden). */
function accentButtons(): string {
  const buttons = ACCENT_KEYS.map(
    ({ char, shortcut }) =>
      `<button type="button" class="accent-btn" data-accent="${char}" title="${char} — ${shortcut}" ` +
      `aria-label="Voeg ${char} in (${shortcut})" aria-keyshortcuts="${shortcut}">${char}</button>`
  ).join('');
  return `<div class="accent-buttons" role="group" aria-label="Spaanse accenten en symbolen">
      ${buttons}
      <span class="accent-hint">Sneltoetsen: Alt+letter · ü: Alt+Shift+U · ¿: Alt+? · ¡: Alt+!</span>
    </div>`;
}

function renderPractice(): string {
  // Sessie-samenvatting
  if (state.showSummaryView && state.session) {
    const s = state.session;
    // `correct` telt alles behalve Again (ook Hard én geslaagde later-kaarten).
    // De noemer is het totaal aantal beoordelingen, niet alleen het dagdoel.
    const pct = sessionAccuracyPercent(s.correct, s.again);
    const active = formatActiveTime(s.activeMs);
    const stars = pct >= 90 ? '🌟🌟🌟' : pct >= 70 ? '🌟🌟' : pct >= 50 ? '🌟' : '💪';
    return `<div class="card summary">
      ${mascots.celebrating}
      <h2>Sessie klaar! ${stars}</h2>
      <p class="muted">Je dagdoel van ${dailyGoalTarget()} kaarten is gehaald.</p>
      <div class="statgrid">
        <div class="stat"><b>${s.answered}</b><span>voor je doel</span></div>
        <div class="stat"><b>${pct}%</b><span>juist</span></div>
        <div class="stat"><b>${active}</b><span>actief geoefend</span></div>
        <div class="stat"><b>${s.again}</b><span>× opnieuw</span></div>
      </div>
      <div class="grades">
        <button id="btn-continue" class="reveal" aria-keyshortcuts="Enter">Verder oefenen (↵)</button>
      </div>
      <p class="muted">Druk op Enter om direct verder te gaan.</p>
    </div>`;
  }
  if (!state.current) {
    return `<div class="empty">
      ${mascots.sleeping}
      <p>Geen kaarten meer te doen! 🎉</p>
      <p class="muted">Kom later terug of voeg meer tijden toe in de instellingen.</p>
    </div>`;
  }
  const c = state.current;
  const mode = state.settings.practiceMode;
  const listening = isListeningPromptActive();
  const listeningPrompt = listening && !state.revealed;
  const typing = (mode === 'type' || mode === 'dictate') && !state.revealed;
  const cloze = state.settings.clozeMode && !state.revealed && !!c.sentence_es && !!c.cloze_answer;
  let answerHtml = '';

  if (cloze) {
    answerHtml = `
      <div class="sentence cloze-prompt">
        <div class="sentence-es">${escapeHtml(clozeSentence(c.sentence_es ?? '', c.cloze_answer ?? c.form))}</div>
        <div class="sentence-nl muted">${escapeHtml(c.sentence_nl ?? '')}</div>
      </div>
      <form id="cloze-form" class="typebox">
        <input id="cloze-input" type="text" autocomplete="off" autocapitalize="off"
               spellcheck="false" placeholder="Vul de ontbrekende vorm in…" value="${escapeHtml(state.typedAnswer)}" />
        <button type="submit">Controleer (↵)</button>
      </form>
      ${accentButtons()}
      <button id="reveal" class="reveal subtle">Weet ik niet — toon antwoord</button>`;
  } else if (typing) {
    answerHtml = `
      <form id="type-form" class="typebox">
        <input id="type-input" type="text" autocomplete="off" autocapitalize="off"
               spellcheck="false" placeholder="${mode === 'dictate' ? 'Typ wat je hoorde…' : 'Typ de vorm…'}"
               value="${escapeHtml(state.typedAnswer)}" />
        <button type="submit">Controleer (↵)</button>
      </form>
      ${accentButtons()}
      <button id="reveal" class="reveal subtle">Weet ik niet — toon antwoord</button>`;
  } else if (state.revealed) {
    const fb =
      state.typingFeedback === 'wrong'
        ? `<div class="feedback wrong">${mascots.sad} ✗ Jij typte: “${escapeHtml(state.typedAnswer)}”</div>`
        : state.typingFeedback === 'wrongMood'
          ? `<div class="feedback wrong">${mascots.sad} ✗ Verkeerde wijs! Jij typte: “${escapeHtml(state.typedAnswer)}”. Juist is: “${escapeHtml(c.form)}”.</div>`
          : state.typingFeedback === 'close'
            ? `<div class="feedback close">${mascots.sad} ≈ Bijna! Jij typte: “${escapeHtml(state.typedAnswer)}”</div>`
            : state.typingFeedback === 'correct'
              ? `<div class="feedback correct">${mascots.happy} ✓ Correct!</div>`
              : '';
    answerHtml = `${fb}
      <div class="answer ok">${escapeHtml(c.form)}</div>
      <div class="explanation">${escapeHtml(c.explanation)}</div>
      ${
        c.formalExplanation
          ? `<details class="formal-explanation">
               <summary>Formele grammaticale uitleg</summary>
               <p>${escapeHtml(c.formalExplanation)}</p>
             </details>`
          : ''
      }
      <div class="grades">
        <button data-grade="${Grade.Again}" class="g-again" aria-keyshortcuts="1">${icons.wrong} 1 Opnieuw</button>
        <button data-grade="${Grade.Hard}" class="g-hard" aria-keyshortcuts="2">2 Moeilijk</button>
        <button data-grade="${Grade.Good}" class="g-good" aria-keyshortcuts="3">${icons.correct} 3 Goed</button>
        <button data-grade="${Grade.Easy}" class="g-easy" aria-keyshortcuts="4">${icons.star} 4 Makkelijk</button>
      </div>`;
  } else {
    answerHtml = `<button id="reveal" class="reveal">Toon antwoord (Spatie)</button>`;
  }

  // Dagdoel-voortgangsbalk
  const answered = state.session?.answered ?? 0;
  const dailyGoal = dailyGoalTarget();
  const pct = dailyGoal > 0 ? Math.min(100, Math.round((answered / dailyGoal) * 100)) : 0;
  const goalDone = answered >= dailyGoal;
  // Alleen zichtbare bevestiging: een live region die al gevuld wordt
  // ingevoegd, wordt door screenreaders niet betrouwbaar aangekondigd. De
  // aankondiging gaat via showSummary() naar de permanente live region.
  const progressBar = `
    <div class="progress-container" aria-label="Dagdoel voortgang">
      <span class="progress-label">${answered} / ${dailyGoal} kaarten</span>
      <div class="progress-bar">
        <div class="progress-fill${goalDone ? ' done' : ''}" style="width: ${pct}%"></div>
      </div>
      ${goalDone ? '<span class="progress-goal-meta">Dagdoel gehaald! 🎉</span>' : ''}
    </div>`;

  return `${progressBar}<div class="card">
    <div class="tense">${c.tense.name_es} <span class="muted">· ${c.tense.name_nl}</span></div>
    ${
      listeningPrompt
        ? `<div class="prompt listening-prompt">
             <span class="muted"${state.settings.listenSubtitles ? ' aria-live="polite"' : ''}>${
               state.settings.listenSubtitles
                 ? escapeHtml(cardPromptText(c))
                 : 'Luister naar de Spaanse vorm'
             }</span>
             <button type="button" id="btn-repeat" class="reveal subtle" aria-label="Luister de opdracht opnieuw (L)">${icons.audio} Opnieuw (L)</button>
             <button id="btn-audio" class="audio-btn" title="Uitspraak (A)" aria-label="Uitspraak luisteren">${icons.audio}</button>
           </div>`
        : `<div class="prompt"><span class="person">${c.tense.mood === 'gerundio' ? 'gerundio' : personEs(c.person)}</span><span class="prompt-sep" aria-hidden="true">·</span> <b>${c.verb.infinitive}</b>
             <button id="btn-audio" class="audio-btn" title="Uitspraak (A)" aria-label="Uitspraak luisteren">${icons.audio}</button>
           </div>`
    }
    ${listeningPrompt ? '' : `<div class="translation muted">${c.verb.translation_nl}</div>`}
    ${
      // Voorbeeldzinnen pas tonen na het onthullen/controleren: de Spaanse zin
      // bevat de gevraagde vervoegde vorm en zou het antwoord anders verklappen.
      state.settings.showSentences && state.revealed && c.sentence_es && !cloze && !listeningPrompt
        ? `<div class="sentence">
             <div class="sentence-es">${escapeHtml(c.sentence_es)}</div>
             <div class="sentence-nl muted">${escapeHtml(c.sentence_nl ?? '')}</div>
           </div>`
        : ''
    }
    ${answerHtml}
  </div>
  <div class="queueinfo muted">${state.queue.length} kaarten in de wachtrij</div>
`;
}

/** Toon alleen een undo-knop als er een herstelpunt van import/reset bestaat. */
function undoButton(): string {
  const meta = getUndoMeta();
  if (!meta) return '';
  const when = new Date(meta.savedAt).toLocaleString('nl-NL');
  const action = meta.reason === 'import' ? 'import' : 'reset';
  return `<button id="btn-undo" class="undo" title="Zet de voortgang van vóór de laatste ${action} terug">Ongedaan maken — ${action} (${escapeHtml(when)})</button>`;
}

/** Keuzelijst met de Spaanse stemmen die de browser nú aanbiedt. */
function renderVoiceSetting(): string {
  const voices = getSpeechVoices();
  const choice = state.settings.speechVoice ?? { kind: 'auto' };
  const missing =
    choice.kind === 'named' && !voices.some((voice) => voiceKey(voice) === voiceKey(choice));
  const selected =
    choice.kind === 'named'
      ? `voice:${voices.findIndex((voice) => voiceKey(voice) === voiceKey(choice))}`
      : choice.kind;

  const options = [
    `<option value="auto"${selected === 'auto' ? ' selected' : ''}>Automatisch (eerste Spaanse stem)</option>`,
    ...(missing && choice.kind === 'named'
      ? [
          `<option value="voice:-1" selected>${escapeHtml(choice.name)} (${escapeHtml(choice.lang)}) — niet beschikbaar</option>`,
        ]
      : []),
    ...voices.map(
      (voice, index) =>
        `<option value="voice:${index}"${selected === `voice:${index}` ? ' selected' : ''}>${escapeHtml(voice.name)} (${escapeHtml(voice.lang)})</option>`
    ),
    `<option value="fallback"${selected === 'fallback' ? ' selected' : ''}>Ingebouwde fallback (espeak-ng)</option>`,
  ];

  return `
    <label for="set-voice">Spaanse stem:</label>
    <select id="set-voice" aria-label="Spaanse stem kiezen">${options.join('')}</select>
    <button type="button" id="btn-voice-sample" class="reveal subtle">${icons.audio} Beluister stemvoorbeeld</button>
    <p class="muted">De stemmen komen van je browser en verschillen per apparaat. "Automatisch" kiest es-ES als die beschikbaar is; verdwijnt je gekozen stem, dan gebruikt de app de ingebouwde fallback.</p>
    ${
      voices.length === 0
        ? '<p class="muted" role="status">Geen Spaanse stem gevonden in deze browser. De app gebruikt daarom de ingebouwde fallback (espeak-ng), die minder natuurlijk klinkt. Installeer een Spaanse stem in je browser of besturingssysteem om een natuurlijke stem te gebruiken. Tip: browsers verschillen — Chrome en Edge bieden ook online (natuurlijke) stemmen aan, privacy-browsers zoals Brave alleen de lokaal geïnstalleerde Windows-stemmen.</p>'
        : ''
    }`;
}

/** Deel van de install-UX; levert niets op als installeren niet mogelijk is. */
export function installUi(): string {
  const availability = getInstallAvailability();
  if (availability === 'unavailable') return '';

  const heading = '<h3>Installeren</h3>';
  if (availability === 'ready') {
    return `${heading}<button id="btn-install" class="reveal">${icons.install} Installeer ${APP_NAME} op dit apparaat</button>`;
  }
  if (availability === 'ios') {
    return `${heading}<p class="muted">Op iPhone en iPad: tik op <b>Deel</b> en kies <b>Toe aan huisenscherm</b>. Daarna opent ${APP_NAME} als een gewone app.</p>`;
  }
  return `${heading}<p class="muted">${APP_NAME} staat op je beginscherm.</p>`;
}

function renderPlacementResult(result: PlacementResult): string {
  const weak = result.weakTenseIds.length
    ? `<p><strong>Extra oefenen:</strong> ${result.weakTenseIds
        .map((id) => {
          const tense = TENSES.find((t) => t.id === id);
          return tense ? `${escapeHtml(tense.name_es)} (${tense.level})` : `tijd ${id}`;
        })
        .join(', ')}.</p>`
    : '<p>Geen specifieke zwakke tijd in deze korte test. Ga gerust door met je huidige selectie.</p>';

  const levelRows = result.levelScores
    .map(
      (score) => `<li>
        <span class="level-badge level-${score.level.toLowerCase()}">${score.level}</span>
        ${score.correct}/${score.total} goed — ${score.passed ? 'gehaald' : 'nog niet gehaald'}
      </li>`
    )
    .join('');

  return `<div class="placement-card" id="placement-result" role="status" aria-live="polite">
    <h4>Advies: ${result.level}</h4>
    <p>${escapeHtml(result.advice)}</p>
    <p class="muted">${result.correct} van ${result.total} goed (${result.accuracy}%). Deze test verandert je tijdenkeuze niet en wordt niet opgeslagen.</p>
    <ul class="placement-levels">${levelRows}</ul>
    ${weak}
    <div class="placement-actions">
      <button type="button" id="btn-placement-copy">Kopieer advies</button>
      <button type="button" id="btn-placement-restart">Opnieuw</button>
      <button type="button" id="btn-placement-cancel">Sluiten</button>
      <span id="placement-copy-status" class="muted placement-copy-status" role="status" aria-live="polite"></span>
    </div>
  </div>`;
}

function renderPlacementQuestion(session: PlacementSession): string {
  const question = PLACEMENT_QUESTIONS[session.index];
  const tense = TENSES.find((t) => t.id === question.tenseId);
  const selected = session.answers[session.index];
  const isCorrect = selected === question.correct;
  const feedback = session.showFeedback
    ? `<div class="placement-feedback ${isCorrect ? 'correct' : 'wrong'}" role="status" aria-live="polite">
        <strong>${isCorrect ? 'Goed.' : `Niet helemaal — juist is ${escapeHtml(question.correct)}.`}</strong>
        ${!isCorrect && question.note ? `<p>${inlineCode(question.note)}</p>` : ''}
      </div>`
    : '';

  const options = question.options
    .map((option, index) => {
      const classes = ['placement-option'];
      if (session.showFeedback) {
        classes.push('locked');
        if (option === question.correct) classes.push('correct');
        else if (option === selected) classes.push('wrong');
      }
      return `<button type="button" class="${classes.join(' ')}" data-placement-option="${index}"${
        session.showFeedback ? ' disabled' : ''
      }>${escapeHtml(option)}</button>`;
    })
    .join('');

  return `<div class="placement-card">
    <p class="muted" aria-live="polite">Vraag ${session.index + 1} van ${
      PLACEMENT_QUESTIONS.length
    } · ${question.level} · ${escapeHtml(tense?.name_es ?? '')} (${escapeHtml(tense?.name_nl ?? '')})</p>
    <h4 id="placement-question-title">Kies de vorm voor <strong>${personEs(
      question.person
    )}</strong> van <strong>${escapeHtml(question.infinitive)}</strong>.</h4>
    <div class="placement-options" role="group" aria-labelledby="placement-question-title">${options}</div>
    ${feedback}
    <div class="placement-actions">
      ${
        session.showFeedback
          ? `<button type="button" id="btn-placement-next">${
              session.index === PLACEMENT_QUESTIONS.length - 1 ? 'Toon advies' : 'Volgende vraag'
            }</button>`
          : ''
      }
      <button type="button" id="btn-placement-cancel">Annuleren</button>
    </div>
  </div>`;
}

function renderPlacementSection(): string {
  const intro = `<section id="placement-test" aria-labelledby="placement-title">
    <h3 id="placement-title">Plaatsingstest (alleen advies)</h3>
    <p class="muted">Negen korte vragen over de A1–B1-kerntijden. Je krijgt een niveau-advies en ziet welke tijden extra aandacht verdienen. Je tijdenkeuze wordt niet aangepast en het resultaat wordt niet opgeslagen.</p>`;
  const session = state.placement;
  if (!session) {
    return `${intro}<button type="button" id="btn-placement-start">Start plaatsingstest (9 vragen)</button>
  </section>`;
  }
  return `${intro}${
    session.result ? renderPlacementResult(session.result) : renderPlacementQuestion(session)
  }</section>`;
}

function renderSettings(): string {
  // De bronlijst blijft de stabiele catalogusvolgorde; Instellingen tonen een
  // gesorteerde kopie in de aanbevolen leervolgorde (stage → mastery → sort_order → id).
  const tenseGroups = [
    {
      label: 'Indicativo',
      tenses: TENSES.filter((t) => t.mood === 'indicativo').sort(byLearningOrder),
    },
    {
      label: 'Subjuntivo',
      tenses: TENSES.filter((t) => t.mood === 'subjuntivo').sort(byLearningOrder),
    },
    {
      label: 'Imperativo',
      tenses: TENSES.filter((t) => t.mood === 'imperativo').sort(byLearningOrder),
    },
    {
      label: 'Gerundio',
      tenses: TENSES.filter((t) => t.mood === 'gerundio').sort(byLearningOrder),
    },
  ];

  const tenseHtml = tenseGroups
    .map(
      (group) => `
      <fieldset class="tense-group">
        <legend>${group.label}</legend>
        <div class="tense-options">
          ${group.tenses
            .map((t) => {
              const locked = t.is_pro_only && !state.settings.proOnly;
              const levelAria = tenseLevelAria(t);
              return `
            <label for="set-tense-${t.id}" class="tense-option${locked ? ' locked' : ''}">
              <input type="checkbox" id="set-tense-${t.id}" data-tense="${t.id}"
                ${state.settings.enabledTenseIds.includes(t.id) ? 'checked' : ''}
                ${locked ? 'disabled' : ''}
                aria-label="${t.name_es} (${t.name_nl}), ${levelAria}${
                  t.is_pro_only ? ', geavanceerd' : ''
                }"/>
              <span class="tense-option-label">
                <span class="tense-name">${t.name_es}</span>
                <span class="muted">(${t.name_nl})</span>
              </span>
              <span class="level-badge level-${t.level.toLowerCase()}${
                t.register === 'algemeen' ? '' : ` register-${t.register}`
              }" title="${levelAria}">${tenseLabel(t)}</span>
              ${
                t.is_pro_only
                  ? '<span class="pro-badge" title="Geavanceerde tijd — zet PRO aan om te gebruiken">PRO</span>'
                  : ''
              }
            </label>`;
            })
            .join('')}
        </div>
      </fieldset>`
    )
    .join('');

  return `<div class="panel settings-panel" aria-busy="${state.settingsRebuilding}">
    <h2>Instellingen</h2>
    ${
      state.settingsRebuilding
        ? '<p id="settings-status" class="muted settings-status" role="status" aria-live="polite">Kaarten worden bijgewerkt…</p>'
        : ''
    }
    ${renderPlacementSection()}

    <h3>Tijden</h3>
    <p class="muted">Kies de tijden waarmee je oefent. De lijst staat in aanbevolen volgorde; de badge toont het ERK-niveau en de toelichting erbij ook de introductie en beheersing. "literair" markeert vormen die vooral in teksten voorkomen. De standaardset is de kleine A1–B1-kern.</p>
    <div class="tense-actions" role="group" aria-label="Tijden snel instellen">
      <button type="button" data-tense-preset="recommended">Standaard A1–B1</button>
      <button type="button" data-tense-preset="all">Alles aan</button>
      <button type="button" data-tense-preset="none">Alles uit</button>
    </div>
    ${tenseHtml}

    <h3>Geavanceerd</h3>
    <label>
      <input type="checkbox" id="set-pro" ${state.settings.proOnly ? 'checked' : ''}
        aria-label="PRO: geavanceerde tijden en werkwoorden meenemen"/>
      PRO: geavanceerde tijden en werkwoorden meenemen
    </label>

    <h3>Oefenen</h3>
    <label>
      <input type="checkbox" id="set-reflexive" ${state.settings.includeReflexive ? 'checked' : ''}
        aria-label="Reflexieve werkwoorden meenemen"/>
      Reflexieve werkwoorden meenemen
    </label>
    <label for="set-practice-mode">Oefenmodus:</label>
    <select id="set-practice-mode" aria-label="Oefenmodus kiezen">
      <option value="reveal" ${state.settings.practiceMode === 'reveal' ? 'selected' : ''}>Toon antwoord (zonder typen)</option>
      <option value="type" ${state.settings.practiceMode === 'type' ? 'selected' : ''}>Typ het antwoord</option>
      <option value="listen" ${state.settings.practiceMode === 'listen' ? 'selected' : ''}>Luisteren — daarna antwoord tonen</option>
      <option value="dictate" ${state.settings.practiceMode === 'dictate' ? 'selected' : ''}>Luisteren en typen (dictee)</option>
    </select>
    <p class="muted">Bij luisteren spreekt de app de opdracht uit en verschijnt de tekst pas na het onthullen, tenzij ondertiteling aan staat. Met de herhaalknop of toets L hoor je de opdracht opnieuw.</p>
    <label>
      <input type="checkbox" id="set-sentences" ${state.settings.showSentences ? 'checked' : ''}
        aria-label="Toon voorbeeldzinnen"/>
      Toon voorbeeldzinnen
    </label>
    <label>
      <input type="checkbox" id="set-cloze" ${state.settings.clozeMode ? 'checked' : ''}
        aria-label="Cloze-modus (invuloefening)"/>
      Cloze-modus (invuloefening met voorbeeldzinnen)
    </label>
    <label for="set-filter">Wachtrijfilter:</label>
    <select id="set-filter" aria-label="Wachtrijfilter selecteren">
      <option value="due" ${state.queueFilter === 'due' ? 'selected' : ''}>Alleen kaarten die aan de beurt zijn (standaard)</option>
      <option value="all" ${state.queueFilter === 'all' ? 'selected' : ''}>Alle kaarten (alles herhalen)</option>
      <option value="hard" ${state.queueFilter === 'hard' ? 'selected' : ''}>Moeilijke kaarten (veel fouten)</option>
      <option value="hardest" ${state.queueFilter === 'hardest' ? 'selected' : ''}>Moeilijkste kaarten (laagste accuracy)</option>
    </select>
    <label for="set-goal">Dagelijks doel:</label>
    <input type="number" id="set-goal" min="5" value="${state.settings.dailyGoal}"
      aria-label="Dagelijks doel, ${state.settings.dailyGoal}"/>
    <label for="set-speed">Overgang naar volgende kaart:</label>
    <select id="set-speed" aria-label="Overgangssnelheid selecteren">
      <option value="0" ${state.settings.transitionMs === 0 ? 'selected' : ''}>Direct (snelste)</option>
      <option value="80" ${state.settings.transitionMs === 80 ? 'selected' : ''}>Snel (80 ms)</option>
      <option value="220" ${state.settings.transitionMs === 220 ? 'selected' : ''}>Normaal (220 ms)</option>
      <option value="500" ${state.settings.transitionMs === 500 ? 'selected' : ''}>Rustig (500 ms)</option>
    </select>

    <h3>Audio</h3>
    <label>
      <input type="checkbox" id="set-audio" ${state.settings.audioEnabled ? 'checked' : ''}
        aria-label="Uitspraak inschakelen (toets A)"/>
      Uitspraak inschakelen (toets A)
    </label>
    <label>
      <input type="checkbox" id="set-autospeak" ${state.settings.autoSpeakOnReveal ? 'checked' : ''}
        aria-label="Correcte vorm automatisch uitspreken bij onthullen"/>
      Correcte vorm automatisch uitspreken bij onthullen
    </label>
    <label>
      <input type="checkbox" id="set-listen-subtitles" ${state.settings.listenSubtitles ? 'checked' : ''}
        aria-label="Ondertiteling tonen bij luistermodus"/>
      Ondertiteling bij luistermodus (toont de opdracht, niet het antwoord)
    </label>
    ${renderVoiceSetting()}

    ${installUi()}

    <h3>Opslag</h3>
    <label>
      <input type="checkbox" id="set-autobackup" ${state.settings.autoBackupEnabled ? 'checked' : ''}
        aria-label="Bewaar ook een kleine lokale cache (localStorage)"/>
      Lokale cache (localStorage)
    </label>
    <p class="muted">Je voortgang staat altijd veilig in IndexedDB. Met alle tijden aan is de cache te groot en wordt hij automatisch overgeslagen.</p>

    <h3>Weergave</h3>
    <label for="set-theme">Thema:</label>
    <select id="set-theme" aria-label="Thema selecteren">
      <option value="system" ${state.settings.theme === 'system' ? 'selected' : ''}>Systeem</option>
      <option value="light" ${state.settings.theme === 'light' ? 'selected' : ''}>Licht</option>
      <option value="dark" ${state.settings.theme === 'dark' ? 'selected' : ''}>Donker</option>
    </select>

    <div class="spacer"></div>
    <div class="settings-actions" role="group" aria-label="Voortgang beheren">
      <button id="btn-export">${icons.export} Exporteer voortgang (JSON)</button>
      <button id="btn-import">${icons.import} Importeer voortgang (JSON)</button>
      <input type="file" id="btn-import-input" accept="application/json,.json" hidden />
      <button id="btn-reset" class="danger">${icons.reset} Reset voortgang</button>
      ${undoButton()}
    </div>
  </div>`;
}

/** Milestone-badges (niet-opdringerig — alleen tonen als behaald). */
function renderMilestones(current: number, longest: number): string {
  const milestones = [
    { days: 3, label: '3 dagen op rij', emoji: '🌱' },
    { days: 7, label: 'Een week!', emoji: '🌿' },
    { days: 14, label: 'Twee weken!', emoji: '🌳' },
    { days: 30, label: 'Een maand!', emoji: '🏆' },
    { days: 100, label: '100 dagen!', emoji: '👑' },
  ];
  const badges = milestones
    .filter((m) => longest >= m.days)
    .map(
      (m) =>
        `<span class="milestone-badge ${current >= m.days ? 'active' : ''}" title="${m.label}">${m.emoji} ${m.label}</span>`
    )
    .join('');
  if (!badges) return '<p class="muted">Begin met oefenen om badges te verdienen!</p>';
  return `<div class="milestones">${badges}</div>`;
}

function renderStats(): string {
  // Gebufferde beoordelingen zijn nu zichtbaar in de trends én opgeslagen.
  flushInsights();
  const all = [...state.cards.values()];
  const reviewed = all.filter((c) => c.lastReviewed !== null);
  const due = all.filter((c) => isDue(c));
  // Kaarttotalen tellen Hard als juist (SM-2 slagingsgrade); zelfde definitie
  // als sessie, dagactiviteit en export. Geen Math.max(...array): bij 100k+
  // kaarten loopt een spread over de argumenten vast.
  const correct = reviewed.reduce((s, c) => s + c.totalCorrect, 0);
  const incorrect = reviewed.reduce((s, c) => s + c.totalIncorrect, 0);
  // De "beste streak" is de opgeslagen oefenstreak in dagen, niet de grootste
  // per-kaart-streak; dat voorkomt ook een tweede, afwijkende definitie.
  const bestStreak = state.settings.longestStreak ?? 0;

  // Top 10 moeilijkste kaarten (op basis van totalIncorrect, dan laagste accuracy)
  const hardest = all
    .filter((c) => c.totalIncorrect > 0)
    .sort((a, b) => {
      const accA =
        a.totalCorrect + a.totalIncorrect > 0
          ? a.totalCorrect / (a.totalCorrect + a.totalIncorrect)
          : 1;
      const accB =
        b.totalCorrect + b.totalIncorrect > 0
          ? b.totalCorrect / (b.totalCorrect + b.totalIncorrect)
          : 1;
      if (accA !== accB) return accA - accB;
      return b.totalIncorrect - a.totalIncorrect;
    })
    .slice(0, 10);

  // Per-werkwoord aggregatie (id bewaren voor de "oefen dit werkwoord"-actie)
  const byVerb: Map<number, { verbId: number; verb: string; correct: number; incorrect: number }> =
    new Map();
  for (const c of reviewed) {
    const id = c.verb.id;
    const entry = byVerb.get(id) ?? {
      verbId: id,
      verb: c.verb.infinitive,
      correct: 0,
      incorrect: 0,
    };
    entry.correct += c.totalCorrect;
    entry.incorrect += c.totalIncorrect;
    byVerb.set(id, entry);
  }
  const verbStats = [...byVerb.values()]
    .filter((v) => v.incorrect > 0)
    .sort((a, b) => {
      const accA = a.correct + a.incorrect > 0 ? a.correct / (a.correct + a.incorrect) : 1;
      const accB = b.correct + b.incorrect > 0 ? b.correct / (b.correct + b.incorrect) : 1;
      return accA - accB;
    })
    .slice(0, 10);

  const hardestRows =
    hardest.length > 0
      ? hardest
          .map(
            (c) =>
              `<tr><td>${escapeHtml(c.verb.infinitive)}</td><td>${escapeHtml(c.tense.name_es)}</td><td>${personEs(c.person)}</td><td>${c.totalCorrect}/${c.totalCorrect + c.totalIncorrect}</td><td>${c.totalIncorrect}</td><td><button type="button" class="practice-action" data-practice-card="${escapeHtml(c.key)}" aria-label="Oefen ${escapeHtml(c.verb.infinitive)}">Oefen</button></td></tr>`
          )
          .join('')
      : '<tr><td colspan="6" class="muted">Nog geen fouten — goed bezig!</td></tr>';

  const verbRows =
    verbStats.length > 0
      ? verbStats
          .map((v) => {
            const acc =
              v.correct + v.incorrect > 0
                ? Math.round((v.correct / (v.correct + v.incorrect)) * 100)
                : 100;
            return `<tr><td>${escapeHtml(v.verb)}</td><td>${v.correct}</td><td>${v.incorrect}</td><td>${acc}%</td><td><button type="button" class="practice-action" data-practice-verb="${v.verbId}" aria-label="Oefen werkwoord ${escapeHtml(v.verb)}">Oefen</button></td></tr>`;
          })
          .join('')
      : '<tr><td colspan="5" class="muted">Nog geen fouten — goed bezig!</td></tr>';

  // Foutanalyse per werkwoordgroep / fouttype
  const errorCategories: Map<
    string,
    { category: string; cards: number; correct: number; incorrect: number }
  > = new Map();
  for (const c of reviewed) {
    const category = errorCategory(c.verb.irregularity_type, c.tense.id);

    const entry = errorCategories.get(category) ?? { category, cards: 0, correct: 0, incorrect: 0 };
    entry.cards += 1;
    entry.correct += c.totalCorrect;
    entry.incorrect += c.totalIncorrect;
    errorCategories.set(category, entry);
  }
  const categoryRows = [...errorCategories.values()]
    .filter((e) => e.incorrect > 0)
    .sort((a, b) => {
      const accA = a.correct + a.incorrect > 0 ? a.correct / (a.correct + a.incorrect) : 1;
      const accB = b.correct + b.incorrect > 0 ? b.correct / (b.correct + b.incorrect) : 1;
      return accA - accB;
    })
    .map((e) => {
      const acc =
        e.correct + e.incorrect > 0
          ? Math.round((e.correct / (e.correct + e.incorrect)) * 100)
          : 100;
      return `<tr><td>${escapeHtml(e.category)}</td><td>${e.cards}</td><td>${e.correct}</td><td>${e.incorrect}</td><td>${acc}%</td><td><button type="button" class="practice-action" data-practice-category="${escapeHtml(e.category)}" aria-label="Oefen categorie ${escapeHtml(e.category)}">Oefen</button></td></tr>`;
    })
    .join('');

  const categoryTable =
    categoryRows.length > 0
      ? `<table class="stats-table">
           <thead><tr><th>Categorie</th><th>Kaarten</th><th>Juist</th><th>Fouten</th><th>Accuracy</th><th>Actie</th></tr></thead>
           <tbody>${categoryRows}</tbody>
         </table>`
      : '<p class="muted">Nog geen fouten — goed bezig!</p>';

  const insights = getInsights();
  const viewLabels: Record<View, string> = {
    practice: 'Oefenen',
    settings: 'Instellingen',
    stats: 'Statistieken',
    tables: 'Tabellen',
    about: 'Over',
  };
  const viewRows = (Object.keys(viewLabels) as View[])
    .map((view) => `<tr><td>${viewLabels[view]}</td><td>${insights.viewCounts[view]}</td></tr>`)
    .join('');
  const timeToFirstCard =
    insights.timeToFirstCardMs === null
      ? '—'
      : `${(insights.timeToFirstCardMs / 1000).toFixed(1)} s`;
  const lastSession = insights.lastSessionEndedIn
    ? `${viewLabels[insights.lastSessionEndedIn]} na ${insights.lastSessionAnswered} antwoorden`
    : 'Nog geen sessie beëindigd';

  // Trends: dagelijkse activiteit, inclusief lege dagen, met de zwakke dagen
  // zichtbaar als balken. Alleen lokaal verzameld; niets wordt verstuurd.
  const activity = getDailyActivity(14);
  const activeToday = formatActiveTime(activity[activity.length - 1]?.activeMs ?? 0);
  const maxAnswered = Math.max(1, ...activity.map((d) => d.answered));
  const last7 = activity.slice(-7);
  const weekAnswered = last7.reduce((sum, d) => sum + d.answered, 0);
  const weekCorrect = last7.reduce((sum, d) => sum + d.correct, 0);
  const weekAccuracy = weekAnswered > 0 ? Math.round((weekCorrect / weekAnswered) * 100) : 0;
  const activityRows = activity
    .map((d) => {
      const width = Math.round((d.answered / maxAnswered) * 100);
      const label = d.date.slice(5).replace('-', '/');
      return `<div class="activity-day" title="${d.date}: ${d.answered} beoordelingen, ${d.correct} juist, ${d.again} opnieuw, ${d.sessions} sessies">
        <span class="activity-label">${label}</span>
        <div class="activity-track"><div class="activity-bar" style="width:${width}%"></div></div>
        <span class="activity-count">${d.answered}</span>
      </div>`;
    })
    .join('');

  return `<div class="panel">
    <h2>Statistieken</h2>
    <div class="statgrid">
      <div class="stat"><b>${all.length}</b><span>totaal kaarten</span></div>
      <div class="stat"><b>${due.length}</b><span>nog te doen</span></div>
      <div class="stat"><b>${correct}</b><span>juist</span></div>
      <div class="stat"><b>${incorrect}</b><span>fout</span></div>
      <div class="stat"><b>${bestStreak}</b><span>beste streak</span></div>
    </div>

    <div class="streak-section">
      <h3>🔥 Oefenstreak</h3>
      <div class="streak-info">
        <div class="streak-current">
          <b>${state.settings.currentStreak ?? 0}</b>
          <span>dagen op rij</span>
        </div>
        <div class="streak-best">
          <b>${state.settings.longestStreak ?? 0}</b>
          <span>beste streak ooit</span>
        </div>
      </div>
      ${renderMilestones(state.settings.currentStreak, state.settings.longestStreak)}
    </div>

    <div class="trend-section">
      <h3>Activiteit (laatste 14 dagen)</h3>
      <p class="muted">Beoordelingen per dag. Dit patroon staat alléén op dit apparaat.</p>
      <div class="statgrid">
        <div class="stat"><b>${weekAnswered}</b><span>beoordelingen afgelopen 7 dagen</span></div>
        <div class="stat"><b>${weekAccuracy}%</b><span>accuracy afgelopen 7 dagen</span></div>
      </div>
      <div class="activity-chart" role="img" aria-label="Dagelijkse activiteit over de laatste 14 dagen">${activityRows}</div>
    </div>

    <h3>Moeilijkste kaarten</h3>
    <p class="muted">Met <b>Oefen</b> start je direct een sessie met alléén deze zwakke kaarten.</p>
    <table class="stats-table">
      <thead><tr><th>Werkwoord</th><th>Tijd</th><th>Persoon</th><th>Juist/Totaal</th><th>Fouten</th><th>Actie</th></tr></thead>
      <tbody>${hardestRows}</tbody>
    </table>

    <h3>Moeilijkste werkwoorden</h3>
    <table class="stats-table">
      <thead><tr><th>Werkwoord</th><th>Juist</th><th>Fouten</th><th>Accuracy</th><th>Actie</th></tr></thead>
      <tbody>${verbRows}</tbody>
    </table>

    <h3>Foutanalyse per categorie</h3>
    <p class="muted">Overzicht van fouten per werkwoordgroep en fouttype.</p>
    ${categoryTable}

    <h3>Lokale inzichten</h3>
    <p class="muted">Alleen op dit apparaat; niets wordt verstuurd. Ze gaan alléén mee als je deze statistieken exporteert.</p>
    <div class="statgrid">
      <div class="stat"><b>${timeToFirstCard}</b><span>tijd tot eerste kaart</span></div>
      <div class="stat"><b>${activeToday}</b><span>oefentijd vandaag</span></div>
      <div class="stat"><b>${insights.sessionsStarted}</b><span>sessies gestart</span></div>
      <div class="stat"><b>${insights.sessionsEnded}</b><span>sessies beëindigd</span></div>
      <div class="stat stat-text"><b>${escapeHtml(lastSession)}</b><span>laatste sessie</span></div>
    </div>
    <table class="stats-table">
      <thead><tr><th>Weergave</th><th>Bezoeken</th></tr></thead>
      <tbody>${viewRows}</tbody>
    </table>
    <div class="spacer"></div>
    <button id="btn-export-stats">${icons.export} Exporteer statistieken (JSON)</button>
  </div>`;
}

/** Zoekbalk en resultatenlijst, zowel in het overzicht als in de detailweergave. */
function renderVerbSearch(): string {
  const { exact, partial } = searchVerbsDetailed(
    state.tableQuery,
    state.verbs,
    LOOKUP_RESULT_LIMIT
  );
  const results = [...exact, ...partial];
  const activeIndex = Math.min(state.lookupIndex, Math.max(0, results.length - 1));
  const activeId = results.length > 0 ? `verb-search-option-${activeIndex}` : null;

  // Combobox-patroon (ARIA 1.2): de focus blijft op het zoekveld, de resultaten
  // zijn opties in de gekoppelde listbox en aria-activedescendant markeert de
  // actieve optie. Focusbare <button role="option">-elementen waren een
  // ongeldig patroon en voegden tien tabstops toe aan de zoekresultaten.
  const option = (verb: (typeof results)[number], i: number): string => {
    const active = i === activeIndex;
    return `<div class="lookup-result ${active ? 'active' : ''}"
        id="verb-search-option-${i}" role="option" aria-selected="${active}"
        data-verb-id="${verb.id}">
        <b>${escapeHtml(verb.infinitive)}</b>
        <span class="muted">${escapeHtml(verb.translation_nl)}</span>
        ${verb.is_pro ? '<span class="pro-badge">PRO</span>' : ''}
      </div>`;
  };
  // Een listbox mag alléén opties en ARIA-groepen bevatten. De zichtbare
  // groepskop is aria-hidden; het label van de groep wordt door aria-label
  // aangeboden, zodat de kop niet dubbel wordt voorgelezen.
  const group = (label: string, items: (typeof results)[number][], offset: number): string =>
    `<div class="lookup-group-section" role="group" aria-label="${escapeHtml(label)}">
        <div class="lookup-group" aria-hidden="true">${escapeHtml(label)}</div>
        ${items.map((v, i) => option(v, offset + i)).join('')}
      </div>`;
  let optionsHtml = '';
  if (exact.length > 0 && partial.length > 0) {
    optionsHtml = group('Exact', exact, 0) + group('Zoals …', partial, exact.length);
  } else {
    optionsHtml = results.map((v, i) => option(v, i)).join('');
  }

  // De hint staat buiten de listbox: die mag alléén opties en groepen bevatten.
  const hint =
    state.tableQuery.trim() === ''
      ? '<p class="muted lookup-hint">Typ een infinitief of Nederlandse vertaling, bijvoorbeeld <b>hablar</b> of <b>spreken</b>.</p>'
      : results.length === 0
        ? '<p class="muted lookup-hint">Geen werkwoorden gevonden.</p>'
        : '';

  return `<div class="lookup-panel">
    <label for="verb-search">Werkwoord opzoeken</label>
    <input id="verb-search" type="search" value="${escapeHtml(state.tableQuery)}"
      placeholder="Bijv. hablar of spreken" aria-label="Zoek een werkwoord"
      role="combobox" aria-autocomplete="list" aria-expanded="${results.length > 0}"
      aria-controls="verb-search-results"${activeId ? ` aria-activedescendant="${activeId}"` : ''}
      aria-keyshortcuts="Enter ArrowDown ArrowUp Escape" autocomplete="off"/>
    ${hint}
    <div id="verb-search-results" class="lookup-results" role="listbox" aria-label="Zoekresultaten">${optionsHtml}</div>
  </div>`;
}

/** Alle tijden en personen voor één werkwoord, gegenereerd met de oefen-engine. */
function renderVerbDetail(verb: Verb): string {
  const sections = buildVerbLookup(verb)
    .map((section) => {
      const rows = section.rows
        .map((row) => {
          const pro = row.tense.is_pro_only ? '<span class="pro-badge">PRO</span>' : '';
          const header = `<div class="lookup-tense"><b>${escapeHtml(row.tense.name_es)}</b>
            <span class="muted">${escapeHtml(row.tense.name_nl)}</span>${pro}</div>`;
          if (row.tense.mood === 'gerundio') {
            return `<div class="table-card open">${header}
              <div class="table-content"><p class="lookup-gerundio">${escapeHtml(row.forms[0] ?? '—')}</p></div>
            </div>`;
          }
          return `<div class="table-card open">${header}
            <div class="table-content">
              <table class="conjugation-table">
                <thead><tr>${PERSON_LABELS.map((label) => `<th>${label}</th>`).join('')}</tr></thead>
                <tbody><tr>${row.forms.map((form) => `<td>${escapeHtml(form)}</td>`).join('')}</tr></tbody>
              </table>
            </div>
          </div>`;
        })
        .join('');
      return `<section class="lookup-section"><h3>${escapeHtml(section.label)}</h3>${rows}</section>`;
    })
    .join('');

  return `<div class="lookup-detail">
    <div class="lookup-head">
      <div>
        <h2>${escapeHtml(verb.infinitive)}</h2>
        <p class="muted">${escapeHtml(verb.translation_nl)} · groep ${verb.group}${verb.is_pro ? ' · PRO' : ''}</p>
      </div>
      <button id="btn-lookup-clear" class="reveal subtle" aria-label="Terug naar de vervoegingstabellen">Terug naar tabellen</button>
    </div>
    ${sections}
  </div>`;
}

function renderTables(): string {
  const searchHtml = renderVerbSearch();
  const selectedVerb = state.verbs.find((v) => v.id === state.selectedLookupVerbId) ?? null;
  if (selectedVerb) {
    return `<div class="panel">${searchHtml}${renderVerbDetail(selectedVerb)}</div>`;
  }

  // Groepeer tijden per categorie
  const categories: Record<string, string[]> = {
    indicativo: [
      'Presente (indicativo)',
      'Pretérito perfecto (indicativo)',
      'Pretérito pluscuamperfecto (indicativo)',
      'Presente progresivo (indicativo)',
      'Pretérito imperfecto progresivo (indicativo)',
      'Futuro perfecto (indicativo)',
      'Condicional perfecto (indicativo)',
      'Pretérito anterior (indicativo)',
      'Pretérito indefinido (indicativo)',
      'Pretérito imperfecto (indicativo)',
      'Futuro simple (indicativo)',
      'Futuro próximo (indicativo)',
      'Condicional simple (indicativo)',
    ],
    subjuntivo: [
      'Presente (subjuntivo)',
      'Presente perfecto (subjuntivo)',
      'Pretérito imperfecto (-ra) (subjuntivo)',
      'Pretérito imperfecto (-se) (subjuntivo)',
      'Pretérito pluscuamperfecto (-ra) (subjuntivo)',
      'Pretérito pluscuamperfecto (-se) (subjuntivo)',
      'Subjuntivo futuro (subjuntivo)',
      'Presente progresivo (subjuntivo)',
      'Pretérito imperfecto progresivo (-ra) (subjuntivo)',
    ],
    imperativo: ['Imperativo afirmativo', 'Imperativo negativo'],
    participia: [],
  };

  const tabLabels: Record<string, string> = {
    indicativo: 'Indicativo',
    subjuntivo: 'Subjuntivo',
    imperativo: 'Imperativo',
    participia: 'Voltooid deelwoorden',
  };

  const activeTab = state.tablesTab;

  const tabsHtml = Object.keys(tabLabels)
    .map(
      (key) =>
        `<button data-table-tab="${key}" class="table-tab ${state.tablesTab === key ? 'active' : ''}">${tabLabels[key]}</button>`
    )
    .join('');

  // Participia-tab: toon de onregelmatige participia tabel
  if (activeTab === 'participia') {
    return `<div class="panel">
      <h2>Onregelmatige voltooid deelwoorden</h2>
      <p class="muted">Werkwoorden met een onregelmatig voltooid deelwoord (participio). Deze worden gebruikt in samengestelde tijden (he hablado, había comido, enz.).</p>
      ${searchHtml}
      <div class="table-tabs">${tabsHtml}</div>
      <table class="stats-table participle-table">
        <thead><tr><th>Werkwoord</th><th>Voltooid deelwoord</th><th>Voorbeeld</th></tr></thead>
        <tbody>${IRREGULAR_PARTICIPLE_TABLE.map((p) => `<tr><td>${escapeHtml(p.infinitive)}</td><td><b>${escapeHtml(p.participle)}</b></td><td class="muted">he ${escapeHtml(p.participle)}</td></tr>`).join('')}</tbody>
      </table>
    </div>`;
  }

  // Filter tabellen op actieve tab
  const filteredTables = EXAMPLE_CONJUGATION_TABLES.filter(
    (table: {
      tense: string;
      groups: { label: string; infinitive: string; forms: string[] }[];
    }) => {
      return categories[activeTab]?.includes(table.tense) ?? false;
    }
  );

  const tablesHtml = filteredTables
    .map(
      (table: {
        tense: string;
        groups: { label: string; infinitive: string; forms: string[] }[];
      }) => {
        const isOpen = state.openTables.has(table.tense);
        const rows = PERSON_LABELS.map((person, i) => {
          const cells = table.groups
            .map(
              (g: { label: string; infinitive: string; forms: string[] }) =>
                `<td>${escapeHtml(g.forms[i] ?? '—')}</td>`
            )
            .join('');
          return `<tr><th>${person}</th>${cells}</tr>`;
        }).join('');

        const header =
          `<th></th>` +
          table.groups
            .map(
              (g: { label: string; infinitive: string; forms: string[] }) =>
                `<th>${escapeHtml(g.label)}</th>`
            )
            .join('');

        return `<div class="table-card ${isOpen ? 'open' : ''}">
        <button class="table-toggle" data-table-toggle="${escapeHtml(table.tense)}" aria-expanded="${isOpen}">
          <span class="table-toggle-icon">${isOpen ? '▼' : '▶'}</span>
          ${escapeHtml(table.tense)}
        </button>
        <div class="table-content" style="display: ${isOpen ? 'block' : 'none'};">
          <table class="conjugation-table">
            <thead><tr>${header}</tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </div>`;
      }
    )
    .join('');

  return `<div class="panel">
    <h2>Vervoegingstabellen</h2>
    <p class="muted">Overzicht van regelmatige vervoegingen per tijd en groep.</p>
    ${searchHtml}
    <div class="table-tabs">${tabsHtml}</div>
    ${tablesHtml}
    <div class="table-actions">
      <button id="btn-expand-all" class="reveal subtle">Alles uitklappen</button>
      <button id="btn-collapse-all" class="reveal subtle">Alles inklappen</button>
    </div>
  </div>`;
}

function renderAbout(): string {
  const year = new Date().getFullYear();
  return `<div class="panel about-panel">
    <h2>Over ${APP_NAME}</h2>
    <div class="about-logo">
      <img class="logo" src="${assetUrl('Purrfecto.ico')}" alt="${APP_NAME} logo" width="64" height="64" />
    </div>
    <h3>Welke variant van Spaans?</h3>
    <p>${APP_NAME} oefent <b>peninsulair Spaans</b> — het Spaans zoals in Spanje gesproken wordt: met <b>vosotros</b> en zonder <b>vos</b> of <b>ustedes</b>. Vormen die je hier niet tegenkomt zijn dus geen ontbrekende vormen, maar bewust niet opgenomen.</p>
    <h3>Versie</h3>
    <p>${APP_VERSION}</p>
    ${installUi()}
    <h3>Auteur</h3>
    <p>mr. M.L.M.A. (Marco) Steegh RB</p>
    <h3>Licentie</h3>
    <p>MIT — Vrij te gebruiken voor persoonlijk leren of als basis voor je eigen projecten.</p>
    <h3>Copyright</h3>
    <p>© ${year} mr. M.L.M.A. (Marco) Steegh RB. Alle rechten voorbehouden.</p>
    <h3>Credits</h3>
    <p>Geïnspireerd door <a href="https://conjugato.com" target="_blank" rel="noopener noreferrer">ConjuGato</a> van Iván & Irina (QotoQot).</p>
    <p>Werkwoorddata: Wiktionary/RAE (CC-BY-SA).</p>
    <p>Onregelmatige werkwoorden en voorbeeldzinnen: handmatig samengesteld.</p>
    <h3>Technologie</h3>
    <p>TypeScript + Vite · Web Speech API · espeak-ng (WebAssembly) · Vitest · GitHub Actions</p>
  </div>`;
}
