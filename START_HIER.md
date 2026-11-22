# Starten met Purrfecto Web

## Ontwikkelen (aanbevolen voor dagelijks gebruik)

Open een terminal in de map `conjugato-web` en draai:

```powershell
cd C:\Users\Marco\Desktop\Conjugato\conjugato-web
npm run dev
```

Open daarna in je browser: **http://localhost:5173**

De devserver blijft draaien tot je hem stopt met `Ctrl+C`. Wijzigingen in de
code worden direct zichtbaar (hot reload).

## Eén keer bouwen, dan zonder devserver gebruiken

```powershell
cd C:\Users\Marco\Desktop\Conjugato\conjugato-web
npm run build
npm run preview
```

`npm run preview` serveert de productie-build op http://localhost:4173.
Dit is wat je ook zou hosten (bijv. op GitHub Pages of een simpele webserver).

## Problemen oplossen

- **"npm err! missing script"** → je staat in de verkeerde map; je moet in
  `conjugato-web` staan, niet in `Conjugato` of `conjugato-rs`.
- **Poort 5173 al in gebruik** → Vite kiest automatisch 5174; kijk in de
  terminaluitvoer welke URL er staat.
- **Lege pagina** → hard refresh met `Ctrl+Shift+R`; localStorage kan oude
  kaartdata bevatten. Wis eventueel via DevTools → Application → Local Storage.
- **Node niet gevonden** → installeer Node.js LTS via `winget install OpenJS.NodeJS.LTS`.

## Je voortgang

Alles wordt lokaal in je browser opgeslagen: je voortgang staat in IndexedDB,
met een begrensde localStorage-cache als terugval. Exporteer af en toe via
**Instellingen → Exporteer voortgang** als je zeker weten een backup wilt.
