import { inWords, single } from "./reader";
import { written } from "./written";

/**
 * The counts in the line about the test, held against the write-up's own bookkeeping. "110 articles" of rates that one article is left out of is "109 of 110 articles".
 * "Five dyes, three swatches each", where each combination had three, is "three swatches for each combination".
 */
const NUM = "one|two|three|four|five|six|seven|eight|nine|ten|\\d+",
  num = (w: string): number =>
    /^\d/.test(w) ? Number(w.replace(/,/g, "")) : "zero one two three four five six seven eight nine ten".split(" ").indexOf(w.toLowerCase()),
  WIDE = /^(?:analys|averag|mean|median|graph|figure|results?|total|calculat|comparison|test|sample|rest|data)/i;
export function truer(line: string, text: string, measure: string): { line: string; sizes: number[] } {
  const sizes: number[] = [],
    said = text.replace(/\s+/g, " "),
    first = (re: RegExp) => re.exec(said)?.index ?? -1;
  // A count the write-up takes some away from, later on: "One article is missing its word count and is left out of the rates."
  for (const w of written(line).filter((q) => !q.unit && q.v > 9 && q.v % 1 === 0)) {
    const noun = /^ ((?:[a-z]+ ){0,2}?)([a-z]{3,}(?:s|people|children|men|women))\b/i.exec(line.slice(w.end)),
      one = noun ? single(noun[2]!.toLowerCase()) : "";
    if (!one || / of $/.test(line.slice(0, w.at)) || /^ of \d/.test(line.slice(w.end))) continue;
    const at = first(new RegExp(`\\b${w.v.toLocaleString("en-GB").replace(/,/g, ",?")} (?:[a-z-]+ ){0,3}${noun![2]}\\b`, "i"));
    if (at < 0) continue;
    const m = new RegExp(`(?:^|[.;] |, (?:and|but) )(${NUM})(?: of (?:the|these|them))? (?:${one}|${noun![2]!.toLowerCase()})\\b([^.;]*)`, "gi");
    let gone = 0;
    for (const q of said.matchAll(m)) {
      const out =
          /\b(?:left out|excluded|dropped|removed|not (?:counted|used|included)|isn't in|is not in|are not in|aren't in)\b(?: (?:of|from|in))?(?: (?:the|my|all|every))? ?([a-z]*)/i.exec(
            q[2]!,
          ),
        k = num(q[1]!);
      if (!out || q.index < at || k < 1 || k * 4 > w.v) continue;
      const of = out[1]!.toLowerCase();
      if (!of || WIDE.test(of) || measure.toLowerCase().includes(of.replace(/s$/, "")) || (/^rates?$/.test(of) && /\bper\b/i.test(measure)))
        gone += k;
    }
    if (!gone || new RegExp(`\\b${w.v - gone} (?:[a-z-]+ ){0,3}${noun![2]}\\b`, "i").test(line)) continue;
    sizes.push(w.v - gone);
    line = `${line.slice(0, w.at)}${w.v - gone} of ${line.slice(w.at, w.end)}${line.slice(w.end)}`;
    break;
  }
  // "Each" after a comma speaks of what was named just before it, and the write-up says which things each had that many.
  const e = new RegExp(
    `^((?:(?:${NUM}) (?:[a-z-]+ ){0,2}?[a-z]+s, ){0,2}(?:${NUM}) (?:[a-z-]+ ){0,2}?([a-z]+s)\\b, )(${NUM}) ((?:[a-z]+ )?)([a-z]+)( each| apiece)\\b`,
    "i",
  ).exec(line);
  if (e) {
    const k = num(e[3]!),
      n = `(?:${k}${k < 11 ? `|${inWords(k)}` : ""})`,
      thing = single(e[2]!.toLowerCase()),
      had = new RegExp(
        `\\beach ([a-z]+(?: [a-z]+)?) (?:had|has|got|was given|used|contains?|contained|came with|held) (?:only |just )?${n} (?:[a-z]+ )?${e[5]}\\b`,
        "i",
      ).exec(said),
      whose = had?.[1]?.toLowerCase() ?? "";
    if (whose && whose !== thing && !whose.endsWith(` ${thing}`)) line = `${e[1]}${e[3]} ${e[4]}${e[5]} for each ${whose}${line.slice(e[0].length)}`;
  }
  return { line, sizes };
}
