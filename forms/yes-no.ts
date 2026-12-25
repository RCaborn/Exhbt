import { cap, low, squash } from "./kit";
import type { Col } from "../table";

/** A column that says whether something happened, in "yes" and "no" or in 1 and 0, with a name for each that a reader can take in: "Dead" and "Alive", "Goal" and "No goal". */
export type YesNo = { yes: string; no: string; of: (i: number) => string | null };
const ON = /^(?:yes|y|true|t|1(?:\.0+)?)$/i,
  OFF = /^(?:no|n|false|f|0(?:\.0+)?)$/i,
  /** What a 1 means can't be told from a heading as wide as these. */ WIDE =
    /^(?:outcome|result|status|state|condition|fate|type|group|class|code|flag|value|label|category|treatment|answer|response)$/i,
  /** A side, a season or a sex is no ending. */ KIND = /^(?:male|female|sex|gender|left|right|treated|control|winter|summer|weekend|home|away)\b/i,
  OTHER: Record<string, string> = { dead: "Alive", died: "Lived", alive: "Dead", survived: "Died", passed: "Failed", failed: "Passed" };
export function yesNo(c: Col, bare = true): YesNo | null {
  const V = [...new Set(c.raw.map(squash).filter(Boolean))];
  if (V.length !== 2) return null;
  const y = V.find((v) => ON.test(v)),
    n = V.find((v) => OFF.test(v)),
    head = low(squash(c.name.replace(/[_.]+/g, " ").replace(/\s?\([^)]*\)|\?$/g, ""))).replace(/^(?:is|was|has|had|did|if)\s/, "");
  if (y === undefined || n === undefined || !head || WIDE.test(head) || KIND.test(head) || (!bare && /\d/.test(y))) return null;
  const noun = !/(?:ed|en|ied|ive|ead|ent|t|ful)$/.test(head) || /(?:goal|hit|plant|nest|fruit|rust|infestation)$/.test(head),
    yes = cap(head),
    no = OTHER[head] ?? (noun ? `No ${head}` : `Not ${head}`);
  return { yes, no, of: (i) => (ON.test(squash(c.raw[i] ?? "")) ? yes : OFF.test(squash(c.raw[i] ?? "")) ? no : null) };
}
