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
