import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Listener = (event: Event) => void;

type Module = typeof import('./installPrompt');

interface Harness {
  mod: Module;
  dispatch: (name: string, event?: Event) => void;
  listeners: Record<string, Listener[]>;
  onChange: ReturnType<typeof vi.fn>;
}

const CHROME_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

function installEvent(outcome: 'accepted' | 'dismissed' = 'accepted'): Event {
  const event = new Event('beforeinstallprompt', { cancelable: true });
  return Object.assign(event, {
    prompt: vi.fn().mockResolvedValue(undefined),
    userChoice: Promise.resolve({ outcome }),
  });
}

async function load(
  options: {
    userAgent?: string;
    maxTouchPoints?: number;
    standalone?: boolean;
  } = {}
): Promise<Harness> {
  vi.resetModules();
  localStorage.clear();
  const listeners: Record<string, Listener[]> = {};
  const onChange = vi.fn();
  vi.stubGlobal('navigator', {
    userAgent: options.userAgent ?? CHROME_UA,
    maxTouchPoints: options.maxTouchPoints ?? 0,
  });
  vi.stubGlobal('window', {
    addEventListener: (name: string, listener: Listener) => {
      (listeners[name] ??= []).push(listener);
    },
    matchMedia: () => ({
      matches: options.standalone === true,
      addEventListener: vi.fn(),
    }),
  });

  const mod = await import('./installPrompt');
  mod.initInstallPrompt(onChange);
  return {
    mod,
    onChange,
    listeners,
    dispatch: (name, event = new Event(name)) => {
      (listeners[name] ?? []).forEach((listener) => listener(event));
    },
  };
}

describe('installPrompt', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('biedt een knop aan nadat de browser het prompt-event levert', async () => {
    const h = await load();
    expect(h.mod.getInstallAvailability()).toBe('unavailable');

    const event = installEvent();
    h.dispatch('beforeinstallprompt', event);

    expect(event.defaultPrevented).toBe(true);
    expect(h.mod.getInstallAvailability()).toBe('ready');
    expect(h.onChange).toHaveBeenCalled();
  });

  it('markeert de app als geïnstalleerd na acceptatie', async () => {
    const h = await load();
    h.dispatch('beforeinstallprompt', installEvent('accepted'));

    await expect(h.mod.promptInstall()).resolves.toBe(true);
    expect(h.mod.getInstallAvailability()).toBe('installed');
    expect(localStorage.getItem('conjugato.installDismissedUntil')).toBeNull();
  });

  it('start een cooldown na afwijzing en leest die na herladen terug', async () => {
    const h = await load();
    h.dispatch('beforeinstallprompt', installEvent('dismissed'));

    await expect(h.mod.promptInstall()).resolves.toBe(false);
    expect(h.mod.getInstallAvailability()).toBe('unavailable');
    const until = Number(localStorage.getItem('conjugato.installDismissedUntil'));
    expect(until).toBeGreaterThan(Date.now());

    const reloaded = await load();
    expect(reloaded.mod.getInstallAvailability()).toBe('unavailable');
  });

  it('toont iOS-uitleg ook zonder installprompt-event', async () => {
    const h = await load({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)' });
    expect(h.mod.isIosBrowser()).toBe(true);
    expect(h.mod.getInstallAvailability()).toBe('ios');

    const ipad = await load({
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
      maxTouchPoints: 5,
    });
    expect(ipad.mod.isIosBrowser()).toBe(true);
    expect(ipad.mod.getInstallAvailability()).toBe('ios');
  });

  it('verbergt de knop in standalone-modus en na appinstalled', async () => {
    const standalone = await load({ standalone: true });
    expect(standalone.mod.getInstallAvailability()).toBe('installed');

    const h = await load();
    h.dispatch('beforeinstallprompt', installEvent());
    expect(h.mod.getInstallAvailability()).toBe('ready');
    h.dispatch('appinstalled');
    expect(h.mod.getInstallAvailability()).toBe('installed');
  });

  it('negeert een klik als er geen uitgesteld event is', async () => {
    const h = await load();
    await expect(h.mod.promptInstall()).resolves.toBe(false);
    expect(h.mod.getInstallAvailability()).toBe('unavailable');
  });

  it('herstelt van een fout in prompt() met dezelfde cooldown', async () => {
    const h = await load();
    const event = new Event('beforeinstallprompt', { cancelable: true });
    Object.assign(event, {
      prompt: vi.fn().mockRejectedValue(new Error('prompt faalt')),
      userChoice: Promise.resolve({ outcome: 'accepted' }),
    });
    h.dispatch('beforeinstallprompt', event);

    await expect(h.mod.promptInstall()).resolves.toBe(false);
    expect(h.mod.getInstallAvailability()).toBe('unavailable');
    expect(Number(localStorage.getItem('conjugato.installDismissedUntil'))).toBeGreaterThan(
      Date.now()
    );
    expect(console.error).toHaveBeenCalled();
  });
});
