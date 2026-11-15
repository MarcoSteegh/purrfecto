# Purrfecto

Spaanse werkwoordvervoeging oefenen met spaced repetition, typing-modus en voorbeeldzinnen.

![Purrfecto](public/Vrolijke%20Spaanse%20Kat%20met%20Waaier.ico)

## Wat is Purrfecto?

Purrfecto is een offline-first webapp om Spaanse werkwoordvervoegingen te oefenen. Gebouwd met TypeScript + Vite, zonder backend, zonder accounts, zonder tracking. Alle voortgang wordt lokaal in je browser opgeslagen.

### Functionaliteiten

- 🎯 **Spaced repetition (SM-2)** — per kaart (verb × tijd × persoon), niet per werkwoord
- 🇪🇸 **Peninsulair Spaans** — inclusief vosotros, geen vos/ustedes
- 📚 **16 tijden** — Presente, Pretérito indefinido, Pretérito imperfecto, Futuro, Condicional, Subjuntivo, Imperativo, Perfectos, Progresivos
- 🧠 **Uitleg per vorm** — begrijp *waarom* de vorm klopt (stamveranderingen, -go, zc, enz.)
- ⌨️ **Toetsenbordsneltoetsen** — 1-4 voor cijfers, Spatie voor volgende, A voor uitspraak, Escape voor onthullen
- ⌨️ **Typing-modus** — type het antwoord, met "bijna goed"-feedback via Levenshtein-afstand
- 🔊 **Uitspraak** — Web Speech API (es-ES)
- 🌙 **Donkere modus** — systeem/vaste lichte/donkere thema
- 💾 **Offline-first** — lokaal localStorage, geen accounts, geen tracking
- 📤 **Exporteren/Importeren** — JSON backup van je voortgang
- 📊 **Statistieken** — moeilijkste kaarten, per-werkwoord breakdown, accuracy
- 🔍 **Queue-filter** — alle rijpe kaarten, alle kaarten (review all), of alleen moeilijke kaarten
- 📖 **Voorbeeldzinnen** — context-gebaseerd leren met cloze-modus (____)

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
| `npm run test` | Draai Vitest unit tests |
| `npm run lint` | ESLint op `src/` |
| `npm run lint:fix` | ESLint met auto-fix |
| `npm run format` | Prettier op `src/**/*.ts` |
| `npm run format:check` | Prettier check (zonder wijzigingen) |

## Tests

```powershell
npm run test          # Vitest unit tests (33 tests)
npx tsx test-engine.ts  # Conjugatie-engine tests (71 tests)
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
│   ├── types.ts                       # Domein-types, UserSettings, DEFAULT_SETTINGS, APP_NAME
│   ├── state.ts                       # Gedeelde mutable state (state-object)
│   ├── storage.ts                     # localStorage opslag + schema-migratie
│   ├── data.ts                        # CSV-parser, TENSES, parseVerbs, parseSentences
│   ├── audio.ts                       # Web Speech API (es-ES)
│   ├── cards.ts                       # Werkwoorden laden, kaarten bouwen, zinnen koppelen
│   ├── queue.ts                       # Wachtrijbeheer, nextCard, gradeCurrent, refillQueue
│   ├── session.ts                     # Sessie-statistieken
│   ├── typing.ts                      # Typ-logica, normalisatie, Levenshtein
│   ├── renderer.ts                    # HTML-generatie: render, renderPractice, renderSettings, renderStats
│   ├── events.ts                      # Event listeners, keyboard handlers, offline-status
│   ├── main.ts                        # Init: loadVerbs → loadSentences → buildCards → nextCard
│   ├── style.css                      # Styling (thema, responsive, toegankelijkheid)
│   ├── engine/
│   │   ├── conjugation.ts             # ConjugatieEngine (regelmatig + stamveranderingen + samengesteld)
│   │   ├── irregular.ts              # Volledig onregelmatige werkwoorden (15: ser, estar, ir, haber, hacer, decir, ...)
│   │   ├── spacedRepetition.ts       # SM-2 algoritme
│   │   ├── spacedRepetition.test.ts  # Unit tests (16)
│   │   └── typing.test.ts            # Unit tests (8)
│   ├── setupTests.ts                  # DOM + localStorage mock voor Vitest
│   └── test-engine.ts                 # Standalone conjugatie-test (71 gevallen)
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
3. **buildCards**: Genereert alle verb × tense × persoon combinaties via `ConjugationEngine`, koppelt zinnen, en slaat op in `localStorage`
4. **nextCard**: Haalt de volgende rijpe kaart uit de wachtrij (SR-gebaseerd)
5. **render**: Genereert HTML en bindt event listeners

### Conjugatie-engine

- **Regelmatige werkwoorden**: per groep (-ar, -er, -ir) met eindingen voor 16 tijden
- **Stamveranderingen**: e→ie, o→ue, e→i, u→ue, o→u (indefinido 3s/3p)
- **Onregelmatige 1e persoon**: go/zc/gu-g (tener→tengo, conocer→conozco, seguir→sigo)
- **Volledig onregelmatige werkwoorden**: per-vorm tabellen (ser, estar, ir, haber, hacer, decir, poder, querer, saber, poner, salir, traer, ver, oír, leer)
- **Samengestelde tijden**: haber + participio (he hablado, había comido, enz.)
- **Imperativo negativo**: "no" + subjuntivo presente (no hables)
- **Subjuntivo futuro**: eindingen op de volledige infinitive (hablare)

### Spaced repetition (SM-2)

Per kaart (verb × tijd × persoon), niet per werkwoord. Parameters:
- `easeFactor` (start 2.5, min 1.3)
- `intervalDays` (0, 1, 3, 7, 14, ...)
- `repetitions`, `streakCorrect`, `totalCorrect`, `totalIncorrect`
- `nextReview` (epoch ms)

Grading: Again (0), Hard (1), Good (2), Easy (3).

### Opslag

- **Settings**: `localStorage` key `conjugato.settings` (JSON)
- **Cards**: `localStorage` key `conjugato.cards` (JSON array)
- **Schema-migratie**: `STORAGE_VERSION` in `types.ts`; `migrateSettings()` en `migrateCards()` in `storage.ts`
- **Export/Import**: JSON backup via instellingen

## Toegankelijkheid (WCAG 2.1 AA)

- `:focus-visible` outline (3px accentkleur)
- Skip-to-content link
- `aria-label` op alle interactieve elementen
- `for`/`id` koppeling op labels
- Focus management bij view-wisseling
- Offline-indicatie met `aria-live="assertive"`
- Responsive breakpoints (640px, 480px)

## CI/CD

GitHub Actions draait bij elke push en PR:
1. Type-check (`tsc --noEmit`)
2. Lint (`eslint`)
3. Format check (`prettier --check`)
4. Unit tests (`vitest run`)
5. Production build (`vite build`)

## Licentie

MIT — Vrij te gebruiken voor persoonlijk leren of als basis voor je eigen projecten.

## Credits

- Geïnspireerd door [ConjuGato](https://conjugato.com) van Iván & Irina (QotoQot)
- Werkwoorddata: Wiktionary/RAE (CC-BY-SA)
- Onregelmatige werkwoorden: handmatig samengesteld op basis van standaard grammatica-regels
- Voorbeeldzinnen: handmatig samengesteld