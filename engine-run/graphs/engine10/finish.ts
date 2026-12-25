import { plainName } from "./num";
import { holdsOf, rowOf } from "./reader";
import { isSmall, nameCol, runCol } from "./small";
import type { Table } from "./table";
import type { Sentence } from "./text";

/** What one row of a table is called, and what holds for all of them. In a file of its own because a server that only judges an answer comes this way, and read-all.ts would bring every file reader with it. */
export function finished(t: Table, all: Sentence[]): Table {
  t.rowName = rowOf(t, all);
  const k = isSmall(t) && !nameCol(t) && !t.rowSaid ? runCol(t) : undefined;
  if (k)
    t.rowName =
      k.type === "date"
        ? k.grain === "time" || !k.grain
          ? "day"
          : k.grain
        : k.type === "order"
          ? plainName(k.name).toLowerCase().split(" ")[0]!
          : "reading";
  else if (isSmall(t) && !nameCol(t) && t.rowName === "row") t.rowName = "reading";
  t.holds = holdsOf(t, all);
  return t;
}
