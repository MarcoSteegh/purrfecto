import { state, type View } from './state';
import {
  APP_NAME,
  Grade,
  QueueFilter,
  STANDARD_TENSE_IDS,
  isListeningMode,
  normalizePracticeMode,
  type SpeechVoiceChoice,
} from './types';
import * as storage from './storage';
import { renderPracticeCardSafe, renderSafe, showStatus } from './renderer';
import { nextCard, gradeCurrent } from './queue';
import { continueSession, startSession } from './session';
import { submitTyped, submitCloze } from './typing';
import { getSpeechVoices, speakEs } from './audio';
import { buildCards } from './cards';
import { replaceSettings, saveCardsAfterSettingsChange, updateSettings } from './settingsUpdate';
import { personEs } from './renderer';
import { errorCategory, TENSES } from './data';
import { recordView, replaceInsights, resetInsights } from './insights';
import { LOOKUP_RESULT_LIMIT, searchVerbs } from './lookup';
import { cancelGradeTransition } from './transition';
import { clearSessionState, restoreSessionState } from './sessionState';
import { accentFromKeyboard, insertAccent } from './accents';
import { confirmAction } from './dialog';
import { assertImportSize } from './storageFootprint';
import { isBlockedByRemoteChange } from './tabSync';
import { syncActiveTracking } from './activeTime';
import { speakRevealedAnswer } from './revealSpeech';
import { isListeningPromptActive, speakCardPrompt } from './listenSpeech';
import { promptInstall } from './installPrompt';
import {
  PLACEMENT_QUESTIONS,
  newPlacementSession,
  placementAdviceText,
  scorePlacement,
  type PlacementResult,
} from './placement';
import {
  createUndoSnapshot,
  currentSummary,
  finalizeUndoSnapshot,
  previewBackup,
  restoreUndoSnapshot,
} from './dataSafety';

// De zoekbalk van de werkwoord-naslag krijgt de focus terug na een re-render,
// zodat zoeken en met pijltjes/Enter selecteren ononderbroken kan.
let restoreVerbSearchFocus = false;
let lookupCaret: number | null = null;

function markVerbSearchFocus(caret: number | null = null): void {
  restoreVerbSearchFocus = true;
  lookupCaret = caret;
}

function focusVerbSearch(): void {
  const search = state.app.querySelector<HTMLInputElement>('#verb-search');
  if (!search) return;
  search.focus();
  const caret = lookupCaret ?? search.value.length;
  search.setSelectionRange(caret, caret);
  restoreVerbSearchFocus = false;
  lookupCaret = null;
}

/** Het actieve invoerveld voor het getypte antwoord. */
function typingInput(): HTMLInputElement | null {
  return (
    state.app.querySelector<HTMLInputElement>('#type-input') ??
    state.app.querySelector<HTMLInputElement>('#cloze-input')
  );
}

/** Caret vóór een accentknop de focus wegneemt, en na een re-render. */
let caretBeforeAccentClick: { start: number; end: number } | null = null;
let typingCaret: number | null = null;

function restoreTypingCaret(input: HTMLInputElement): void {
  const caret = Math.max(0, Math.min(typingCaret ?? input.value.length, input.value.length));
  input.setSelectionRange(caret, caret);
}

/**
 * Zet de focus na een view-wisseling op `<main>` (tabindex="-1"), zodat een
 * screenreader de nieuwe inhoud vanaf de kop voorleest. De eerste navknop
 * focussen was verwarrend: die staat nog altijd in de oude context.
 *
 * Heeft het renderen al een specifieker doel binnen `<main>` gefocusd (het
 * typveld, de zoekbalk of de beoordelingsknop), dan laten we dat ongemoeid.
 */
function focusMain(): void {
  const main = state.app.querySelector<HTMLElement>('#main-content');
  if (!main) return;
  const active = document.activeElement;
  if (active instanceof HTMLElement && active !== main && main.contains(active)) return;
  main.focus();
}

/**
 * Na een re-render van de plaatsingstest de focus op de eerste bruikbare knop
 * zetten: de antwoordknoppen, bij feedback Volgende/Opnieuw, en na Sluiten
 * weer de Startknop. De test leeft binnen Instellingen, niet in de topbar.
 */
function focusPlacementControl(): void {
  const selectors = [
    '[data-placement-option]:not([disabled])',
    '#btn-placement-next',
    '#btn-placement-restart',
    '#btn-placement-start',
  ];
  for (const selector of selectors) {
    const button = state.app.querySelector<HTMLButtonElement>(`#placement-test ${selector}`);
    if (button) {
      button.focus();
      return;
    }
  }
}

