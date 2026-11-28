# Purrfecto

Spaanse werkwoordvervoeging oefenen met spaced repetition, typ- en luistermodus, voorbeeldzinnen en uitspraak.

![Purrfecto](public/Vrolijke%20Spaanse%20Kat%20met%20Waaier.ico)

## Wat is Purrfecto?

Purrfecto is een offline-first webapp om Spaanse werkwoordvervoegingen te oefenen. Gebouwd met TypeScript + Vite, zonder backend, zonder accounts, zonder tracking. Alle voortgang wordt lokaal in je browser opgeslagen.

### Functionaliteiten

- 🎯 **Spaced repetition (SM-2)** — per kaart (verb × tijd × persoon), niet per werkwoord
- 🇪🇸 **Peninsulair Spaans (Spanje)** — inclusief vosotros, geen vos/ustedes; ontworpen voor Spaans zoals in Spanje gesproken wordt, niet Latijns-Amerikaans
- 📚 **34 tijden met leerlijn** — o.a. presente, pretérito indefinido/imperfecto, futuro/condicional simple, futuro próximo (`ir + infinitief`), subjuntivo presente/imperfecto (-ra/-se)/futuro, imperativo (ook met pronomen), voltooid en progresieve tijden, pretérito anterior en gerundio; elke tijd toont een ERK-badge (A1–C2) en literaire/archaïsche vormen zijn expliciet gelabeld. Standaard staan de 9 A1–B1-kerntijden aan; C1/C2 en literaire tijden blijven uitgeschakeld tot je PRO aanzet via Instellingen → Geavanceerd
- 🧠 **Uitleg per vorm** — begrijp *waarom* de vorm klopt (stamveranderingen, -go, zc, en spellingwissels zoals `cog` + `o` → `cojo`)
- 📋 **Vervoegingstabellen** — overzicht van regelmatige vervoegingen per tijd en groep (-ar, -er, -ir)
- ⌨️ **Toetsenbordsneltoetsen** — 1-4 voor cijfers, Spatie voor volgende, A voor uitspraak, L voor de luisteropdracht herhalen, Escape voor onthullen
- ⚙️ **Overzichtelijke instellingen** — tijden gegroepeerd per mood in uitgelijnde enkelkolomsrijen (checkbox, naam, niveau, PRO) met snelknoppen *Standaard A1–B1* (9 kerntijden), *Alles aan* en *Alles uit*; niveau-badges tonen de leerlijn en PRO-badges markeren geavanceerde tijden
- 🧭 **Plaatsingstest (alleen advies)** — negen vragen over de A1–B1-kerntijden geven een ERK-advies en tonen welke tijden extra aandacht verdienen; de test wijzigt je tijdenkeuze niet en wordt niet opgeslagen
- 🔊 **Automatische uitspraak** — de correcte vorm klinkt automatisch bij het onthullen van een antwoord (instelbaar onder Instellingen → Audio)
- ⌨️ **Typing-modus** — type het antwoord, met "bijna goed"-feedback via Levenshtein-afstand (accenten zijn optioneel, maar `ñ` en `ü` blijven aparte letters)
- 🔤 **Spaanse accent-knoppen** — á é í ó ú ñ ü ¿ ¡ invoegen bij het typen
- 🔊 **Uitspraak** — kies zelf een Spaanse Web Speech-stem (naam + taal opgeslagen) of de ingebouwde espeak-ng-fallback; "Automatisch" pakt es-ES (of een andere Spaanse stem) als die er is; zonder Spaanse stem of bij een verdwenen keuze volgt espeak-ng. Zie Instellingen → Audio, met voorbeeldknop
- 🎧 **Luistermodus en dictee** — de opdracht ("él/ella hablar") wordt automatisch uitgesproken; de tekst verschijnt pas na het onthullen, tenzij je ondertiteling aanzet. Herhaal met de knop of toets L. Bij dictee typ je wat je hoorde; accenten blijven optioneel
- 🌙 **Donkere modus** — systeem/vaste lichte/donkere thema
- 🇪🇸 **Peninsulair Spaans** — met vosotros, zonder vos/ustedes; uitleg op de Over-pagina
- 💾 **Offline-first** — voortgang in IndexedDB (met begrensde localStorage-cache), geen accounts, geen tracking, geen externe fonts
- 📲 **Installeerbaar als app** — knop in Instellingen/Over via het browser-installprompt; op iOS korte uitleg "Deel → Toe aan huisenscherm", met 180/192/512 px iconen
- 📤 **Exporteren/Importeren** — JSON backup van je voortgang
- 📊 **Statistieken** — moeilijkste kaarten, uitsplitsing per werkwoord, nauwkeurigheid, foutanalyse per categorie en lokale inzichten
- 🔒 **Lokale inzichten** — tijd tot eerste kaart, sessies en view-bezoeken blijven op je apparaat en gaan alléén mee via de stats-export
- 🔍 **Wachtrij-filter** — alle kaarten die aan de beurt zijn, alle kaarten (review all), moeilijke kaarten, moeilijkste kaarten (laagste nauwkeurigheid)
- 🔎 **Gesorteerde zoekresultaten** — de werkwoordzoeker splitst treffers in **Exact** en **Zoals …** (losse vertaal-substrings)
- 📖 **Voorbeeldzinnen** — 364 handmatige context-zinnen (102 werkwoorden) plus 56.100 frame-gegenereerde cloze-zinnen voor de 300 frequentste werkwoorden (alle 34 tijden, 9 frame-families, 45,0% van alle kaarten); in cloze-modus wordt de vervoegde vorm vervangen door ____ en direct om invoer gevraagd
- 🐱 **Kat-mascotte** — visuele feedback bij lege state, sessie klaar, fout/correct
- 🛡️ **Error boundaries** — nette foutmelding bij onverwachte fouten
- 📶 **Offline-indicatie** — banner wanneer je offline bent
- ℹ️ **Over-pagina** — versie, auteur, licentie, credits, plus uitleg over de gekozen taalvariant (peninsulair Spaans)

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
| `npm run test` | Draai Vitest unit tests (754 tests, waaronder 451 conjugatie-engine cases) |
| `npm run audit` | Controleer consistentie van data, tijden, formele regels, golden key en beide zinnenbestanden (42 checks) |
| `npm run audit:coverage` | Rapporteer de zin-/clozedekking per tijd en faal onder 45% (ook in CI) |
| `npm run audit:storage` | Worst-case opslagfootprint en acceptatiecriteria (4 MB-drempel) |
| `npm run generate:sentences` | Genereer `example_sentences.generated.csv` uit `sentence_frames.csv` |
| `npm run e2e` | Draai Playwright end-to-end tests |
| `npm run lint` | ESLint op `src/`, `tests/` en `scripts/` |
| `npm run lint:fix` | ESLint met auto-fix (zelfde scope) |
| `npm run format` | Prettier op alle TS-bron-, test- en scriptbestanden |
| `npm run format:check` | Prettier check over dezelfde scope (zonder wijzigingen) |
| `npm run lighthouse` | Lighthouse CI tegen `dist/`; blokkerende drempels voor a11y, best practices en SEO, performance als waarschuwing |
| `npm run prepare` | Husky Git-hooks installeren |

