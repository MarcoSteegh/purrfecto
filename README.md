# Purrfecto

Spaanse werkwoordvervoeging oefenen met spaced repetition, typing-modus, voorbeeldzinnen en uitspraak.

![Purrfecto](public/Vrolijke%20Spaanse%20Kat%20met%20Waaier.ico)

## Wat is Purrfecto?

Purrfecto is een offline-first webapp om Spaanse werkwoordvervoegingen te oefenen. Gebouwd met TypeScript + Vite, zonder backend, zonder accounts, zonder tracking. Alle voortgang wordt lokaal in je browser opgeslagen.

### Functionaliteiten

- 🎯 **Spaced repetition (SM-2)** — per kaart (verb × tijd × persoon), niet per werkwoord
- 🇪🇸 **Peninsulair Spaans (Spanje)** — inclusief vosotros, geen vos/ustedes; ontworpen voor Spaans zoals in Spanje gesproken wordt, niet Latijns-Amerikaans
- 📚 **26 tijden** — Presente, Pretérito indefinido, Pretérito imperfecto, Futuro simple, Condicional simple, Subjuntivo presente, Subjuntivo pretérito imperfecto (-ra / -se), Imperativo afirmativo, Imperativo negativo, Pretérito perfecto, Pretérito pluscuamperfecto, Futuro perfecto, Condicional perfecto, Subjuntivo presente perfecto, Subjuntivo futuro, Presente progresivo, Pretérito imperfecto progresivo, Futuro progresivo, Condicional progresivo, Subjuntivo presente progresivo, Subjuntivo pretérito imperfecto progresivo (-ra), Pretérito anterior, Futuro (-ra) (subjuntivo); C1-C2 tijden zijn standaard uitgeschakeld (pro only)
- 🧠 **Uitleg per vorm** — begrijp *waarom* de vorm klopt (stamveranderingen, -go, zc, enz.)
- 📋 **Vervoegingstabellen** — overzicht van regelmatige vervoegingen per tijd en groep (-ar, -er, -ir)
- ⌨️ **Toetsenbordsneltoetsen** — 1-4 voor cijfers, Spatie voor volgende, A voor uitspraak, Escape voor onthullen
- ⌨️ **Typing-modus** — type het antwoord, met "bijna goed"-feedback via Levenshtein-afstand
- 🔤 **Spaanse accent-knoppen** — á é í ó ú ñ ü ¿ ¡ invoegen bij het typen
- 🔊 **Uitspraak** — Web Speech API (es-ES) + espeak-ng (WebAssembly) als fallback (hybrid TTS)
- 🌙 **Donkere modus** — systeem/vaste lichte/donkere thema
- 💾 **Offline-first** — lokaal localStorage, geen accounts, geen tracking
- 📤 **Exporteren/Importeren** — JSON backup van je voortgang
- 📊 **Statistieken** — moeilijkste kaarten, uitsplitsing per werkwoord, nauwkeurigheid, foutanalyse per categorie
- 🔍 **Wachtrij-filter** — alle kaarten die aan de beurt zijn, alle kaarten (review all), moeilijke kaarten, moeilijkste kaarten (laagste nauwkeurigheid)
- 📖 **Voorbeeldzinnen** — context-gebaseerd leren met cloze-modus (____)
- 🐱 **Kat-mascotte** — visuele feedback bij lege state, sessie klaar, fout/correct
- 🛡️ **Error boundaries** — nette foutmelding bij onverwachte fouten
- 📶 **Offline-indicatie** — banner wanneer je offline bent
- ℹ️ **Over-pagina** — versie, auteur, licentie, credits

## Snelle start

### Vereisten

- **Node.js** (LTS): `winget install OpenJS.NodeJS.LTS`

### Ontwikkeling

```powershell
cd conjugato-web
npm install
npm run dev
```

Open daarna in je browser: **http://localhost:5173**

### Productie-build

```powershell
npm run build
npm run preview
```

`npm run preview` serveert de productie-build op http://localhost:4173.

## Scripts

| Script | Beschrijving |
|--------|-------------|
| `npm run dev` | Start de Vite dev-server (hot reload) |
| `npm run build` | TypeScript compile + Vite build → `dist/` |
| `npm run preview` | Serveer de productie-build |
| `npm run test` | Draai Vitest unit tests (33 tests) |
| `npm run lint` | ESLint op `src/` (`--ext .ts`) |
| `npm run lint:fix` | ESLint met auto-fix |
| `npm run format` | Prettier op `src/**/*.ts` |
| `npm run format:check` | Prettier check (zonder wijzigingen) |
| `npm run lighthouse` | Lighthouse CI performance-audit |
| `npm run prepare` | Husky Git-hooks installeren |

