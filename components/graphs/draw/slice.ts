import type { PlotData } from "@/lib/graphs/recipe";

/**
 * Reads the one small grammar slices are written in (Fact.where, Guide.where):
 * conditions joined by " and ", each `column op value`, op one of = != < <= > >=.
 * The value is a group's name, a number, a day (2025-04-08) or another column's name.
 */
export type Condition = { col: string; op: "=" | "!=" | "<" | "<=" | ">" | ">="; value: string };

export function conditions(where: string | undefined, names: readonly string[]): Condition[] | null {
  const text = (where ?? "").trim();
  if (!text) return [];
  const longest = [...names].sort((a, b) => b.length - a.length);
  const out: Condition[] = [];
  let rest = text;
  while (rest) {
    const col = longest.find((n) => rest.toLowerCase().startsWith(n.toLowerCase()) && /^\s*(=|!=|<=?|>=?)/.test(rest.slice(n.length)));
    if (!col) {
      const alone = rest.match(/^(\d{4}-\d{2}-\d{2})(?:\s+and\s+|$)/);
      if (!alone) return null;
      out.push({ col: "", op: "=", value: alone[1] });
      rest = rest.slice(alone[0].length);
      continue;
    }
    const m = rest.slice(col.length).match(/^\s*(!=|<=|>=|=|<|>)\s*/)!;
    rest = rest.slice(col.length + m[0].length);
    // A value may itself hold " and ": the next condition starts only where a column's name does.
    let cut = rest.length;
    for (const j of rest.matchAll(/ and /g)) {
      const after = rest.slice(j.index + 5).toLowerCase();
      if (longest.some((n) => after.startsWith(n.toLowerCase())) || /^\d{4}-\d{2}-\d{2}/.test(after)) {
        cut = j.index;
        break;
      }
    }
    out.push({ col, op: m[1] as Condition["op"], value: rest.slice(0, cut).trim() });
    rest = rest.slice(cut).replace(/^ and /, "");
  }
  return out;
}

const DAY = /^\d{4}(-\d{2}(-\d{2}(T\d\d:\d\dZ)?)?)?$/;
export const dayOf = (s: string) => Date.parse(s.length === 4 ? `${s}-01-01` : s.length === 7 ? `${s}-01` : s) / 864e5;

/** What a condition's value is on its column's own scale: a real number, a day, or a group's index. */
/** Which level a condition means: the one called that, or the only one that says that number or day: "person 1", "40 \u00b0C", "3 May 2024". */
function levelIn(levels: string[], value: string): number | null {
  const k = levels.findIndex((l) => l.toLowerCase() === value.toLowerCase());
  if (k >= 0) return k;
  const day = DAY.test(value) ? dayOf(value) : null,
    n = Number(value),
    fits = levels.flatMap((l, i) => {
      if (day !== null) return Date.parse(`${l} UTC`) / 864e5 === day ? [i] : [];
      const q = /^(?:[a-z]+ )?([-\u2212]?\d[\d.]*)(?!\d)/i.exec(l);
      return value.trim() && q && Number(q[1]!.replace("\u2212", "-")) === n ? [i] : [];
    });
  return fits.length === 1 ? fits[0]! : null;
}
export function valueOn(data: PlotData, c: Condition): number | null {
  const col = data.cols.find((k) => k.name === c.col) ?? (c.col ? undefined : data.cols.find((k) => k.type === "date"));
  if (!col) return null;
  if (col.levels) return levelIn(col.levels, c.value);
  if (col.type === "date") return DAY.test(c.value) ? dayOf(c.value) : null;
  const n = Number(c.value.replace(/[,£%\s]/g, "").replace("\u2212", "-"));
  return Number.isFinite(n) ? n : null;
}

/** Which rows a slice means, or null when it can't be read against these columns. */
export function match(data: PlotData, where: string | undefined): boolean[] | null {
  const cs = conditions(
    where,
    data.cols.map((c) => c.name),
  );
  if (!cs) return null;
  const keep = new Array<boolean>(data.rows).fill(true);
  for (const c of cs) {
    const col = data.cols.find((k) => k.name === c.col) ?? (c.col ? undefined : data.cols.find((k) => k.type === "date"));
    if (!col) return null;
    const other = data.cols.find((k) => k.name.toLowerCase() === c.value.toLowerCase() && k !== col && !k.levels && !k.text);
    const label = col.text && !col.v;
    const fixed = other || label ? null : valueOn(data, c);
    if (!other && !label && fixed === null) return null;
    const at = (k: typeof col, i: number) => {
      const v = k.v?.[i];
      return v === null || v === undefined ? null : k.type === "date" || k.levels ? v : v / 10 ** (k.dp ?? 0);
    };
    for (let i = 0; i < data.rows; i++) {
      if (!keep[i]) continue;
      if (label) {
        const same = (col.text![i] ?? "").toLowerCase() === c.value.toLowerCase();
        keep[i] = c.op === "=" ? same : c.op === "!=" ? !same : false;
        continue;
      }
      const a = at(col, i),
        b = other ? at(other, i) : fixed;
      if (a === null || b === null) {
        keep[i] = false;
        continue;
      }
      const d = a - b,
        near = Math.abs(d) < 1e-9 * Math.max(1, Math.abs(b));
      keep[i] =
        c.op === "="
          ? near
          : c.op === "!="
            ? !near
            : c.op === "<"
              ? d < 0 && !near
              : c.op === "<="
                ? d < 0 || near
                : c.op === ">"
                  ? d > 0 && !near
                  : d > 0 || near;
    }
  }
  return keep;
}

/** The stretch of one column a slice covers, open ends as -Infinity and Infinity. Null when the slice says nothing about it. */
export function stretch(data: PlotData, where: string | undefined, name: string): [number, number] | null {
  const cs = conditions(
    where,
    data.cols.map((c) => c.name),
  );
  if (!cs) return null;
  let lo = -Infinity,
    hi = Infinity,
    said = false;
  for (const c of cs) {
    if (c.col !== name) continue;
    const v = valueOn(data, c);
    if (v === null) continue;
    said = true;
    if (c.op === "=") lo = hi = v;
    else if (c.op[0] === ">") lo = Math.max(lo, v);
    else if (c.op[0] === "<") hi = Math.min(hi, v);
  }
  return said ? [lo, hi] : null;
}
