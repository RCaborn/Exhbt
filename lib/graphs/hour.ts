import { squash } from "./num";

/** The hour of the day a cell or a name gives: 6.5 for "06:30", 18 for "6 pm". It takes a colon, "am" or "pm", or the word. A date before it is passed over. */
export function hourOf(raw: string): number | null {
  const s = squash(raw).replace(
    /^(?:\d{4}-\d\d-\d\d[T ]|\d{1,2}[/.-]\d{1,2}[/.-](?:\d{4}|\d\d),?\s+|(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*\.?,?\s+)/i,
    "",
  );
  if (/^(?:12 )?(?:noon|midday)$/i.test(s)) return 12;
  if (/^(?:12 )?midnight$/i.test(s)) return 0;
  const m = /^(\d{1,2})(?:[:.]([0-5]\d))?(?::([0-5]\d)(?:\.\d+)?)?\s?(?:([ap])\.?m\.?)?(?:Z|\s?h(?:rs)?)?$/i.exec(s);
  if (!m || (!m[4] && !s.includes(":"))) return null;
  let h = Number(m[1]);
  if (m[4]) {
    if (h > 12 || h < 1) return null;
    h = (h % 12) + (/p/i.test(m[4]) ? 12 : 0);
  }
  return h < 24 ? h + Number(m[2] ?? 0) / 60 + Number(m[3] ?? 0) / 3600 : h === 24 && !Number(m[2] ?? 0) ? 0 : null;
}
