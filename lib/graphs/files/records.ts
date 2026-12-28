/**
 * The records of a JSON file as the rows of a table. A list of readings inside a record is as many rows, with the rest of the record beside each ("ns": [2058, 2222, 2141]), and a few
 * values under one name are a column each ("main": { "temp": 9.4 } is "main temp"). Records that stand under their own names keep the name in the first column.
 */
type Rec = Record<string, unknown>;
const plain = (c: unknown): boolean => c === null || typeof c !== "object",
  isRec = (r: unknown): r is Rec => !!r && typeof r === "object" && !Array.isArray(r),
  cell = (c: unknown): string =>
    c === null || c === undefined || typeof c === "object" ? "" : typeof c === "boolean" ? (c ? "yes" : "no") : String(c),
  numbers = (c: unknown): c is (number | null)[] =>
    Array.isArray(c) && c.length > 0 && c.every((x) => x === null || typeof x === "number") && c.some((x) => x !== null);

export function recordsOf(v: unknown, most: { rows: number; columns: number }): { head: string[]; rows: string[][]; opened?: true } | null {
  const list = Array.isArray(v)
      ? v
      : isRec(v)
        ? (Object.values(v).find((x) => Array.isArray(x) && x.length > 2 && typeof x[0] === "object") as unknown[] | undefined)
        : undefined,
    recs = list ? list.slice(0, most.rows).filter(isRec) : under(v);
  if (recs.length < 2) return null;
  const flat = recs.map(opened),
    keys = [...new Set(flat.slice(0, 200).flatMap((r) => Object.keys(r)))],
    // The lists that go side by side: as many readings in each, record by record.
    lists = keys.filter((k) => flat.filter((r) => numbers(r[k])).length * 2 > flat.length),
    first = lists[0],
    beside = first === undefined ? [] : lists.filter((k) => flat.every((r) => len(r[k]) === len(r[first]))),
    head = keys.slice(0, most.columns);
  if (!beside.length) return { head, rows: flat.map((r) => head.map((k) => cell(r[k]))) };
  const rows: string[][] = [];
  for (const r of flat)
    for (let i = 0; i < Math.max(1, len(r[first!])) && rows.length < most.rows; i++)
      rows.push(head.map((k) => (beside.includes(k) ? cell(numbers(r[k]) ? r[k][i] : r[k]) : cell(r[k]))));
  return { head, rows, opened: true };
}
const len = (c: unknown) => (numbers(c) ? c.length : 0);
/** A record with the values that stand one step down brought up beside the others. */
function opened(r: Rec): Rec {
  const out: Rec = {};
  for (const [k, c] of Object.entries(r)) {
    if (isRec(c) && Object.keys(c).length < 13 && Object.values(c).every(plain)) for (const [q, x] of Object.entries(c)) out[`${k} ${q}`] = x;
    else out[k] = c;
  }
  return out;
}
/** `{ "Oak": { "height": 3 }, "Ash": { "height": 4 }, … }`: three or more records that share a field, each under its own name. */
function under(v: unknown): Rec[] {
  if (!isRec(v)) return [];
  const all = Object.entries(v);
  if (all.length < 3 || !all.every(([, r]) => isRec(r))) return [];
  const has = Object.keys(all[0]![1] as Rec).filter((k) => all.every(([, r]) => k in (r as Rec)));
  return has.length ? all.map(([name, r]) => ({ Name: name, ...(r as Rec) })) : [];
}
