/**
 * Centrale opslagfoutmelding. Deze module heeft geen afhankelijkheden, zodat
 * zowel `storage.ts` als de lichtere schrijvers (`insights.ts`,
 * `sessionState.ts`) dezelfde handler kunnen gebruiken zonder circulaire
 * imports. De app registreert in `main.ts` een UI-toast via
 * `setStorageErrorHandler()`.
 */
export type StorageErrorKind = 'localstorage' | 'indexeddb' | 'unknown';

export type StorageErrorHandler = (context: string, err: unknown, kind: StorageErrorKind) => void;

const defaultStorageErrorHandler: StorageErrorHandler = (context, err) => {
  console.error(`[Purrfecto] ${context}:`, err);
};

let storageErrorHandler: StorageErrorHandler = defaultStorageErrorHandler;

export function setStorageErrorHandler(handler: StorageErrorHandler): void {
  storageErrorHandler = handler;
}

export function resetStorageErrorHandler(): void {
  storageErrorHandler = defaultStorageErrorHandler;
}

export function reportStorageError(
  context: string,
  err: unknown,
  kind: StorageErrorKind = 'unknown'
): void {
  storageErrorHandler(context, err, kind);
}

const REPORT_THROTTLE_MS = 60_000;
const lastReportedAt = new Map<string, number>();

/**
 * Voor schrijfpaden die bij elke kaart aangeroepen worden (inzichten,
 * oefenstaat): meld een herhaalde opslagfout hooguit één keer per minuut,
 * anders spoelt de statusbalk vol identieke toasts.
 */
export function reportStorageErrorOnce(
  context: string,
  err: unknown,
  kind: StorageErrorKind = 'unknown'
): void {
  const now = Date.now();
  const last = lastReportedAt.get(context);
  if (last !== undefined && now - last < REPORT_THROTTLE_MS) return;
  lastReportedAt.set(context, now);
  reportStorageError(context, err, kind);
}

export function resetStorageErrorReports(): void {
  lastReportedAt.clear();
}

/**
 * Eerlijke melding bij een lokale schrijffout. Zolang IndexedDB de primaire
 * opslag is, is de cache inderdaad wegwerpbaar; in de fallback-modus is dat
 * niet waar en moet de gebruiker gewaarschuwd worden.
 */
export function storageErrorMessage(primarySafe: boolean): string {
  return primarySafe
    ? 'De lokale cache kon niet worden bijgewerkt. Je voortgang staat veilig in IndexedDB.'
    : 'Opslag is vol of onbeschikbaar. Exporteer je voortgang om niets te verliezen.';
}