## Tests

```powershell
npm run test              # Vitest unit tests (754 tests, inclusief 451 engine-cases)
npm run audit             # Consistentie-audit van data/tijden/regels + beide zinnenbestanden (42 checks)
npm run audit:coverage    # Zin-/clozedekking per tijd, drempel 45%
npm run audit:storage     # Opslagfootprint (worst-case ~23,4 MB → IDB)
npm run e2e               # Playwright end-to-end tests (77 tests)
```

## Projectstructuur

```
conjugato-web/
├── public/
│   ├── content/
│   │   ├── verbs_new.csv              # 667 werkwoorden (id, infinitive, translation, group, irregularity, rank, is_pro)
│   │   ├── example_sentences.csv      # 364 handmatige voorbeeldzinnen (niet aangeraakt)
│   │   ├── sentence_frames.csv        # 300 frames (Spaans complement + NL principal parts)
│   │   ├── example_sentences.generated.csv # 56.100 gegenereerde cloze-regels (6,12 MiB)
│   │   └── verbs_new.csv.bak          # backup van werkwoorden
│   ├── Purrfecto.ico                   # app-icoon, favicon en logo (kat, 256 px)
│   ├── icon-180.png                    # apple-touch-icon
│   ├── icon-192.png                    # manifest-icoon
│   └── icon-512.png                    # manifest-icoon (maskable)
├── src/
│   ├── types.ts                       # Domein-types, UserSettings, DEFAULT_SETTINGS, APP_NAME, APP_VERSION, STORAGE_VERSION
│   ├── state.ts                       # Gedeelde mutable state (state-object)
│   ├── storage.ts                     # IndexedDB (primair), localStorage-cache, migratie, export/import
│   ├── storageFootprint.ts            # SR-state, byte-schatting en opslagbudgetten
│   ├── data.ts                        # CSV-parser, TENSES, parseVerbs, parseSentences, ExampleSentence
│   ├── formalRules.ts                 # Formele grammaticale regels, vervoegingstabellen, onregelmatige participia
│   ├── audio.ts                       # Hybrid audio: gekozen Web Speech-stem + espeak-ng (WASM)
│   ├── speechVoices.ts                # Stemmen filteren/sorteren, resolutie en migratie van de keuze
│   ├── cards.ts                       # Werkwoorden laden, kaarten bouwen, persoonsbewust zinnen koppelen
│   ├── sentenceFrames.ts              # 9 frame-families, TENSE_PLANS, generator en frame-parser
│   ├── queue.ts                       # Wachtrijbeheer, nextCard, gradeCurrent, refillQueue
│   ├── session.ts                     # Sessie-statistieken
│   ├── activeTime.ts                   # Actieve oefentijd (heartbeat, idle-drempel, cap, pauzes)
│   ├── insights.ts                     # Lokale inzichten: sessies, dagactiviteit, actieve oefentijd
│   ├── sessionState.ts                 # Herstelbare oefenstaat (wachtrij, tellers, actieve tijd)
│   ├── typing.ts                      # Typ-logica, normalisatie, Levenshtein, submitTyped, submitCloze
│   ├── revealSpeech.ts                # Gedeelde uitspraak van de correcte vorm bij onthullen
│   ├── listenSpeech.ts                # Luisteropdracht: automatisch uitspreken, herhalen, ondertiteltekst
│   ├── installPrompt.ts               # PWA-installprompt, iOS-uitleg en afwijzing-cooldown
│   ├── placement.ts                   # Diagnostische plaatsingstest: vragen, sessie, scoring en advies als tekst
│   ├── placement.test.ts              # Unit tests (10: vragen vs. engine, opties, scoring, sessie en adviestekst)
│   ├── renderer.ts                    # HTML-generatie: render, renderPractice, renderSettings, renderStats, renderTables, renderAbout
│   ├── events.ts                      # Event delegation, keyboard handlers, import/export, offline-status
│   ├── main.ts                        # Init: loadVerbs → loadSentences → buildCards → nextCard
│   ├── style.css                      # Styling (thema, responsive, toegankelijkheid, animaties)
│   ├── setupTests.ts                  # DOM + localStorage mock voor Vitest
│   ├── typing.test.ts                 # Unit tests (28: normalisatie, Levenshtein, accent-sneltoetsen, feedback bij verkeerde wijs, uitspraak bij onthullen)
│   ├── revealSpeech.test.ts           # Unit tests (4: uitspraaktekst en de twee schakelaars)
│   ├── listenSpeech.test.ts           # Unit tests (5: opdrachttekst, cloze-uitzondering, auto/herhaal)
│   ├── practiceMode.test.ts           # Unit tests (3: vier modi, legacy boolean, corrupte waarden)
│   ├── lookup.test.ts                 # Unit tests (13: zoekvolgorde, Exact/Zoals…-split, vervoegingsnaslag)
│   ├── storage.test.ts                # Unit tests (31: opslag, migratie, IDB-fallback, import, herstelpunt)
│   ├── cards.test.ts                  # Unit tests (13: kaartopbouw, person-herstel, SR-state, futuro próximo, persoonsfiltering, CSV-merge, content-paden onder Vite-base)
│   ├── cloze.test.ts                  # Unit tests (5: hele woorden, eerste match, lege antwoorden, regex-metacharacters, pariteit met de oude regex)
│   ├── sentenceFrames.test.ts         # Unit tests (11: frames, persoonsregels, generator, pilotdata, NL-volgorde)
│   ├── session.test.ts                # Unit tests (14: grading, Again-requeue, transitie, stress)
│   └── engine/
│       ├── conjugation.ts             # ConjugationEngine (regelmatig + stamveranderingen + samengesteld + onregelmatig)
│       ├── conjugation.test.ts        # Unit tests (6: -ir sterke stam, spellingwissels en uitleg)
│       ├── conjugationCases.ts        # 451 regressiecases als data (invoer + verwachte vorm)
│       ├── conjugationCases.test.ts   # Vitest it.each over alle engine-cases (451)
│       ├── irregular.ts               # 15 volledig onregelmatige werkwoorden + 45 onregelmatige participia
│       ├── spacedRepetition.ts        # SM-2 algoritme
│       └── spacedRepetition.test.ts   # Unit tests (16)
├── scripts/
│   ├── audit.ts                       # Consistentie-audit van data, tijden, regels en beide zinnenbestanden (42 checks)
│   ├── audit-storage.ts               # Worst-case footprint + opslagbudgetten (5 checks)
│   ├── coverage-analysis.ts           # Zin-/clozedekking per tijd; faalt onder de drempel
│   ├── coverageThreshold.ts           # Drempel van 45% + pure check (ook per tijd/PRO-status)
│   ├── coverageThreshold.test.ts      # Unit tests voor de dekkingsdrempel (3)
│   ├── generateSentences.ts           # CSV-export van de frame-generator
│   ├── golden_forms.csv               # Handmatige golden answer key (27 kritieke vormen)
│   ├── goldenForms.ts                 # Loader + checker voor de golden key
│   └── goldenForms.test.ts            # Unit tests voor de golden key (2)
├── tests/e2e/                         # Playwright end-to-end tests
├── .github/workflows/ci.yml           # GitHub Actions CI-pijplijn
├── eslint.config.js                   # ESLint flat config
├── .prettierrc                        # Prettier configuratie
├── vite.config.ts                     # Vite + Vitest config
├── tsconfig.json                      # TypeScript configuratie
├── package.json                       # Dependencies en scripts
├── Leerlijn-voorstel.md                # stage/mastery + 34-tijden-mapping; sortering in Instellingen toegepast
└── START_HIER.md                      # Snelstartgids
```