/** Kopieer het advies naar het klembord zonder settings of opslag aan te raken. */
async function copyPlacementAdvice(result: PlacementResult): Promise<void> {
  const status = state.app.querySelector<HTMLElement>('#placement-copy-status');
  try {
    if (!navigator.clipboard) throw new Error('Geen klembord beschikbaar');
    await navigator.clipboard.writeText(placementAdviceText(result));
    if (status) status.textContent = 'Advies gekopieerd.';
  } catch {
    if (status) status.textContent = 'Kopiëren niet gelukt. Selecteer de tekst handmatig.';
  }
}

/** Selecteer het actieve zoekresultaat (Enter in het zoekveld). */
function selectLookupResult(): void {
  const results = searchVerbs(state.tableQuery, state.verbs, LOOKUP_RESULT_LIMIT);
  const verb = results[state.lookupIndex];
  if (!verb) return;
  state.selectedLookupVerbId = verb.id;
  markVerbSearchFocus();
  renderSafe();
}

/**
 * Start een gerichte oefensessie vanuit de statistieken. Onbeoordeelde kaarten
 * blijven als focus-selectie actief; gradeCurrent() laat een beoordeelde kaart
 * afvallen (bij "Opnieuw" blijft hij via de later-bucket terugkomen). nextCard()
 * schrijft de selectie mee in de lokale oefenstaat, zodat herladen de sessie
 * niet afbreekt.
 */
function startFocusedPractice(cardKeys: string[], label: string): void {
  // Een verouderd tabblad mag geen (stale) sessie opbouwen en wegschrijven.
  if (isBlockedByRemoteChange()) return;
  const available = new Set(cardKeys.filter((key) => state.cards.has(key)));
  if (available.size === 0) {
    showStatus('Deze kaarten zijn niet meer beschikbaar.', 4000);
    return;
  }

  cancelGradeTransition();
  state.focusCardKeys = available;
  state.queue = [];
  state.laterQueue = [];
  state.current = null;
  state.currentFromLater = false;
  state.revealed = false;
  state.typedAnswer = '';
  state.typingFeedback = 'none';
  state.showSummaryView = false;
  state.view = 'practice';
  recordView('practice');
  startSession();
  nextCard();
  showStatus(`Oefen ${label} (${available.size} kaarten)`, 4000);
}

