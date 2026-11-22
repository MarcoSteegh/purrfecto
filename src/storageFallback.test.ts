import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { isFallbackStorage, isPrimaryStorageSafe, loadCardsWithFallback } from './storage';

describe('product-veilig opslaggezondheidssignaal', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('waarschuwt niet voordat de primaire opslag is gecontroleerd', () => {
    expect(isFallbackStorage()).toBe(false);
    expect(isPrimaryStorageSafe()).toBe(false);
  });

  it('markeert fallback zodra IndexedDB onbereikbaar is', async () => {
    await loadCardsWithFallback();

    expect(isFallbackStorage()).toBe(true);
    expect(isPrimaryStorageSafe()).toBe(false);
  });
});
