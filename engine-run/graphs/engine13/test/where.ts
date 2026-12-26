import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/** Where the tests' own files stand. The site keeps them somewhere else and has its own copy of this file (port7.mjs writes it), so no test says a folder for itself. */
const HERE = dirname(fileURLToPath(import.meta.url)),
  NIGHT = join(HERE, "../../..");
/** The made-up projects, a folder of projects each. */
export const SETS = ["graphs/samples", "fresh/samples", "fresh2/samples", "fresh3/samples"].map((d) => join(NIGHT, d));
/** The small files, one for each thing a reader can trip over. */
export const SMALL = join(HERE, "files");
/** Answers kept as JSON: haiku48.json, cases6.json and the rest. */
export const KEPT = HERE;
export const TEN = join(HERE, "ten");
/** What a model answered for the twelve samples, twice. */
export const ANSWERS = [join(NIGHT, "graphs/haiku/answers/try-1.json"), join(NIGHT, "graphs/tries/try2.json")] as const;
export const DRAW = join(HERE, "../draw");
export const FORMS = join(HERE, "../forms");
/** Reports as PDFs, each with the tables it holds beside it. */
export const PDFS = join(HERE, "pdf");
/** Twenty finished graphs, one for each of the newer forms the first projects used. */ export const OWN = join(HERE, "own.json");
/** Small PDFs with a graph or two each, and the numbers they were drawn from in truth.json. */
export const DRAWN = join(HERE, "drawn");
/** The code that reads graphs drawn in a PDF. */
export const READER = join(HERE, "../drawn");
/** Reports whose graphs are redrawn in their own shape. */
export const SHAPED = join(HERE, "shapes");
/** Pictures of graphs, each with the numbers it was drawn from. */
export const PICTURED = join(HERE, "r15-pictures");
/** Finished graphs of many kinds, zipped, for the tests of "How it was done". */
export const STAGED = join(HERE, "stages-graphs.json.gz");
/** The rules a plan is asked for by, as they were tried. */
export const RULES = join(HERE, "r15-asked-rules.txt");
/** The same rules beside the answers they were given. Not everybody has them. */
export const TRIED = join(NIGHT, "graphs/asked/rules5.txt");