## Tests

```powershell
npm run test              # Vitest unit tests (33 tests)
npx tsx test-engine.ts    # Conjugatie-engine tests (83 tests)
```

## Projectstructuur

```
conjugato-web/
├── public/
│   ├── content/
│   │   ├── verbs_new.csv              # 637 werkwoorden (id, infinitive, translation, group, irregularity, rank, is_pro)
│   │   ├── example_sentences.csv      # 63 voorbeeldzinnen (cloze-modus)
│   │   └── verbs_new.csv.bak          # backup van werkwoorden
│   └── Vrolijke Spaanse Kat met Waaier.ico  # app-icoon (kat)
├── src/
│   ├── types.ts                       # Domein-types, UserSettings, DEFAULT_SETTINGS, APP_NAME, APP_VERSION, STORAGE_VERSION
│   ├── state.ts                       # Gedeelde mutable state (state-object)
│   ├── storage.ts                     # localStorage opslag + schema-migratie (v1→v2)
│   ├── data.ts                        # CSV-parser, TENSES, parseVerbs, parseSentences, ExampleSentence
│   ├── formalRules.ts                 # Formele grammaticale regels, conjugation tables, irregular participles
│   ├── audio.ts                       # Hybrid audio: Web Speech API + espeak-ng (WASM)
│   ├── cards.ts                       # Werkwoorden laden, kaarten bouwen, zinnen koppelen
│   ├── queue.ts                       # Wachtrijbeheer, nextCard, gradeCurrent, refillQueue
│   ├── session.ts                     # Sessie-statistieken
│   ├── typing.ts                      # Typ-logica, normalisatie, Levenshtein, submitTyped, submitCloze
│   ├── renderer.ts                    # HTML-generatie: render, renderPractice, renderSettings, renderStats, renderTables, renderAbout
│   ├── events.ts                      # Event delegation, keyboard handlers, offline-status
│   ├── main.ts                        # Init: loadVerbs → loadSentences → buildCards → nextCard
│   ├── style.css                      # Styling (thema, responsive, toegankelijkheid, animaties)
│   ├── setupTests.ts                  # DOM + localStorage mock voor Vitest
│   ├── test-engine.ts                 # Standalone conjugatie-test (83 gevallen)
│   └── engine/
│       ├── conjugation.ts             # ConjugationEngine (regelmatig + stamveranderingen + samengesteld + onregelmatig)
│       ├── irregular.ts               # Volledig onregelmatige werkwoorden (15) + 44 onregelmatige participia
│       ├── spacedRepetition.ts        # SM-2 algoritme
│       ├── spacedRepetition.test.ts   # Unit tests (16)
│       └── typing.test.ts             # Unit tests (8)
├── scripts/
│   ├── validate.ts                    # Validatiescript
│   ├── translations.ts                # Vertalingen (onderhoud)
│   ├── fix.ts                         # CSV-hulpscript
│   └── apply_translations.ts          # Vertalingen toepassen
├── .github/workflows/ci.yml           # GitHub Actions CI-pijplijn
├── eslint.config.js                   # ESLint flat config
├── .prettierrc                        # Prettier configuratie
├── vite.config.ts                     # Vite + Vitest config
├── tsconfig.json                      # TypeScript configuratie
├── package.json                       # Dependencies en scripts
└── START_HIER.md                      # Snelstartgids
```

## Architectuur

### Data-flow

```
loadVerbs() → loadSentences() → buildCards() → nextCard() → render() → bindEvents()
```

1. **loadVerbs**: Haalt `verbs_new.csv` op en parseert naar `Verb[]`
2. **loadSentences**: Haalt `example_sentences.csv` op en parseert naar `Map<number, ExampleSentence[]>`
3. **buildCards**: Genereert alle verb × tense × persoon combinaties via `ConjugationEngine`, koppelt zinnen, en slaat SR-state op in `localStorage`
4. **nextCard**: Haalt de volgende kaart die aan de beurt is uit de wachtrij (SR-gebaseerd)
5. **render**: Genereert HTML en bindt event listeners (event delegation)

### Conjugatie-engine

- **Regelmatige werkwoorden**: per groep (-ar, -er, -ir) met eindingen voor 26 tijden
- **Stamveranderingen**: e→ie, o→ue, e→i, u→ue, o→u (indefinido 3s/3p)
- **Onregelmatige 1e persoon**: go/zc/gu-g (tener→tengo, conocer→conozco, seguir→sigo)
- **Volledig onregelmatige werkwoorden**: per-vorm tabellen (ser, estar, ir, haber, hacer, decir, poder, querer, saber, poner, salir, traer, ver, oír, leer)
- **Samengestelde tijden**: haber + participio (he hablado, había comido, enz.)
- **Imperativo negativo**: "no" + subjuntivo presente (no hables)
- **Subjuntivo futuro**: eindingen op de volledige infinitive (hablare)
- **Onregelmatige participia**: 44 (abierto, escrito, muerto, roto, vuelto, enz.)