/** Gedelegeerde listeners — slechts eenmaal binden. */
function bindDelegatedEvents(): void {
  // Voorkom dubbele listeners bij herhaalde renders
  if (state.listenersBound) return;
  state.listenersBound = true;

  // Bewaar de caret vóór een accentknop de focus van het invoerveld wegneemt.
  // Bij een klik (ook op touch) blijft de invoegpositie daardoor behouden.
  state.app.addEventListener('pointerdown', (e) => {
    const target = e.target as HTMLElement | null;
    if (!target?.closest?.('[data-accent]')) return;
    const input = typingInput();
    if (!input) return;
    caretBeforeAccentClick = {
      start: input.selectionStart ?? input.value.length,
      end: input.selectionEnd ?? input.value.length,
    };
  });

  // ── Gedelegeerde click-handler (één listener op de container) ──
  state.app.addEventListener('click', async (e) => {
    const target = e.target as HTMLElement;

    // View-navigatie
    const viewBtn = target.closest('[data-view]');
    if (viewBtn) {
      state.view = viewBtn.getAttribute('data-view') as View;
      recordView(state.view);
      syncActiveTracking();
      if (state.view === 'practice' && !state.current) {
        nextCard();
      } else {
        if (state.view === 'tables') markVerbSearchFocus();
        renderSafe();
      }
      focusMain();
      return;
    }

    // Diagnostische plaatsingstest: alleen in-memory advies. Geen enkele tak
    // hieronder schrijft naar state.settings, localStorage of IndexedDB.
    if (target.closest('#btn-placement-start')) {
      state.placement = newPlacementSession();
      renderSafe();
      focusPlacementControl();
      return;
    }
    const placementOption = target.closest<HTMLButtonElement>('[data-placement-option]');
    if (
      placementOption &&
      state.placement &&
      !state.placement.showFeedback &&
      !state.placement.result
    ) {
      const question = PLACEMENT_QUESTIONS[state.placement.index];
      const optionIndex = Number(placementOption.getAttribute('data-placement-option'));
      state.placement.answers[state.placement.index] = question.options[optionIndex] ?? null;
      state.placement.showFeedback = true;
      renderSafe();
      focusPlacementControl();
      return;
    }
    if (target.closest('#btn-placement-next')) {
      const placement = state.placement;
      if (placement?.showFeedback) {
        if (placement.index >= PLACEMENT_QUESTIONS.length - 1) {
          placement.result = scorePlacement(placement.answers);
        } else {
          placement.index += 1;
          placement.showFeedback = false;
        }
        renderSafe();
        focusPlacementControl();
      }
      return;
    }
    if (target.closest('#btn-placement-copy')) {
      const result = state.placement?.result;
      if (result) void copyPlacementAdvice(result);
      return;
    }
    if (target.closest('#btn-placement-restart')) {
      state.placement = newPlacementSession();
      renderSafe();
      focusPlacementControl();
      return;
    }
    if (target.closest('#btn-placement-cancel')) {
      state.placement = null;
      renderSafe();
      focusPlacementControl();
      return;
    }

    // Gericht oefenen vanuit de statistieken (zwakke kaart / werkwoord / categorie)
    const practiceCard = target.closest('[data-practice-card]');
    if (practiceCard) {
      const key = practiceCard.getAttribute('data-practice-card') ?? '';
      startFocusedPractice([key], 'deze kaart');
      return;
    }
    const practiceVerb = target.closest('[data-practice-verb]');
    if (practiceVerb) {
      const verbId = Number(practiceVerb.getAttribute('data-practice-verb'));
      const keys = [...state.cards.values()].filter((c) => c.verb.id === verbId).map((c) => c.key);
      const verb = state.verbs.find((v) => v.id === verbId);
      startFocusedPractice(keys, verb?.infinitive ?? 'dit werkwoord');
      return;
    }
    const practiceCategory = target.closest('[data-practice-category]');
    if (practiceCategory) {
      const category = practiceCategory.getAttribute('data-practice-category') ?? '';
      const keys = [...state.cards.values()]
        .filter((c) => errorCategory(c.verb.irregularity_type, c.tense.id) === category)
        .map((c) => c.key);
      startFocusedPractice(keys, category.toLowerCase());
      return;
    }

    // Naslag per werkwoord: kies een zoekresultaat
    const lookupResult = target.closest<HTMLElement>('[data-verb-id]');
    if (lookupResult) {
      const verbId = Number(lookupResult.getAttribute('data-verb-id'));
      if (state.verbs.some((v) => v.id === verbId)) {
        state.selectedLookupVerbId = verbId;
        markVerbSearchFocus();
        renderSafe();
      }
      return;
    }

    // Terug van het werkwoorddetail naar het tabellenoverzicht
    if (target.closest('#btn-lookup-clear')) {
      state.selectedLookupVerbId = null;
      state.tableQuery = '';
      state.lookupIndex = 0;
      markVerbSearchFocus();
      renderSafe();
      return;
    }

    // Tabellen tabs
    const tableTab = target.closest('[data-table-tab]');
    if (tableTab) {
      state.tablesTab = tableTab.getAttribute('data-table-tab') as typeof state.tablesTab;
      state.openTables.clear();
      renderSafe();
      return;
    }

    // Accordion toggle
    const tableToggle = target.closest('[data-table-toggle]');
    if (tableToggle) {
      const tense = tableToggle.getAttribute('data-table-toggle') ?? '';
      if (state.openTables.has(tense)) {
        state.openTables.delete(tense);
      } else {
        state.openTables.add(tense);
      }
      renderSafe();
      return;
    }

    // Alles uitklappen
    if (target.closest('#btn-expand-all')) {
      const tables = state.app.querySelectorAll('[data-table-toggle]');
      tables.forEach((t) => state.openTables.add(t.getAttribute('data-table-toggle') ?? ''));
      renderSafe();
      return;
    }

    // Alles inklappen
    if (target.closest('#btn-collapse-all')) {
      state.openTables.clear();
      renderSafe();
      return;
    }

    // Toon antwoord
    if (target.closest('#reveal')) {
      state.revealed = true;
      state.typingFeedback = 'none';
      renderPracticeCardSafe();
      speakRevealedAnswer();
      return;
    }

    // Audio-knop
    if (target.closest('#btn-audio')) {
      if (state.current && state.settings.audioEnabled) {
        speakEs(
          state.revealed
            ? `${personEs(state.current.person)} ${state.current.form}`
            : state.current.verb.infinitive
        );
      }
      return;
    }

    // Herhaal de luisteropdracht. Een bewuste klik werkt ook als de globale
    // uitspraak uit staat; `force` omzeilt alleen die schakelaar, niet de modus.
    if (target.closest('#btn-repeat')) {
      speakCardPrompt(true);
      return;
    }

    // Voorbeeld van de gekozen stem (ook met Uitspraak uit: dit is een preview).
    if (target.closest('#btn-voice-sample')) {
      speakEs('Hola, ¿cómo estás?');
      return;
    }

    // Verder oefenen (samenvatting)
    if (target.closest('#btn-continue')) {
      continueSession();
      return;
    }

    // Grade-knoppen (1-4)
    const gradeBtn = target.closest('[data-grade]');
    if (gradeBtn) {
      void gradeCurrent(Number(gradeBtn.getAttribute('data-grade')));
      return;
    }

    // Accent-knoppen (Spaanse accenten invoegen op de caret)
    const accentBtn = target.closest('[data-accent]');
    if (accentBtn) {
      const accent = accentBtn.getAttribute('data-accent') ?? '';
      const input = typingInput();
      if (input && accent) {
        const caret = caretBeforeAccentClick ?? {
          start: input.selectionStart ?? input.value.length,
          end: input.selectionEnd ?? input.value.length,
        };
        const inserted = insertAccent(input.value, caret.start, caret.end, accent);
        input.value = inserted.value;
        input.setSelectionRange(inserted.caret, inserted.caret);
        typingCaret = inserted.caret;
        input.focus();
        state.typedAnswer = input.value;
      }
      caretBeforeAccentClick = null;
      return;
    }

    // Snelknoppen voor de tijdenlijst (buttons vuren click, geen change)
    const tensePreset = target.closest<HTMLButtonElement>('[data-tense-preset]');
    if (tensePreset) {
      const preset = tensePreset.getAttribute('data-tense-preset');
      await updateSettings(
        (settings) => {
          if (preset === 'all') {
            settings.enabledTenseIds = TENSES.filter((t) => !t.is_pro_only || settings.proOnly).map(
              (t) => t.id
            );
          } else if (preset === 'none') {
            settings.enabledTenseIds = [];
          } else {
            settings.enabledTenseIds = [...STANDARD_TENSE_IDS];
          }
        },
        { rebuildCards: true }
      );
      return;
    }

    // Installeer de PWA via het door de browser uitgestelde prompt-event.
    if (target.closest('#btn-install')) {
      const accepted = await promptInstall();
      showStatus(
        accepted
          ? `${APP_NAME} wordt geïnstalleerd.`
          : 'Installeren geannuleerd. De knop komt later terug.',
        5000
      );
      return;
    }

    // Exporteer voortgang (instellingen of de fallback-waarschuwing)
    if (target.closest('#btn-export, #btn-storage-export')) {
      storage.downloadBackup(state.cards, state.settings);
      return;
    }

    // Importeer voortgang uit een JSON-backup
    if (target.closest('#btn-import')) {
      state.app.querySelector<HTMLInputElement>('#btn-import-input')?.click();
      return;
    }

    // Exporteer statistieken
    if (target.closest('#btn-export-stats')) {
      const blob = new Blob([storage.exportStats(state.cards, state.settings)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'conjugato-stats.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return;
    }

    // Herstel het herstelpunt van de laatste import/reset.
    if (target.closest('#btn-undo')) {
      if (isBlockedByRemoteChange()) return;
      const meta = state.app.querySelector('#btn-undo')?.textContent ?? 'herstelpunt';
      const confirmed = await confirmAction({
        title: 'Laatste actie ongedaan maken?',
        description:
          'De voortgang van vóór de laatste import of reset wordt teruggezet. Huidige wijzigingen gaan verloren.',
        details: [
          meta.trim(),
          'Instellingen, kaarten, statistieken en oefenstaat worden hersteld.',
          'Wil je eerst een kopie bewaren? Gebruik dan "Exporteer voortgang".',
        ],
        confirmLabel: 'Herstellen',
      });
      if (!confirmed) return;
      if (isBlockedByRemoteChange()) return;

      const restored = await restoreUndoSnapshot();
      if (!restored) {
        showStatus('Geen geldig herstelpunt gevonden.', 5000);
        renderSafe();
        return;
      }
      cancelGradeTransition();
      state.focusCardKeys = null;
      state.queue = [];
      state.laterQueue = [];
      state.current = null;
      state.currentFromLater = false;
      state.revealed = false;
      state.typedAnswer = '';
      state.typingFeedback = 'none';
      state.session = null;
      state.showSummaryView = false;
      try {
        // Striktwegschrijven: alleen als de herstelde staat écht in IDB staat,
        // mag het herstelpunt worden verwijderd.
        await buildCards(true, true);
        // De ruwe oefenstaat is door restoreUndoSnapshot() teruggezet; pas ná
        // buildCards() zijn alle kaart-sleutels weer beschikbaar.
        restoreSessionState();
      } catch (err) {
        const detail = err instanceof Error ? err.message : String(err);
        showStatus(`Herstellen mislukt; herstelpunt blijft beschikbaar. ${detail}`, 8000);
        renderSafe();
        return;
      }
      nextCard();
      const cleared = await finalizeUndoSnapshot();
      // De undo-knop wordt tijdens het renderen van de instellingen bepaald;
      // zonder nieuwe render blijft hij na het wissen van de metadata staan.
      renderSafe();
      showStatus(
        cleared
          ? `Voortgang hersteld (${restored.cardCount} kaarten).`
          : 'Voortgang hersteld, maar het herstelpunt kon niet worden gewist.',
        cleared ? 5000 : 8000
      );
      return;
    }

    // Reset voortgang
    if (target.closest('#btn-reset')) {
      if (isBlockedByRemoteChange()) return;
      const summary = currentSummary();
      const confirmed = await confirmAction({
        title: 'Alle voortgang wissen?',
        description:
          'Beoordeelde kaarten en lokale statistieken worden gewist. Je instellingen blijven behouden.',
        details: [
          `${summary.reviewedCards} kaarten met voortgang en ${summary.answers} antwoorden worden gewist`,
          `${summary.cardCount} kaarten worden opnieuw opgebouwd met een lege SR-state`,
          'Er wordt eerst een herstelpunt gemaakt; daarna kun je "Ongedaan maken" gebruiken.',
        ],
        confirmLabel: 'Wis voortgang',
        danger: true,
      });
      if (!confirmed) return;
      if (isBlockedByRemoteChange()) return;

      try {
        await createUndoSnapshot('reset');
      } catch (err) {
        const detail = err instanceof Error ? err.message : String(err);
        showStatus(`Voortgang niet gewist. ${detail}`, 8000);
        return;
      }
      resetInsights();
      clearSessionState();
      state.focusCardKeys = null;
      state.cards = new Map();
      // Ook de sessie en de getoonde kaart wissen, zodat de UI consistent is
      state.session = null;
      state.showSummaryView = false;
      state.current = null;
      state.currentFromLater = false;
      state.typedAnswer = '';
      state.typingFeedback = 'none';
      state.queue = [];
      state.laterQueue = [];
      state.revealed = false;
      // buildCards() vult de kaarten opnieuw en schrijft de lege SR-state weg.
      // Pas daarna de wachtrij vullen, anders wordt er een lege wachtrij gepakt.
      try {
        await buildCards(true, true);
      } catch (err) {
        const detail = err instanceof Error ? err.message : String(err);
        showStatus(`Voortgang gewist, maar opslaan mislukt. ${detail}`, 8000);
      }
      state.queue = [];
      state.current = null;
      nextCard();
      return;
    }
  });

  // ── Gedelegeerde change-handler (voor selects en checkboxes) ──
  state.app.addEventListener('change', async (e) => {
    const target = e.target as HTMLElement;

    // Importeer backupbestand (preview → herstelpunt → importeren)
    if (target.id === 'btn-import-input') {
      const input = target as HTMLInputElement;
      const file = input.files?.[0];
      if (!file) return;
      if (isBlockedByRemoteChange()) return;
      try {
        // Weiger te grote bestanden vóór file.text(): anders wordt de volledige
        // backup als string én parse-tree in het geheugen geladen.
        assertImportSize(file.size);
        const json = await file.text();
        const preview = previewBackup(json);
        const current = currentSummary();
        const confirmed = await confirmAction({
          title: 'Voortgang importeren?',
          description: `De huidige voortgang wordt vervangen door die uit "${file.name}".`,
          details: [
            preview.exportedAt
              ? `Backup gemaakt op ${new Date(preview.exportedAt).toLocaleString('nl-NL')}`
              : 'Backup zonder datum',
            `Backup: ${preview.summary.cardCount} kaarten, ${preview.summary.reviewedCards} met voortgang, ${preview.summary.answers} antwoorden`,
            `Huidig: ${current.cardCount} kaarten, ${current.reviewedCards} met voortgang, ${current.answers} antwoorden`,
            `Instellingen uit het bestand: ${preview.summary.tenseCount} tijden, dagdoel ${preview.summary.dailyGoal}`,
            'Er wordt eerst een herstelpunt gemaakt; daarna kun je "Ongedaan maken" gebruiken.',
          ],
          confirmLabel: 'Importeren',
          danger: true,
        });
        if (!confirmed) return;
        if (isBlockedByRemoteChange()) return;

        try {
          await createUndoSnapshot('import');
        } catch (err) {
          const detail = err instanceof Error ? err.message : String(err);
          throw new Error(`Huidige voortgang niet vervangen. ${detail}`);
        }
        if (isBlockedByRemoteChange()) return;
        const imported = preview.imported;
        clearSessionState();
        await replaceSettings(imported.settings);
        if (imported.insights) replaceInsights(imported.insights);
        state.cards = imported.cards;
        state.focusCardKeys = null;
        // buildCards() vult de kaarten met de nieuwe settings opnieuw en bewaart
        // de geïmporteerde SR-state voor de kaarten die nog bestaan.
        let persistWarning: string | null = null;
        try {
          await buildCards(true, true);
        } catch (err) {
          const detail = err instanceof Error ? err.message : String(err);
          persistWarning = `Voortgang geïmporteerd, maar opslaan mislukt. Herstelpunt blijft beschikbaar. ${detail}`;
        }
        state.queue = [];
        state.laterQueue = [];
        state.current = null;
        state.currentFromLater = false;
        state.revealed = false;
        state.typedAnswer = '';
        state.typingFeedback = 'none';
        nextCard();
        showStatus(
          persistWarning ?? 'Voortgang geïmporteerd. Gebruik "Ongedaan maken" om terug te gaan.',
          persistWarning ? 8000 : 6000
        );
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        showStatus(`Importeren mislukt: ${message}`, 6000);
      } finally {
        input.value = '';
      }
      return;
    }

    // Tense-checkboxes
    const tenseCb = target.closest<HTMLInputElement>('[data-tense]');
    if (tenseCb) {
      const id = Number(tenseCb.getAttribute('data-tense'));
      await updateSettings(
        (settings) => {
          const set = new Set(settings.enabledTenseIds);
          if (tenseCb.checked) set.add(id);
          else set.delete(id);
          settings.enabledTenseIds = [...set];
        },
        { rebuildCards: true }
      );
      return;
    }

    // Reflexieve werkwoorden
    if (target.id === 'set-reflexive') {
      const cb = target as HTMLInputElement;
      await updateSettings(
        (settings) => {
          settings.includeReflexive = cb.checked;
        },
        { rebuildCards: true }
      );
      return;
    }

    // PRO: geavanceerde tijden en werkwoorden
    if (target.id === 'set-pro') {
      const cb = target as HTMLInputElement;
      await updateSettings(
        (settings) => {
          settings.proOnly = cb.checked;
          if (!cb.checked) {
            // Verwijder PRO-tijden uit de selectie, anders blijven ze aangevinkt
            // in de UI terwijl buildCards() ze (terecht) negeert.
            const proIds = new Set(TENSES.filter((t) => t.is_pro_only).map((t) => t.id));
            settings.enabledTenseIds = settings.enabledTenseIds.filter((id) => !proIds.has(id));
          }
        },
        { rebuildCards: true }
      );
      return;
    }

    // Daily goal
    if (target.id === 'set-goal') {
      const input = target as HTMLInputElement;
      const value = Math.floor(Number(input.value));
      // Geen vast plafond: een heavy user kan 300+ kaarten per dag instellen.
      if (Number.isFinite(value) && value > 0) {
        await updateSettings((settings) => {
          settings.dailyGoal = Math.max(5, value);
        });
        input.setAttribute('aria-label', `Daily goal, ${state.settings.dailyGoal}`);
      }
      return;
    }

    // Overgangssnelheid (alleen UI-timing, geen kaartopbouw nodig)
    if (target.id === 'set-speed') {
      const select = target as HTMLSelectElement;
      const ms = Number(select.value);
      await updateSettings((settings) => {
        settings.transitionMs = Number.isFinite(ms) ? ms : 220;
      });
      return;
    }

    // Oefenmodus: `nextCard` tekent de kaart opnieuw en spreekt de luisteropdracht uit.
    if (target.id === 'set-practice-mode') {
      const select = target as HTMLSelectElement;
      const mode = normalizePracticeMode(select.value);
      await updateSettings(
        (settings) => {
          settings.practiceMode = mode;
          // Zonder audio is luisteren zinloos: schakel hem bij de keuze in.
          if (isListeningMode(mode)) settings.audioEnabled = true;
        },
        { nextCard: true }
      );
      return;
    }

    // Audio
    if (target.id === 'set-audio') {
      const cb = target as HTMLInputElement;
      await updateSettings((settings) => {
        settings.audioEnabled = cb.checked;
      });
      return;
    }

    // Auto-uitspraak bij onthullen
    if (target.id === 'set-autospeak') {
      const cb = target as HTMLInputElement;
      await updateSettings((settings) => {
        settings.autoSpeakOnReveal = cb.checked;
      });
      return;
    }

    // Ondertiteling: alleen de kaart opnieuw tekenen, niet de audio herstarten.
    if (target.id === 'set-listen-subtitles') {
      const cb = target as HTMLInputElement;
      await updateSettings(
        (settings) => {
          settings.listenSubtitles = cb.checked;
        },
        { render: true }
      );
      return;
    }

    // Spaanse stem: naam + taal opslaan, nooit een index (die verschilt per apparaat).
    if (target.id === 'set-voice') {
      const select = target as HTMLSelectElement;
      let choice: SpeechVoiceChoice;
      if (select.value === 'fallback') {
        choice = { kind: 'fallback' };
      } else if (select.value.startsWith('voice:')) {
        const voice = getSpeechVoices()[Number(select.value.slice('voice:'.length))];
        choice = voice ? { kind: 'named', name: voice.name, lang: voice.lang } : { kind: 'auto' };
      } else {
        choice = { kind: 'auto' };
      }
      await updateSettings((settings) => {
        settings.speechVoice = choice;
      });
      return;
    }

    // Voorbeeldzinnen
    if (target.id === 'set-sentences') {
      const cb = target as HTMLInputElement;
      await updateSettings(
        (settings) => {
          settings.showSentences = cb.checked;
        },
        { render: true }
      );
      return;
    }

    // Cloze-modus
    if (target.id === 'set-cloze') {
      const cb = target as HTMLInputElement;
      // Cloze-zinnen worden bij het bouwen van kaarten geselecteerd; koppel ze
      // opnieuw zodat de schakelaar direct effect heeft zonder herladen.
      await updateSettings(
        (settings) => {
          settings.clozeMode = cb.checked;
        },
        { reattachSentences: true, render: true }
      );
      return;
    }

    // Lokale cache (IndexedDB is altijd de primaire opslag)
    if (target.id === 'set-autobackup') {
      const cb = target as HTMLInputElement;
      await saveCardsAfterSettingsChange((settings) => {
        settings.autoBackupEnabled = cb.checked;
      });
      return;
    }

    // Queue-filter
    if (target.id === 'set-filter') {
      const select = target as HTMLSelectElement;
      await updateSettings(
        (settings) => {
          settings.queueFilter = select.value as QueueFilter;
        },
        { refillQueue: true, nextCard: true }
      );
      return;
    }

    // Thema
    if (target.id === 'set-theme') {
      const select = target as HTMLSelectElement;
      await updateSettings(
        (settings) => {
          settings.theme = select.value as typeof settings.theme;
        },
        { render: true }
      );
      return;
    }
  });

  // Offline status
  updateOnlineStatus();
}

/** Directe bindings — bij elke render opnieuw binden (elementen zijn nieuw). */
function bindDirectEvents(): void {
  const typeForm = state.app.querySelector('#type-form');
  typeForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    submitTyped();
  });

  const clozeForm = state.app.querySelector('#cloze-form');
  clozeForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    submitCloze();
  });

  function bindTypingInput(input: HTMLInputElement): void {
    input.focus();
    restoreTypingCaret(input);
    input.addEventListener('input', () => {
      state.typedAnswer = input.value;
      typingCaret = input.selectionStart;
    });
    // Alt+letter (en Alt+Shift+letter voor ü) zonder de normale typflow te breken.
    input.addEventListener('keydown', (e) => {
      const char = accentFromKeyboard(e);
      if (!char) return;
      e.preventDefault();
      const start = input.selectionStart ?? input.value.length;
      const end = input.selectionEnd ?? start;
      const inserted = insertAccent(input.value, start, end, char);
      input.value = inserted.value;
      input.setSelectionRange(inserted.caret, inserted.caret);
      typingCaret = inserted.caret;
      state.typedAnswer = input.value;
    });
  }

  const typeInput = state.app.querySelector<HTMLInputElement>('#type-input');
  if (typeInput) bindTypingInput(typeInput);

  const clozeInput = state.app.querySelector<HTMLInputElement>('#cloze-input');
  if (clozeInput) bindTypingInput(clozeInput);

  // Werkwoord-naslag: zoeken, pijltjeskiezen en Enter selecteren.
  const verbSearch = state.app.querySelector<HTMLInputElement>('#verb-search');
  if (verbSearch) {
    if (restoreVerbSearchFocus) focusVerbSearch();
    verbSearch.addEventListener('input', () => {
      state.tableQuery = verbSearch.value;
      state.selectedLookupVerbId = null;
      state.lookupIndex = 0;
      markVerbSearchFocus(verbSearch.selectionStart);
      renderSafe();
    });
    verbSearch.addEventListener('keydown', (e) => {
      const results = searchVerbs(state.tableQuery, state.verbs, LOOKUP_RESULT_LIMIT);
      if (e.key === 'Enter' && results.length > 0) {
        e.preventDefault();
        selectLookupResult();
      } else if (e.key === 'ArrowDown' && results.length > 0) {
        e.preventDefault();
        state.lookupIndex = Math.min(state.lookupIndex + 1, results.length - 1);
        markVerbSearchFocus(verbSearch.selectionStart);
        renderSafe();
      } else if (e.key === 'ArrowUp' && results.length > 0) {
        e.preventDefault();
        state.lookupIndex = Math.max(state.lookupIndex - 1, 0);
        markVerbSearchFocus(verbSearch.selectionStart);
        renderSafe();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        state.tableQuery = '';
        state.selectedLookupVerbId = null;
        state.lookupIndex = 0;
        markVerbSearchFocus(0);
        renderSafe();
      }
    });
  } else {
    // Geen zoekbalk in deze view: vergeet een eventuele focus-restore.
    restoreVerbSearchFocus = false;
    lookupCaret = null;
  }

  // Na het invullen/onthullen is het invoerveld weg. Zet de focus op de eerste
  // beoordelingsknop als er geen bewuste focus meer is, zodat 1-4 direct werken.
  if (
    state.revealed &&
    state.current &&
    (!document.activeElement || document.activeElement === document.body)
  ) {
    state.app.querySelector<HTMLButtonElement>('[data-grade]')?.focus();
  }

  // Op de samenvatting staat één actie: maak die direct bereikbaar via het toetsenbord.
  if (state.showSummaryView) {
    state.app.querySelector<HTMLButtonElement>('#btn-continue')?.focus();
  }
}

