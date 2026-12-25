import type { Reading } from "../recast";
import { at, heading, own, round, text, usable, wordsIn } from "./shared";

/** What went in and what came out at each frequency: the finding is how much got through, in decibels, which no column of the file holds. */
const IN = /^(?:v ?in|in|input|vi)\b/i,
  OUT = /^(?:v ?out|out|output|vo)\b/i;
export const gain: Reading = (m) =>
  own(m).flatMap((t) => {
    const cs = t.cols.filter((c) => !c.made && !!c.num),
      f = cs.find((c) => /^(?:f|freq\w*)$/i.test(wordsIn(c.name).split(" ")[0]!) || c.unit === "Hz" || c.unit === "kHz"),
      a = cs.find((c) => c !== f && IN.test(wordsIn(c.name))),
      b = cs.find((c) => c !== f && c !== a && OUT.test(wordsIn(c.name)));
    if (!f || !a || !b || (a.unit ?? "") !== (b.unit ?? "") || !/\bdB\b|\bdecibels?\b|\bgain\b/.test(text(m)) || cs.some((c) => c.unit === "dB"))
      return [];
    const use = usable(t, m),
      rows = use.rows.flatMap((i) => {
        const x = at(t, f, i),
          p = at(t, a, i),
          q = at(t, b, i);
        return x === null || !p || !q || p < 0 || q < 0 ? [] : [[x, round(20 * Math.log10(q / p), 3)]];
      });
    if (rows.length < 8) return [];
    const x = /^f$/i.test(wordsIn(f.name).split(" ")[0]!) ? `Frequency (${f.unit ?? "Hz"})` : heading(f);
    return [
      {
        from: t,
        head: [x, "Gain (dB)"],
        rows,
        rowName: "reading",
        notes: [`Gain is 20 times the log of what came out over what went in, at each frequency.`, ...use.note],
        offers: [
          {
            form: "curve",
            parts: { x, y: "Gain (dB)" },
            set: { kind: "line" },
            says: "how much got through at each frequency, in dB, every reading",
          },
        ],
      },
    ];
  });
