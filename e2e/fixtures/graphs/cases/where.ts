import { join } from "node:path";
import { FIXTURES } from "@/e2e/graphs";

/** Where the tests' own files stand in the site. The engine has its own copy of this file. */
export const SETS = ["samples", "more"].map((d) => join(FIXTURES, d));
export const SMALL = join(FIXTURES, "small");
export const KEPT = FIXTURES;
export const TEN = join(FIXTURES, "ten");
export const ANSWERS = [join(FIXTURES, "haiku-answers.json"), join(FIXTURES, "haiku-answers-2.json")] as const;
export const DRAW = join(process.cwd(), "components/graphs/draw");
export const FORMS = join(process.cwd(), "lib/graphs/forms");
export const PDFS = join(FIXTURES, "pdf");
export const OWN = join(FIXTURES, "own.json");
/** Small PDFs with a graph or two each, and the numbers they were drawn from. */
export const DRAWN = join(FIXTURES, "drawn");
/** The code that reads graphs drawn in a PDF. */
export const READER = join(process.cwd(), "lib/graphs/drawn");
/** Reports whose graphs are redrawn in their own shape. */
export const SHAPED = join(FIXTURES, "shapes");
/** Pictures of graphs, each with the numbers it was drawn from. */
export const PICTURED = join(FIXTURES, "pictures");
/** Finished graphs of many kinds, for the tests of "How it was done". */
export const STAGED = join(FIXTURES, "stages-graphs.json.gz");
/** The rules a plan is asked for by, as they were tried. */
export const RULES = join(FIXTURES, "asked-rules.txt");
/** The rules the second reader is asked by, as they were tried. */
export const RULES_MAIN = join(FIXTURES, "main-rules.txt");
/** The rules of the two who read the title last: one mends it, the other picks the one to print. */
export const RULES_TITLE = join(FIXTURES, "title-rules.txt");
export const RULES_PICK = join(FIXTURES, "pick-rules.txt");
/** The answers those rules were given stay with the engine. */
export const TRIED = join(FIXTURES, "asked-rules-tried.txt");
