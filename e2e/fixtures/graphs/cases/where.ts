import { join } from "node:path";
import { FIXTURES } from "@/e2e/graphs";

/** Where the tests' own files stand in the site. The engine has its own copy of this file. */
export const SETS = ["samples", "more"].map((d) => join(FIXTURES, d));
export const SMALL = join(FIXTURES, "small");
export const KEPT = FIXTURES;
export const TEN = join(FIXTURES, "ten");
export const ANSWERS = [join(FIXTURES, "haiku-answers.json"), join(FIXTURES, "haiku-answers-2.json")] as const;
export const DRAW = join(process.cwd(), "components/graphs/draw");
export const PDFS = join(FIXTURES, "pdf");
export const OWN = join(FIXTURES, "own.json");