export function bindEvents(): void {
  bindDelegatedEvents();
  bindDirectEvents();
}

// ── Globale keyboard handlers ──
document.addEventListener('keydown', (e) => {
  if (state.view !== 'practice' || !state.current) return;

  // Zolang een invoerveld staat, horen alle toetsen bij het antwoord: spatie
  // en 1-4 mogen dan geen actie uitvoeren. Enter submit via het formulier,
  // Escape onthult het antwoord. Dit geldt ook voor cloze-modus.
  if (state.app.querySelector('#type-input, #cloze-input')) {
    if (e.key === 'Escape') {
      state.revealed = true;
      state.typingFeedback = 'none';
      renderPracticeCardSafe();
      speakRevealedAnswer();
    }
    return;
  }

  // Geen globale sneltoetsen terwijl de gebruiker in een ander tekstveld typt.
  const target = e.target as HTMLElement | null;
  if (
    target &&
    (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
  ) {
    return;
  }

  if (e.code === 'Space') {
    e.preventDefault();
    if (!state.revealed) {
      state.revealed = true;
      state.typingFeedback = 'none';
      renderPracticeCardSafe();
      speakRevealedAnswer();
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

// Snel verder na de samenvatting: Enter (of spatie) herstart de sessie.
// De knop zelf heeft focus; daar handler de native click dit al (geen dubbele actie).
document.addEventListener('keydown', (e) => {
  if (state.view !== 'practice' || !state.showSummaryView || !state.session) return;
  const target = e.target as HTMLElement | null;
  if (target?.closest?.('#btn-continue')) return;
  if (e.key === 'Enter' || e.code === 'Space') {
    e.preventDefault();
    continueSession();
  }
});

// Audio toets A (ook buiten typ-modus)
document.addEventListener('keydown', (e) => {
  if (state.view !== 'practice' || !state.current) return;
  // Niet uitspreken als de gebruiker aan het typen is in een inputveld
  const target = e.target as HTMLElement | null;
  if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
  if (
    e.key.toLowerCase() === 'a' &&
    !e.altKey &&
    !e.ctrlKey &&
    !e.metaKey &&
    state.settings.audioEnabled
  ) {
    speakEs(
      state.revealed
        ? `${personEs(state.current.person)} ${state.current.form}`
        : state.current.verb.infinitive
    );
  }
});

// Herhaal de luisteropdracht met L (de herhaalknop heeft dezelfde actie).
document.addEventListener('keydown', (e) => {
  if (state.view !== 'practice' || state.revealed || !state.current) return;
  const target = e.target as HTMLElement | null;
  if (
    target &&
    (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
  ) {
    return;
  }
  if (
    e.key.toLowerCase() === 'l' &&
    !e.altKey &&
    !e.ctrlKey &&
    !e.metaKey &&
    isListeningPromptActive()
  ) {
    e.preventDefault();
    speakCardPrompt(true);
  }
});

// ── Offline status ──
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
