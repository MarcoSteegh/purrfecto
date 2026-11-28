import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./storage', () => ({
  persistSettings: vi.fn(() => Promise.resolve()),
  saveCardsWithBackup: vi.fn(() => Promise.resolve()),
}));
vi.mock('./cards', () => ({
  buildCards: vi.fn(() => Promise.resolve()),
  attachSentences: vi.fn(),
}));
vi.mock('./queue', () => ({
  nextCard: vi.fn(),
  refillQueue: vi.fn(),
}));
vi.mock('./renderer', () => ({
  renderSafe: vi.fn(),
}));

import * as cards from './cards';
import * as queue from './queue';
import * as renderer from './renderer';
import * as storage from './storage';
import { replaceSettings, saveCardsAfterSettingsChange, updateSettings } from './settingsUpdate';
import { state } from './state';
import { DEFAULT_SETTINGS, type UserSettings } from './types';

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const originalApp = state.app;

describe('settingsUpdate', () => {
  afterEach(() => {
    state.app = originalApp;
    vi.restoreAllMocks();
  });

  beforeEach(() => {
    vi.clearAllMocks();
    state.settings = {
      ...DEFAULT_SETTINGS,
      enabledTenseIds: [...DEFAULT_SETTINGS.enabledTenseIds],
    };
    state.queueFilter = state.settings.queueFilter;
    state.settingsRebuilding = false;
    vi.mocked(cards.buildCards).mockResolvedValue(undefined);
    vi.mocked(storage.persistSettings).mockResolvedValue(undefined);
    vi.mocked(storage.saveCardsWithBackup).mockResolvedValue(undefined);
  });

  it('coalesceert snelle instellingswijzigingen tot één rebuild en één settings-write', async () => {
    const rebuild = deferred<void>();
    vi.mocked(cards.buildCards).mockReturnValueOnce(rebuild.promise);

    const first = updateSettings(
      (s) => {
        s.dailyGoal = 21;
      },
      { rebuildCards: true }
    );
    const second = updateSettings(
      (s) => {
        s.dailyGoal = 22;
      },
      { rebuildCards: true }
    );

    await Promise.resolve();
    expect(cards.buildCards).toHaveBeenCalledTimes(1);

    rebuild.resolve();
    await Promise.all([first, second]);

    expect(cards.buildCards).toHaveBeenCalledTimes(1);
    expect(storage.persistSettings).toHaveBeenCalledTimes(1);
    expect(state.settings.dailyGoal).toBe(22);
  });

  it('plant een nieuwe rebuild als de instelling tijdens een rebuild verandert', async () => {
    const firstRebuild = deferred<void>();
    vi.mocked(cards.buildCards)
      .mockReturnValueOnce(firstRebuild.promise)
      .mockResolvedValueOnce(undefined);

    const first = updateSettings(
      (s) => {
        s.dailyGoal = 31;
      },
      { rebuildCards: true }
    );

    await Promise.resolve();
    expect(cards.buildCards).toHaveBeenCalledTimes(1);

    const second = updateSettings(
      (s) => {
        s.dailyGoal = 32;
      },
      { rebuildCards: true }
    );

    // De tweede rebuild start pas ná de eerste; hij staat al wel in de wachtrij.
    await Promise.resolve();
    expect(cards.buildCards).toHaveBeenCalledTimes(1);

    firstRebuild.resolve();
    await Promise.all([first, second]);
    expect(cards.buildCards).toHaveBeenCalledTimes(2);
  });

  it('persisteert UI-only wijzigingen zonder kaarten opnieuw op te bouwen', async () => {
    await updateSettings((s) => {
      s.theme = 'dark';
    });

    expect(cards.buildCards).not.toHaveBeenCalled();
    expect(storage.persistSettings).toHaveBeenCalledTimes(1);
    expect(state.settings.theme).toBe('dark');
  });

  it('roept render en nextCard alleen aan wanneer dat expliciet gevraagd is', async () => {
    await updateSettings(
      (s) => {
        s.practiceMode = 'reveal';
      },
      { nextCard: true }
    );

    expect(queue.nextCard).toHaveBeenCalledTimes(1);
    expect(renderer.renderSafe).not.toHaveBeenCalled();

    await updateSettings(
      (s) => {
        s.showSentences = false;
      },
      { render: true }
    );

    expect(renderer.renderSafe).toHaveBeenCalledTimes(1);
  });

  it('vervangt settings via hetzelfde persistente pad', async () => {
    const imported: UserSettings = {
      ...DEFAULT_SETTINGS,
      enabledTenseIds: [...DEFAULT_SETTINGS.enabledTenseIds],
      dailyGoal: 44,
      queueFilter: 'all',
    };

    await replaceSettings(imported);

    expect(state.settings).toBe(imported);
    expect(state.queueFilter).toBe('all');
    expect(storage.persistSettings).toHaveBeenCalledTimes(1);
  });

  it('persisteert de lokale-cache-optie en schrijft de kaartset opnieuw weg', async () => {
    await saveCardsAfterSettingsChange((s) => {
      s.autoBackupEnabled = false;
    });

    expect(state.settings.autoBackupEnabled).toBe(false);
    expect(storage.persistSettings).toHaveBeenCalledTimes(1);
    expect(storage.saveCardsWithBackup).toHaveBeenCalledTimes(1);
  });

  it('plaatst de busy-status vóór een directe h3 als de eerste h3 genest is', async () => {
    // De plaatsingstest staat vóór "Tijden"; zijn <h3> is geen direct kind van
    // het paneel. insertBefore mag daarom niet op die kop worden aangeroepen.
    let currentStatus: { remove: () => void } | null = null;
    const status = {
      id: '',
      className: '',
      textContent: '',
      setAttribute: vi.fn(),
      remove: vi.fn(() => {
        currentStatus = null;
      }),
    };
    vi.spyOn(document, 'createElement').mockReturnValue(status as unknown as HTMLElement);

    const nestedHeading = { tagName: 'H3' };
    const directHeading = { tagName: 'H3' };
    const children: unknown[] = [
      { tagName: 'H2' },
      { tagName: 'SECTION', children: [nestedHeading] },
      directHeading,
    ];
    const panel = {
      children,
      toggleAttribute: vi.fn(),
      querySelector: (selector: string) =>
        selector === '#settings-status' ? currentStatus : nestedHeading,
      insertBefore: (element: unknown, reference: unknown) => {
        if (reference !== null && !children.includes(reference)) {
          throw new Error('NotFoundError: reference node is not a child');
        }
        const index = reference === null ? children.length : children.indexOf(reference);
        children.splice(index, 0, element);
        currentStatus = status;
      },
    };
    state.app = {
      querySelector: (selector: string) => (selector === '.settings-panel' ? panel : null),
    } as unknown as HTMLElement;

    const pending = updateSettings((s) => {
      s.theme = 'light';
    });

    expect(children[2]).toBe(status);
    expect(children[3]).toBe(directHeading);
    expect(status.setAttribute).toHaveBeenCalledWith('role', 'status');
    expect(panel.toggleAttribute).toHaveBeenCalledWith('aria-busy', true);

    await pending;

    expect(status.remove).toHaveBeenCalledTimes(1);
    expect(currentStatus).toBeNull();
    expect(panel.toggleAttribute).toHaveBeenCalledWith('aria-busy', false);
  });
});
