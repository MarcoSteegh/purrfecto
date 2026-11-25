# Changelog

Alle noemenswaardige wijzigingen in Purrfecto worden hier vastgelegd.
Het formaat volgt [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) en de versies volgen [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Toegevoegd

- **Frame-catalogus uitgebreid van 100 naar 300 werkwoorden** (top-300 op `frequency_rank`, 200 nieuwe frames): `npm run generate:sentences` levert nu 56.100 cloze-regels; de dekking stijgt van 18.707 naar 56.107 van de 124.717 kaarten (15,0% → 45,0%) over alle 34 tijden, ongeveer 45,0% per tijd. De nieuwe frames zijn op woordvolgorde en UTF-8 gecontroleerd: dubbel-gecodeerde `ñ` bij `diseñar`, `engañar` en `enseñar` is hersteld; `echarse` kreeg het juiste hulpwerkwoord ("Ik ben op de bank gelegen"), `educar` een ondeelbaar "onderwijzen" en `enriquecerse` een niet-reflexief "rijk worden", zodat ook toekomst, perfect en gerundium grammaticaal blijven. Verder zijn o.a. `calentarse`, `cepillar`, `convenir`, `deshacer`, `devolver` en `duchar(se)` gecorrigeerd. `src/sentenceFrames.test.ts` bewaakt nu de top-300-dekking en vierentwintig representatieve Nederlandse volgordes (711 unit-tests totaal). De gegenereerde CSV groeide naar 6,12 MiB; `MAX_PRECACHE_BYTES` in `scripts/precacheLimit.ts` is verhoogd naar 8 MiB, gedeeld door `vite.config.ts` en `npm run audit`. `npm run build` toont 18 precache-entries van 7989,53 KiB, ruim binnen die limiet. De handmatige `example_sentences.csv` (364 zinnen) is niet aangeraakt.
- **Luistermodus en dictee**: `practiceMode` vervangt de `typingMode`-boolean met vier modi (`reveal`, `type`, `listen`, `dictate`); oude backups migreren `true` → `type` en `false` → `reveal` (`STORAGE_VERSION` 3 → 4). In `listen`/`dictate` spreekt `src/listenSpeech.ts` bij elke nieuwe kaart automatisch "persoon + infinitief" uit en verschijnt de tekst pas na het onthullen, tenzij ondertiteling (`listenSubtitles`, standaard aan) aan staat. Herhaal met `#btn-repeat` of toets L — ook met Uitspraak uit. Dictee gebruikt het bestaande typeveld met accenten en "bijna goed"-feedback; cloze-kaarten worden niet uitgesproken vóór het onthullen. Negen unit-tests, een storage-migratietest en drie Playwright-tests (inclusief a11y/focus en persistentie) bewaken dit.
- **Spaanse stemkeuze**: Instellingen → Audio toont alle beschikbare `es`-stemmen (es-ES eerst), "Automatisch" en "Ingebouwde fallback (espeak-ng)", plus een voorbeeldknop. De keuze wordt als naam + taal opgeslagen in `UserSettings.speechVoice` (`STORAGE_VERSION` 2 → 3); `src/speechVoices.ts` valideert geïmporteerde/corrupt keuzes en valt terug op `auto` als een gekozen stem later verdwijnt. Vier pure unit-tests, een storage-migratietest en een Playwright-test (met gestubte stemlijst) bewaken dit.
- **PWA-installprompt**: `src/installPrompt.ts` bewaart het `beforeinstallprompt`-event en toont een installknop in Instellingen en Over. Na een afwijzing blijft de knop zeven dagen weg (`conjugato.installDismissedUntil`); `appinstalled` en standalone-modus verbergen hem definitief. iOS Safari krijgt "Deel → Toe aan huisenscherm" omdat daar geen browser-event is. `index.html` kreeg een 180 px `apple-touch-icon`, het manifest 192/512 px PNG-iconen. Zeven unit-tests en vier Playwright-tests (ook met iPhone-user-agent) bewaken dit gedrag.
- **Dependency-audit in CI en release**: `npm run audit:deps` (`npm audit --audit-level=high`) blokkeert high/critical kwetsbaarheden; moderate bevindingen (momenteel 9, via dev-tooling) blijven zichtbaar maar blokkeren niet en worden door Dependabot opgevolgd. `npm ci` controleert de lockfile-tegenover-`package.json`; `.github/dependabot.yml` opent wekelijks gegroepeerde npm- en GitHub Actions-updates. README en Documentatie beschrijven de nieuwe stap.
- **TypeScript-versie gebonden aan de toolchain**: `typescript` staat expliciet op `>=5.6.0 <6.0.0` in `package.json` en de lockfile-root; `.github/dependabot.yml` negeert majorupdates van `typescript`. `@typescript-eslint` 8.x accepteert namelijk alleen TypeScript `<6.1.0`, zodat de gegroepeerde Dependabot-PR met TypeScript 7 `npm ci` liet falen met `ERESOLVE`. `src/toolchain.test.ts` (2 tests) bewaakt de range, de lockfile-root en de ignore-regel; README en Documentatie leggen de koppeling uit.

- **Didactische labeling en standaardset voor tijden**: alle 34 tijden hebben nu `level` (A1–C2) en `register` (algemeen/formeel/literair) als metadata op `Tense`. De tijdkeuze toont badges zoals `B1` en `C2 · literair`, met `aria-label` en `title` voor schermlezers. De literaire/archaïsche vormen — subjuntivo futuro(-perfecto), pretérito anterior en de `-se`-progresieven (ids 16, 17, 18, 25, 30, 32, 33) — zijn expliciet gemarkeerd; `is_pro_only` blijft een aparte harde PRO-gate. `STANDARD_TENSE_IDS` is de enige bron voor de negen A1–B1-kerntijden, zowel voor `DEFAULT_SETTINGS` als voor de knop *Standaard A1–B1* (voorheen *Aanbevolen*). Dit is een preset en geen nieuwe instelling: `STORAGE_VERSION` blijft 4 en bestaande gebruikers houden hun selectie. Vier unit-tests, drie audit-checks en een Playwright-test bewaken dit.

### Gewijzigd

- **Eén testinfrastructuur**: de 467 standalone engine-cases uit `test-engine.ts` zijn verhuisd naar `src/engine/conjugationCases.ts` (data) en `src/engine/conjugationCases.test.ts` (Vitest `it.each`); de 16 exact dubbele cases zijn verwijderd, zodat 451 unieke cases overblijven. De totale Vitest-suite telt nu 711 tests. `npm run test:engine`, de aparte CI-/release-stappen en de vermeldingen in lint, format en `tsconfig.json` zijn verwijderd; een equivalentiecheck bevestigde dat geen enkele unieke case verloren ging. De onafhankelijke golden answer key (`scripts/golden_forms.csv`) blijft bewust een aparte datalaag met een eigen Vitest-test en audit-check.
- **Spaanse uitspraak zonder Spaanse stem**: `resolveVoice()` viel bij `auto` terug op `voices[0]`, waardoor een Engelse of Nederlandse systeemstem Spaanse vormen uitsprak ("yo hablo" met verkeerde fonetiek). `auto` kiest nu de beste Spaanse stem (es-ES eerst, dan es-*) en geeft anders `null`, zodat `speakEs()` de espeak-ng-fallback gebruikt. Een regressietest in `src/speechVoices.test.ts` bewaakt dit; README en Documentatie zijn bijgewerkt.


## [0.4.0] - 2026-11-24

### Toegevoegd

- **Frame-catalogus uitgebreid van 50 naar 100 werkwoorden** (top-100 op `frequency_rank`, 50 nieuwe frames): `npm run generate:sentences` levert nu 18.700 cloze-regels; de dekking stijgt van 9.656 naar 18.707 van de 124.717 kaarten (7,7% → 15,0%) over alle 34 tijden, ongeveer 15,0% per tijd. Nederlandse frames zijn op woordvolgorde gecontroleerd: `agradecer` kreeg "voor je hulp", `ahorcar` "aan de galg", `amenazar` "met prijsverhogingen" en `apagar` het ondeelbare "doven", zodat ook toekomst, perfect en gerundium grammaticaal blijven; `amar` en `atreverse` kregen natuurlijkere complementen. `src/sentenceFrames.test.ts` controleert nu de top-100-dekking en negen representative Nederlandse volgordes (232 unit-tests totaal). De gegenereerde CSV (2,04 MiB) overschreed Workboxes standaard-precachelimiet van 2 MiB; `vite.config.ts` gebruikt nu de gedeelde `MAX_PRECACHE_BYTES` (4 MiB) uit `scripts/precacheLimit.ts`, en `npm run audit` bewaakt die limiet (37 checks). Beide CSV's blijven daarmee offline beschikbaar via de service worker.
- **Frame-catalogus uitgebreid van 20 naar 50 werkwoorden** (top-50 op `frequency_rank`, 30 nieuwe frames): `npm run generate:sentences` levert nu 9.350 cloze-regels; de dekking stijgt van 4.229 naar 9.656 van de 124.717 kaarten (3,4% → 7,7%) over alle 34 tijden. De Nederlandse principal parts zijn herzien op scheidbare werkwoorden: `nl_inf` bevat alleen ondeelbare infinitieven, zodat volgordes als "Ik breek af het plan." niet meer voorkomen; de pilotframes van `abordar` en `abortar` zijn mee gecorrigeerd. `src/sentenceFrames.test.ts` controleert nu de top-50-dekking en de scheidbaar-vrije infinitieven (231 unit-tests totaal).
- **Voorbeeldzinnen uitgebreid van 154 naar 217 zinnen** (21 → 46 gedekte werkwoorden): de meest frequente werkwoorden zonder context kregen per twee à drie natuurlijke zinnen in presente, plus cloze-varianten en aanvullende zinnen in indefinido, pretérito perfecto en futuro próximo (o.a. conocer, abrir, aprender, acordarse, acostarse, almorzar, andar, atreverse, avanzar, agradecer). Elke nieuwe zin is met de content-audit tegen de conjugatie-engine gecontroleerd; de dekkingsstatistiek in de audit toont de nieuwe stand.
- **Frame-gebaseerde zingeneratie voor alle 34 tijden**: `src/sentenceFrames.ts` combineert één frame per werkwoord (Spaans/Nederlands complement + vier Nederlandse principal parts) met de engine-vormen. Negen labels in zeven families (F1, F2, F3a/b, F4a/b, F5, F6, F7) bepalen de trigger en de Nederlandse woordvolgorde; de Spaanse vorm komt altijd uit de engine. De pilot van de 20 frequentste werkwoorden levert 3.740 cloze-regels in het aparte `public/content/example_sentences.generated.csv`; de handmatige `example_sentences.csv` blijft ongewijzigd. `npm run generate:sentences` herbouwt het bestand, `npm run audit:coverage` rapporteert de dekking per tijd (3,4% over alle 34 tijden, tegenover 2,5% onder de 9 standaardtijden). Frame-catalogus, generator, 9 nieuwe frame-tests, 5 regressietests voor de kaartkoppeling en 6 extra audit-checks zijn toegevoegd.
- **Voorbeeldzinnen verder uitgebreid van 217 naar 363 zinnen** (46 → 101 gedekte werkwoorden): de **volledige top-100 frequentste werkwoorden** heeft nu minstens één contextzin, inclusief de resterende ongedekte (o.a. abandonar, abrazar, acompañar, acordar, acostumbrar(se), adivinar, admitir, aguantar, alcanzar, aprobar, arreglar, arrepentirse, atacar, atraer, averiguar). Stamveranderende en orthografisch onregelmatige werkwoorden tonen de wisseling in de zin (acuerdo, aprieta, amanece, atraigo). Elke zin is met de content-audit tegen de conjugatie-engine gecontroleerd (28 checks, 0 fouten).

- **Automatische uitspraak bij onthullen** (nieuwe instelling `autoSpeakOnReveal`, standaard aan): de correcte vorm wordt automatisch uitgesproken zodra een antwoord wordt onthuld — via de knop "Weet ik niet", Escape, Spatie, of na het indienen van een getypt (cloze-)antwoord, correct of fout. De uitspraak volgt de bestaande master-schakelaar "Uitspraak inschakelen"; in Instellingen → Audio staat nu de losse schakelaar "Correcte vorm automatisch uitspreken bij onthullen". Oudere backups zonder deze instelling krijgen de standaardwaarde via `migrateSettings()`.
- De werkwoordzoeker splitst resultaten in twee groepen met koppen **Exact** en **Zoals …**: naam- en vertaaltreffers (exact, prefix of betekenisvolle substring in de infinitief) bovenaan, losse vertaal-substrings — de fuzzy ruis — apart eronder. `searchVerbsDetailed()` levert de gesplitste lijst; de bestaande `searchVerbs()` blijft beschikbaar als vlakke lijst. De limiet geldt over beide groepen samen.
- De Over-pagina verklaart nu onder **"Welke variant van Spaans?"** dat Purrfecto peninsulair Spaans oefent (met vosotros, zonder vos/ustedes) en dat niet-genoemde vormen bewust niet zijn opgenomen.
- Een korte uitleg in Instellingen → Audio dat de espeak-ng-fallback een benadering is, geen echte castellano-stem.
- Eén gedeelde uitspraakhelper `speakRevealedAnswer()` in `src/revealSpeech.ts` voor de reveal-knop, sneltoetsen en alle vier antwoordpaden (getypt/cloze, correct/fout). `personEs()` staat nu in `types.ts` en wordt door `renderer.ts` opnieuw geëxporteerd, zodat audio- en rendercode dezelfde persoonsnamen gebruiken.
- Regressietests voor de uitspraakhelper (4), de vier antwoordpaden in `typing.test.ts` (4), de migratie van `autoSpeakOnReveal` (1) en de persistente schakelaar en ARIA-groepen in e2e (2). README en Documentatie zijn bijgewerkt naar 231 unit-tests en 61 e2e-tests.

### Veranderd

- `loadSentences()` laadt nu ook `example_sentences.generated.csv` en voegt gegenereerde zinnen samen met de handmatige content; als het gegenereerde bestand ontbreekt, werkt de app gewoon door. `ExampleSentence` heeft velden voor `person_id`, `origin` en `family`, met backwards-compatible parsing van de oude 6-kolommen-CSV.
- `pickSentence()` filtert zinnen op persoon. In cloze-modus wordt nooit een cloze-zin van een andere persoon getoond; een gewone voorbeeldzin blijft wel zichtbaar. Oude zinnen zonder `person_id` blijven persoononafhankelijk werken.
- De topbar breekt op smallere viewports om: op 480 px staat de navigatie op een eigen regel met twee knoppen per regel, zonder afkapping of horizontaal scrollen.
- Het lichte thema heeft nu AA-contrast: `--accent` is donkerder (`#b4481f`), `--muted` is bijgesteld en de `opacity: 0.7` op `.queueinfo` is verwijderd. Accentknoppen en hulptekst halen ruim 4,5:1.
- De werkwoordzoeker gebruikt het ARIA-comboboxpatroon (`role="combobox"`, `aria-expanded`, `aria-controls`, `aria-activedescendant`) met niet-focusbare `role="option"`-resultaten. Zoeken met pijltjestoetsen en Enter blijft ongewijzigd, maar levert geen tien extra tabstops meer op.
- Gemengde taal is verwijderd: `Wachtrijfilter`, `Dagelijks doel`, `Weergave` en `Alle kaarten (alles herhalen)`.
- E2e-asserties toegevoegd voor de topbar op 480 px, het contrast in beide thema's en de combobox-semantiek (WCAG 1.4.3, 1.4.10 en 4.1.2).
- De werkwoordzoeker toont geen alfabetische lijst meer bij een lege zoekterm. Er verschijnen pas suggesties nadat je een infinitief of vertaling hebt getypt; tot dan is alleen de typ-hint zichtbaar.
- De knoppen onderaan Instellingen (export, import, reset, ongedaan maken) staan in een flex-groep met 0,5 rem afstand. Ook bij smalle viewports, waar ze afbreken, plakt Reset voortgang niet meer tegen Exporteer voortgang aan.
- De tekstwaarde van "laatste sessie" onder Lokale inzichten gebruikt geen getallettertype meer: hij past met een kleinere, wrapbare tekst binnen het kaartje.
- De navigatieknop **Tabellen** heeft een eigen tabelicoon in plaats van het staafdiagram dat ook bij **Statistieken** staat.
- De uitleg en formele regels zijn aangepast aan de gecorrigeerde vormen: het futuro próximo behoudt de eind-`r` van de infinitief (`vais a lavaros`), en het subjuntivo presente noemt de sterke `-ir`-stam bij `nosotros`/`vosotros` (`pidamos`, `durmamos`, `mintamos`) naast de zwakke stam bij `-ar`/`-er`.
- De sessiesamenvatting toont niet langer de kloktijd sinds sessiestart ("minuten", inclusief inactiviteit) maar **actief geoefend**: alleen de tijd waarin je recent actief bent in de oefenview. Een heartbeat van 5 s schrijft de deltas weg; na 45 s zonder interactie stopt de telling en een enkele delta is begrensd tot 30 s (tegen wake-ups en achterstallige ticks). De meting pauzeert bij de samenvatting, bij navigatie weg van Oefen, bij een verborgen tab en bij het verlaten van de pagina; opgebouwde tijd overleeft een herladen via de opgeslagen oefenstaat.
- De koppen **Exact** en **Zoals …** in de werkwoordzoeker zijn echte `role="group"`-elementen met een `aria-label` binnen de listbox; de zichtbare kop is `aria-hidden`, zodat screenreaders de groepsnaam niet dubbel voorlezen.

### Opgelost

- Het dekkingsprobleem van voorbeeldzinnen is structureel aangepakt: in plaats van handmatig duizenden zinnen te schrijven, worden cloze-zinnen uit reviewbare frames gegenereerd. De eerdere beperking tot 9 tijden is vervangen door alle 34, georganiseerd in 7 families; de gegenereerde zinnen zijn persoonsspecifiek en blijven dus bij elke kaart bij het juiste antwoord horen.
- Een correct cloze-antwoord liet de automatische uitspraak nog weg: `submitCloze()` riep de helper alleen in het foutpad aan. Nu gebruiken alle vier onthullingspaden (getypt/cloze, correct/fout) dezelfde helper, met regressietests.
- Herhalingen uit de later-bucket ("Opnieuw") worden niet meer uitgesteld tot de volledige buffer van 200 kaarten leeg is: ze komen gemiddeld elke vijfde kaart terug. De interleave-teller staat in de lokale oefenstaat en overleeft een herladen.
- Gerichte oefensessies vanuit Statistieken worden niet meer afgekapt tot 200 kaarten en blijven actief na herladen. De selectie eindigt pas als alle geselecteerde kaarten zijn beoordeeld.
- De `hard`- en `hardest`-filters roteren nu ook over werkwoorden (één kaart per werkwoord per passage, zwakste eerst), zodat niet steeds dezelfde top-200 zwakke kaarten terugkomen.
- "Verder oefenen" verhoogt het dagdoel met een vaste top-up van 10 in plaats van het te vermenigvuldigen: bij een doel van 300 wordt het 310, 320, 330 — niet 600, 900, 1200.
- Quota- en andere opslagfouten in de lokale inzichten en de oefenstaat worden gemeld via de centrale handler (gedempt tot één melding per minuut per schrijfweg). De geruststelling "Je voortgang staat veilig in IndexedDB" verschijnt alleen als IndexedDB echt de primaire opslag is; anders volgt een export-actie.
- Klikken in een verouderd tabblad toont opnieuw de melding met **Opnieuw laden**. Acties zwijgen niet meer nadat de oorspronkelijke toast is verdwenen.
- Het juistheidspercentage in de sessiesamenvatting kan niet meer boven de 100% uitkomen: het rekent nu over alle beoordelingen (`correct + again`) in plaats van alleen over het aantal kaarten voor het dagdoel. Het eerste getal heet nu "voor je doel".
- Een render tijdens de feedback-animatie laat geen bevroren kaart meer achter: in de oefenview gaat de app direct door naar de volgende kaart. Buiten de oefenview (bijvoorbeeld na navigeren naar Instellingen) blijft annuleren van de timer het bedoelde gedrag.
- `Ongedaan maken` weigert een herstelpunt waarvan de metadata ontbreken of corrupt zijn, in plaats van een ongepreviewde oude staat terug te zetten. De reden wordt via de centrale opslaghandler gemeld.
- `previewBackup()` valideert het backupformaat vóór het uitlezen van `exportedAt`. Een backup met `exportedAt: null` of een ander ongeldig type geeft nu een nette foutmelding of "Backup zonder datum" in plaats van een TypeError.
- Een corrupte `localStorage`-cache met kaarten wordt niet langer stilzwijgend genegeerd: lees- en formaatfouten gaan naar de centrale opslaghandler, en losse ongeldige elementen worden overgeslagen zonder de geldige kaarten te verliezen.
- Het bereikte dagdoel wordt betrouwbaar aangekondigd via de permanente live region ("Dagdoel gehaald! 🎉 Sessie klaar…"). De zichtbare tekst in de voortgangsbalk is geen `aria-live` meer: een live region die al gevuld wordt ingevoegd, wordt door screenreaders vaak overgeslagen.
- Als IndexedDB onbereikbaar is, zie je een permanente waarschuwing met een **Exporteer voortgang**-knop. Voorheen was de fallback naar localStorage alleen in een kortstondige toast en in de dev-diagnose zichtbaar, waardoor je kon denken dat je voortgang nog veilig in IndexedDB stond.
- De eerste kaarten van een sessie variëren nu van tijd en persoon. Door de round-robin per werkwoord kreeg je eerst 200 keer dezelfde combinatie (Presente/yo) omdat alle nieuwe kaarten dezelfde `nextReview` hebben; gelijkwaardige nieuwe kaarten roteren nu per werkwoord. Kaarten met een echt verschillende vervaldatum blijven "oudste eerst", en `hard`/`hardest` houden hun ranking.
- `normalize()` is bestand tegen losse (decomposed) accenttekens en grave accenten: `a\u0301` telt als `á` en `à` als `a`, terwijl `ü` en `ñ` aparte letters blijven (ook decomposed). `isWrongMood()` normaliseert nu beide kanten, zodat hoofdletters, accenten en omringende spaties de "Verkeerde wijs"-herkenning niet meer breken. Zoeken (`normalizeLookup()`) en audit (`normTokens()`) blijven bewust toleranter en worden niet met de grading-normalisatie verwisseld.
- `frequency_rank` is uniek en aaneengesloten (1..667) in plaats van 20 dubbels en 20 gaten. Wachtrijrotatie heeft daardoor geen botsende sloten meer, en werkwoorden met dezelfde Nederlandse vertaling (zoals `empezar`/`comenzar`) staan in zoekresultaten in frequentievolgorde. De content-audit bewaakt dit met een extra check.
- `README.md`, `START_HIER.md` en `Documentatie.md` zijn bijgewerkt naar de huidige stand: 203 unit-tests, 467 engine-cases, 59 e2e-tests, 28 audit-checks, ~23,4 MB worst-case en IndexedDB als primaire opslag. De export bevat settings, SR-state en inzichten — geen volledige kaarten meer.
- Verouderde rommel opgeruimd: `scripts/fix.ts` verwijst niet langer naar een niet-bestaand `translations_todo.txt`, en de uitkomstgerichte e2e-tests hoeven `prefers-reduced-motion` niet meer af te dwingen nu `gradeCard()` op een stabiele kaart wacht.
- Drie taalkundige vormfouten gecorrigeerd: `vais a lavaos` → `vais a lavaros` (de eind-`r` van de infinitief blijft staan bij een enclitisch `os`); `pedamos`/`pedáis` → `pidamos`/`pidáis` en `dormamos`/`dormáis` → `durmamos`/`durmáis` (ook `servir` en `mentir` gebruiken in het subjuntivo presente de sterke stam bij 1p/2p); en `haber` heeft geen imperatief, dus `he`/`habed` (en `habe` via de fallback) worden niet meer aangeboden.

### Toegevoegd

- `tsconfig.json` type-checkt nu ook `scripts/`, `tests/` en de Vite-/Playwright-configs. Daarbij zijn latente typefouten opgelost (een onbekende Playwright-optie, een dubbel `key`-veld in de storage-audit, een ongebruikte variabele en het grade-type van de e2e-helper).
- De uitleg bij `haber` noemt nu `hay` ("er is/er zijn") en `hay que + infinitief` ("men moet …"); de formele regels voor het subjuntivo noemen triggers als `espero que`, `para que`, `ojalá` en `si`.
- Een antwoord in de verkeerde wijs (bijvoorbeeld `habla` waar `hable` verwacht wordt) krijgt "Verkeerde wijs"-feedback in plaats van "≈ Bijna!". De melding gaat ook via de live region en overleeft een herladen.
- Unit-tests voor transitieherstel, de nieuwe taaluitleg en mood-detectie (184 unit-tests totaal).
- Regressietests voor ontbrekende/corrupte undo-metadata, backups zonder objectvorm of met ongeldige `exportedAt`, een corrupte of gemengde kaartencache, de dagdoelaankondiging (unit + e2e), het fallback-signaal met een geblokkeerde IndexedDB (unit + e2e) en de wachtrijmix van tijd/persoon (unit + e2e).
- Stress-tests voor een zware sessie: 300 wissels over 1800 kaarten zonder duplicaten, 320 antwoorden met exacte tellers en een lineair groeiend doel bij 25× "Verder oefenen", een compacte en volledig herstelbare oefenstaat met 300 kaarten, en een e2e-run van 205 antwoorden bij een doel van 300 (dus voorbij de buffer van 200).
- Uitkomstgerichte e2e-tests in `tests/e2e/outcomes.spec.ts`: een verkeerd antwoord toont juiste vorm, uitleg en live-region-melding en de Again-kaart komt binnen vier kaarten terug zonder voor het dagdoel te tellen; een correct getypt antwoord telt pas bij het cijfer mee en de samenvatting toont 5/5 en 100%; een gekozen tijd en de voortgang blijven na herladen behouden. De gedeelde e2e-helper accepteert na het laatste cijfer nu ook de samenvatting als uitkomst.
- **Futuro próximo** als 34e tijd: `ir` in het presente + `a` + infinitief (`voy a hablar`), met reflexieve vormen als `voy a lavarme` en `vais a lavaros`. De tijd is niet PRO-only en staat standaard aan bij *Aanbevolen* (nu 9 basis-tijden); bestaande gebruikers houden hun eigen selectie. Er zijn een formele regel, een statische vervoegingstabel, vier voorbeeldzinnen en engine-, unit- en e2e-regressiecases toegevoegd. Worst-case opslag: 136.068 kaarten ≈ 23,4 MB.
- Een onafhankelijke golden answer key (`scripts/golden_forms.csv`) met 27 handmatige referentievormen: 10 eerdere fouten en 17 controles, inclusief verwachte `null`-vormen voor de imperatief van `haber`. `scripts/goldenForms.ts` en `scripts/goldenForms.test.ts` controleren de key; `scripts/audit.ts` neemt hem op als 28e check. Zo wordt niet langer alleen consistentie met de engine, maar ook taalkundige juistheid bewaakt.
- Extra regressiecases: tien nieuwe engine-cases voor het subjuntivo presente van `-ir` tegenover `-ar`/`-er` en het ontbreken van de imperatief van `haber` (467 cases totaal), plus twee unit-tests voor de golden key en twee voor de uitleg van de sterke `-ir`-stam (195 totaal).
- Actieve oefentijd in `SessionStats.activeMs` en `DailyActivity.activeMs`, zichtbaar als "actief geoefend" in de samenvatting en "oefentijd vandaag" onder Lokale inzichten, en mee in de statistiekexport. `src/activeTime.test.ts` voegt 8 regressietests toe (203 totaal, 24 testbestanden).

## [0.3.0] - 2026-11-21

### Veranderd

- Spaanse correcties: `saber` gebiedende wijs vosotros is nu `sabed` (was `sed`); `ver`-afgeleiden zoals `prever` en `entrever` krijgen de juiste accenten (`prevés`, `prevé`, `prevéis`, `prevé`, `preví`, `previó`).
- Tijd-id 26 is nu `Futuro perfecto progresivo` (`habré estado hablando`) in plaats van de dubbele `Futuro (-ra)`; id 33 is nu `Pretérito pluscuamperfecto progresivo (-se)` (`hubiese estado hablando`) in plaats van een identieke kopie van id 31. Beide behouden hun id en opgeslagen voortgang; oude sleutels blijven door de engine herkend.
- Voorbeeldzin *Ayer fui al cine.* staat nu bij `ir` in plaats van bij `ser`.

### Toegevoegd

- 27 werkwoorden (664 in totaal), waaronder `haber`, `envolver`, `revolver`, `sostener`, `retener`, `excluir`, `emitir` en een aantal reflexieve werkwoorden.
- Cloze-modus is nu volledig functioneel: 93 cloze-zinnen (150 in totaal) en de kaart kiest alleen een zin waarvan het verwachte antwoord écht in de zin voorkomt. De schakelaar werkt direct zonder herladen en na onthullen verschijnt de volledige zin.
- Vijf extra standaardtijden: pretérito imperfecto, futuro simple, condicional simple, subjuntivo presente en pretérito perfecto (*Aanbevolen* = 8 basis-tijden). Bestaande gebruikers houden hun opgeslagen keuze; er is geen storage-versiebump.
- Uitgebreide regressiecases voor de engine (447 cases) en een unit-test voor cloze-selectie; e2e-asserties voor het cloze-invulveld en de nieuwe preset.
- Vier ontbrekende tijden: subjuntivo futuro perfecto, condicional perfecto/compuesto progresivo en het -se-progresief van het subjuntivo imperfecto (alleen PRO).
- Drie werkwoorden: `contradecir`, `apaciguar` en `fraguar` (667 in totaal).
- Instelbare overgangssnelheid naar de volgende kaart (direct / 80 / 220 / 500 ms) en Enter of spatie om direct verder te gaan na de samenvatting.
- Naslag per werkwoord in Tabellen: accentloos zoeken op infinitief of Nederlandse vertaling, met pijltjestoetsen/Enter en een detailweergave van alle tijden en personen.
- Statistieken met activiteitstrends over de laatste 14 dagen (alleen lokaal) en `Oefen`-knoppen om zwakke kaarten, werkwoorden of foutcategorieën direct in een gerichte sessie te oefenen.
- Herstel van de oefenstaat bij herladen: de wachtrijfilter, sessietellers, huidige kaart en later-bucket blijven bewaard; een nieuwe dag start wel weer met een lege sessie.
- Sneltoetsen voor Spaanse accenten en symbolen (`Alt+letter`, `Alt+Shift+U`, `Alt+?`, `Alt+!`) in het type- en cloze-veld, met zichtbare labels en caret-behoud bij de accentknoppen.
- Preview vóór importeren en resetten, met een automatisch herstelpunt in IndexedDB en een `Ongedaan maken`-knop in Instellingen.
- Eén asynchroon updatepad voor alle instellingen, met een `Kaarten worden bijgewerkt…`-status (ook voor screenreaders) zolang opslaan of kaartopbouw loopt.
- Backups bevatten nu ook de lokale inzichten; importeren zet ze samen met settings, kaarten en oefenstaat terug.
- Failure-injection-tests voor herstelpunt, undo en settings-fallback (`dataSafety.failure.test.ts`, `storage.test.ts`).
- Importlimieten: bestanden groter dan 128 MB worden vóór `file.text()` geweigerd; daarnaast worden maximaal 300.000 kaarten, sleutels langer dan 64 tekens en ongeldige tijd-ids afgewezen. De preview parset JSON slechts één keer.
- Cross-tab-coördinatie: zodra een ander tabblad voortgang wegschrijft, blokkeert dit tabblad verdere acties en verschijnt een melding met **Opnieuw laden**. Er is geen automatische merge; lokale inzichten vallen buiten de invalidatie.
- Compacte backups: nieuwe exports bevatten alléén SR-state. Oudere backups met volledige kaartobjecten blijven importeerbaar; settings en SR-state worden bij import genormaliseerd.
- Unit-tests voor geserialiseerde IDB-writes, importlimieten en cross-tab-markering, plus een e2e-test voor de waarschuwing en blokkade bij meerdere tabbladen.
- Toegankelijkheid: `aria-current="page"` op de actieve navknop, focus naar `<main>` na een view-wissel, een permanente live region voor typfeedback en kaartwissels, en `aria-labelledby`/`aria-describedby` op de bevestigingsdialog.
- `prefers-reduced-motion` schakelt alle animaties en transities uit; het donkere thema heeft meer contrast op accent- en fouttekst.
- E2e-tests voor aria-current, main-focus, live region, dialoglabels, reduced motion en navigeren in een verouderd tabblad.

### Gewijzigd

- Engine-correcties: orthografie (-car/-gar/-zar, -cer/-cir, -ger/-gir, -guir, -uir), y-invoeging bij -eer/-aer/-uir, gerundio, participio, futuro/condicional, stamverandering in pretérito/subjuntivo imperfecto alléén bij -ir, ontkennende imperatief van ser/estar/ir en prefix-bewuste onregelmatige afgeleiden.
- Nieuwe onregelmatige tabellen (dar, caber, andar, oler, errar, reír), een -ra→-se-fallback en 25 metadata-correcties in `verbs_new.csv`.
- Sterke pretérito van `tener`/`venir` en afgeleiden gecorrigeerd naar *tuve/tuvo* en *vine/vino*.
- Documentatie en worst-case opslagcijfers bijgewerkt (132.066 kaarten ≈ 22,7 MB, nog steeds IndexedDB).
- Uitleg- en regelteksten gecorrigeerd: e→i/o→u in pretérito vs. subjuntivo imperfecto, en enclitische imperatiefvoorbeelden die de engine echt kan produceren.
- Taxonomie van `irregularity_type` expliciet gemaakt: de nieuwe tags `zc_verb`, `gir_verb`, `uir_verb`, `ducir_verb` en `guar_verb` beschrijven het spellingspatroon; `go_verb` alleen nog de 1e persoon op `-go` (`saber` → `fully_irregular`). Output van de engine is ongewijzigd gebleven.
- Throughput voor intensieve gebruikers: `Again` gaat naar een aparte later-bucket en telt niet mee voor het dagdoel; de wachtrij roteert over werkwoorden in plaats van steeds dezelfde frequentste te kiezen.
- Het dagdoel heeft geen maximum van 100 meer en de wachtrij gebruikt een vaste buffer van 200 kaarten in plaats van `dailyGoal * 3`. `Verder oefenen` behoudt de sessietellers en verhoogt het effectieve doel met één ronde.
- Kaartwissels en reveal vervangen alleen het oefenpaneel; nav, offline-banner en event-listeners blijven staan. Dat voorkomt een volledige DOM-rebuild per kaart bij hoge doorzet.
- Snelle opeenvolgende instellingswijzigingen (bijv. meerdere tijden direct na elkaar) coalesceren tot één kaartopbouw en één settings-write; IndexedDB-schrijfopdrachten lopen serieel zodat een oudere snapshot een nieuwere niet kan overschrijven.
- Kaarten, settings en migratiemetadata worden in één IndexedDB-transactie weggeschreven; een onderbroken migratie of import kan geen nieuwe kaarten naast oude settings achterlaten.
- `saveUndoRecord()` en `clearUndoRecord()` melden falen expliciet. Import en reset worden geannuleerd als het herstelpunt of de metadata niet opgeslagen kan worden.
- Corrupte of ongeldige settings in localStorage vallen nu ook terug op IndexedDB in plaats van stil naar defaults; herstelde settings worden terug in localStorage geschreven.
- Alle IndexedDB-writes lopen via dezelfde queue (`enqueueIdbWrite()`); een ontbrekende lokale cache wordt niet opnieuw opgebouwd op basis van één grade.
- Met de cache-schakelaar uit wordt `conjugato.cards` direct gewist, ook als een IDB-snapshot nog in de wachtrij staat.
- De e2e-helper `resetApp()` wacht op afronding van `indexedDB.deleteDatabase()` en asynchrone IDB/cache-asserties gebruiken `expect.poll`, zodat tests niet meer lezen vóór een schrijfopdracht klaar is. Storage-tests pollen nu de IndexedDB-store zelf (`countStoredCards`, `readStoredSettings`) in plaats van de synchrone in-memory diagnostics/localse-cache: daarmee zijn de races verdwenen waarbij een test de cache corruptteerde of een kaarttel las vóór de asynchrone IDB-write was afgerond.
- Oefenstaat (wachtrij, tellers, huidige kaart) wordt niet langer als gedeelde voortgang naar andere tabbladen uitgezonden. `nextCard()`, `continueSession()` en gericht oefenen uit Statistieken blokkeren in een verouderd tabblad, zodat bladeren geen stale snapshot wegschrijft.
- De focus na een view-wissel gaat naar `<main>` in plaats van de eerste navknop; `.typebox input:focus` behoudt zijn zichtbare focusring.

### Opgelost

- Eén definitie van "juist" in de hele app: alles behalve `Again`. `Hard` is een SM-2-slagingsgrade (q=3) en telt nu ook mee in sessietellers, dagactiviteit, trends en de samenvatting — dezelfde maat als de kaarttotalen en de stats-export. De stats-export bevat een korte definitietoelichting.
- De "beste streak" in Statistieken toont de opgeslagen oefenstreak in dagen in plaats van de grootste per-kaart-streak; een `Math.max(...)` over meer dan 100.000 kaarten kon bovendien de aanroepstapel laten overlopen.
- Verouderde, tegenstrijdige comment in de SM-2-update gecorrigeerd: `Hard` telt als slagingsgrade maar verbreekt wél de vloeiende per-kaartstreak (alleen `Good`/`Easy` zijn "vlot juist").
- `Ongedaan maken` wist het herstelpunt pas ná een geslaagde kaartopbouw én persist; de opgeslagen oefenstaat wordt eerst in het geheugen teruggezet. Als opslaan mislukt, blijft het herstelpunt beschikbaar.
- Foutpaden in IndexedDB sluiten hun databaseverbindingen netjes; destructieve acties tonen een foutmelding in plaats van een succesmelding bij een mislukte primaire opslag.
- Het openen van een tweede tabblad markeert de eerste niet meer als verouderd: de `queueRotation`-cursor wordt sindsdien weggeschreven via de lokale oefenstaat in plaats van via een settings-broadcast, en cache-hydratie van settings (`restoreSettingsCache()`) gebruikt een `cache`-reden die `tabSync.ts` negeert. Bestaande snapshots zonder het nieuwe veld behouden de waarde uit de settings.

## [0.2.0] - 2026-11-18

### Toegevoegd

- Lokale inzichten in de statistieken: tijd tot de eerste kaart, sessietellers, view-bezoeken en waar de laatste sessie eindigde. De cijfers blijven op het apparaat en gaan alléén mee via de bestaande JSON-export van statistieken.
- Lighthouse CI met 3 runs en median, rapporten als artifact. Toegankelijkheid (≥ 0.9), best practices (≥ 0.9) en SEO (≥ 0.9) zijn blokkerend; performance (≥ 0.75) is een waarschuwing omdat de LCP van de kaartopbouw op gedeelde CI-runners sterk varieert.
- GitHub Release-workflow voor tags `v*.*.*`, met een `dist/`-zip-artifact en automatisch gegenereerde release notes.

### Gewijzigd

- Externe Google Fonts verwijderd: geen verzoeken aan derden, systeemfonts zorgen voor een snellere first paint.
- Audio-preload en het wegschrijven van de volledige, afleidbare kaartset zijn uit de kritieke laadpath gehaald; de eerste kaart verschijnt daardoor sneller (Lighthouse performance van 0.55 naar ~0.9).
- Versie bijgewerkt naar `0.2.0` in `package.json`, `package-lock.json` en de Over-pagina.
- `reset voortgang` wist nu ook de lokale inzichten.
- E2E-helper `resetApp()` wist `conjugato.insights` mee en de globale `expect`-timeout is verhoogd zodat zware `buildCards()`-runs niet meer flaken.

## [0.1.0] - 2026-11-18

### Toegevoegd

- IndexedDB als primaire opslag met v2-migratie, incrementele grade-writes en herstelactie bij opslagfouten.
- Storage-audit en dev-diagnose `window.__purrfectoStorage()`.
- Uitgebreide statistieken, toegankelijkheidsverbeteringen en PRO-gating.

[0.4.0]: https://github.com/MarcoSteegh/Spaanse-werkwoorden/releases/tag/v0.4.0
[0.3.0]: https://github.com/MarcoSteegh/Spaanse-werkwoorden/releases/tag/v0.3.0
[0.2.0]: https://github.com/MarcoSteegh/Spaanse-werkwoorden/releases/tag/v0.2.0
[0.1.0]: https://github.com/MarcoSteegh/Spaanse-werkwoorden/commits/588a483
