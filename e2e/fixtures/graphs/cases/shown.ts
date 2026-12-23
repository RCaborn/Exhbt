import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Settled } from "@/lib/graphs";

/**
 * An answer made against an earlier card points at that card's ids. Each id is turned into the one the
 * same number has on today's card, so an old answer still says what the model meant when it gave it.
 * shown.json holds, for each known sample, what F1 to F60 and S1 to S59 stood for when both tries were made.
 */
type Shown = Record<string, { F: Record<string, string>; S: Record<string, string> }>;
const WAS = JSON.parse(readFileSync(join(process.cwd(), "e2e/fixtures/graphs/shown.json"), "utf8")) as Shown;
export function asShown<T>(nn: string, m: Settled, pick: T): T {
  const was = WAS[nn];
  if (!was) return pick;
  const now = (id: string) => {
    if (id[0] === "F") {
      const q = was.F[id];
      return q === undefined ? id : (m.facts.find((f) => `${f.kind}|${f.table}|${f.words}` === q)?.id ?? `F9${id.slice(1)}9`);
    }
    const q = was.S[id];
    if (q === undefined) return id;
    for (let i = 1; ; i++) {
      const s = m.sid(`S${i}`);
      if (!s) return id;
      const [v, u, of] = q.split("|");
      if (String(s.value) === v && (s.of ?? "").toString() === of && ((s.unit ?? "") === u || !u)) return `S${i}`;
    }
  };
  return JSON.parse(JSON.stringify(pick).replace(/(["{])([FS]\d+)(["}])/g, (_, a: string, id: string, b: string) => a + now(id) + b)) as T;
}
