import { state, type View } from './state';
import { TENSES } from './data';
import { Person, Grade, APP_NAME } from './types';
import { isDue } from './engine/spacedRepetition';
import { bindEvents } from './events';

export function personEs(p: Person): string {
  return {
    [Person.Yo]: 'yo',
    [Person.Tu]: 'tú',
    [Person.El]: 'él/ella',
    [Person.Nosotros]: 'nosotros',
    [Person.Vosotros]: 'vosotros',
    [Person.Ellos]: 'ellos/ellas',
  }[p];
}

/** Voor cloze-zinnen: vervang het werkwoord in de Spaanse zin door "____". */
export function clozeSentence(sentence: string, answer: string): string {
  if (!answer) return sentence;
  // Probeer exacte match (gevoelig voor hoofdletters)
  if (sentence.includes(answer)) {
    return sentence.replace(answer, '____');
  }
  // Probeer match met hoofdletter aan het begin
  const capitalized = answer.charAt(0).toUpperCase() + answer.slice(1);
  if (sentence.includes(capitalized)) {
    return sentence.replace(capitalized, '____');
  }
  return sentence;
}

export function escapeHtml(s: string): string {
  return s.replace(
    /[&<>"']/g,
    (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!
  );
}

function btn(label: string, v: View): string {
  return `<button data-view="${v}" class="${state.view === v ? 'active' : ''}">${label}</button>`;
}

function renderNav(): string {
  return `
    <nav class="topbar">
      <div class="logo">
        <svg viewBox="0 0 32 32" width="32" height="32" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <circle cx="16" cy="16" r="15" fill="var(--accent)" />
          <text x="16" y="21" text-anchor="middle" font-size="16" font-weight="700" fill="var(--accent-text)">P</text>
        </svg>
      </div>
      <h1>${APP_NAME}</h1>
      <div class="navbtns">
        ${btn('Oefenen', 'practice')}
        ${btn('Instellingen', 'settings')}
        ${btn('Statistieken', 'stats')}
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
  else if (state.view === 'settings') body = renderSettings();
  else body = renderStats();

  const offlineBanner = `<div class="offline-banner ${state.isOnline ? '' : 'visible'}" role="alert" aria-live="assertive">
    Je bent offline — de app werkt nog, maar nieuwe zinnen worden niet geladen.
  </div>`;

  state.app.innerHTML = `${offlineBanner}${nav}<main id="main-content">${body}</main>`;
  try {
    bindEvents();
  } catch (err) {
    console.error('[Purrfecto] Fout bij het binden van events:', err);
  }
}

/** Veilige wrapper rond render() — toont een nette foutmelding bij onverwachte fouten. */
export function renderSafe(): void {
  try {
    render();
  } catch (err) {
    console.error('[Purrfecto] Onverwachte fout bij renderen:', err);
    const message = err instanceof Error ? err.message : String(err);
    state.app.innerHTML = `
      <nav class="topbar"><h1>${APP_NAME}</h1></nav>
      <main id="main-content">
        <div class="error-boundary">
          <h2>Er ging iets mis</h2>
          <p>De app kon niet correct worden weergegeven.</p>
          <p class="muted">${escapeHtml(message)}</p>
          <button id="btn-reload" class="reveal" onclick="location.reload()">Opnieuw laden</button>
        </div>
      </main>`;
  }
}

function renderPractice(): string {
  // Sessie-samenvatting
  if (state.showSummaryView && state.session) {
    const s = state.session;
    const pct = s.answered ? Math.round((s.correct / s.answered) * 100) : 0;
    const mins = Math.max(1, Math.round((Date.now() - s.startedAt) / 60000));
    const stars = pct >= 90 ? '🌟🌟🌟' : pct >= 70 ? '🌟🌟' : pct >= 50 ? '🌟' : '💪';
    return `<div class="card summary">
      <h2>Sessie klaar! ${stars}</h2>
      <p class="muted">Je dagdoel van ${state.settings.dailyGoal} kaarten is gehaald.</p>
      <div class="statgrid">
        <div class="stat"><b>${s.answered}</b><span>geoefend</span></div>
        <div class="stat"><b>${pct}%</b><span>vlot juist</span></div>
        <div class="stat"><b>${mins}</b><span>minuten</span></div>
        <div class="stat"><b>${s.again}</b><span>× opnieuw</span></div>
      </div>
      <div class="grades">
        <button id="btn-continue" class="reveal">Verder oefenen</button>
      </div>
    </div>`;
  }
  if (!state.current) {
    return `<div class="empty">
      <p>Geen kaarten meer te doen! 🎉</p>
      <p class="muted">Kom later terug of voeg meer tijden toe in de instellingen.</p>
    </div>`;
  }
  const c = state.current;
  const typing = state.settings.typingMode && !state.revealed;

  let answerHtml = '';
  if (typing) {
    answerHtml = `
      <form id="type-form" class="typebox">
        <input id="type-input" type="text" autocomplete="off" autocapitalize="off"
               spellcheck="false" placeholder="Typ de vorm…" value="" />
        <button type="submit">Controleer (↵)</button>
      </form>
      <button id="reveal" class="reveal subtle">Weet ik niet — toon antwoord</button>`;
  } else if (state.revealed) {
    const fb =
      state.typingFeedback === 'wrong'
        ? `<div class="feedback wrong">✗ Jij typte: “${escapeHtml(state.typedAnswer)}”</div>`
        : state.typingFeedback === 'close'
          ? `<div class="feedback close">≈ Bijna! Jij typte: “${escapeHtml(state.typedAnswer)}”</div>`
          : '';
    answerHtml = `${fb}
      <div class="answer ok">${c.form}</div>
      <div class="explanation">${c.explanation}</div>
      <div class="grades">
        <button data-grade="${Grade.Again}" class="g-again">1 Opnieuw</button>
        <button data-grade="${Grade.Hard}" class="g-hard">2 Moeilijk</button>
        <button data-grade="${Grade.Good}" class="g-good">3 Goed</button>
        <button data-grade="${Grade.Easy}" class="g-easy">4 Makkelijk</button>
      </div>`;
  } else {
    answerHtml = `<button id="reveal" class="reveal">Toon antwoord (Spatie)</button>`;
  }

  return `<div class="card">
    <div class="tense">${c.tense.name_es} <span class="muted">· ${c.tense.name_nl}</span></div>
    <div class="prompt"><span class="person">${personEs(c.person)}</span> <b>${c.verb.infinitive}</b>
      <button id="btn-audio" class="audio-btn" title="Uitspraak (A)" aria-label="Uitspraak luisteren">🔊</button>
    </div>
    <div class="translation muted">${c.verb.translation_nl}</div>
    ${
      state.settings.showSentences && c.sentence_es
        ? `<div class="sentence">
             <div class="sentence-es">${escapeHtml(
               c.is_cloze
                 ? clozeSentence(c.sentence_es ?? '', c.cloze_answer ?? c.form)
                 : c.sentence_es
             )}</div>
             <div class="sentence-nl muted">${escapeHtml(c.sentence_nl ?? '')}</div>
           </div>`
        : ''
    }
    ${answerHtml}
  </div>
  <div class="queueinfo muted">${state.queue.length} kaarten in de wachtrij</div>`;
}

function renderSettings(): string {
  return `<div class="panel">
    <h2>Instellingen</h2>
    <h3>Tijden</h3>
    ${TENSES.map(
      (t) => `
      <label for="set-tense-${t.id}">
        <input type="checkbox" id="set-tense-${t.id}" data-tense="${t.id}" ${state.settings.enabledTenseIds.includes(t.id) ? 'checked' : ''}
          aria-label="${t.name_es} (${t.name_nl})"/>
        ${t.name_es} <span class="muted">(${t.name_nl})</span>
      </label>`
    ).join('')}
    <h3>Overig</h3>
    <label>
      <input type="checkbox" id="set-reflexive" ${state.settings.includeReflexive ? 'checked' : ''}
        aria-label="Reflexieve werkwoorden meenemen"/>
      Reflexieve werkwoorden meenemen
    </label>
    <label>
      <input type="checkbox" id="set-pro" ${state.settings.proOnly ? 'checked' : ''}
        aria-label="Pro-werkwoorden meenemen"/>
      Pro-werkwoorden meenemen
    </label>
    <label>
      <input type="checkbox" id="set-typing" ${state.settings.typingMode ? 'checked' : ''}
        aria-label="Antwoorden door te typen"/>
      Antwoorden door te typen
    </label>
    <label>
      <input type="checkbox" id="set-audio" ${state.settings.audioEnabled ? 'checked' : ''}
        aria-label="Uitspraak inschakelen (toets A)"/>
      Uitspraak inschakelen (toets A)
    </label>
    <label>
      <input type="checkbox" id="set-sentences" ${state.settings.showSentences ? 'checked' : ''}
        aria-label="Toon voorbeeldzinnen"/>
      Toon voorbeeldzinnen
    </label>
    <label for="set-filter">Queue-filter:</label>
    <select id="set-filter" aria-label="Queue filter selecteren">
      <option value="due" ${state.queueFilter === 'due' ? 'selected' : ''}>Alleen rijpe kaarten (standaard)</option>
      <option value="all" ${state.queueFilter === 'all' ? 'selected' : ''}>Alle kaarten (review all)</option>
      <option value="hard" ${state.queueFilter === 'hard' ? 'selected' : ''}>Alleen moeilijke kaarten (veel fouten)</option>
    </select>
    <label for="set-goal">Daily goal:</label>
    <input type="number" id="set-goal" min="5" max="100" value="${state.settings.dailyGoal}"
      aria-label="Daily goal, ${state.settings.dailyGoal}"/>
    <label for="set-theme">Thema:</label>
    <select id="set-theme" aria-label="Thema selecteren">
      <option value="system" ${state.settings.theme === 'system' ? 'selected' : ''}>Systeem</option>
      <option value="light" ${state.settings.theme === 'light' ? 'selected' : ''}>Licht</option>
      <option value="dark" ${state.settings.theme === 'dark' ? 'selected' : ''}>Donker</option>
    </select>
    <div class="spacer"></div>
    <button id="btn-export">Exporteer voortgang (JSON)</button>
    <button id="btn-reset" class="danger">Reset voortgang</button>
  </div>`;
}

function renderStats(): string {
  const all = [...state.cards.values()];
  const reviewed = all.filter((c) => c.lastReviewed !== null);
  const due = all.filter((c) => isDue(c));
  const correct = reviewed.reduce((s, c) => s + c.totalCorrect, 0);
  const incorrect = reviewed.reduce((s, c) => s + c.totalIncorrect, 0);
  const streaks = reviewed.map((c) => c.streakCorrect);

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

  // Per-werkwoord aggregatie
  const byVerb: Map<string, { verb: string; correct: number; incorrect: number }> = new Map();
  for (const c of reviewed) {
    const name = c.verb.infinitive;
    const entry = byVerb.get(name) ?? { verb: name, correct: 0, incorrect: 0 };
    entry.correct += c.totalCorrect;
    entry.incorrect += c.totalIncorrect;
    byVerb.set(name, entry);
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
              `<tr><td>${escapeHtml(c.verb.infinitive)}</td><td>${escapeHtml(c.tense.name_es)}</td><td>${personEs(c.person)}</td><td>${c.totalCorrect}/${c.totalCorrect + c.totalIncorrect}</td><td>${c.totalIncorrect}</td></tr>`
          )
          .join('')
      : '<tr><td colspan="5" class="muted">Nog geen fouten — goed bezig!</td></tr>';

  const verbRows =
    verbStats.length > 0
      ? verbStats
          .map((v) => {
            const acc =
              v.correct + v.incorrect > 0
                ? Math.round((v.correct / (v.correct + v.incorrect)) * 100)
                : 100;
            return `<tr><td>${escapeHtml(v.verb)}</td><td>${v.correct}</td><td>${v.incorrect}</td><td>${acc}%</td></tr>`;
          })
          .join('')
      : '<tr><td colspan="4" class="muted">Nog geen fouten — goed bezig!</td></tr>';

  return `<div class="panel">
    <h2>Statistieken</h2>
    <div class="statgrid">
      <div class="stat"><b>${all.length}</b><span>totaal kaarten</span></div>
      <div class="stat"><b>${due.length}</b><span>nog te doen</span></div>
      <div class="stat"><b>${correct}</b><span>juist</span></div>
      <div class="stat"><b>${incorrect}</b><span>fout</span></div>
      <div class="stat"><b>${streaks.length ? Math.max(...streaks) : 0}</b><span>beste streak</span></div>
    </div>

    <h3>Moeilijkste kaarten</h3>
    <table class="stats-table">
      <thead><tr><th>Werkwoord</th><th>Tijd</th><th>Persoon</th><th>Juist/Totaal</th><th>Fouten</th></tr></thead>
      <tbody>${hardestRows}</tbody>
    </table>

    <h3>Moeilijkste werkwoorden</h3>
    <table class="stats-table">
      <thead><tr><th>Werkwoord</th><th>Juist</th><th>Fouten</th><th>Accuracy</th></tr></thead>
      <tbody>${verbRows}</tbody>
    </table>
  </div>`;
}
