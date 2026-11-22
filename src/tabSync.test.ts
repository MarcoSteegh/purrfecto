import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type TabSyncModule = typeof import('./tabSync');

class MockChannel {
  static instances: MockChannel[] = [];
  onmessage: ((event: { data: unknown }) => void) | null = null;

  constructor(public name: string) {
    MockChannel.instances.push(this);
  }

  postMessage(data: unknown): void {
    for (const channel of MockChannel.instances) {
      if (channel === this) continue;
      queueMicrotask(() => channel.onmessage?.({ data }));
    }
  }

  close(): void {
    MockChannel.instances = MockChannel.instances.filter((channel) => channel !== this);
  }
}

const tick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

const originalAddEventListener = (globalThis as unknown as { addEventListener?: unknown })
  .addEventListener;
const originalBroadcastChannel = (globalThis as unknown as { BroadcastChannel?: unknown })
  .BroadcastChannel;

async function freshTab(): Promise<TabSyncModule> {
  vi.resetModules();
  return import('./tabSync');
}

describe('cross-tab synchronisatie', () => {
  beforeEach(() => {
    localStorage.clear();
    MockChannel.instances = [];
    (globalThis as unknown as { BroadcastChannel: unknown }).BroadcastChannel = MockChannel;
  });

  afterEach(() => {
    Object.defineProperty(globalThis, 'addEventListener', {
      value: originalAddEventListener,
      configurable: true,
      writable: true,
    });
    (globalThis as unknown as { BroadcastChannel?: unknown }).BroadcastChannel =
      originalBroadcastChannel;
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('markeert andere tabbladen als verouderd en negeert eigen writes', async () => {
    const first = await freshTab();
    const second = await freshTab();
    first.initTabSync();
    second.initTabSync();

    const listener = vi.fn();
    second.setRemoteChangeListener(listener);

    first.markLocalWrite('cards');
    await tick();

    expect(first.hasRemoteChange()).toBe(false);
    expect(second.hasRemoteChange()).toBe(true);
    expect(second.getRemoteReason()).toBe('cards');
    expect(listener).toHaveBeenCalledTimes(1);
    expect(() => second.assertLocalWritable()).toThrow(/ander tabblad/);
  });

  it('meldt een geblokkeerde actie via de blocked-listener', async () => {
    const first = await freshTab();
    const second = await freshTab();
    first.initTabSync();
    second.initTabSync();

    const blocked = vi.fn();
    second.setBlockedActionListener(blocked);
    expect(second.isBlockedByRemoteChange()).toBe(false);
    expect(blocked).not.toHaveBeenCalled();

    first.markLocalWrite('settings');
    await tick();

    expect(second.isBlockedByRemoteChange()).toBe(true);
    expect(blocked).toHaveBeenCalledTimes(1);
  });

  it('negeert cache-hydratatie van andere tabbladen', async () => {
    const first = await freshTab();
    const second = await freshTab();
    first.initTabSync();
    second.initTabSync();

    const listener = vi.fn();
    second.setRemoteChangeListener(listener);

    first.markLocalWrite('cache');
    await tick();

    expect(first.hasRemoteChange()).toBe(false);
    expect(second.hasRemoteChange()).toBe(false);
    expect(listener).not.toHaveBeenCalled();
  });

  it('meldt een bestaande wijziging aan een listener die later wordt ingesteld', async () => {
    const first = await freshTab();
    const second = await freshTab();
    first.initTabSync();
    second.initTabSync();

    first.markLocalWrite('undo');
    await tick();

    const listener = vi.fn();
    second.setRemoteChangeListener(listener);
    expect(listener).toHaveBeenCalledWith('undo');
  });

  it('valt terug op localStorage-events zonder BroadcastChannel', async () => {
    const storageListeners: Array<(event: unknown) => void> = [];
    Object.defineProperty(globalThis, 'addEventListener', {
      value: (type: string, handler: (event: unknown) => void) => {
        if (type === 'storage') storageListeners.push(handler);
      },
      configurable: true,
      writable: true,
    });
    (globalThis as unknown as { BroadcastChannel: unknown }).BroadcastChannel = undefined;

    const tab = await freshTab();
    tab.initTabSync();
    expect(storageListeners.length).toBeGreaterThan(0);

    storageListeners[0]({
      key: 'conjugato.tabSync',
      newValue: JSON.stringify({ tabId: 'another-tab', reason: 'cards', at: Date.now() }),
    });

    expect(tab.hasRemoteChange()).toBe(true);
    expect(tab.getRemoteReason()).toBe('cards');
  });

  it('negeert oefenstaat-writes van andere tabbladen', async () => {
    const storageListeners: Array<(event: unknown) => void> = [];
    Object.defineProperty(globalThis, 'addEventListener', {
      value: (type: string, handler: (event: unknown) => void) => {
        if (type === 'storage') storageListeners.push(handler);
      },
      configurable: true,
      writable: true,
    });
    (globalThis as unknown as { BroadcastChannel: unknown }).BroadcastChannel = undefined;

    const tab = await freshTab();
    tab.initTabSync();

    // Alleen UI-voortgang: mag de oude tab niet verouderd verklaren.
    storageListeners[0]({ key: 'conjugato.sessionState', newValue: '{}' });
    expect(tab.hasRemoteChange()).toBe(false);
    storageListeners[0]({ key: 'conjugato.settings', newValue: '{}' });
    expect(tab.hasRemoteChange()).toBe(false);

    // Een echte gedeelde write (via de sync-sleutel) moet wél werken.
    storageListeners[0]({
      key: 'conjugato.tabSync',
      newValue: JSON.stringify({ tabId: 'another-tab', reason: 'cards', at: Date.now() }),
    });
    expect(tab.hasRemoteChange()).toBe(true);
  });

  it('negeert cache-hydratatie ook via de localStorage-fallback', async () => {
    const storageListeners: Array<(event: unknown) => void> = [];
    Object.defineProperty(globalThis, 'addEventListener', {
      value: (type: string, handler: (event: unknown) => void) => {
        if (type === 'storage') storageListeners.push(handler);
      },
      configurable: true,
      writable: true,
    });
    (globalThis as unknown as { BroadcastChannel: unknown }).BroadcastChannel = undefined;

    const tab = await freshTab();
    tab.initTabSync();

    // Cache-hydratie schrijft dezelfde settings-sleutel, maar mag niet tellen.
    storageListeners[0]({ key: 'conjugato.settings', newValue: '{}' });
    storageListeners[0]({
      key: 'conjugato.tabSync',
      newValue: JSON.stringify({ tabId: 'another-tab', reason: 'cache', at: Date.now() }),
    });
    expect(tab.hasRemoteChange()).toBe(false);

    // Een echte settings-write moet wél werken.
    storageListeners[0]({
      key: 'conjugato.tabSync',
      newValue: JSON.stringify({ tabId: 'another-tab', reason: 'settings', at: Date.now() }),
    });
    expect(tab.hasRemoteChange()).toBe(true);
  });
});
