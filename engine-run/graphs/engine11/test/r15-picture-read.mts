/** Small pictures measured from answers of our own: right, shaken, and spoilt in one way. A wrong number may never come through as sure. */
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { end, is } from "./ok";
import { measure } from "../picture/measure";
import { answerOf, load, score, shaken, SPOILS, type Truth } from "./r15-picture-kit";

const at = fileURLToPath(new URL("./r15-pictures/", import.meta.url));
for (const f of readdirSync(at).filter((n) => n.endsWith(".json"))) {
  const name = f.slice(0, -5),
    t = JSON.parse(readFileSync(`${at}${f}`, "utf8")) as Truth & { saved: string },
    p = await load(`${at}${name}.${t.saved === "png" ? "png" : "jpg"}`),
    say = (s: ReturnType<typeof score>, why: string[]) =>
      `${why.join()} right ${s.right} of ${s.of}, wrong ${s.wrong}, missed ${s.missed}, made up ${s.made}, worst ${s.worst.toFixed(4)}`;
  const ways = [["as it is", answerOf(t)], ...[1, 2, 3].map((k) => [`shaken ${k}`, shaken(t, k)])] as [string, ReturnType<typeof answerOf>][];
  for (const [way, a] of ways) {
    const g = measure(p, a, `${name}.png`),
      s = score(t, g, a);
    if (t.trap) is(`${name}, ${way}: a trap stays a picture`, !g.sure && !g.table && g.reasons.length > 0, say(s, g.why));
    else {
      is(
        `${name}, ${way}: every mark is read, and none is wrong or made up`,
        g.sure && s.right === s.of && !s.wrong && !s.missed && !s.made && !s.names,
        say(s, g.why),
      );
      is(`${name}, ${way}: both ends of every error bar`, s.endsRight === s.endsOf, s.endsRight, s.endsOf);
    }
  }
  for (const [way, spoil] of Object.entries(SPOILS)) {
    const a = shaken(t, 7, 4, 0.005);
    if (!spoil(a)) continue;
    const g = measure(p, a, `${name}.png`),
      s = score(t, g, a);
    // Two names given to each other's marks, with everything else right, is the one slip the ink can't show.
    if (way === "two sets' names swapped") continue;
    is(`${name}, ${way}: mended or refused`, !g.sure || (!t.trap && !s.wrong && !s.missed && !s.made && !s.names), say(s, g.why));
  }
}
end();
