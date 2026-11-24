/**
 * Maximaal aantal bytes dat Workbox per bestand in de precache mag opnemen.
 * Gedeeld tussen de PWA-configuratie en de content-audit, zodat een groeiende
 * zinnen-CSV niet stilzwijgend uit de offline-cache valt.
 */
export const MAX_PRECACHE_BYTES = 4 * 1024 * 1024;