### Spaced repetition (SM-2)

Per kaart (verb × tijd × persoon), niet per werkwoord. Parameters:
- `easeFactor` (start 2.5, min 1.3)
- `intervalDays` (0, 1, 3, 7, 14, ...)
- `repetitions`, `streakCorrect`, `totalCorrect`, `totalIncorrect`
- `nextReview` (epoch ms)

Grading: Again (0), Hard (1), Good (2), Easy (3).

### Opslag (v2 — SR-state only)

- **Settings**: `localStorage` key `conjugato.settings` (JSON)
- **Cards**: `localStorage` key `conjugato.cards` (JSON array met alleen SR-state: key, easeFactor, intervalDays, repetitions, lastReviewed, nextReview, totalCorrect, totalIncorrect, streakCorrect)
- **Schema-migratie**: v1 (volledige kaarten) → v2 (SR-state only) bij eerste load na update
- **Export/Import**: JSON backup via instellingen (versie 2, inclusief volledige kaarten)

### Audio (hybrid TTS)

1. **Web Speech API** (primary): als een Spaanse stem beschikbaar is (es-ES of es-*), gebruik die
2. **espeak-ng** (fallback): als geen Spaanse stem, laad espeak-ng via WebAssembly (eenmalig ~4.7 MB, daarna gecached)
3. **Web Audio API**: PCM samples → AudioBuffer → AudioBufferSourceNode

### Toegankelijkheid (WCAG 2.1 AA)

- `:focus-visible` outline (3px accentkleur)
- Skip-to-content link
- `aria-label` op alle interactieve elementen
- `for`/`id` koppeling op labels
- Focus management bij view-wisseling
- Offline-indicatie met `aria-live="assertive"`
- Responsive breakpoints (640px, 480px)
- Error boundaries met fallback UI

### CI/CD

GitHub Actions draait bij elke push en PR:
1. Type-check (`tsc --noEmit`)
2. Lint (`eslint`)
3. Format check (`prettier --check`)
4. Unit tests (`vitest run`)
5. Production build (`vite build`)

Node.js 22 (voor `Map.groupBy` compatibiliteit).

## Extensie-gids

### Nieuwe tijd toevoegen

1. Voeg de tijd toe aan `TENSES` in `src/data.ts`
2. Voeg de tenseKey toe aan `ENDINGS_FOR` in `src/engine/conjugation.ts` (of een speciaal geval)
3. Voeg eventueel stamveranderingen toe in `changeFor()`
4. Draai `npm run test` en `npx tsx test-engine.ts` om te valideren

### Nieuwe onregelmatige werkwoord toevoegen

1. Voeg de tabellen toe in `src/engine/irregular.ts` (PRES, INDEF, IMPERF, FUT, COND, SUBJ, SUBJ_RA, IMP)
2. Voeg het werkwoord toe aan `TABLES`, `EXPLANATIONS` en `PARTICIPLES`
3. Voeg het werkwoord toe aan `verbs_new.csv` met `irregularity_type: fully_irregular`
4. Voeg testcases toe aan `test-engine.ts`

### Nieuwe voorbeeldzin toevoegen

1. Voeg een regel toe aan `public/content/example_sentences.csv`
2. Format: `verb_id,infinitive,sentence_es,sentence_nl,tense_id,is_cloze`
3. De zin wordt automatisch gekoppeld aan kaarten via `verb_id`

### Nieuwe instelling toevoegen

1. Voeg het veld toe aan `UserSettings` in `src/types.ts`
2. Voeg de standaardwaarde toe aan `DEFAULT_SETTINGS`
3. Verhoog `STORAGE_VERSION` als de structuur verandert
4. Voeg migratie toe in `storage.ts`
5. Voeg UI toe in `renderSettings()` en event listener in `bindEvents()`

## Licentie

MIT — Vrij te gebruiken voor persoonlijk leren of als basis voor je eigen projecten.

## Credits

- Geïnspireerd door [ConjuGato](https://conjugato.com) van Iván & Irina (QotoQot)
- Werkwoorddata: Wiktionary/RAE (CC-BY-SA)
- Onregelmatige werkwoorden en voorbeeldzinnen: handmatig samengesteld
- Audio: Web Speech API + espeak-ng (GPLv3) via @spelling-creator/spellophone (MIT)