import { ofSerial } from "./serial";
import { formOf, LIST } from "./forms/all";
import type { Offer } from "./forms/types";
import type { Material } from "./read-all";
import type { Table } from "./table";
import { tame } from "./text";
import { runningOf, viewsOf } from "./worked";
import { instead, recastOffers, withRecasts } from "./recast";
import { plainName } from "./num";

/**
 * What the forms of forms/ could draw out of the tables, listed for the model under the material: "O1 waits.csv: who was left, week by week". It answers with
 * the code in `file.form` and copies no rows, so the numbers never pass through it.
 */
/** At most this many for one table and for one project, each `says` this many words: every one is read on every graph of the project. */
export const OFFERS = { table: 3, all: 8, words: 14 };
const from = (t: Table): string => `${tame(t.from.file).slice(0, 80)}${t.from.part ? `, ${tame(t.from.part).slice(0, 60)}` : ""}`;

/** The same two measures as a path that comes back or settles are one picture, and `orbit` draws it: a curve through them isn't offered beside it. */
const twice = (o: Offer, had: readonly Offer[]): boolean =>
  o.form === "curve" &&
  had.some((q) => q.form === "orbit" && q.table === o.table && [q.parts.x, q.parts.y].sort().join("\n") === [o.parts.x, o.parts.y].sort().join("\n"));
/** A curve the write-up fitted, which gives back its own numbers, is the finding itself: it stands first, and a plain line or cloud through the same readings gives way to it. */
const isFit = (o: Offer): boolean => o.form === "curve" && o.set?.kind === "fitted";
const fittedOf = (t: Table, m: Material): Offer[] => {
  try {
    return formOf("curve")!
      .offers(t, m)
      .filter((o) => isFit(o) && !ofSerial(t, o));
  } catch {
    return [];
  }
};
/** An average that only goes into another sum isn't what was found: the background of a picture, once the contrast has been worked out from it. */
const goesIn = (t: Table, o: Offer): boolean =>
  o.form === "boxes" && !!o.parts.mid && t.cols.some((c) => !!c.work && c.work.sum.toLowerCase().includes(plainName(o.parts.mid!).toLowerCase()));
export function offersOf(m: Material): Offer[] {
  const by = new Map<string, Offer[]>(),
    all = withRecasts(m);
  // What stands in the files another way round comes first: it was only made because the write-up speaks of it.
  for (const o of recastOffers(m)) {
    const at = from(all.tables.find((t) => t.id === o.table)!);
    (by.get(at) ?? by.set(at, []).get(at)!).push(o);
  }
  for (const t of m.tables) {
    // A table code made out of another holds nothing new, and one it turned round is the same table twice: a form is offered the shape it fits.
    if (t.made && !t.turned) continue;
    const at = from(t),
      had = by.get(at) ?? [];
    by.set(at, had);
    // A column the write-up worked out comes first: it is what the project measured, and no form that reads headings can know it.
    const fits = fittedOf(t, m),
      lone = (o: Offer): boolean =>
        fits.length > 0 && ((o.form === "curve" && o.set?.kind === "line" && !o.set.cuts && !o.set.months) || (!!o.view && o.view.form === "cloud"));
    for (const o of had.filter(lone)) had.splice(had.indexOf(o), 1);
    for (const v of viewsOf(t).slice(0, 2))
      if (!(fits.length && v.form === "cloud"))
        had.push({ form: v.form, table: t.id, parts: {}, view: { form: v.form, x: v.x ?? "", y: [v.y], by: v.by ?? "" }, says: v.says });
    const run = /* One running share is one picture, whichever way it was found. */ had.some((o) => o.form === "curve" && Array.isArray(o.set?.cuts))
      ? null
      : runningOf(t);
    if (run) had.push({ form: "curve", table: t.id, parts: { x: run.x, y: run.y }, set: { runs: true }, says: run.says });
    for (const f of LIST) {
      if (had.some((o) => o.form === f.id && o.table !== t.id)) continue;
      let got: Offer[] = [];
      try {
        if (!instead(m, f.id, t.id)) got = f.offers(t, m).filter((o) => !ofSerial(t, o) && !goesIn(t, o));
      } catch {
        /* a form that breaks on a table offers nothing for it */
      }
      had.push(...got.filter((o) => !twice(o, had)).slice(0, OFFERS.table));
    }
    // First what the write-up's own words ask for: a picture of the whole table, or its readings in their order where a stretch of them is what it speaks of. The others stay in their places.
    const leads = (o: Offer) => o.set?.first === true || o.form === "course";
    had.sort((a, b) => Number(leads(b)) - Number(leads(a)));
    if (fits.length) had.sort((a, b) => Number(isFit(b)) - Number(isFit(a)));
  }
  // The first of every table, then the second of every table, so that no file crowds out another.
  const lists = [...by.values()].map((l) => l.slice(0, OFFERS.table)),
    out: Offer[] = [];
  for (let k = 0; k < OFFERS.table; k++) for (const l of lists) if (l[k] && out.length < OFFERS.all) out.push(l[k]!);
  return out.sort((a, b) => lists.findIndex((l) => l.includes(a)) - lists.findIndex((l) => l.includes(b))).map((o, k) => ({ ...o, id: `O${k + 1}` }));
}
/** A line for each, or nothing at all where no form fits. */
export const offered = (offers: readonly Offer[], m: Material): string =>
  offers
    .map((o) => {
      const t = withRecasts(m).tables.find((q) => q.id === o.table)!;
      return `${o.id} ${from(t)}: ${tame(o.says)
        .split(/\s+/)
        .slice(0, OFFERS.words + 2)
        .join(" ")}`;
    })
    .join("\n");

const CODE = /^\W*(O\d+)\b/i;
/** Whether an answer's view names one of them: "O2", "O2 ranges", or the form's own name. */
export const isOffer = (form: string): boolean => CODE.test(form) || !!formOf(form.trim().toLowerCase());
/** The ones an answer's view could mean, the one it named first, then the others of the same table, for when that one can't stand. */
export function named(file: { form: string; table: string }, offers: readonly Offer[]): Offer[] {
  const code = (CODE.exec(file.form) ?? CODE.exec(file.table))?.[1]?.toUpperCase(),
    id = file.form.trim().toLowerCase(),
    one =
      offers.find((o) => o.id === code) ??
      offers.find((o) => o.form === id && o.table.toLowerCase() === file.table.trim().toLowerCase()) ??
      (offers.filter((o) => o.form === id).length === 1 ? offers.find((o) => o.form === id) : undefined);
  return one ? [one, ...offers.filter((o) => o !== one && o.table === one.table)] : [];
}
