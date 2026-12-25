import { isGap, plainName } from "./num";
import type { Col, Table } from "./table";

/*
 * What a page needs to know of a column once its table is read. Every form asks for these, and a form's code goes to whoever opens
 * a page with its graph on it, so they stand apart from the code that reads files.
 */

/** A column's name in a sentence. */
export const sayCol = (t: Table, name: string) => {
  const c = t.cols.find((q) => q.name === name);
  return c?.say ?? plainName(c?.name ?? name);
};
export const numeric = (c: Col) => c.type === "number" || (c.type === "group" && !!c.num);
/** A row that is called "None" has a name: the group that got none. */
export const has = (c: Col, i: number) =>
  c.num
    ? !Number.isNaN(c.num[i]!)
    : c.lv
      ? c.lv[i]! >= 0
      : c.raw[i] !== "" && (!isGap(c.raw[i]!) || (c.type === "label" && /^(?:none|nil)$/i.test(c.raw[i]!)));
