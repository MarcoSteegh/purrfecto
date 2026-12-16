/**
 * Sneltoetsen voor Spaanse accenten en symbolen. Eén tabel voor de knoppen in
 * de renderer en de keydown-handler in events.ts, zodat label en gedrag niet
 * uit elkaar kunnen lopen.
 */
export interface AccentKey {
  /** Het teken dat wordt ingevoegd. */
  char: string;
  /** `KeyboardEvent.key` in kleine letters. */
  key: string;
  /** Moet Shift zijn ingedrukt? */
  shift: boolean;
  /** Menselijke weergave, ook gebruikt als `aria-keyshortcuts`. */
  shortcut: string;
}

export const ACCENT_KEYS: readonly AccentKey[] = [
  { char: 'á', key: 'a', shift: false, shortcut: 'Alt+A' },
  { char: 'é', key: 'e', shift: false, shortcut: 'Alt+E' },
  { char: 'í', key: 'i', shift: false, shortcut: 'Alt+I' },
  { char: 'ó', key: 'o', shift: false, shortcut: 'Alt+O' },
  { char: 'ú', key: 'u', shift: false, shortcut: 'Alt+U' },
  { char: 'ñ', key: 'n', shift: false, shortcut: 'Alt+N' },
  { char: 'ü', key: 'u', shift: true, shortcut: 'Alt+Shift+U' },
  { char: '¿', key: '?', shift: true, shortcut: 'Alt+?' },
  { char: '¡', key: '!', shift: true, shortcut: 'Alt+!' },
];

type KeyboardLike = Pick<KeyboardEvent, 'key' | 'altKey' | 'shiftKey' | 'ctrlKey' | 'metaKey'>;

/**
 * Vertaal een toetscombinatie naar een accent. AltGr komt op Windows binnen
 * als Ctrl+Alt; die combinatie laten we met rust (die hoort bij de toetsenbord-
 * indeling van de gebruiker, bijv. `@` of `€`).
 */
export function accentFromKeyboard(event: KeyboardLike): string | null {
  if (!event.altKey || event.ctrlKey || event.metaKey) return null;
  let key = event.key.toLowerCase();
  // Op US-toetsenborden is ? = Shift+/ en ! = Shift+1; sommige browsers
  // rapporteren in dat geval de onverschoven toets.
  if (event.shiftKey && key === '/') key = '?';
  if (event.shiftKey && key === '1') key = '!';
  return (
    ACCENT_KEYS.find((accent) => accent.key === key && accent.shift === event.shiftKey)?.char ??
    null
  );
}

/** Korte sneltoets van een teken, voor knoplabels en tooltip. */
export function shortcutFor(char: string): string {
  return ACCENT_KEYS.find((accent) => accent.char === char)?.shortcut ?? '';
}

export interface AccentInsertion {
  value: string;
  caret: number;
}

/** Voeg een accent in op de caret en vervang een eventuele selectie. */
export function insertAccent(
  value: string,
  start: number,
  end: number,
  char: string
): AccentInsertion {
  // Onderste en bovenste van de selectie afleiden, zodat een achterwaarts
  // geselecteerde span ook correct wordt vervangen.
  const first = Math.max(0, Math.min(start, end));
  const last = Math.min(value.length, Math.max(start, end));
  const from = Math.min(first, value.length);
  const to = Math.max(from, Math.min(last, value.length));
  return {
    value: value.slice(0, from) + char + value.slice(to),
    caret: from + char.length,
  };
}
