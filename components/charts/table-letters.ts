/** The longest word in each column of a small table, headings and all, added up: how narrow it can go before a word has to break. */
export const tableLetters = (columns: readonly string[], rows: readonly (readonly string[])[]): number =>
  columns.reduce((sum, h, k) => sum + Math.max(...[h, ...rows.map((r) => r[k] ?? "")].flatMap((t) => t.split(/\s+/)).map((w) => w.length)), 0);

/** Past this many letters across, a table can be wider than a phone at its smaller size. Its box then scrolls, and a keyboard has to be able to reach it. */
export const TOO_WIDE = 40;
