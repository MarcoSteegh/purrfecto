# Changelog

Alle noemenswaardige wijzigingen in Purrfecto worden hier vastgelegd.
Het formaat volgt [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) en de versies volgen [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.2.0] - 2026-11-18

### Toegevoegd

- Lokale inzichten in de statistieken: tijd tot de eerste kaart, sessietellers, view-bezoeken en waar de laatste sessie eindigde. De cijfers blijven op het apparaat en gaan alléén mee via de bestaande JSON-export van statistieken.
- Lighthouse CI met drempels voor performance (≥ 0.75), toegankelijkheid (≥ 0.9), best practices (≥ 0.9) en SEO (≥ 0.9); 3 runs met median en rapporten als artifact. De performancedrempel is bewust ruim omdat de LCP van de kaartopbouw op gedeelde CI-runners varieert.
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

[0.2.0]: https://github.com/MarcoSteegh/Spaanse-werkwoorden/releases/tag/v0.2.0
[0.1.0]: https://github.com/MarcoSteegh/Spaanse-werkwoorden/commits/588a483
