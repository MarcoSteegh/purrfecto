import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { saveCard, saveCardsWithBackup, setStorageErrorHandler } from './storage';
import { DEFAULT_SETTINGS, Person, type Card } from './types';

interface ControlledIdb {
  ops: string[];
  opens: Array<() => void>;
  completes: Array<() => void>;
}

function installControlledIdb(): ControlledIdb {
  const controlled: ControlledIdb = { ops: [], opens: [], completes: [] };
  const db = {
    transaction(stores: string[]) {
      controlled.ops.push(`tx:${stores.join('+')}`);
      const tx = {
        oncomplete: undefined as (() => void) | undefined,
        onerror: undefined as (() => void) | undefined,
        onabort: undefined as (() => void) | undefined,
        objectStore(name: string) {
          return {
            put(value: Record<string, unknown>) {
              controlled.ops.push(`put:${name}:${value.key ?? value.id}`);
            },
            clear() {
              controlled.ops.push(`clear:${name}`);
            },
          };
        },
      };
      controlled.completes.push(() => tx.oncomplete?.());
      return tx;
    },
    close() {
      controlled.ops.push('close');
    },
  };

  (globalThis as unknown as { indexedDB: unknown }).indexedDB = {
    open() {
      controlled.ops.push('open');
      const request: { result: typeof db; onsuccess?: () => void } = { result: db };
      controlled.opens.push(() => request.onsuccess?.());
      return request;
    },
  };
  return controlled;
}

function makeCard(key: string): Card {
  return {
    key,
    verb: {
      id: 1,
      infinitive: 'hablar',
      translation_nl: 'spreken',
      group: 1,
      irregularity_type: null,
      frequency_rank: 1,
      is_pro: false,
    },
    tense: {
      id: 1,
      mood: 'indicativo',
      name_es: 'Presente',
      name_nl: 'Tegenwoordige tijd',
      sort_order: 1,
      is_pro_only: false,
      level: 'A1',
      register: 'algemeen',
    },
    person: Person.Yo,
    form: 'hablo',
    explanation: 'test',
    easeFactor: 2.5,
    intervalDays: 0,
    repetitions: 0,
    lastReviewed: null,
    nextReview: 0,
    totalCorrect: 0,
    totalIncorrect: 0,
    streakCorrect: 0,
  };
}

const tick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

describe('geserialiseerde IndexedDB-writes', () => {
  const originalIdb = (globalThis as unknown as { indexedDB?: unknown }).indexedDB;

  beforeEach(() => {
    localStorage.clear();
    setStorageErrorHandler(vi.fn());
  });

  afterEach(() => {
    (globalThis as unknown as { indexedDB?: unknown }).indexedDB = originalIdb;
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('laat opeenvolgende grades niet tegelijk openen of wegschrijven', async () => {
    const idb = installControlledIdb();
    const settings = { ...DEFAULT_SETTINGS };

    const first = saveCard(makeCard('a:1:1'), settings);
    const second = saveCard(makeCard('b:1:1'), settings);
    await tick();

    // Zonder write-queue waren er hier al twee open-aanvragen.
    expect(idb.opens).toHaveLength(1);
    idb.opens.shift()!();
    await tick();
    expect(idb.ops).toContain('put:cards:a:1:1');
    expect(idb.ops).not.toContain('put:cards:b:1:1');

    idb.completes.shift()!();
    await tick();
    expect(idb.opens).toHaveLength(1);
    idb.opens.shift()!();
    await tick();
    expect(idb.ops).toContain('put:cards:b:1:1');

    idb.completes.shift()!();
    await Promise.all([first, second]);

    expect(idb.ops.filter((op) => op.startsWith('put:cards:'))).toEqual([
      'put:cards:a:1:1',
      'put:cards:b:1:1',
    ]);
  });

  it('schrijft een volledige snapshot pas ná al ingeplande kaartwrites', async () => {
    const idb = installControlledIdb();
    const settings = { ...DEFAULT_SETTINGS };
    const cards = new Map([
      ['a:1:1', makeCard('a:1:1')],
      ['b:1:1', makeCard('b:1:1')],
    ]);

    const pending = [
      saveCard(makeCard('a:1:1'), settings),
      saveCard(makeCard('b:1:1'), settings),
      saveCardsWithBackup(cards, settings, true),
    ];

    // Eén open tegelijk: de snapshot wacht op beide grades.
    for (let index = 0; index < 3; index += 1) {
      await tick();
      expect(idb.opens).toHaveLength(1);
      idb.opens.shift()!();
      await tick();
      expect(idb.completes).toHaveLength(1);
      idb.completes.shift()!();
      await tick();
    }
    await Promise.all(pending);

    const cardPuts = idb.ops.filter((op) => op.startsWith('put:cards:'));
    const clearIndex = idb.ops.indexOf('clear:cards');
    // Eerst de twee losse grades, dan pas de volledige snapshot met dezelfde kaarten.
    expect(cardPuts).toEqual([
      'put:cards:a:1:1',
      'put:cards:b:1:1',
      'put:cards:a:1:1',
      'put:cards:b:1:1',
    ]);
    expect(clearIndex).toBeGreaterThan(idb.ops.indexOf('put:cards:b:1:1'));
    expect(clearIndex).toBeLessThan(idb.ops.lastIndexOf('put:cards:a:1:1'));
  });
});
