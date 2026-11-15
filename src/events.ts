import { state, type View } from './state';
import { Grade } from './types';
import * as storage from './storage';
import { renderSafe } from './renderer';
import { nextCard, gradeCurrent, refillQueue } from './queue';
import { continueSession } from './session';
import { submitTyped } from './typing';
import { speakEs } from './audio';
import { buildCards } from './cards';
import { personEs } from './renderer';

/** Zet focus op het eerste interactieve element na een view-wisseling. */
function focusFirstInteractive(): void {
  const first = state.app.querySelector<HTMLElement>(
    'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
  );
  if (first) first.focus();
}

function updateOnlineStatus(): void {
  state.isOnline = navigator.onLine;
  const banner = state.app.querySelector('.offline-banner');
  if (banner) {
    banner.classList.toggle('visible', !state.isOnline);
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', updateOnlineStatus);
  window.addEventListener('offline', updateOnlineStatus);
}

export function bindEvents(): void {
  state.app.querySelectorAll('[data-view]').forEach((b) =>
    (b as HTMLElement).addEventListener('click', () => {
      state.view = b.getAttribute('data-view') as View;
      renderSafe();
      focusFirstInteractive();
    })
  );

  const reveal = state.app.querySelector('#reveal');
  reveal?.addEventListener('click', () => {
    state.revealed = true;
    state.typingFeedback = 'none';
    renderSafe();
  });

  const audioBtn = state.app.querySelector('#btn-audio');
  audioBtn?.addEventListener('click', () => {
    if (state.current)
      speakEs(
        state.revealed
          ? `${personEs(state.current.person)} ${state.current.form}`
          : state.current.verb.infinitive
      );
  });

  const continueBtn = state.app.querySelector('#btn-continue');
  continueBtn?.addEventListener('click', continueSession);

  const typeForm = state.app.querySelector('#type-form');
  typeForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    submitTyped();
  });

  // focus het inputveld bij render van de typ-modus
  const typeInput = state.app.querySelector<HTMLInputElement>('#type-input');
  if (typeInput) {
    typeInput.focus();
    // houd typedAnswer bij bij verlies van focus
    typeInput.addEventListener('input', () => {
      state.typedAnswer = typeInput.value;
    });
  }

  state.app
    .querySelectorAll('[data-grade]')
    .forEach((b) =>
      (b as HTMLElement).addEventListener('click', () =>
        gradeCurrent(Number(b.getAttribute('data-grade')))
      )
    );

  state.app.querySelectorAll<HTMLInputElement>('[data-tense]').forEach((cb) =>
    cb.addEventListener('change', () => {
      const id = Number(cb.getAttribute('data-tense'));
      const set = new Set(state.settings.enabledTenseIds);
      if (cb.checked) set.add(id);
      else set.delete(id);
      state.settings.enabledTenseIds = [...set];
      storage.saveSettings(state.settings);
      buildCards();
    })
  );

  const refl = state.app.querySelector('#set-reflexive') as HTMLInputElement | null;
  refl?.addEventListener('change', () => {
    state.settings.includeReflexive = refl.checked;
    storage.saveSettings(state.settings);
    buildCards();
  });
  const pro = state.app.querySelector('#set-pro') as HTMLInputElement | null;
  pro?.addEventListener('change', () => {
    state.settings.proOnly = pro.checked;
    storage.saveSettings(state.settings);
    buildCards();
  });
  const goal = state.app.querySelector('#set-goal') as HTMLInputElement | null;
  goal?.addEventListener('change', () => {
    state.settings.dailyGoal = Math.max(5, Math.min(100, Number(goal.value)));
    storage.saveSettings(state.settings);
    goal.setAttribute('aria-label', `Daily goal, ${state.settings.dailyGoal}`);
  });
  const typingCb = state.app.querySelector('#set-typing') as HTMLInputElement | null;
  typingCb?.addEventListener('change', () => {
    state.settings.typingMode = typingCb.checked;
    storage.saveSettings(state.settings);
    nextCard();
  });
  const audioCb = state.app.querySelector('#set-audio') as HTMLInputElement | null;
  audioCb?.addEventListener('change', () => {
    state.settings.audioEnabled = audioCb.checked;
    storage.saveSettings(state.settings);
  });
  const sentencesCb = state.app.querySelector('#set-sentences') as HTMLInputElement | null;
  sentencesCb?.addEventListener('change', () => {
    state.settings.showSentences = sentencesCb.checked;
    storage.saveSettings(state.settings);
    renderSafe();
  });
  const filterSelect = state.app.querySelector('#set-filter') as HTMLSelectElement | null;
  filterSelect?.addEventListener('change', () => {
    state.queueFilter = filterSelect.value as 'due' | 'all' | 'hard';
    refillQueue();
    nextCard();
  });
  const theme = state.app.querySelector('#set-theme') as HTMLSelectElement | null;
  theme?.addEventListener('change', () => {
    state.settings.theme = theme.value as typeof state.settings.theme;
    storage.saveSettings(state.settings);
    renderSafe();
  });

  state.app.querySelector('#btn-export')?.addEventListener('click', () => {
    const blob = new Blob([storage.exportData(state.cards, state.settings)], {
      type: 'application/json',
    });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'conjugato-backup.json';
    a.click();
  });
  state.app.querySelector('#btn-reset')?.addEventListener('click', () => {
    if (confirm('Alle voortgang wissen?')) {
      state.cards = new Map();
      storage.saveCards(state.cards);
      buildCards();
      renderSafe();
    }
  });
}

document.addEventListener('keydown', (e) => {
  if (state.view !== 'practice' || !state.current) return;
  // in typ-modus: spatie/1-4 in input laten; Enter submit via form
  if (state.settings.typingMode && !state.revealed) {
    if (e.key === 'Escape') {
      state.revealed = true;
      state.typingFeedback = 'none';
      renderSafe();
    }
    return;
  }
  if (e.code === 'Space') {
    e.preventDefault();
    if (!state.revealed) {
      state.revealed = true;
      state.typingFeedback = 'none';
      renderSafe();
    }
    return;
  }
  if (!state.revealed) return;
  const map: Record<string, Grade> = {
    '1': Grade.Again,
    '2': Grade.Hard,
    '3': Grade.Good,
    '4': Grade.Easy,
  };
  const g = map[e.key];
  if (g !== undefined) gradeCurrent(g);
});

// Audio toets A (ook buiten typ-modus)
document.addEventListener('keydown', (e) => {
  if (state.view !== 'practice' || !state.current) return;
  // Niet uitspreken als de gebruiker aan het typen is in een inputveld
  const target = e.target as HTMLElement | null;
  if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
  if (e.key.toLowerCase() === 'a' && state.settings.audioEnabled) {
    speakEs(
      state.revealed
        ? `${personEs(state.current.person)} ${state.current.form}`
        : state.current.verb.infinitive
    );
  }
});
