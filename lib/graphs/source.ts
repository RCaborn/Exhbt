import type { Source } from "./recipe";

/*
 * Where a graph's numbers came from, as anybody may read it. A file's own name is never in it: people name a file after themselves, or put a student or candidate number in it, and this line stands on a page
 * that employers open. The person sees the name in the editor, beside the rows.
 */

/** "before.csv and after.csv", "week 1.csv and 5 more": several files read as one table (stacked.ts), or what `unnamed` leaves of them. */
const SEVERAL = /^files$|\.[A-Za-z]\w{0,5} and (?:.*\.[A-Za-z]\w{0,5}|\d+ more)$/;
const several = (from: Source): boolean => from.kind !== "sheet" && SEVERAL.test(from.file.trim());

/** The line under a graph: "Read from the data file, sheet 2025." */
export function sourceSaid(from: Source): string {
  // "Table of daylight in the model" has no number, and "table of" is no place. A sheet whose name is a number says that it is a sheet.
  const part = from.part?.trim() ?? "",
    place = /^(?:table|figure) (?:of|for|showing|shows|with|to|on|by|in|from|below|above)$/i.test(part)
      ? ""
      : from.kind === "sheet" && part && !/\p{L}/u.test(part)
        ? `sheet ${part}`
        : part,
    then = place ? `, ${place}` : "";
  switch (from.kind) {
    case "typed":
      return "Read from the write-up.";
    case "references":
      return "Read from the references.";
    case "notebook":
      return `Read from the notebook${then}.`;
    case "doc-table":
    case "pdf-table":
      return `Read from the report${then}.`;
    // A graph drawn in a PDF, "figure 5 on page 2" of it.
    case "pdf-figure":
      return `Read off ${place ? `${place} ${/\bpage\b/i.test(place) ? "of" : "in"}` : "a graph in"} the report.`;
    // A picture was measured, never opened as a table, and the reader is told so.
    case "picture":
      return /\.(?:png|jpe?g|webp|gif)$/i.test(from.file) ? "Read off a picture." : `Read off a picture in the report${then}.`;
    default:
      return `Read from the data file${several(from) ? "s" : ""}${then}.`;
  }
}

/** The same source without the file's name, for the copy of a graph that leaves with a page. The line under it stays the same. */
export function unnamed(from: Source): Source {
  const file = several(from) ? "files" : from.kind === "picture" ? (/\.\w+$/.exec(from.file)?.[0] ?? "").toLowerCase() : "";
  return { kind: from.kind, file, ...(from.part ? { part: from.part } : {}) };
}