## Architectuur

### Data-flow

```
loadVerbs() → loadSentences() → buildCards() → nextCard() → render() → bindEvents()
```

1. **loadVerbs**: Haalt `verbs_new.csv` op en parseert naar `Verb[]`
2. **loadSentences**: Haalt `example_sentences.csv` en (optioneel) `example_sentences.generated.csv` op en voegt ze samen tot `Map<number, ExampleSentence[]>`; gegenereerde zinnen zijn persoonsspecifiek
3. **buildCards**: Genereert alle verb × tense × persoon combinaties via `ConjugationEngine`, koppelt zinnen, en slaat SR-state op in IndexedDB (met een begrensde localStorage-cache)
4. **nextCard**: Haalt de volgende kaart die aan de beurt is uit de wachtrij (SR-gebaseerd)
5. **render**: Genereert HTML en bindt event listeners (event delegation)

### Voorbeeldzinnen: frame-families

Handmatige zinnen blijven in `example_sentences.csv`; gegenereerde zinnen staan in een apart bestand. Eén frame per werkwoord bevat een Spaans complement, een Nederlands complement en vier Nederlandse principal parts (`inf`, `present`, `past`, `participle`). `src/sentenceFrames.ts` combineert dat frame met de engine-vormen voor alle 34 tijden en alle toegestane personen. Negen labels in zeven families bepalen de omgeving:

