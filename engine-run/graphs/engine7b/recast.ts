import { formOf } from "./forms/all";
import type { Offer } from "./forms/types";
import type { MoreForm } from "./recipe";
import { finished } from "./finish";
import type { Material } from "./read-all";
import type { RawTable } from "./read";
import { toTable, type Table } from "./table";
import { READINGS } from "./recast/index";

/**
 * Tables a picture can be drawn from that stand in the files another way round: times across the top, two files that share a site number, two arms of a trial
 * where the finding is the difference between them. Each reading in recast/ makes one new table out of those there are and says which form would draw it. The
 * rest of the engine never sees these tables: only an offer names one, by its id, and `withRecasts` hands them to the form that draws it.
 */
export type Shaped = {
  from: Table;
  /** The other files it was made from. */ also?: Table[];
  head: string[];
  rows: (string | number | null)[][];
  over?: string[];
  /** Offers, without the table's id. */ offers?: Omit<Offer, "table">[];
  /** The forms to ask for theirs, where one reads such a table by itself. */ ask?: MoreForm[];
  /** Forms that read the old table and would show it the wrong way round: their offers for it go. */ instead?: MoreForm[];
  /** How the new table came out of the old, for "How the data was read". */ notes?: string[];
  /** Its two columns are two ways of measuring one thing. */ ways?: boolean;
  /** What a row is. */ rowName?: string;
};
export type Reading = (m: Material) => Shaped[];

const HAD = new WeakMap<Material, { tables: Table[]; offers: Offer[]; with: Material; not: Set<string> }>();
function read(m: Material) {
  const had = HAD.get(m);
  if (had) return had;
  const tables: Table[] = [],
    offers: Offer[] = [],
    all = { ...m, tables: [...m.tables] },
    not = new Set<string>();
  for (const f of READINGS) {
    let got: Shaped[] = [];
    try {
      got = f(m);
    } catch {
      /* a reading that breaks on a table makes nothing of it */
    }
    for (const q of got) {
      const id = `R${tables.length + 1}`,
        raw: RawTable = {
          from: q.from.from,
          head: q.head,
          rows: q.rows.map((r) => r.map((c) => (c === null ? "" : String(c)))),
          ...(q.over ? { over: q.over } : {}),
        },
        t = toTable(raw, id, m.sentences);
      if (!t) continue;
      finished(t, m.sentences);
      if (q.rowName) t.rowName = q.rowName;
      t.recast = [...(q.notes ?? []), ...q.from.notes.filter((n) => /\bleft out, as the write-up says\b/.test(n))];
      if (q.ways) t.ways = true;
      const mine = [
        ...(q.offers ?? []).map((o) => ({ ...o, table: id })),
        ...(q.ask ?? []).flatMap((f) => formOf(f)?.offers(t, all).slice(0, 1) ?? []),
      ].filter((o) => formOf(o.form) && Object.values(o.parts).every((n) => t.cols.some((c) => c.name === n)));
      if (!mine.length) continue;
      tables.push(t);
      all.tables.push(t);
      offers.push(...mine);
      for (const f of q.instead ?? []) for (const w of [q.from, ...(q.also ?? [])]) not.add(`${f} ${w.id}`);
    }
  }
  const out = { tables, offers, with: tables.length ? all : m, not };
  HAD.set(m, out);
  return out;
}
/** What these tables could be drawn as, by the table each was made from. */
export const recastOffers = (m: Material): Offer[] => read(m).offers;
/** Whether a form's offer for a table gives way to one of these. */
export const instead = (m: Material, form: string, table: string): boolean => read(m).not.has(`${form} ${table}`);
/** The material with them in it, for the form that draws one. */
export const withRecasts = (m: Material): Material => read(m).with;
