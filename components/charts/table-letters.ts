/** "341.1 g" and "15 °C" are one figure each, so a line never ends between the number and its unit. */
export const keptWhole = (cell: string): string => (/^[-+\u2212]?[£$€]?\d[\d,.]* \S{1,8}$/.test(cell) ? cell.replace(" ", "\u00a0") : cell);

/** The longest word in each column of a small table, headings and all, added up: how narrow it can go before a word has to break. */
export const tableLetters = (columns: readonly string[], rows: readonly (readonly string[])[]): number =>
  columns.reduce((sum, h, k) => sum + Math.max(...[h, ...rows.map((r) => r[k] ?? "")].flatMap((t) => keptWhole(t).split(/[^\S\u00a0]+/)).map((w) => w.length)), 0);

/** Past this many letters across, a table can be wider than a phone at its smaller size. Its box then scrolls, and a keyboard has to be able to reach it. */
const TOO_WIDE = 40;
/** The space beside each column takes about two letters' room. */
export const mayScroll = (letters: number, columns: number): boolean => letters + 2 * columns > TOO_WIDE;