- **F1** indicatief simpel/futuro próximo, **F2** perfecto, **F3a/F3b** subjuntivo met `Espero que` / `Esperaba que`, **F4a/F4b** progressief met/zonder trigger, **F5** imperatief, **F6** imperatief met pronomen, **F7** gerundium.
- De Spaanse vorm komt altijd uit `ConjugationEngine`; de familie bepaalt alleen de trigger en waar het woord staat. Daardoor blijft cloze ook voor samengestelde vormen (`he hablado`, `estoy hablando`) kloppen.
- `pickSentence()` filtert op `person_id`: een cloze-zin van een andere persoon wordt nooit als gat getoond. Oude zinnen zonder `person_id` blijven persoononafhankelijk werken.
- De frame-catalogus omvat de 300 frequentste werkwoorden en levert 56.100 regels (45,0% dekking). `npm run generate:sentences` herbouwt het bestand; `npm run audit` en `npm run audit:coverage` bewaken de kwaliteit en de precachelimiet van 8 MiB; de dekkingsaudit faalt sinds de drempelcheck onder 45% (totaal, per PRO-status en per tijd).

### Conjugatie-engine

- **Regelmatige werkwoorden**: per groep (-ar, -er, -ir) met uitgangen voor 34 tijden
- **Orthografie**: -car→qu, -gar→gu, -zar→c, -guar→gü, -cer/-cir→zc of z, -ger/-gir→j, -quir→c en -guir→g; -eer/-aer/-uir krijgen een y in indefinido 3s/3p en subjuntivo imperfecto (creyó, oyó, incluyó). De wissel wordt in de uitleg expliciet benoemd (`coger: stam "cog" + o. g vóór a/o → j: cojo.`) en geldt alleen waar de klank anders zou veranderen — niet bij `coges` of `cogió`
- **Stamveranderingen**: e→ie, o→ue, e→i, u→ue, o→u; de e→i/o→u in pretérito/subjuntivo imperfecto geldt alléén bij -ir (durmió, pidió, pero contó)
- **Onregelmatige 1e persoon**: go/zc/gu-g (tener→tengo, conocer→conozco, seguir→sigo)
- **Sterke pretérito**: tuve/tuvo, vine/vino, hube/hubo (ook bij afgeleiden als obtener en retener)
- **Volledig onregelmatige werkwoorden**: per-vorm tabellen (ser, estar, ir, haber, hacer, decir, poder, querer, saber, poner, salir, traer, ver, oír, leer, dar, caber, andar, oler, errar, reír), met prefix-bewuste afgeleiden (suponer, deshacer, prever, satisfacer, …) en een -ra→-se-fallback
- **Samengestelde tijden**: haber + participio (he hablado, había comido, enz.); onregelmatige participia zoals reído, sonreído en previsto
- **Imperativo negativo**: "no" + subjuntivo presente (no hables)
- **Subjuntivo futuro**: gevormd uit de 3e persoon meervoud van het pretérito indefinido (hablaron → hablare, habláremos)
- **Reflexieve werkwoorden**: pronomen worden door de engine geproduceerd (me lavo, lávate, lavándose)
- **Progresieve tijden**: `estar` + gerundio (estoy hablando, nos lavábamos → nos estábamos lavando)
- **Onregelmatige participia**: 45+ (abierto, escrito, muerto, roto, vuelto, enz.)

