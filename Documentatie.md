# Purrfecto — Technische documentatie

Dit document beschrijft de architectuur, code-structuur en technische beslissingen van Purrfecto. Bedoeld voor ontwikkelaars die aan het project willen bijdragen.

---

## Inhoudsopgave

1. [Architectuur](#architectuur)
2. [Code-structuur](#code-structuur)
3. [Domein-types](#domein-types)
4. [Conjugatie-engine](#conjugatie-engine)
5. [Spaced repetition](#spaced-repetition)
6. [State management](#state-management)
7. [Opslag & migratie](#opslag--migratie)
8. [Rendering & events](#rendering--events)
9. [Toegankelijkheid](#toegankelijkheid)
10. [Tests](#tests)
11. [CI/CD](#cicd)
12. [Extensie-gids](#extensie-gids)

---

## 1. Architectuur

Purrfecto is een **standalone SPA** (Single Page Application) gebouwd met Vite + TypeScript. Er is geen backend, geen database-server, geen accounts.

```
┌─────────────────────────────────────────────────────┐
│                   Browser (SPA)                      │
│  ┌──────────┐  ┌──────────┐  ┌──────────────────┐   │
│  │  Vite     │  │  TS      │  │  localStorage    │   │
│  │  dev/build│  │  strict  │  │  (settings+cards)│   │
│  └──────────┘  └──────────┘  └──────────────────┘   │
│  ┌──────────┐  ┌──────────┐  ┌──────────────────┐   │
│  │  Web     │  │  SM-2    │  │  CSV data        │   │
│  │  Speech  │  │  per card│  │  (verbs, sents)  │   │
│  └──────────┘  └──────────┘  └──────────────────┘   │
│  ┌──────────┐  ┌──────────┐  ┌──────────────────┐   │
│  │  espeak  │  │  Error   │  │  Kat-mascotte     │   │
│  │  WASM    │  │  boundary│  │  SVG illustraties │   │
│  └──────────┘  └──────────┘  └──────────────────┘   │
└─────────────────────────────────────────────────────┘
```

### Belangrijkste ontwerpbeslissingen

1. **Geen backend** — privacy-by-design, lage TCO, offline-capable
2. **SM-2 per kaart** (verb × tijd × persoon), niet per werkwoord — granulaire moeilijkheid
3. **Build-time content** — CSV → runtime parsing, geen runtime conjugatie-generatie
4. **Pure Rust-origin** — de TS-engine is afgeleid van een eerder Rust-prototype (gearchiveerd)
5. **Event delegation** — één click/change listener op de container, geen per-element listeners
6. **SR-state only opslag** — alleen SR-state velden in localStorage (v2), rest on-demand gereconstrueerd
7. **Hybrid audio** — kiesbaar Web Speech-stemmetje met espeak-ng als betrouwbare fallback
8. **Peninsulair Spaans** — de app richt zich op het Spaans zoals in Spanje gesproken wordt (vosotros, es-ES uitspraak). Latijns-Amerikaanse varianten (ustedes, vos) zijn niet inbegrepen.

---

## 2. Code-structuur

```
src/
├── types.ts           # Domein-types, UserSettings, DEFAULT_SETTINGS, APP_NAME, APP_VERSION, STORAGE_VERSION
├── state.ts           # Gedeelde mutable state (state-object)
├── storage.ts         # IndexedDB (primair), localStorage-cache, schema-migratie, export/import
├── storageFootprint.ts # SR-state, byte-schatting, opslagbudgetten en importlimieten
├── tabSync.ts         # Cross-tab-staleness via BroadcastChannel + localStorage
├── insights.ts        # Lokale, niet-verzonden inzichten + dagelijkse activiteit voor trends
├── data.ts            # CSV-parser, TENSES, parseVerbs, parseSentences, ExampleSentence
├── formalRules.ts     # Formele grammaticale regels, conjugation tables, irregular participles
├── audio.ts           # Hybrid audio: gekozen Web Speech-stem + espeak-ng (WASM)
├── speechVoices.ts    # Spaanse stemmen filteren/sorteren, resolutie en normalizeVoiceChoice
├── cards.ts           # Werkwoorden laden, kaarten bouwen, persoonsbewust zinnen koppelen
├── sentenceFrames.ts  # Frame-families, TENSE_PLANS, frame-parser en zingenerator
├── settingsUpdate.ts  # Gecentraliseerde, asynchrone instellingswijzigingen (coalescing)
├── lookup.ts          # Werkwoordzoeker + generatie van alle tijden/personen
├── queue.ts           # Wachtrijbeheer, nextCard, gradeCurrent, refillQueue
├── transition.ts      # Expliciete grade-transitie (begin/annuleer/herstel/plan kaartwissel)
├── session.ts         # Sessie-statistieken
├── sessionState.ts    # Herstelbare oefenstaat (queue, later-bucket, huidige kaart, tellers)
├── accents.ts         # Gedeelde sneltoetsen voor Spaanse accenten + invoeglogica op de caret
├── dialog.ts          # Toegankelijke bevestigingsdialog met preview (native <dialog>)
├── dataSafety.ts      # Herstelpunt, preview en undo voor import/reset
├── typing.ts          # Typ-logica, normalisatie, Levenshtein, submitTyped, submitCloze
├── revealSpeech.ts    # Gedeelde uitspraak van de correcte vorm bij onthullen
├── listenSpeech.ts    # Luisteropdracht (persoon + infinitief), auto-uitspraak en herhaalknop
├── installPrompt.ts   # Uitgesteld PWA-installprompt, iOS-uitleg, cooldown na afwijzing
├── placement.ts       # Diagnostische plaatsingstest: vragen, sessie, scoring en advies als tekst
├── placement.test.ts  # Unit tests (vragen vs. engine, opties, scoring, sessie en adviestekst)
├── renderer.ts        # HTML-generatie: render, renderPractice(CardSafe), renderSettings, renderStats, renderTables, renderAbout
├── events.ts          # Event delegation, keyboard handlers, offline-status
├── main.ts            # Init: loadVerbs → loadSentences → buildCards → restoreSessionState → render/nextCard
├── style.css          # Styling (thema, responsive, toegankelijkheid, animaties)
├── setupTests.ts      # DOM + localStorage mock voor Vitest
├── typing.test.ts     # Unit tests (typing, normalisatie, feedback, mood, accent-sneltoetsen, uitspraak bij onthullen)
├── revealSpeech.test.ts # Unit tests (uitspraaktekst en de twee schakelaars)
├── transition.test.ts # Unit tests (annuleren en herstel van de kaartwissel)
├── formalRules.test.ts # Unit tests (haber/hay en subjuntivo-triggers in de uitleg)
├── dataSafety.test.ts # Unit tests (preview, herstelpunt, undo)
├── storage.test.ts    # Unit tests (opslag, IDB-fallback, migratie, import)
├── insights.test.ts   # Unit tests (tijd tot eerste kaart, views, sessies, dagactiviteit, reset)
├── cards.test.ts      # Unit tests (kaartopbouw, person-herstel, persoonsfiltering, CSV-merge)
├── cloze.test.ts      # Unit tests (cloze-gat: hele woorden en pariteit met de oude regex)
├── sentenceFrames.test.ts # Unit tests (frames, personenregels, generator, pilotdata)
├── data.test.ts       # Unit tests (data-consistentie)
├── session.test.ts    # Unit tests (grading, later-bucket, transitie-state)
├── activeTime.ts      # Actieve oefentijd: heartbeat, idle-drempel, cap, pauzes en formattering
├── activeTime.test.ts # Unit tests (actieve tijd, idle, cap, pauzes, dagelijkse aggregatie)
├── sessionState.test.ts # Unit tests (herstel van oefenstaat, later-bucket, dagwissel)
├── queue.test.ts      # Unit tests (wachtrijrotatie, tijd/persoon-mix, later-bucket, overgangssnelheid)
├── settingsUpdate.test.ts # Unit tests (coalescing van settings-writes en kaartopbouw)
├── idbQueue.test.ts   # Unit tests (geserialiseerde IndexedDB-writes)
├── importLimits.test.ts # Unit tests (importlimieten en normalisatie)
├── tabSync.test.ts    # Unit tests (cross-tab markering en fallback)
├── stats.test.ts      # Unit tests (consistentie van juist-definitie en streak in de export)
├── lookup.test.ts     # Unit tests (accentloos zoeken, ranking, tijdgeneratie)
└── engine/
    ├── conjugation.ts         # ConjugationEngine (regelmatig + stamveranderingen + samengesteld + onregelmatig)
    ├── conjugation.test.ts    # Unit tests (-ir sterke stam, spellingwissels en uitleg)
    ├── conjugationCases.ts    # 451 regressiecases als data (invoer + verwachte vorm)
    ├── conjugationCases.test.ts # Vitest it.each over alle engine-cases (451)
    ├── irregular.ts           # 15 volledig onregelmatige werkwoorden + 45 onregelmatige participia
    ├── spacedRepetition.ts   # SM-2 algoritme
    └── spacedRepetition.test.ts  # Unit tests (SM-2)
```

Buiten `src/`:

```
scripts/audit.ts      # Consistentie-audit van data, tijden, regels en beide zinnenbestanden (42 checks)
scripts/audit-storage.ts # Worst-case footprint en opslag-acceptatiecriteria (5 checks)
scripts/coverage-analysis.ts # Zin-/clozedekking per tijd over alle 34 tijden
scripts/generateSentences.ts # CSV-export van de frame-generator
scripts/golden_forms.csv # Handmatige golden answer key (27 kritieke vormen)
scripts/goldenForms.ts   # Loader en checker voor de golden key
scripts/goldenForms.test.ts # Unit tests voor de golden key (2)
tests/e2e/            # Playwright end-to-end tests (o.a. outcomes.spec.ts)
```

### Module-verantwoordelijkheden

| Module | Verantwoordelijkheid | Afhankelijkheden |
|--------|---------------------|------------------|
| `types.ts` | Types, enums, constanten | — |
| `state.ts` | Gedeelde mutable state | `types.ts`, `storage.ts` |
| `storage.ts` | IndexedDB-primary, localStorage-cache, migratie, export/import, dev-diagnose | `types.ts`, `storageFootprint.ts` |
| `storageFootprint.ts` | SR-state, byte-schatting, budgetconstanten en importlimieten | `types.ts` |
| `tabSync.ts` | Markeert een tabblad als verouderd bij gedeelde writes in andere tabbladen; reload-melding | — |
| `liveRegion.ts` | Permanente, visueel verborgen live region buiten `#app` voor typfeedback, kaartwissels en het bereikte dagdoel | — |
| `data.ts` | CSV parsing, TENSES, ExampleSentence | `types.ts` |
| `formalRules.ts` | Formele regels, conjugation tables, irregular participles | — |
| `audio.ts` | Hybrid audio: resolutie van de gekozen stem, voorbeeldknop, Web Speech + espeak-ng | `@spelling-creator/spellophone`, `speechVoices.ts`, `state.ts` |
| `speechVoices.ts` | Spaanse stemmen uniek/sorteren, keuze resolutie en validatie van opgeslagen keuzes | `types.ts` |
| `cards.ts` | Werkwoorden laden, kaarten bouwen, persoonsbewust zinnen koppelen | `types.ts`, `engine/*`, `data.ts`, `cloze.ts`, `storage.ts`, `state.ts` |
| `sentenceFrames.ts` | Frame-parser, tijd→familie-planning, Spaanse/Nederlandse templates en cloze-generator | `data.ts`, `engine/conjugation.ts`, `types.ts` |
| `settingsUpdate.ts` | Eén asynchroon updatepad voor instellingen; coalescet persist en kaartopbouw | `state.ts`, `storage.ts`, `cards.ts`, `queue.ts`, `renderer.ts`, `tabSync.ts` |
| `lookup.ts` | Werkwoordzoeker en volledige vervoeging per werkwoord | `types.ts`, `data.ts`, `engine/conjugation.ts` |
| `insights.ts` | Lokale inzichten en dagactiviteit (gebufferd, 30 dagen), inclusief actieve oefentijd | `types.ts`, `state.ts`, `storageErrors.ts` |
| `activeTime.ts` | Actieve oefentijd meten (5 s tick, 45 s idle-drempel, 30 s cap), pauzeren bij samenvatting/verborgen tab/navigatie en formatteren | `state.ts`, `insights.ts` |
| `storageErrors.ts` | Centrale, gedempte opslagfoutmelding en eerlijke fouttekst | — |
| `queue.ts` | Wachtrij met vaste buffer (200), rotatie, later-interleave, grading, SR-opslag, persistente focus-selectie | `types.ts`, `engine/spacedRepetition.ts`, `storage.ts`, `state.ts`, `session.ts`, `renderer.ts`, `transition.ts`, `sessionState.ts`, `tabSync.ts`, `liveRegion.ts` |
| `transition.ts` | Expliciete grade-transitie; annuleerbaar bij render/view-wissel, met direct herstel in de oefenview | `state.ts` |
| `session.ts` | Sessie-statistieken, vaste doel-top-up bij `Verder oefenen`, start/stop actieve tijd | `types.ts`, `state.ts`, `queue.ts`, `renderer.ts`, `insights.ts`, `activeTime.ts`, `tabSync.ts`, `liveRegion.ts` |
| `sessionState.ts` | Herstelbare oefenstaat: wachtrij, later-bucket, focus-selectie, huidige kaart en tellers | `state.ts`, `insights.ts`, `storageErrors.ts` |
| `accents.ts` | Sneltoets-tabel (Alt+letter), `aria-keyshortcuts` en invoegen op de caret | — |
| `dialog.ts` | Native `<dialog>` met preview, Escape/Annuleren en bevestigen | — |
| `dataSafety.ts` | Preview van import/reset, herstelpunt in IDB, undo-knop-data | `state.ts`, `storage.ts`, `insights.ts`, `sessionState.ts` |
| `typing.ts` | Typ-logica, normalisatie, Levenshtein, submitTyped, submitCloze | `types.ts`, `state.ts`, `queue.ts`, `renderer.ts`, `revealSpeech.ts`, `liveRegion.ts` |
| `revealSpeech.ts` | Één gedeelde uitspraak van persoon + correcte vorm bij onthullen, met de twee audioshakelaars | `types.ts`, `state.ts`, `audio.ts` |
| `listenSpeech.ts` | Opdrachttekst (persoon + infinitief), automatische uitspraak bij nieuwe kaart en herhaalknop; cloze-uitzondering | `types.ts`, `state.ts`, `audio.ts` |
| `installPrompt.ts` | Bewaart `beforeinstallprompt`, toont knop of iOS-uitleg, cooldown van 7 dagen na afwijzing; `appinstalled` verbergt de UI | `renderer.ts`, `events.ts`, `main.ts` |
| `renderer.ts` | HTML-generatie: render, renderPractice, renderPracticeCardSafe, renderSettings, renderStats, renderTables, renderAbout | `types.ts`, `data.ts`, `formalRules.ts`, `engine/spacedRepetition.ts`, `lookup.ts`, `insights.ts`, `state.ts`, `events.ts`, `accents.ts` |
| `events.ts` | Event delegation, keyboard handlers, gericht oefenen, offline-status | `types.ts`, `data.ts`, `storage.ts`, `state.ts`, `renderer.ts`, `queue.ts`, `session.ts`, `typing.ts`, `audio.ts`, `cards.ts`, `settingsUpdate.ts`, `lookup.ts`, `insights.ts`, `transition.ts`, `sessionState.ts`, `accents.ts`, `tabSync.ts` |
| `main.ts` | Init-orchestration, herstel van oefenstaat, reload-melding bij stale tabblad | `cards.ts`, `queue.ts`, `state.ts`, `audio.ts`, `renderer.ts`, `insights.ts`, `sessionState.ts`, `tabSync.ts` |

---

## 3. Domein-types

### Verb
```typescript
interface Verb {
  id: number;
  infinitive: string;        // bijv. "hablar"
  translation_nl: string;     // bijv. "spreken"
  group: number;             // 1=-ar, 2=-er, 3=-ir, 4=irregular/reflexive
  irregularity_type: string | null;  // regular, go_verb, zc_verb, gir_verb, stem_change_e_ie, etc.
  frequency_rank: number;    // 1 = meest frequent; uniek en aaneengesloten 1..N
  is_pro: boolean;          // pro-only werkwoord
}
```

**Taxonomie van `irregularity_type`:** `go_verb` beschrijft alléén de 1e persoon presente op `-go`; de overige vormen van die werkwoorden komen uit de onregelmatige tabellen in `src/engine/irregular.ts`. De expliciete tags `zc_verb` (c→zc), `gir_verb` (g→j), `uir_verb` (-uy-), `ducir_verb` (-j-stam) en `guar_verb` (gu→gü) beschrijven een spellingspatroon; de vormen worden afgeleid door `applyOrthography()` en de -ducir-stamregel, niet door de tag zelf. `go_verb_zc` en `stem_change_e_ie_zc` blijven als legacy gecombineerde tags herkend. De tags zijn dus beschrijvend en voorspellen niet het volledige paradigma; `errorCategory()` in `src/data.ts` vertaalt ze naar de statistiekcategorieën.

### Tense
```typescript
interface Tense {
  id: number;
  mood: string;              // indicativo, subjuntivo, imperativo, gerundio
  name_es: string;           // Spaanse naam
  name_nl: string;           // Nederlandse naam
  sort_order: number;
  is_pro_only: boolean;
  level: TenseLevel;         // A1 | A2 | B1 | B2 | C1 | C2
  register: TenseRegister;   // algemeen | formeel | literair
}
```

`level` en `register` maken van de tijdkeuze een leerlijn. `tenseLabel()` levert de korte badge (`B1`, `C2 · literair`); `is_pro_only` blijft de harde PRO-gate en is niet gelijk aan niveau — zo is het `-ra`-imperfectum (id 7) bijvoorbeeld B1 maar toch PRO-only in de app. De literair gelabelde tijden zijn 16, 17, 18, 25, 30, 32 en 33: subjuntivo futuro(-perfecto), pretérito anterior en de `-se`-vormen. `STANDARD_TENSE_IDS` (`src/types.ts`) bevat de negen A1–B1-kerntijden en is de enige bron voor zowel `DEFAULT_SETTINGS` als de knop *Standaard A1–B1*. Dit is een preset, geen nieuwe instelling: `STORAGE_VERSION` blijft 4 en bestaande gebruikers houden hun keuze.

`Leerlijn-voorstel.md` beschrijft de aparte didactische volgorde naast deze catalogusvolgorde: een `stage` (introductie) en `mastery` (beheersing) per tijd, inclusief de argumentatie en een volledige mapping van de 34 tijden. De sortering is toegepast in `renderSettings()` via `byLearningOrder()` (stage → mastery → `sort_order`); `lookup.ts` blijft op `sort_order` sorteren. De bronarray `TENSES`, de zichtbare `level`-badge, `STANDARD_TENSE_IDS` en de PRO-gate blijven ongewijzigd; de gestage sets in het voorstel zijn nog niet geïmplementeerd.

### Card
```typescript
interface Card {
  key: string;               // `${verbId}:${tenseId}:${person}`
  verb: Verb;
  tense: Tense;
  person: Person;            // 1=yo, 2=tú, 3=él, 4=nosotros, 5=vosotros, 6=ellos
  form: string;              // correct antwoord
  explanation: string;       // Nederlandse uitleg
  formalExplanation?: string; // formele grammaticale uitleg
  sentence_es?: string;      // voorbeeldzin in Spaans
  sentence_nl?: string;      // Nederlandse vertaling
  is_cloze?: boolean;        // cloze-modus actief
  cloze_answer?: string;     // correcte vorm voor cloze
  easeFactor: number;        // SM-2: 1.3–2.5+
  intervalDays: number;      // SM-2: dagen tot volgende review
  repetitions: number;      // SM-2: aantal correcte herhalingen
  lastReviewed: number | null; // epoch ms
  nextReview: number;       // epoch ms
  totalCorrect: number;
  totalIncorrect: number;
  streakCorrect: number;
}
```

### UserSettings
```typescript
interface UserSettings {
  enabledTenseIds: number[];  // ingeschakelde tijden
  includeReflexive: boolean;
  proOnly: boolean;          // pro-werkwoorden tonen
  dailyGoal: number;         // kaarten per dag
  theme: 'light' | 'dark' | 'system';
  autoBackupEnabled: boolean; // houd ook een begrensde localStorage-cache bij (IDB is altijd primair)
  practiceMode: PracticeMode; // reveal | type | listen | dictate (was: typingMode-boolean)
  listenSubtitles: boolean;  // toon de uitgesproken opdracht als ondertitel
  audioEnabled: boolean;
  autoSpeakOnReveal: boolean; // correcte vorm automatisch uitspreken bij onthullen
  speechVoice: SpeechVoiceChoice; // auto | fallback | { kind: 'named', name, lang }
  showSentences: boolean;    // voorbeeldzinnen tonen
  clozeMode: boolean;        // cloze-modus (invuloefening)
  currentStreak: number;
  longestStreak: number;
  lastPracticeDate: string;  // YYYY-MM-DD
  storageVersion: number;    // schema-versie voor migratie
}
```

### Constanten
```typescript
export const APP_NAME = 'Purrfecto';
export const APP_VERSION = '0.4.3';
export const STORAGE_VERSION = 4;
```

---

## 4. Conjugatie-engine

### Bestand: `src/engine/conjugation.ts`

De engine genereert vervoegingen voor alle 34 tijden (ids 1–34). De flow:

1. **Gerundio / progresieve tijden** → gerundio, eventueel met reflexief pronomen
2. **Futuro próximo** → `ir` in het presente + `a` + infinitief (voy a hablar, vais a lavaros)
3. **Samengestelde tijden** → `haber` + participio (he hablado, había comido)
4. **Subjuntivo futuro** → stam uit pretérito indefinido 3pl (hablaron → hablare, habláremos)
5. **Volledig onregelmatige werkwoorden** → lookup in `irregular.ts` tabellen
6. **Imperativo** → "no" + subjuntivo presente (negativo) of stam + enclitisch pronomen
7. **Regelmatige werkwoorden** → stam + uitgangen per groep (-ar, -er, -ir)

Reflexieve pronomen (`me`, `te`, `se`, `nos`, `os`) worden door de engine toegevoegd; bij het futuro próximo staan ze enclitisch achter de infinitief (`voy a lavarme`). De eind-`r` van de infinitief blijft daarbij staan (`vais a lavaros`, niet `vais a lavaos`). In de gebiedende wijs vervalt de `r` wél (`lavaos`) — dat is een aparte codepath. `haber` heeft geen imperatief: de engine geeft voor `imperativo_afirmativo`, de pronominaal-variant en `imperativo_negativo` geen vorm terug. De UI toont alleen de gegenereerde vorm.

### Stamveranderingen

| Type | Voorbeeld | Beschrijving |
|------|-----------|-------------|
| e→ie | pensar → pienso | e → ie in de stam (niet nosotros/vosotros) |
| o→ue | poder → puedo | o → ue in de stam (niet nosotros/vosotros) |
| e→i | pedir → pido | e → i in de stam (niet nosotros/vosotros) |
| u→ue | jugar → juego | u → ue in de stam (niet nosotros/vosotros) |
| o→u | dormir → durmió | o → u in 3s/3p van de indefinido |
| go | tener → tengo | -go vervoeging in 1e persoon presente |
| zc | conocer → conozco | c → zc in de 1e persoon presente |
| gu→g | seguir → sigo | gu → g en e → i voor 1e persoon presente |

In het **subjuntivo presente** geldt de algemene regel "geen verandering in nosotros/vosotros" alleen voor `-ar`- en `-er`-werkwoorden (`pensemos`, `volváis`). Bij `-ir`-werkwoorden gebruiken 1p/2p wél de sterke stam: `pedir → pidamos/pidáis`, `dormir → durmamos/durmáis`, `servir → sirvamos/sirváis`, `mentir → mintamos/mintáis`. De uitleg in de UI noemt dit verschil expliciet. In het pretérito indefinido en het subjuntivo imperfecto geldt de e→i/o→u verandering zoals hierboven beschreven in alle relevante personen.

### Spellingwissels

Naast stamveranderingen past `applyOrthography()` in `src/engine/conjugation.ts` zeven spellingwissels toe. Ze zijn geen extra stamverandering maar een klankbehoudende herschrijving: de letter verandert, de uitspraak blijft gelijk.

| Wissel | Voorbeeld | Wanneer |
|--------|-----------|---------|
| c → qu | buscar → busqué | vóór `e` |
| g → gu | pagar → pagué | vóór `e` |
| z → c | empezar → empecé | vóór `e` |
| gu → gü | averiguar → averigüé | vóór `e` |
| g → j | coger → cojo, coja | vóór `a`/`o` |
| c → zc / z | conocer → conozco, ejercer → ejerzo | vóór `a`/`o`, na klinker/medeklinker |
| qu → c | delinquir → delinco, delinca | vóór `a`/`o` (`adquirir` is hier geen voorbeeld: dat heeft `adquiero`, `adquiera`) |

De wissel treedt alleen op in de 1e persoon van het pretérito indefinido, in het subjuntivo presente en in het imperativo afirmativo. Daarom blijft het bij `coges` en `cogió` bij `g`. `applyOrthography()` geeft naast de aangepaste stam ook een korte uitleg en een sleutel voor de formele regel terug; de engine voegt beide toe aan respectievelijk `explanation` en `formalExplanation`:

> `coger: stam "cog" + o. g vóór a/o → j: cojo.`

De spellingwissel wordt vóór het opbouwen van de uitleg toegepast. Daardoor kloppen ook voorbeeldvormen in gecombineerde uitleg — `empezar → empiece` in plaats van het vroegere `empieze`. `baseStem` houdt de abstracte stam vast voor de algemene `stam "…" + uitgang`-tekst; de definitieve stam wordt gebruikt in voorbeeldvormen. Regressietests in `src/engine/conjugation.test.ts` en `src/formalRules.test.ts` bewaken dit.

### Samengestelde tijden

Samengestelde tijden (perfecto, pluscuamperfecto, futuro perfecto, condicional perfecto) worden gegenereerd als `haber` + participio:

- `COMPOUND_TENSE_MAP` koppelt de tenseKey aan de juiste `haber`-tijd
- `getIrregularParticiple()` geeft onregelmatige participia terug (hecho, dicho, sido, enz.)
- `getParticiple()` berekent regelmatige participia (-ado, -ido), met ondersteuning voor reflexieve werkwoorden (lavarse → lavado)

### Onregelmatige werkwoorden (15)

| Werkwoord | Participio | Bijzonderheden |
|-----------|-----------|----------------|
| ser | sido | Volledig onregelmatig |
| estar | estado | Volledig onregelmatig |
| ir | ido | Volledig onregelmatig |
| haber | habido | Hulpwerkwoord voor perfecto-tijden; uitleg noemt ook `hay` en `hay que + infinitief`; geen imperatief |
| hacer | hecho | hago, hice, haré, haga |
| decir | dicho | digo, dije, diré, diga |
| poder | podido | puedo, pude, podré, pueda |
| querer | querido | quiero, quise, querré, quiera |
| saber | sabido | sé, supe, sabré, sepa |
| poner | puesto | pongo, puse, pondré, ponga |
| salir | salido | salgo, salí, saldré, salga |
| traer | traído | traigo, traje, traeré, traiga |
| ver | visto | veo, vi, veré, vea |
| oír | oído | oigo, oí, oiré, oiga |
| leer | leído | leo, leí, leeré, lea |

### Onregelmatige participia (45)

abierto, bendito, compuesto, contradicho, corrupto, cubierto, descompuesto, descubierto, deshecho, devuelto, dispuesto, encubierto, envuelto, escrito, estado, expuesto, frito, habido, hecho, dicho, ido, impreso, impuesto, leído, maldito, muerto, oído, opuesto, podido, predicho, propuesto, puesto, querido, resuelto, revuelto, roto, sabido, salido, satisfecho, sido, supuesto, traído, visto, vuelto

### Formele grammaticale regels

`src/formalRules.ts` bevat:
- **`TENSE_RULES`** — formele beschrijving van 34 tijden, inclusief subjuntivo-triggers (`espero que`, `para que`, `ojalá`, `si` bij irreële voorwaarden) en de perifrastische `ir + a + infinitief` van het futuro próximo
- **`STEM_CHANGE_RULES`** — formele beschrijving van 8 stamveranderingstypes
- **`ORTHOGRAPHY_RULES`** — zeven klankbehoudende spellingwissels (c→qu, g→gu, z→c, gu→gü, g→j, c→zc/z en qu→c), door de engine toegevoegd aan `formalExplanation`
- **`IRREGULAR_PARTICIPLE_RULES`** — overzicht van 45 onregelmatige participia
- **`EXAMPLE_CONJUGATION_TABLES`** — 22 statische vervoegingstabellen, waaronder futuro próximo met een reflexieve groep (`voy a lavarme`, `vais a lavaros`)

### Frame-gebaseerde zingeneratie

De handmatige zinnen in `example_sentences.csv` (364 regels) dekken 2,5% van de kaarten onder de 9 standaardtijden. Om dat structureel op te lossen zonder duizenden losse zinnen te schrijven, genereert `src/sentenceFrames.ts` cloze-zinnen uit **frames**.

**Review-eenheid** is het frame per werkwoord, niet de losse zin. Eén frame bevat:

- `comp_es` / `comp_nl` — één Spaans en één Nederlands complement (`español todos los días` / `Spaans elke dag`);
- vier Nederlandse principal parts: `nl_inf`, `nl_part`, `nl_aux_inf` en de gebiedende wijs `nl_imp`;
- drie persoonsreeksen van zes (`nl_present`, `nl_past`, `nl_aux`) in de volgorde yo, tú, él/ella, nosotros, vosotros, ellos/ellas;
- `nl_modal` voor hulpwerkwoorden als `poder`/`querer`, waarvoor de progressieve Nederlandse templates een finite vorm gebruiken ("Ik kan helpen" in plaats van "Ik ben helpen aan het kunnen").

**Negen labels in zeven families** dekken alle 34 tijden:

| Familie | Tijd-ids | Spaans patroon | Bijzonderheid |
|---|---|---|---|
| F1 | 1, 2, 3, 4, 5, 34 | `{vorm} {comp}` | indicatief simpel + futuro próximo |
| F2 | 9, 10, 11, 12, 25 | `{vorm} {comp}` | `haber` + participio |
| F3a | 6, 13, 16, 30 | `Espero que {vorm} {comp}` | trigger in het heden |
| F3b | 7, 14, 17, 18 | `Esperaba que {vorm} {comp}` | trigger in het verleden, ook in de Nederlandse vertaling |
| F4a | 19, 20, 21, 22, 26, 31 | `{vorm} {comp}` | progressief indicatief |
| F4b | 23, 24, 32, 33 | `Espero que`/`Esperaba que {vorm} {comp}` | progressief subjuntivo, auxiliair staat in het Nederlands achteraan |
| F5 | 8, 15 | `{vorm} {comp}` | geen yo; negatieve vorm bevat al `no` |
| F6 | 28, 29 | `{vorm}` | alleen tú; clitic zit in de vorm, geen dubbel object |
| F7 | 27 | `Estoy {vorm} {comp}` | gerundium met finite anchor |

De koppeling ligt centraal in `TENSE_PLANS`: tijd-id → familie → Nederlandse template. De Spaanse vorm komt altijd uit `ConjugationEngine`, inclusief de clitica van reflexieve en pronominale werkwoorden. Daardoor is de cloze-match betrouwbaar ook bij meerdere woorden (`voy a hablar`) en bij vormen met een pronomen (`háblame`).

`public/content/sentence_frames.csv` bevat frames voor de 300 frequentste werkwoorden; `scripts/generateSentences.ts` (`npm run generate:sentences`) schrijft 56.100 regels naar het aparte `example_sentences.generated.csv`. De loader in `cards.ts` voegt beide bestanden samen; `pickSentence()` filtert op `person_id` en valt in cloze-modus alleen terug op een gewone zin, nooit op een cloze-zin van een andere persoon. Oude zinnen zonder `person_id` blijven persoononafhankelijk.

De audit controleert 9 velden, geldige `person_id`/`family`/`tense_id`, overeenkomst met `TENSE_PLANS`, geen placeholders en een cloze-vorm die als heel woord in de zin staat. `npm run audit:coverage` rapporteert de dekking over alle 34 tijden: met de huidige catalogus 56.107/124.717 kaarten (45,0%) van een zin voorzien. Sinds de drempelcheck in `scripts/coverageThreshold.ts` faalt de audit met exitcode 1 als de afgeronde zinsdekking onder 45,0% zakt — gemeten op het totaal, op de niet-PRO/PRO-groepen en op elk van de 34 tijden afzonderlijk.

De gegenereerde CSV (6,12 MiB) is inmiddels groter dan Workboxes standaardlimiet van 2 MiB per precache-bestand. `vite.config.ts` verhoogt `workbox.maximumFileSizeToCacheInBytes` daarom naar de gedeelde constante `MAX_PRECACHE_BYTES` (8 MiB) in `scripts/precacheLimit.ts`; `scripts/audit.ts` controleert met dezelfde constante dat de CSV binnen die limiet blijft. Zonder beide maatregelen valt het bestand uit de service worker en zijn cloze-zinnen offline niet beschikbaar. `npm run build` toont de uiteindelijke precache-omvang (nu 18 entries, 8001,29 KiB).

---

## 5. Spaced repetition

### Bestand: `src/engine/spacedRepetition.ts`

SM-2 algoritme per kaart. Parameters:

| Parameter | Beschrijving |
|-----------|-------------|
| `easeFactor` | 1.3–2.5+, start 2.5 |
| `intervalDays` | Dagen tot volgende review (0, 1, 3, 7, 14, ...) |
| `repetitions` | Aantal correcte herhalingen |
| `streakCorrect` | Huidige streak van **vlot** juiste antwoorden (alleen Good/Easy; reset bij Hard/Again) |
| `totalCorrect` / `totalIncorrect` | Totaal juist/fout, waarbij "juist" = alles behalve Again |
| `lastReviewed` | Epoch ms van laatste review |
| `nextReview` | Epoch ms van volgende review |

### Grading

| Grade | Waarde | Effect |
|-------|--------|--------|
| Again | 0 | Reset repetitions, interval 0, nextReview = now; kaart gaat naar de `laterQueue` en telt niet mee voor het dagdoel |
| Hard | 1 | interval × 1.2, repetitions++, streak reset, telt als juist |
| Good | 2 | interval × easeFactor, repetitions++, streak++, telt als juist |
| Easy | 3 | interval × easeFactor × 1.3, repetitions++, streak++, telt als juist |

**Canonieke juist-definitie:** `juist`/`correct` betekent in kaarttotalen, sessie,
dagactiviteit, trends en stats-export hetzelfde: *alles behalve `Again`*. `Hard`
is SM-2 q=3 en dus een slagingsgrade (q ≥ 3). De strengere "vlot juist"-maat
(Good/Easy) staat los daarvan en is alleen zichtbaar via de aparte `good`/`easy`-
tellers en de per-kaart `streakCorrect`. De "beste streak" in de UI en export
komt uit `settings.longestStreak` (oefendagen op rij), niet uit een kaart.

In de sessiesamenvatting rekent `sessionAccuracyPercent(correct, again)` het
percentage juist over **alle beoordelingen** (`correct + again`). De teller
`answered` telt daarentegen alleen antwoorden die voor het dagdoel meetellen;
het bijbehorende label is daarom "voor je doel". Het delen van `correct` door
`answered` gaf bij geslaagde herhalingen uit de later-bucket een percentage
boven de 100%.

`refillQueue()` vult een vaste werkbuffer van 200 kaarten (`QUEUE_REFILL_SIZE`,
onafhankelijk van het dagdoel) en selecteert round-robin één kaart per werkwoord.
Dat geldt inmiddels ook voor `hard`/`hardest`: binnen een werkwoord blijft de
ranking behouden (zwakste eerst / oudste `nextReview` eerst), maar de volgorde
van werkwoorden roteert mee. Daarbij verschuift de bewaarde `queueRotation`-
cursor, zodat een volgende vulling niet telkens uit dezelfde frequentste of
zwakste werkwoorden komt. Nieuwe kaarten hebben allen dezelfde `nextReview`;
`rotateNewCards()` draait dat gelijkwaardige blok per werkwoord op basis van de
werkwoordindex en de cursor. De eerste passage bevat daardoor een mix van tijden
en personen in plaats van 200× Presente/yo. Kaarten met uiteenlopende
vervaldatums behouden de volgorde "oudste eerst"; bij `hard`/`hardest` wordt de
ranking niet geroteerd. De cursor staat in de lokale oefenstaat
(`conjugato.sessionState`), niet in de gedeelde settings: een rotatie is geen
remote write. `frequency_rank` is een unieke, aaneengesloten volgorde (1..667),
zodat `(rank + offset) % (max + 1)` geen botsende rotatiesloten oplevert.

Kaarten uit de `laterQueue` ("Opnieuw") worden niet meer uitgesteld tot de hele
buffer leeg is. `nextCard()` wisselt na `LATER_INTERLEAVE_EVERY` (5) normale
kaarten één later-kaart in; de teller `sinceLaterCard` wordt mee bewaard. Alleen
als er géén normale kaarten beschikbaar zijn, komen later-kaarten achter elkaar.

Een expliciete focus-selectie (`state.focusCardKeys`) overschrijft de buffer:
alle nog onbeoordeelde kaarten worden in één keer geladen, zonder 200-kaartcap.
`gradeCurrent()` haalt de beoordeelde kaart uit de selectie, zodat `refillQueue()`
hem niet opnieuw aanbiedt; bij *Opnieuw* blijft de kaart via de later-bucket
wél terugkomen. De resterende selectie blijft over meerdere
`refillQueue()`-aanroepen en een herladen actief en eindigt als alle geselecteerde
kaarten zijn beoordeeld.

Het dagdoel heeft geen maximum meer; `dailyGoalTarget()` berekent het effectieve
doel als `dailyGoal + goalExtensions × GOAL_EXTENSION_SIZE` (vaste top-up van 10).
`Verder oefenen` verhoogt `goalExtensions` met één en laat `answered`, `correct`,
`good`, enz. intact. Bij een doel van 300 is het effectieve doel dus 310, 320,
330 — geen verdubbeling per klik.

### Ease factor update
```
easeFactor = max(1.3, easeFactor + 0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))
```

---

## 6. State management

### Bestand: `src/state.ts`

Centrale mutable state in één object:

```typescript
export const state = {
  app: document.getElementById('app')!,
  settings: storage.loadSettings(),
  verbs: [] as Verb[],
  sentences: new Map<number, ExampleSentence[]>(),
  cards: new Map<string, Card>(),
  queue: [] as Card[],
  laterQueue: [] as Card[],          // "Opnieuw"-kaarten, apart van het dagdoel
  currentFromLater: false,
  sinceLaterCard: 0,                 // normale kaarten sinds de laatste later-kaart
  focusCardKeys: null,               // actieve selectie vanuit de statistieken
  current: null as Card | null,
  revealed: false,
  typedAnswer: '',
  typingFeedback: 'none' | 'correct' | 'wrong' | 'close',
  view: 'practice' | 'settings' | 'stats' | 'tables' | 'about',
  feedbackAnim: '' | 'flash-ok' | 'shake',
  session: SessionStats | null,
  showSummaryView: false,
  isOnline: navigator.onLine,
  queueFilter: 'due' | 'all' | 'hard' | 'hardest',  // gespiegeld uit UserSettings, dus gepersisteerd
  listenersBound: false,
  tablesTab: 'indicativo' | 'subjuntivo' | 'imperativo' | 'participia',
  openTables: new Set<string>(),
  tableQuery: '',                    // zoekterm voor werkwoord-naslag
  selectedLookupVerbId: null,        // geselecteerd werkwoord in de detailweergave
  lookupIndex: 0,                    // actieve zoekresultaat bij pijltjestoetsen
};
```

Alle modules importeren `state` en muteren de eigenschappen direct. Dit is een simpele aanpak die werkt voor de huidige schaal.

---

## 7. Opslag & migratie

### Bestand: `src/storage.ts`

| Locatie | Inhoud |
|---------|--------|
| IndexedDB `purrfecto-backup`, store `cards` | **Source of truth**: per kaart één SR-state entry (key, easeFactor, intervalDays, repetitions, lastReviewed, nextReview, totalCorrect, totalIncorrect, streakCorrect) |
| IndexedDB store `settings` | `current` (spiegeling van `UserSettings`) en `meta` (`primaryMigrationDone`) |
| `localStorage` key `conjugato.settings` | Snel leesbare settings; bij verlies hersteld uit IndexedDB |
| `localStorage` key `conjugato.cards` | Begrensde cache (2 MB) en legacy-migratiepad; geen source of truth. Ongeldige elementen worden overgeslagen, lees-/formaatfouten gemeld via de centrale handler |

### Schema-migratie

- `STORAGE_VERSION` in `types.ts` (momenteel 4)
- v1 (volledige kaarten) → v2 (SR-state only) bij eerste load na update; de v1-detectie kijkt naar het eerste geldige object, zodat één defect element de migratie niet blokkeert
- v2 → IndexedDB-primair: `loadCardsWithFallback()` leest localStorage én de oude IDB-backup, voegt ze met `mergeCardMaps()` samen op basis van voortgang en schrijft kaarten, settings en `meta.primaryMigrationDone` in één transactie (`writeFullSnapshot()`)
- Alleen als IndexedDB onbereikbaar is, blijft de app op de localStorage-cache terugvallen (`mode: 'localstorage'` in de diagnose). `isFallbackStorage()` is het product-veilige signaal daarvoor: het is pas waar ná een echte controle, zodat er tijdens het laden geen valse waarschuwing verschijnt
- `migrateSettings()` converteert oude settings naar de huidige versie; `persistSettings()` schrijft ze direct naar localStorage en serieel naar IndexedDB, zodat een oudere snapshot een nieuwere nooit kan overschrijven
- `loadSettingsWithFallback()` gebruikt IndexedDB ook bij corrupte localStorage-JSON (bijv. ongeldige `enabledTenseIds`) en schrijft het herstelde resultaat terug naar localStorage
- `settingsUpdate.ts` is het enige updatepad voor instellingen vanuit de UI: snelle wijzigingen worden gecoalesceerd tot één settings-write en, voor tijden/PRO/reflexief, één kaartopbouw. Zolang er werk loopt toont Instellingen `Kaarten worden bijgewerkt…` met `aria-busy`

### Schrijfpad

- Alle IndexedDB-writes lopen serieel via `enqueueIdbWrite()` in `storage.ts`; ook een mislukte write houdt de keten in stand, zodat een oudere snapshot een nieuwere nooit kan overschrijven
- `saveCard(card, settings)` schrijft bij een grade alléén de gewijzigde kaart naar IDB (O(1) per antwoord) en werkt de begrensde cache bij; als de cache ontbreekt, wordt hij niet opnieuw opgebouwd uit één grade
- `saveCardsWithBackup()` (kaartopbouw, import, reset) schrijft de volledige Map eenmalig weg, samen met settings en metadata in één transactie; met `strict = true` laat het een IDB-fout doorslaan en raakt het localStorage niet aan, zodat een destructieve actie geen inconsistente tussenstaat achterlaat. Met de cache uit wordt die direct gewist, ook als de IDB-write nog wacht
- Worst-case: 667 × 34 × 6 = 136.068 kaarten ≈ 23,4 MB → past niet in localStorage; de cache wordt dan automatisch verwijderd
- `scripts/audit-storage.ts` bewaakt de 4 MB-drempel; `npm run audit:storage` rapporteert de worst-case
- Dev-only: `window.__purrfectoStorage()` geeft `{ mode, migrated, cards, localStorageBytes, cacheBytes, lastGradeWriteMs, cacheLimitBytes }`
- Productief signaal: bij een mislukte IDB-controle of -write toont `render()` de permanente `.storage-banner` met een **Exporteer voortgang**-knop (`#btn-storage-export`, zelfde downloadpad als de exportknop in Instellingen). De banner blijft staan bij kaartwissels en is geen live region: de eenmalige fout-toast kondigt de oorzaak al aan

### Export/Import

- `exportData()` genereert een JSON-bestand met version, `exportedAt`, settings, SR-state van kaarten en de lokale inzichten (flush van gebufferde dagactiviteit inbegrepen); nieuwe backups bevatten alléén SR-state, oudere backups met volledige kaartobjecten blijven importeerbaar
- `downloadBackup()` wordt zowel door de export-knop als door de herstelactie bij opslagfouten gebruikt
- Import wordt ondersteund via de instellingen (bestand selecteren → preview → importeren); aanwezige inzichten uit de backup worden mee teruggezet, oudere backups zonder dat veld blijven werken. `parseBackup()` normaliseert settings en SR-state; ongeldige velden vallen terug op veilige waarden. `previewBackup()` valideert eerst het formaat en leest `exportedAt` pas daarna; een ongeldige datum wordt als "Backup zonder datum" getoond
- `assertImportSize()` weigert bestanden groter dan 128 MB (`MAX_IMPORT_BYTES`) vóór `file.text()`. Daarnaast gelden limits van 300.000 kaarten, 64 tekens per sleutel en 64 tijd-ids; de preview parset JSON slechts één keer
- Vóór import en reset toont `dialog.ts` een preview (kaarten, beoordeelde kaarten, antwoorden, tijden/dagdoel) en maakt `dataSafety.ts` een herstelpunt. De volledige snapshot staat in IndexedDB-store `undo`; alleen lichte metadata (`conjugato.undoMeta`) staat in localStorage voor de undo-knop. Bij ontbrekende IDB is er een localStorage-fallback (`conjugato.undoBackup`).
- `saveUndoRecord()` geeft alleen succes terug als het record echt bereikbaar is; lukt de metadata of het record niet, dan wordt de vorige metadata hersteld en wordt de import/reset geannuleerd met een statusmelding
- Met `Ongedaan maken` in Instellingen worden settings, kaarten, inzichten en oefenstaat van vóór de laatste import/reset teruggezet. Het herstelpunt wordt pas verwijderd (`finalizeUndoSnapshot()`) ná een geslaagde `buildCards()` en persist; metadata en record moeten daarbij hetzelfde `savedAt`/`reason` hebben. Ontbrekende of corrupte metadata worden als inconsistentie behandeld: het herstelpunt wordt gewist en gemeld, zonder de oude staat terug te zetten.
- `exportStats()` neemt naast de aggregaties een `insights`-object op (`collectedLocally: true` + korte privacytoelichting); dezelfde lokale inzichten zitten ook in de gewone backup. Ze gaan alléén mee via door de gebruiker gestarte exports en worden nooit verstuurd.
- De stats-export bevat een `definities`-object dat `correct` (alles behalve Again, dus ook Hard) en `streak` (oefendagen uit de instellingen) verduidelijkt; de `summary.correct` gebruikt dezelfde maat als de kaarttotalen en `dailyActivity.correct`

### Meerdere tabbladen

- `src/tabSync.ts` luistert via `BroadcastChannel` (`conjugato-sync`, fallback: `conjugato.tabSync` in localStorage) naar schrijfopdrachten van andere tabbladen. Elke write markeert het eigen tabblad als bron; ontvangt een tabblad een vreemde write, dan wordt het als `verouderd` gemarkeerd
- `isBlockedByRemoteChange()` blokkeert daarna grading, `nextCard()`, `continueSession()`, gericht oefenen, settings-updates en undo/reset in dat tabblad. Het roept tegelijk de `blockedListener` aan, zodat een klik nadat de eerste toast is verdwenen wéér de `role="status"`-melding met **Opnieuw laden** toont (in `main.ts` gedempt tot één per 4 seconden). Er is bewust geen automatische merge
- Lokale inzichten én oefenstaat (`conjugato.sessionState`) tellen niet mee voor de invalidatie: `sessionState.ts` zendt geen broadcast meer uit en `tabSync.ts` negeert storage-events voor die sleutel. Ook de `queueRotation`-cursor van de wachtrij is hierop verplaatst. Bladeren — en zelfs het openen — van een tweede tab maakt de eerste daardoor niet onnodig verouderd
- Cache-hydratie (settings uit IndexedDB terug naar localStorage via `restoreSettingsCache()`) gebruikt de reden `cache`, die `tabSync.ts` negeert. De localStorage-fallback luistert alléén naar de sync-sleutel (`conjugato.tabSync`) — niet langer rechtstreeks naar `conjugato.settings`/`cards`/undo — omdat een directe check cache-hydratatie niet van een echte wijziging kan onderscheiden
- `flushOnExit()` slaat niets weg als het tabblad verouderd is, zodat een oude snapshot geen antwoorden uit een ander tabblad kan overschrijven

### Oefenstaat bij herladen

- `queueFilter` zit nu in `UserSettings` (met default `due`) en wordt door `initState()` naar `state.queueFilter` gespiegeld; obsolete of corrupte waarden worden bij migratie teruggezet naar `due`
- `src/sessionState.ts` bewaart `conjugato.sessionState` in localStorage: alleen kaartsleutels voor `queue`/`laterQueue` en de actieve `focusCardKeys`, plus huidige kaart, sessietellers (incl. `goalExtensions` en `activeMs`), `sinceLaterCard`, onthullings-/typstatus en samenvatting. De kaarten zelf komen uit de SR-state.
- `saveSessionState()` wordt aangeroepen bij elke kaartwissel, direct na een grade en bij `visibilitychange`/`pagehide`. Tijdens een grade-transitie wordt de huidige kaart als `null` bewaard, zodat een reload geen reeds beoordeelde kaart opnieuw toont.
- `restoreSessionState()` draait ná `buildCards()`; onbekende/ dubbele sleutels worden genegeerd. Alleen als er geen herstelde kaart of samenvatting is, roept `main.ts` nog `nextCard()` aan.
- `buildCards()` koppelt elke kaart aan een zin. `clozeSentence()` zoekt het woord nu met `indexOf` op lowercased strings in plaats van per kaart een Unicode-regex met lookbehind te bouwen en uit te voeren; de oude regex blijft alleen als fallback als `toLowerCase()` de tekenlengte verandert. In een lokale browser meting ging de tijd tot de eerste kaart daardoor van ~4,5 s naar ~0,7 s. `src/cloze.test.ts` bewaakt de gelijke uitvoer.
- Op een andere lokale dag blijven wachtrij, later-bucket en focus-selectie behouden, maar starten sessietellers, `sinceLaterCard`, typtekst en samenvatting weer bij nul. Reset en import wissen de opgeslagen oefenstaat.

### Lokale inzichten

- `src/insights.ts` bewaart `conjugato.insights` in localStorage: `appStartedAt`, `timeToFirstCardMs`, `viewCounts`, `sessionsStarted`, `sessionsEnded`, `lastSessionEndedIn`, `lastSessionAnswered`, `lastActivityAt` en `dailyActivity` (beoordelingen/juist/opnieuw/sessies/actieve oefentijd per lokale `YYYY-MM-DD`)
- `markAppStart()` vóór `initState()`, `markFirstCard()` nadat de eerste kaart is gerenderd (via `nextCard()` of de herstelde staat); audio-preload gebeurt daarna (lagere TBT)
- `recordView()` wordt aangeroepen bij echte view-navigatie; `recordSessionStart()` in `startSession()`; `recordSessionEnd()` één keer bij `visibilitychange`/`pagehide`
- `recordGradeActivity()` telt beoordelingen in-memory; `flushInsights()` schrijft gebundeld weg en ruimt op tot 30 dagen. Flush gebeurt bij het renderen van de statistieken, bij het verlaten van de pagina en vóór de stats- en backup-export — dus geen localStorage-write per kaart.
- `getDailyActivity(days)` vult lege dagen aan met nullen; `getInsights()` geeft een diepe kopie zodat callers de interne state niet kunnen muteren
- `resetInsights()` wordt aangeroepen bij “Reset voortgang”; corrupte of ontoegankelijke localStorage breekt de app niet
- Er zijn geen netwerkverzoeken, geen accounts en geen koppeling aan andere data; weergave in `renderStats()` en deelname via stats-export zijn expliciet

### Actieve oefentijd

- De oude weergave toonde `Math.max(1, round((Date.now() - startedAt) / 60000))` — kloktijd sinds sessiestart, inclusief inactiviteit. Dat is vervangen door **actieve oefentijd**: alleen de tijd waarin de gebruiker recent actief is in de oefenview telt mee.
- `src/activeTime.ts` gebruikt een heartbeat van 5 s (`ACTIVE_TICK_MS`). Elke tick schrijft het verstrekken actieve interval weg naar `SessionStats.activeMs` én naar `DailyActivity.activeMs` (via de gebufferde `recordActiveTime()` in `insights.ts`).
- De klok begint pas bij de eerste interactie (`pointerdown`, `keydown`, `input`) na sessiestart of na een pauze. Na `ACTIVE_IDLE_MS` (45 s) zonder interactie stopt het interval; nieuwe interactie start een nieuw interval zonder de pauze mee te tellen. Een enkele delta is begrensd tot `ACTIVE_MAX_DELTA_MS` (30 s), zodat een wake-up of achterstallige tick niet uit de hand loopt.
- De meting stopt (met flush van de laatste seconden) bij de samenvatting, bij navigatie weg van `practice`, bij een verborgen tab (`visibilitychange`) en bij `pagehide`; bij terugkeer naar de oefenview herstart ze. De opgebouwde tijd zit in de sessie-snapshot, dus herladen behoudt de tijd van vóór de herlading.
- `formatActiveTime()` toont seconden onder een minuut, minuten onder een uur en `u`/`min` daarboven. De UI toont `actief geoefend` in de sessie-samenvatting en `oefentijd vandaag` in de lokale inzichten. Omdat `exportStats()` `getInsights()` gebruikt, gaat `activeMs` automatisch mee in de statistiekexport.

### Foutafhandeling

- Alle opslagfouten lopen via `reportStorageError(context, err, kind)` in `src/storageErrors.ts` met `kind` = `localstorage`, `indexeddb` of `unknown`. `storage.ts` exporteert dezelfde functies voor bestaande callers.
- Voor veelvuldige schrijfpaden (inzichten, oefenstaat) gebruikt `reportStorageErrorOnce()` een demping van één minuut per context, zodat een volle schijf niet elke kaart een toast oplevert
- `main.ts` registreert een handler die logt en een `role="status"`-toast toont (`showStatus()`); bij IDB-fouten — en bij lokale fouten zónder werkende IDB-fallback — bevat de toast een knop **Exporteer voortgang** als herstelactie. `storageErrorMessage(primarySafe)` bepaalt de tekst: "veilig in IndexedDB" wordt alleen gezegd als `isPrimaryStorageSafe()` waar is (IndexedDB is gecontroleerd én beschikbaar).
- Bij import/reset/undo komen fouten extra als expliciete statusmelding terug: een mislukt herstelpunt blokkeert de destructieve actie, een mislukte herstelpersist houdt het herstelpunt beschikbaar
- `showErrorBoundary()` in `src/renderer.ts` deelt de fout-UI voor init- en renderfouten; de reload-knop gebruikt een event listener in plaats van inline `onclick` (CSP-vriendelijk)

---

## 8. Rendering & events

### Rendering (`src/renderer.ts`)

- `render()` genereert HTML via template strings en zet `app.innerHTML`
- `renderPractice()` — oefenkaart, summary, empty state, cloze-modus
- `renderSettings()` — instellingen panel met labels, checkboxes en selects; tijden gegroepeerd per mood in fieldsets en per wijs gesorteerd met `byLearningOrder()` (`stage` → `mastery` → `sort_order`), zodat de lijst de aanbevolen leervolgorde toont zonder de catalogusvolgorde te wijzigen. ERK-niveau-badges (`B1`, `C2 · literair`) en PRO-badges op geavanceerde tijden, met snelknoppen `data-tense-preset` (*Standaard A1–B1*, *Alles aan*, *Alles uit*). De zichtbare badge blijft `tenseLabel()` (het ERK-niveau); `title` en `aria-label` gebruiken `tenseLevelAria()` en noemen ook `stage` en `mastery`, bijvoorbeeld *"niveau A2, introductie A1, beheersing A2"*. Elke `.tense-option` is een grid met vaste kolommen (`checkbox`, `.tense-option-label` met Spaanse naam en Nederlandse vertaling, level-badge, PRO-badge) in plaats van een flexregel in een `auto-fit`-grid: daardoor staan alle rijen en badges uitgelijnd, ook bij lange namen. `.tense-group` heeft `min-width: 0` zodat een fieldset op 480 px niet breder wordt dan het paneel. De acties onderaan staan in `.settings-actions` (flex, `gap: 0.5rem`) zodat afgebroken knoppen niet tegen elkaar aan plakken.
- `renderStats()` — statistieken + activiteitstrends (14 dagen, 7-dagssamenvatting) + moeilijkste kaarten/werkwoorden + foutanalyse per categorie + lokale inzichten, allemaal met `Oefen`-knoppen (`data-practice-card`, `data-practice-verb`, `data-practice-category`). Categorieën komen uit `errorCategory()` in `src/data.ts`, dezelfde helper als de stats-export. De tekstwaarde van "laatste sessie" heeft `.stat-text` (kleinere, wrapbare tekst) zodat hij niet buiten het kaartje loopt.
- `renderTables()` — vervoegingstabellen per tab (Indicativo, Subjuntivo, Imperativo, Participia) + onregelmatige participia; zoekbalk voor naslag per werkwoord met detailweergave van alle tijden/personen via `lookup.ts`
- `renderAbout()` — Over-pagina (versie, taalvariant-uitleg "peninsulair Spaans", auteur, licentie, credits, technologie)
- `renderSafe()` — wrapper rond `render()` met try/catch en fallback UI via `showErrorBoundary()`
- De busy-status (`#settings-status`) wordt door `syncBusyUi()` in `src/settingsUpdate.ts` vóór de eerste **directe** `<h3>` van `.settings-panel` ingevoegd. Een geneste kop — zoals de titel van `#placement-test` — is geen geldig anker voor `insertBefore`; `src/settingsUpdate.test.ts` bewaakt dit met een regressietest.
- `renderPracticeCardSafe()` — vervangt bij kaartwissel/reveal alléén `#main-content`; nav, offline-banner, opslagbanner en listeners blijven staan. Bij de eerste render (statische `index.html` zonder navknoppen) valt het terug op `renderSafe()`.

### Events (`src/events.ts`)

- `bindDelegatedEvents()` — één `click` en één `change` listener op `#app` (eenmalig)
- `renderSafe()` annuleert een lopende grade-transitie. Buiten de oefenview (bijvoorbeeld na navigeren naar Instellingen) wordt de timer definitief verwijderd; blijft de gebruiker in de oefenview, dan gaat de app direct door naar de volgende kaart. Een render tijdens de animatie kan zo geen bevroren kaart achterlaten
- Snelknoppen `data-tense-preset` worden in de **`click`**-handler afgehandeld; buttons vuren geen `change`-event
- `bindDirectEvents()` — directe bindings (submit, input) bij elke render
- `bindEvents()` — wrapper die beide aanroept
- Keydown handlers: Spatie (toon antwoord), 1-4 (grading), A (audio), Escape (onthullen)
- Auto-uitspraak: bij elke onthulling (reveal-knop, Spatie, Escape, of het indienen van een getypt/cloze-antwoord — ook bij een correct cloze-antwoord) spreekt de gedeelde helper `speakRevealedAnswer()` in `src/revealSpeech.ts` persoon + correcte vorm uit als `audioEnabled` én `autoSpeakOnReveal` aan staan. `personEs()` staat in `types.ts` (en wordt door `renderer.ts` opnieuw geëxporteerd), zodat audio- en rendercode dezelfde persoonsnamen gebruiken. Standaard staat de schakelaar aan; screenreader-gebruikers horen de vorm daardoor mogelijk twee keer en kunnen hem in Instellingen → Audio uitzetten.
- Stemkeuze: `src/speechVoices.ts` levert de unieke Spaanse stemmen (`es-ES` eerst), resolveert `auto`/`fallback`/`named` en valideert opgeslagen keuzes (`normalizeVoiceChoice`). `src/audio.ts` gebruikt `state.settings.speechVoice` bij elke uitspraak; een verdwenen stem — of het ontbreken van élke Spaanse stem — geeft `null` en dus espeak-ng, nooit een niet-Spaanse systeemstem. Instellingen → Audio toont de lijst met een voorbeeldknop; de keuze wordt als `{ kind: 'named', name, lang }` opgeslagen (nooit als index), met `STORAGE_VERSION = 4`. `voiceschanged` tekent de stemlijst opnieuw.
- Luistermodi: `practiceMode` is een enum (`reveal`, `type`, `listen`, `dictate`) in plaats van de oude `typingMode`-boolean; `normalizePracticeMode()` migreert `true` → `type` en `false` → `reveal`. `src/listenSpeech.ts` bouwt de opdrachttekst (`personEs` + infinitief, of `gerundio`) en spreekt die bij elke nieuwe kaart automatisch uit via `nextCard()`. De herhaalknop `#btn-repeat` en toets L gebruiken `speakCardPrompt(true)`: een bewuste actie werkt ook als Uitspraak uit staat, maar alleen in een luistermodus. Cloze-kaarten met een zin worden vóór het onthullen niet uitgesproken (de zin bevat het antwoord). De screenreader-aankondiging noemt in luistermodus geen infinitief; met `listenSubtitles` (standaard aan) toont de kaart de opdracht als ondertitel, nooit het antwoord. Na het onthullen gebruiken alle modi dezelfde `speakRevealedAnswer()` en gradatieknoppen.
- Typ-ergonomie: `Alt+A/E/I/O/U/N` → `á é í ó ú ñ`, `Alt+Shift+U` → `ü`, `Alt+?` → `¿`, `Alt+!` → `¡`. Dezelfde tabel voedt de knoplabels (`title`/`aria-keyshortcuts`) in `renderer.ts`. AltGr (Ctrl+Alt) wordt niet overgenomen. Spatie en 1-4 worden alleen globaal afgehandeld als er geen invoerveld staat; Enter submit via het formulier, Escape onthult. Caret en getypte tekst blijven behouden bij accentknoppen en re-renders; na onthullen gaat de focus naar de eerste grade-knop.
- Werkwoordzoeker: `input` filtert direct, ↑/↓ kiest een resultaat, Enter opent het werkwoord en Escape wist zoekterm en selectie. Bij een lege zoekterm zijn er geen suggesties (alleen de typ-hint); `searchVerbs()` geeft dan een lege lijst. Meerdere werkwoorden mogen dezelfde Nederlandse vertaling hebben (synoniemen); ze worden dan op unieke `frequency_rank` gesorteerd en bij gelijke score alfabetisch op infinitief. Resultaten zijn gesplitst in **Exact** (naam- en vertaaltreffers, inclusief prefix en betekenisvolle infinitief-substrings) en **Zoals …** (losse vertaal-substrings); bij alleen één groep vervallen de koppen. `searchVerbsDetailed()` levert de gesplitste lijst, `searchVerbs()` de vlakke lijst. In de listbox zijn de groepen echte `role="group"`-elementen met `aria-label`; de zichtbare koppen zijn `aria-hidden` zodat ze niet dubbel worden voorgelezen.
- Gericht oefenen: de `Oefen`-knoppen vullen `state.focusCardKeys`, wissen wachtrij/later-bucket en starten een nieuwe sessie; `refillQueue()` laadt de nog onbeoordeelde kaarten (zwakste eerst, geen 200-cap). Na elke beoordeling valt die kaart uit de selectie, zodat een goede kaart niet opnieuw verschijnt; een *Opnieuw*-kaart komt via de later-bucket terug. De resterende selectie staat in de lokale oefenstaat en overleeft een herladen. Een expliciete filterwijziging beëindigt de focus-sessie; reset en import wissen ook de opgeslagen oefenstaat (vóór de actie komt er een herstelpunt).
- View-wisseling: focus springt naar eerste interactieve element (naar de zoekbalk in `Tabellen`)
- Offline-status: `online`/`offline` event listeners updaten de banner
- Installeren: `initInstallPrompt()` in `src/main.ts` luistert naar `beforeinstallprompt` en `appinstalled`; `renderSafe()` tekent Instellingen/Over opnieuw zodra de beschikbaarheid verandert. `src/installPrompt.ts` bewaart het event tot de klik op `#btn-install`, geeft iOS Safari "Deel → Toe aan huisenscherm" en onderdrukt de knop zeven dagen na een afwijzing (`localStorage`-sleutel `conjugato.installDismissedUntil`). `index.html` heeft een `apple-touch-icon` (180 px); het manifest verwijst naar 192/512 px PNG's naast `Purrfecto.ico` (256 px). Favicon, manifest-icoon en de logo's in de topbar en Over gebruiken allemaal dezelfde `Purrfecto.ico`; `assetUrl()` houdt die paden base-aware op Pages.

### Plaatsingstest (`src/placement.ts`)

- De diagnostische test bestaat uit negen meerkeuzevragen: precies één per tijd uit `STANDARD_TENSE_IDS` (de A1–B1-kerntijden 1, 2, 3, 4, 5, 6, 8, 9 en 34). De antwoordopties hebben een vaste volgorde, het juiste antwoord komt precies één keer voor, en `src/placement.test.ts` controleert elke juiste vorm opnieuw met de `ConjugationEngine`. Daarmee kan een engine-wijziging niet ongemerkt een fout antwoord in de test achterlaten.
- `scorePlacement()` telt per niveau (A1: 2 vragen, A2: 5, B1: 2) minstens 70% goed (afgerond naar boven) als gehaald. Het advies is het hoogste niveau waarvoor ook alle lagere niveaus zijn gehaald: een sterke B1-score bij een zwakke A2-basis blijft dus A1. Het resultaat toont daarnaast de tijden met een fout of leeg antwoord als `weakTenseIds`.
- De test is **uitsluitend advies**. De sessie leeft als `state.placement` in het geheugen (index, antwoorden, feedback en resultaat) en verdwijnt bij een herladen. Er is geen `UserSettings`-veld, geen `STORAGE_VERSION`-bump en geen enkele schrijfactie naar localStorage of IndexedDB; de tijdenkeuze `[data-tense]:checked` blijft onaangeroerd. `tests/e2e/placement.spec.ts` vergelijkt de opgeslagen instellingen vóór en na de test om dat te bewaken.
- Het resultaat heeft een knop *Kopieer advies*: `placementAdviceText()` maakt een platte tekst met niveau, advies, totale score, de drie niveauscores en de zwakke tijden bij naam. De knop schrijft via `navigator.clipboard` naar het klembord en meldt het resultaat in `#placement-copy-status` (`role="status"`). Bij een ontbrekend of geweigerd klembord volgt een handmatige-selectie-hint. Er wordt niets opgeslagen en de tijdenkeuze blijft onaangeroerd.
- De UI is een sectie in Instellingen (`#placement-test`) in plaats van een extra topbar-knop, zodat de navigatie vijf knoppen houdt. Feedback per vraag en het eindadvies zijn `role="status"` / `aria-live="polite"`; na elke re-render gaat de focus naar de eerste bruikbare knop (antwoordoptie, daarna *Volgende*, bij het resultaat *Opnieuw*, na *Sluiten* weer *Start*). Didactische noten bij verleidelijke foutantwoorden (bijv. `comes` voor `come`, `habla` voor `hable`) worden met `inlineCode()` veilig als `<code>` gerenderd. De bestaande "Verkeerde wijs"-feedback in `src/typing.ts` blijft ongewijzigd.

### Typing (`src/typing.ts`)

- `normalize()` normaliseert eerst naar NFC, zodat een los(getypt) accent hetzelfde is als de vooraf samengestelde vorm (`a\u0301` ≡ `á`). Daarna trims het, verlaagt het hoofdletters en vouwt het alléén acute/grave accenten op `a/e/i/o/u` (`á→a`, `à→a`, `é→e`, ...). `ü` en `ñ` blijven aparte letters (`vergüenza` ≠ `verguenza`, `año` ≠ `ano`), ook als ze decomposed worden aangeleverd
- Dit is bewust strenger dan `normalizeLookup()` (`src/lookup.ts`: NFD + alle diacritica eruit, dus `ñ→n`, `ü→u`) en `normTokens()` (`scripts/audit.ts`). Die twee dienen zoek-recall en content-audit en mogen niet met de grading-normalisatie worden verwisseld
- `levenshtein()` levert de "bijna goed"-feedback; `isWrongMood()` herkent eerst een antwoord in de verkeerde wijs (bijv. `habla` voor `hable`) en geeft "Verkeerde wijs"-feedback in plaats van "≈ Bijna!". `isWrongMood()` normaliseert zowel de verwachte vorm als de rauwe invoer, zodat hoofdletters, accenten en omringende spaties de herkenning niet breken. Die feedback wordt ook aangekondigd via de live region en bewaard in de oefenstaat.

---

## 9. Toegankelijkheid

- `:focus-visible` outline (3px accentkleur) — WCAG 2.4.7; geen `outline:none` op het typveld zonder zichtbare vervanger
- Skip-to-content link naar `<main id="main-content" tabindex="-1">` — WCAG 2.4.1
- `aria-label` op alle interactieve elementen — WCAG 4.1.2
- `for`/`id` koppeling op labels — WCAG 1.3.1
- Focus na een view-wissel naar `<main>` in plaats van de eerste navknop — WCAG 2.4.3; een reeds gefocusd typveld/zoekveld/beoordelingsknop behoudt de focus
- `aria-current="page"` op de actieve navknop, ook na een gerichte kaartwissel
- Permanente live region (`#app-live-region`, `role="status"`, `aria-live="polite"`) buiten `#app` voor typfeedback, kaartwissels, het bereikte dagdoel en de samenvatting — WCAG 4.1.3. De zichtbare "Dagdoel gehaald!"-tekst in de voortgangsbalk heeft bewust geen `aria-live`: een al gevuld ingevoegd element wordt niet betrouwbaar voorgelezen
- Bevestigingsdialog met `aria-labelledby`/`aria-describedby` gekoppeld aan titel en beschrijving
- `prefers-reduced-motion` schakelt alle animaties en transities uit — WCAG 2.3.3
- Contrast van minimaal 4,5:1 in beide thema's: `--accent: #b4481f` met witte tekst in het lichte thema, `#e87448` met donkere tekst in het donkere thema; geen `opacity` op de wachtrijtekst — WCAG 1.4.3
- Offline-indicatie met `aria-live="assertive"` — WCAG 4.1.3
- Zichtbare, permanente opslagwaarschuwing in fallback-modus met een exportknop met zichtbare tekst; geen `aria-live` om herhaalde aankondigingen bij re-renders te voorkomen (WCAG 4.1.3)
- Responsive breakpoints (640px, 480px); de topbar wrap en de vijf navknoppen staan op smalle schermen in twee kolommen, zonder horizontaal scrollen — WCAG 1.4.10
- Werkwoordzoeker als combobox: `role="combobox"`, `aria-autocomplete="list"`, `aria-expanded`, `aria-controls` en `aria-activedescendant` op het zoekveld; de resultaten zijn niet-focusbare `role="option"`-elementen in de gekoppelde listbox (WCAG 4.1.2)
- Uitsluitend Nederlandstalige UI-labels (`Wachtrijfilter`, `Dagelijks doel`, `Weergave`)
- Error boundaries met fallback UI
- Spaanse accent-knoppen met `aria-label`

---

## 10. Tests

### Vitest (unit tests) — 754 tests
- `src/engine/spacedRepetition.test.ts` — 16 tests (SM-2 algoritme, juist-definitie)
- `src/typing.test.ts` — 28 tests (normalisatie met decomposed accenten/grave/ü/ñ, Levenshtein, accent-sneltoetsen, caret-invoeging, feedback bij verkeerde wijs, uitspraak bij alle vier antwoordpaden)
- `src/revealSpeech.test.ts` — 4 tests (uitspraaktekst, master-schakelaar, losse schakelaar en geen kaart)
- `src/dataSafety.test.ts` — 7 tests (preview, herstelpunt, undo, corrupte metadata, backup zonder objectvorm/ongeldige datum)
- `src/dataSafety.failure.test.ts` — 7 tests (blokkeren bij falend herstelpunt, metadata herstellen, wissen pas na finalize, mismatch, ontbrekende/corrupte metadata, wis-fout)
- `src/storage.test.ts` — 31 tests (opslag, IDB-fallback, corrupte settings en cache, SR-state, cachelimiet, migratie, queueFilter, autoSpeakOnReveal, import, herstelpunt, foutmeldingen)
- `src/storageFallback.test.ts` — 2 tests (geen waarschuwing vóór de IDB-controle, fallback-signaal bij onbereikbare IndexedDB)
- `src/cards.test.ts` — 13 tests (kaartopbouw, person-herstel, SR-state behouden, PRO-tijden, futuro próximo, persoonsfiltering in cloze-modus, samenvoegen van curated/generated CSV, content-URL’s met en zonder Vite-base)
- `src/cloze.test.ts` — 5 tests (hele woorden, alleen de eerste match, lege antwoorden, regex-metacharacters letterlijk en pariteit met de vorige regex-implementatie voor accenten/Unicode)
- `src/sentenceFrames.test.ts` — 11 tests (frame-parser, scheidbaar-vrije infinitieven, persoonsregels, volledige 34-tijden-dekking, cloze-match, familie-templates, top-300-data, vierentwintig Nederlandse volgordes in toekomst/perfect)
- `src/data.test.ts` — 11 tests (foutcategorieën, orthografie-tags, data-dekking en unieke/aaneengesloten `frequency_rank`, ERK-niveau/register van tijden, literaire labels, standaardset, korte badges)
- `src/insights.test.ts` — 8 tests (lokale inzichten, dagactiviteit, buffering, pruning, quota-melding)
- `src/session.test.ts` — 17 tests (grading-statistieken, later-bucket, transitie-state, focuskaart die na een beoordeling niet terugkomt, vaste doel-top-up, dagdoelaankondiging, juistheidspercentage zonder waarde boven 100%, stress met 320 antwoorden en 25 doeluitbreidingen)
- `src/activeTime.test.ts` — 8 tests (tellen pas na eerste interactie, idle-drempel, herstart zonder pauze, cap op grote sprong, stoppen, dagelijkse aggregatie, pauzeren bij navigatie en formattering)
- `src/sessionState.test.ts` — 13 tests (herstel van wachtrij, later-bucket, focus-selectie, interleave-teller, huidige kaart, dagwissel, corruptie, extra doelrondes, rotatiecursor, migratie, quota-melding, wrongMood-feedback en stress-herstel van 300 kaarten/320 antwoorden)
- `src/transition.test.ts` — 5 tests (pending timer melden, oude timer blokkeren, herstel in de oefenview, geen herstel buiten de oefenview)
- `src/formalRules.test.ts` — 4 tests (`hay`/`hay que` bij haber, triggers voor subjuntivo presente en imperfecto, futuro próximo met statische tabel, inclusief `vais a lavaros`)
- `src/placement.test.ts` — 10 tests (één vraag per kerntijd, niveau en unieke opties, juiste vormen met de engine gecontroleerd, scoring bij alles goed/fout/leeg, hoger niveau alleen na lagere niveaus, lege sessie, adviestekst met score en zwakke tijden)
- `src/queue.test.ts` — 14 tests (wachtrijrotatie, mix van tijd/persoon bij nieuwe kaarten, "oudste eerst" bij uiteenlopende vervaldatums, rotatie van hard/hardest, later-interleave, focus-selectie zonder cap, geen herladen van gevallen kaarten, overgangssnelheid, stress met 1800 kaarten/300 wissels)
- `src/storageErrors.test.ts` — 3 tests (centrale handler, demping, eerlijke fouttekst)
- `src/settingsUpdate.test.ts` — 7 tests (coalescing van settings-writes, rebuilds en render-acties, busy-status bij een geneste kop)
- `src/stats.test.ts` — 2 tests (juist-definitie en streak-bron in de stats-export)
- `src/lookup.test.ts` — 13 tests (accentloos zoeken, ranking, dubbele vertalingen op `frequency_rank`, geen suggesties bij lege zoekterm, Exact/Zoals…-split, generatie van tijden)
- `src/idbQueue.test.ts` — 2 tests (geserialiseerde IndexedDB-writes, ook na een fout)
- `src/importLimits.test.ts` — 6 tests (bestandsgrootte, kaart-/sleutel-/tijdlimieten, normalisatie)
- `src/tabSync.test.ts` — 7 tests (markering bij vreemde write, eigen writes, geblokkeerde actie melden, localStorage-fallback, oefenstaat-writes genegeerd, cache-hydratatie via broadcast en fallback genegeerd)
- `scripts/goldenForms.test.ts` — 2 tests (de handmatige golden key bevat fixes, controles en een verwachte `null`; elke vorm klopt met de engine)
- `src/engine/conjugation.test.ts` — 6 tests (de sterke `-ir`-stam in het subjuntivo presente met `-ar`/`-er` als controle, de zeven spellingwissels en de regressie `empezar → empiece`)
- `src/engine/conjugationCases.test.ts` — 451 tests via `it.each` over `conjugationCases.ts`; elke case is `[label, [infinitief, persoon, tijd], verwachte vorm]`, zodat de verwachte vorm naast de invoer staat en een failure de case-naam toont. De 16 exact dubbele cases uit de vroegere standalone runner zijn verwijderd; zes afgeleide werkwoorden staan niet in de CSV en worden via een synthetisch, regulier werkwoord getoetst.
- `src/toolchain.test.ts` — 2 tests (TypeScript-range in `package.json`/lockfile-root en de Dependabot-ignore voor TS-majorupdates)
- `scripts/deployConfig.test.ts` — 7 tests (Pages-workflow met `VITE_BASE=/purrfecto/` en de juiste permissions/actions, wacht/retry bij een lege artifact-lookup, directe upload van `dist/` zonder zelfredirect, de `VITE_BASE`-fallback in `vite.config.ts`, content-fetches via `BASE_URL` zonder hardcoded `/content/`, logo’s via `assetUrl()` in plaats van een absolute root-URL en `Purrfecto.ico` als favicon/manifest-icoon/logo zonder de oude bestandsnaam)

De stress-tests dekken de zware kant van het gebruik: `queue.test.ts` serveert 300 kaarten uit een set van 1800 (300 werkwoorden × 6 personen) en controleert dat de buffer van 200 nooit wordt overschreden en dat geen kaart binnen die 300 wissels twee keer voorkomt. `session.test.ts` doet 320 antwoorden plus 40 later-herhalingen en controleert exacte tellers, dagactiviteit en een doel dat niet ongemerkt meegroeit; daarnaast 25 keer "Verder oefenen" (300 → 550, lineair). `sessionState.test.ts` slaat een sessie met 300 kaarten en 320 antwoorden op en herstelt die volledig uit een snapshot van minder dan 100 kB. De e2e-stress legt 205 antwoorden af bij een doel van 300, dus voorbij de wachtrijbuffer, met directe kaartovergangen zodat de test snel blijft.

Bij een uitzonderlijk kleine selectie (minder dan circa 100 werkwoorden) kan de round-robin bij het vullen van de buffer eerder terugkomen op een werkwoord dan alle vormen daarvan zijn aangeboden; de echte woordenschat (667 werkwoorden) en gerichte focus-sessies (die alle geselecteerde kaarten in één keer bevatten) hebben daar geen last van.

`tests/e2e/outcomes.spec.ts` (4 tests) kijkt naar de zichtbare uitkomst in plaats van naar interne state: de juiste vorm, uitleg en live-region-melding na een fout en het terugkeren van de Again-kaart; de voortgang en de samenvatting na een correct getypt antwoord; het behoud van tijdkeuze en voortgang na herladen; en de `ir + infinitief`-vorm wanneer alleen Futuro próximo is geselecteerd. De verwachte vorm komt uit dezelfde CSV en engine als de app, op basis van de tijd en persoon die op de kaart staan. Die circulaire validatie bevestigt consistentie, maar geen taalkundige juistheid; daarvoor is de onafhankelijke golden answer key hieronder. `gradeCard()` wacht met auto-retry op een stabiele kaart, zodat de feedbackanimaties (`fadeIn`, `flashOk`) de grade-knoppen niet tijdelijk instabiel maken voor Playwright. Wachten op het verdwijnen van `#settings-status` voorkomt dat een asynchrone kaartopbouw na een tijdenselectie de kaart midden in een test vervangt. `gradeCard()` accepteert na het laatste cijfer zowel een nieuwe kaart als de samenvatting.

`tests/e2e/placement.spec.ts` (3 tests) loopt de negen vragen af via dezelfde `PLACEMENT_QUESTIONS` als de app en controleert de feedback, het B1-advies bij alles goed, herstart, sluiten en focus. De tweede test zet eerst alle tijden uit en vergelijkt daarna `localStorage.getItem('conjugato.settings')` en `[data-tense]:checked` vóór en na de test: de diagnosticering mag noch de selectie noch de opgeslagen instellingen aanraken. Hij luistert daarbij naar `pageerror`, zodat een onverwerkte `insertBefore`-afwijzing van de tijdsnelknop (regressie bij de geneste `<h3>`) direct als e2e-fout zichtbaar is. De derde test geeft met `context.grantPermissions(['clipboard-read', 'clipboard-write'])` alle antwoorden fout, klikt *Kopieer advies* en leest het klembord terug: niveau, 0%-score en de zwakke tijden moeten aanwezig zijn, terwijl `localStorage` en de tijdenkeuze ongewijzigd blijven.

### Standalone hulpscripts
- `scripts/audit.ts` — 42 consistentiechecks op data, tijden, formele regels, engine-output, golden key en beide zinnenbestanden (`npm run audit`)
- `scripts/coverage-analysis.ts` — dekkingsrapport per tijd; faalt onder de 45%-drempel (`npm run audit:coverage`)
- `scripts/coverageThreshold.ts` — pure drempelcheck (3 unit-tests in `coverageThreshold.test.ts`)
- `scripts/audit-storage.ts` — 5 checks op SR-state, worst-case footprint en 4 MB-budget (`npm run audit:storage`)
- `scripts/generateSentences.ts` — bouwt `example_sentences.generated.csv` uit de frame-catalogus (`npm run generate:sentences`)
- Testgebieden: regelmatige werkwoorden, stamveranderingen, onregelmatige werkwoorden, samengestelde tijden, imperativo, subjuntivo presente/futuro, reflexieve vormen, futuro próximo, gerundia, onregelmatige participia en het ontbreken van de imperatief van `haber`

### Onafhankelijke golden answer key

`scripts/golden_forms.csv` bevat 27 handmatige referentievormen die niet door de engine worden gegenereerd: 10 eerdere fouten en 17 controles. `scripts/goldenForms.ts` laadt de CSV, controleert de header en vergelijkt elke vorm met de engine; een lege `form` betekent dat de combinatie geen vorm mag opleveren (bijvoorbeeld de imperatief van `haber`). `scripts/goldenForms.test.ts` bewaakt de key zelf, en `scripts/audit.ts` draait de check als onderdeel van de 40 audit-checks. Zo doorbreken we de cirkel waarin audit en e2e hun verwachte antwoorden met dezelfde engine berekenen. De key dekt onder meer:

- `vais a lavaros` (eind-`r` van de infinitief blijft staan) en als controle `lavaos` in de imperatief;
- de sterke `-ir`-stam in het subjuntivo presente (`pidamos`, `durmáis`, `sirvamos`, `mintamos`) naast de zwakke `-ar`/`-er`-stam (`pensemos`, `volváis`);
- `null` voor `haber` in de imperatief, met `he` in het presente als controle dat het hulpwerkwoord zelf blijft werken.

### CI/CD
GitHub Actions draait bij elke push/PR:
1. Type-check (`tsc --noEmit`) over `src/`, `scripts/`, `tests/` en de Vite-/Playwright-configs
2. Lint (`eslint`)
3. Format check (`prettier --check`)
4. Dependency-audit (`npm run audit:deps` = `npm audit --audit-level=high`): blokkeert bij high/critical; moderate bevindingen (momenteel 9, allemaal via dev-tooling) verschijnen als waarschuwing en worden door Dependabot opgevolgd
5. Data-consistentie-audit (`npm run audit`)
6. Opslag-audit (`npm run audit:storage`)
7. Unit tests (`vitest run`, 754 tests inclusief de 451 conjugatie-engine cases)
8. Production build (`vite build`)
9. Lighthouse CI (`npm run lighthouse`, 3 runs + median)
10. Playwright E2E tests (`npm run e2e -- --workers=1`, 77 tests, waarvan 3 voor de plaatsingstest, 1 regressie voor gericht oefenen, 1 logo/favicon-regressie en 2 layoutregressies in `tests/e2e/settings.spec.ts`)

`npm ci` faalt als `package-lock.json` niet meer overeenkomt met `package.json`; dat is de lockfile-consistentiecheck. `.github/dependabot.yml` stelt wekelijkse PR's in voor npm-packages (één gegroepeerde PR) en GitHub Actions; die PR's doorlopen dezelfde CI. Voor `typescript` geldt een expliciete range `>=5.6.0 <6.0.0` in zowel `package.json` als de lockfile-root, en een `ignore`-regel voor `version-update:semver-major`: `@typescript-eslint` 8.x ondersteunt alleen TypeScript `<6.1.0`, dus een major naar TS 7 laat `npm ci` falen met `ERESOLVE`. `src/toolchain.test.ts` bewaakt alle drie.

Bij een tag `v*.*.*` draait `.github/workflows/release.yml` dezelfde checks, maakt een zip van `dist/` (`conjugato-web-<versie>.zip`) en publiceert een GitHub Release met automatisch gegenereerde notes. De tag moet gelijk zijn aan de package-versie.

### GitHub Pages

De repo heet `purrfecto` en is publiek, omdat GitHub Pages op een gratis individueel account geen privé-sites toestaat. Pages staat ingesteld op **GitHub Actions** (`build_type: workflow`) en serveert `https://marcosteegh.github.io/purrfecto/` vanaf `main`. Omdat een project-site onder `/<repo-naam>/` draait, zet `.github/workflows/deploy.yml` `VITE_BASE=/purrfecto/`; `vite.config.ts` gebruikt die omgevingvariabele en valt lokaal en in de release-zip terug op `/`. De workflow uploadt `dist/` rechtstreeks met `actions/upload-pages-artifact@v3` en publiceert met `actions/deploy-pages@v4` (`permissions: pages: write`, `id-token: write`; `environment: github-pages`). Er is bewust geen extra redirect-`index.html`: op een project-site wijst die naar de site zelf en ontstaat een doorverwijzingslus. Ook de runtime-fetches in `src/cards.ts` zijn base-aware: `contentUrl()` gebruikt `import.meta.env.BASE_URL`, zodat `verbs_new.csv` en de zinnenbestanden onder `/purrfecto/content/` worden opgehaald in plaats van op de domeinroot (dat gaf HTTP 404). `scripts/deployConfig.test.ts` bewaakt deze configuratie. Omdat `deploy-pages` de artifact direct na de upload opzoekt en die lookup door API-replicatie soms leeg is (`actions/deploy-pages#451`), wacht de workflow 15 seconden en doet hij bij een faalte nog een tweede deploypoging; `environment.url` pakt de output van de poging die slaagde.

Node.js 22 (voor `Map.groupBy` compatibiliteit).

---

## 11. CI/CD

### Bestand: `.github/workflows/ci.yml`

- Trigger: push en pull_request naar `main`
- Runner: `ubuntu-latest`
- Node.js 22 met npm-cache
- Stappen: checkout, setup-node, npm ci, audit:deps, tsc, eslint, prettier, audit, audit:coverage, audit:storage, vitest, vite build, Lighthouse CI, Playwright E2E
- Lighthouse: `lighthouserc.json` gebruikt `staticDistDir: ./dist`, 3 runs met median; accessibility ≥ 0.9, best-practices ≥ 0.9 en SEO ≥ 0.9 zijn `error` (blokkerend), performance ≥ 0.75 is `warn` vanwege LCP-variantie op gedeelde runners; rapporten gaan naar `lighthouse-report/` (gitignored)

---

## 12. Extensie-gids

### Nieuwe tijd toevoegen

1. Voeg de tijd toe aan `TENSES` in `src/data.ts` (achteraan, met opeenvolgend id en `sort_order`)
2. Voeg de tenseKey toe aan `TENSE_RULES` in `src/formalRules.ts`; de audit vereist evenveel regels als tijden
3. Voeg de uitgangen of een speciaal geval toe in `src/engine/conjugation.ts` (zie het futuro próximo voor `ir + a + infinitief`)
4. Voeg eventueel een statische tabel toe aan `EXAMPLE_CONJUGATION_TABLES` en neem die op in de juiste categorie in `src/renderer.ts`
5. Voeg voorbeeldzinnen toe aan `public/content/example_sentences.csv` en cases aan `src/engine/conjugationCases.ts`; pas de tijdenaantallen in de docs aan
6. Draai `npm run audit`, `npm test` en `npm run e2e -- --workers=1` om te valideren

### Nieuwe onregelmatige werkwoord toevoegen

1. Voeg de tabellen toe in `src/engine/irregular.ts` (PRES, INDEF, IMPERF, FUT, COND, SUBJ, SUBJ_RA, IMP)
2. Voeg het werkwoord toe aan `TABLES`, `EXPLANATIONS` en `PARTICIPLES`
3. Voeg het werkwoord toe aan `verbs_new.csv` met `irregularity_type: fully_irregular`
4. Voeg testcases toe aan `src/engine/conjugationCases.ts`

### Nieuwe voorbeeldzin toevoegen

1. Voeg een regel toe aan `public/content/example_sentences.csv`
2. Format: `verb_id,infinitive,sentence_es,sentence_nl,tense_id,is_cloze`
3. De zin wordt automatisch gekoppeld aan kaarten via `verb_id`

### Frame-gebaseerde zinnen uitbreiden

1. Voeg een regel toe aan `public/content/sentence_frames.csv`; verplichte kolommen: `verb_id`, `infinitive`, `comp_es`, `comp_nl`, `nl_inf`, `nl_part`, `nl_aux_inf`, `nl_imp`, `nl_present`, `nl_past`, `nl_aux`, `nl_modal` (optioneel `notes`). Gebruik een ondeelbare Nederlandse infinitief in `nl_inf` (geen scheidbare werkwoorden als `afmaken`, `op hangen` of `naar bed gaan`): de templates zetten `comp_nl` vóór de finite vorm én vóór de infinitief/het participium, dus een los scheidbaar deel als `op` of `uit` in `comp_nl` levert verkeerde zinnen op ("Ik ga het licht uit doen."). Verwerk het deel in een vaste phrase in `comp_nl` ("de bandiet aan de galg", "de kinderen om negen uur in bed") of kies een ondeelbaar synonym (`voltooien`, `doven`, `behandelen`). Controleer het resultaat ook in toekomst, perfect en gerundium — niet alleen in de tegenwoordige tijd.
2. De drie persoonskolommen bevatten zes `|`-gescheiden vormen in de volgorde yo, tú, él/ella, nosotros, vosotros, ellos/ellas
3. Draai `npm run generate:sentences`; de generator overschrijft alléén `example_sentences.generated.csv`
4. Draai `npm run audit` en `npm run audit:coverage`; de audit controleert onder meer `TENSE_PLANS`, hele-woord-cloze en afwezigheid van placeholders
5. Voeg bij een nieuwe tijd ook een plan toe aan `TENSE_PLANS` in `src/sentenceFrames.ts` en een test in `src/sentenceFrames.test.ts`

### Nieuwe instelling toevoegen

1. Voeg het veld toe aan `UserSettings` in `src/types.ts`
2. Voeg de standaardwaarde toe aan `DEFAULT_SETTINGS`
3. Verhoog `STORAGE_VERSION` als de structuur verandert
4. Voeg migratie toe in `storage.ts`
5. Voeg UI toe in `renderSettings()` en event listener in `bindEvents()`

### Nieuwe onregelmatige participio toevoegen

1. Voeg toe aan `PARTICIPLES` in `src/engine/irregular.ts`
2. Voeg toe aan `IRREGULAR_PARTICIPLE_RULES` in `src/formalRules.ts`
3. Voeg testcases toe aan `src/engine/conjugationCases.ts`

---

## Licentie

MIT — Vrij te gebruiken voor persoonlijk leren of als basis voor je eigen projecten.

## Credits

- Geïnspireerd door [ConjuGato](https://conjugato.com) van Iván & Irina (QotoQot)
- Werkwoorddata: Wiktionary/RAE (CC-BY-SA)
- Onregelmatige werkwoorden en voorbeeldzinnen: handmatig samengesteld
- Audio: Web Speech API + espeak-ng (GPLv3) via @spelling-creator/spellophone (MIT)
- Fonts: Nunito + Lora via Google Fonts (SIL Open Font License)