/** Minimale DOM-mock zodat modules die op module-niveau document gebruiken (bijv. state.ts) kunnen laden in Vitest/Node. */
Object.defineProperty(globalThis, 'document', {
  value: {
    getElementById: () => null,
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener: () => {},
    removeEventListener: () => {},
    createElement: () => ({}),
    body: { appendChild: () => {} },
    head: { appendChild: () => {} },
    createElementNS: () => ({}),
  } as any, // eslint-disable-line @typescript-eslint/no-explicit-any
  writable: true,
});

Object.defineProperty(globalThis, 'matchMedia', {
  value: () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }),
  writable: true,
});

/** In-memory localStorage-mock voor Vitest (Node-omgeving). */
const localStorageStore: Record<string, string> = {};
Object.defineProperty(globalThis, 'localStorage', {
  value: {
    get length(): number {
      return Object.keys(localStorageStore).length;
    },
    key: (index: number): string | null => Object.keys(localStorageStore)[index] ?? null,
    getItem: (key: string): string | null =>
      key in localStorageStore ? localStorageStore[key] : null,
    setItem: (key: string, value: string): void => {
      localStorageStore[key] = value;
    },
    removeItem: (key: string): void => {
      delete localStorageStore[key];
    },
    clear: (): void => {
      Object.keys(localStorageStore).forEach((key) => delete localStorageStore[key]);
    },
  } as any, // eslint-disable-line @typescript-eslint/no-explicit-any
  writable: true,
});