### Spaced repetition (SM-2)

Per kaart (verb × tijd × persoon), niet per werkwoord. Parameters:
- `easeFactor` (start 2.5, min 1.3)
- `intervalDays` (0, 1, 3, 7, 14, ...)
- `repetitions`, `streakCorrect`, `totalCorrect`, `totalIncorrect`
- `nextReview` (epoch ms)

Grading: Again (0), Hard (1), Good (2), Easy (3).

### Opslag (v2 — SR-state only, IndexedDB primair)

- **Source of truth**: IndexedDB `purrfecto-backup`, store `cards` met per kaart een SR-state entry (key, easeFactor, intervalDays, repetitions, lastReviewed, nextReview, totalCorrect, totalIncorrect, streakCorrect)
- **Settings**: `localStorage` key `conjugato.settings`, gespiegeld naar IndexedDB zodat ze ook na verlies van localStorage kloppen
- **Cache**: `localStorage` key `conjugato.cards` is alleen een begrensde cache (2 MB). Bij een te grote dataset wordt hij automatisch verwijderd; de schakelaar in Instellingen bepaalt of hij wordt bijgehouden
- **Migratie**: bij de eerste start na deze versie worden bestaande v2-gegevens uit localStorage en een eventuele oude IDB-backup samengevoegd (`mergeCardMaps`) en naar IndexedDB geschreven. Daarna markeert een `meta`-record de migratie als klaar
- **Grade-write**: `saveCard()` schrijft alléén de gewijzigde kaart (O(1)); de hele Map wordt alleen bij kaartopbouw/import/reset weggeschreven
- **Herstel**: bij een opslagfout toont de app een toast met een directe "Exporteer voortgang"-actie. Als IndexedDB onbereikbaar is, blijft er daarnaast een permanente waarschuwing met exportknop bovenaan de app staan
- **Export/Import**: JSON backup via instellingen (versie 2, met settings, SR-state en lokale inzichten — geen volledige kaarten; die zijn uit de content herleidbaar)

Worst-case: 667 werkwoorden × 34 tijden × 6 personen = 136.068 kaarten ≈ 23,4 MB SR-state (gemeten door `npm run audit:storage`). Dat past niet in localStorage (5–10 MB), vandaar IndexedDB als primaire opslag. `npm run audit:storage` bewaakt de 4 MB-drempel voor de localStorage-footprint; de dev-diagnose (`window.__purrfectoStorage()`) toont kaartaantal, localStorage-grootte en de laatste schrijftijd.

### Lokale inzichten

`conjugato.insights` bewaart alleen: tijd tot de eerste kaart, aantallen gestarte/beëindigde sessies, view-bezoeken en waar de laatste sessie eindigde. Er is geen netwerkverzoek, geen tracking en geen koppeling aan een account. De cijfers staan in de stats-view en worden alléén opgenomen als je zelf **Exporteer statistieken (JSON)** klikt. “Reset voortgang” wist ze mee.

