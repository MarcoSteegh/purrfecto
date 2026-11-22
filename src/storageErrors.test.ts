import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  reportStorageError,
  reportStorageErrorOnce,
  resetStorageErrorHandler,
  resetStorageErrorReports,
  setStorageErrorHandler,
  storageErrorMessage,
} from './storageErrors';

describe('centrale opslagfoutmelding', () => {
  beforeEach(() => {
    resetStorageErrorReports();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    resetStorageErrorHandler();
    resetStorageErrorReports();
  });

  it('gebruikt de geregistreerde handler', () => {
    const handler = vi.fn();
    setStorageErrorHandler(handler);
    const error = new Error('quota');

    reportStorageError('Opslaan mislukt', error, 'indexeddb');

    expect(handler).toHaveBeenCalledWith('Opslaan mislukt', error, 'indexeddb');
  });

  it('dempt herhaalde fouten van dezelfde schrijfweg', () => {
    const handler = vi.fn();
    setStorageErrorHandler(handler);
    const now = Date.now();
    const dateNow = vi.spyOn(Date, 'now').mockReturnValue(now);

    reportStorageErrorOnce('Inzichten', new Error('a'), 'localstorage');
    reportStorageErrorOnce('Inzichten', new Error('b'), 'localstorage');
    expect(handler).toHaveBeenCalledTimes(1);

    dateNow.mockReturnValue(now + 61_000);
    reportStorageErrorOnce('Inzichten', new Error('c'), 'localstorage');
    expect(handler).toHaveBeenCalledTimes(2);
  });

  it('belooft geen IndexedDB veiligheid in de fallback-modus', () => {
    expect(storageErrorMessage(true)).toContain('veilig in IndexedDB');
    expect(storageErrorMessage(false)).toContain('vol of onbeschikbaar');
    expect(storageErrorMessage(false)).toContain('Exporteer');
  });
});