De initiële kaartopbouw hoeft de volledige, uit content afleidbare kaartset niet weg te schrijven; alleen unieke SR-state (na beoordelingen) gaat naar IndexedDB. Hierdoor verschijnt de eerste kaart sneller en blijft de Lighthouse-score stabiel.

### Audio (hybrid TTS)

1. **Web Speech API** (primary): als een Spaanse stem beschikbaar is (es-ES of es-*), gebruik die
2. **espeak-ng** (fallback): als geen Spaanse stem, laad espeak-ng via WebAssembly (eenmalig ~4.7 MB, daarna gecached)
3. **Web Audio API**: PCM samples → AudioBuffer → AudioBufferSourceNode

### Toegankelijkheid (WCAG 2.1 AA)

- `:focus-visible` outline (3px accentkleur)
- Skip-to-content link (WCAG 2.4.1)
- Semantische `<main>`-structuur en focus management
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
4. Dependency-audit (`npm run audit:deps`, blokkeert op high/critical via `npm audit`)
5. Data-consistentie-audit (`npm run audit`)
6. Opslag-audit (`npm run audit:storage`)
7. Unit tests (`vitest run`, 754 tests inclusief de 451 conjugatie-engine cases)
8. Production build (`vite build`)
9. Lighthouse CI (`npm run lighthouse`, 3 runs + median; a11y/best practices/SEO blokkerend, performance waarschuwend — zie `lighthouserc.json`)
10. Playwright E2E tests (`npm run e2e`)

`npm ci` controleert bovendien dat `package-lock.json` overeenkomt met `package.json`. `.github/dependabot.yml` opent wekelijks PR's voor npm- en GitHub Actions-updates; die PR's doorlopen dezelfde CI. Majorupdates van `typescript` worden genegeerd: `package.json` en de lockfile-root houden de range `>=5.6.0 <6.0.0`, omdat `@typescript-eslint` 8.x alleen TypeScript `<6.1.0` ondersteunt (anders faalt `npm ci` met `ERESOLVE`).

Bij een tag `v*.*.*` publiceert `.github/workflows/release.yml` na dezelfde checks een GitHub Release met een zip van `dist/` en automatisch gegenereerde release notes. De tag moet overeenkomen met de versie in `package.json` (bijv. `v0.4.3`).

### GitHub Pages

De live-versie staat op **https://marcosteegh.github.io/purrfecto/**. `.github/workflows/deploy.yml` bouwt bij elke push naar `main` met `VITE_BASE=/purrfecto/` (de project-path van de repo `purrfecto`) en publiceert `dist/` via `actions/deploy-pages@v4`. Lokaal en in de release-zip blijft `VITE_BASE` leeg, zodat de app daar op `/` draait. `scripts/deployConfig.test.ts` (7 tests) bewaakt de path-koppeling, het base-aware ophalen van de CSV’s en logo’s, het gebruik van `Purrfecto.ico` als favicon/manifest-icoon/logo, de wacht/retry bij een lege artifact-lookup en voorkomt dat er weer een redirect-index wordt toegevoegd die op een project-site naar zichzelf doorstuurt.

Node.js 22 (voor `Map.groupBy` compatibiliteit).

## Extensie-gids

### Nieuwe tijd toevoegen

1. Voeg de tijd toe aan `TENSES` in `src/data.ts`
2. Voeg de tenseKey toe aan `ENDINGS_FOR` in `src/engine/conjugation.ts` (of een speciaal geval)
3. Voeg eventueel stamveranderingen toe in `changeFor()`
4. Draai `npm run test` om te valideren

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

1. Voeg een regel toe aan `public/content/sentence_frames.csv` (kolommen: `verb_id`, `infinitive`, `comp_es`, `comp_nl`, `nl_inf`, `nl_part`, `nl_aux_inf`, `nl_imp`, `nl_present`, `nl_past`, `nl_aux`, `nl_modal`, optioneel `notes`)
2. De zes Nederlandse persoonsvormen staan `|`-gescheiden in vaste volgorde: yo, tú, él/ella, nosotros, vosotros, ellos/ellas
3. Draai `npm run generate:sentences` en daarna `npm run audit`; de generator schrijft alleen `example_sentences.generated.csv`
4. De tijd→familie→template-koppeling staat centraal in `TENSE_PLANS` in `src/sentenceFrames.ts`; wijzig die alleen als je een nieuwe tijd of familie toevoegt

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