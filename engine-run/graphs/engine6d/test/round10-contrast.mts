// A reader's contrast theme: every word in the system's own text colour, on the system's own ground, over whatever colours the page's look brought, and four shades that still differ.
import { GRAPH_CSS } from "../draw/css";
let ok = 0,
  bad = 0;
const is = (what: string, yes: boolean) => {
  if (yes) ok++;
  else {
    bad++;
    console.log(`FAILED ${what}`);
  }
};
const at = GRAPH_CSS.indexOf("@media (forced-colors:active)"),
  block = GRAPH_CSS.slice(at, GRAPH_CSS.indexOf("@media", at + 5)),
  own = /\.gx-figure,\.gx\{([^}]*)\}/.exec(block)?.[1] ?? "",
  v = new Map(
    own
      .split(";")
      .filter(Boolean)
      .map((q) => [q.slice(0, q.indexOf(":")), q.slice(q.indexOf(":") + 1)] as const),
  );
for (const k of ["ink", "muted", "faint"]) is(`${k} is the system's text`, v.get(`--g-${k}`) === "CanvasText!important");
is("the ground is the system's", v.get("--g-ground") === "Canvas!important");
is(
  "a look written on the figure itself does not win",
  [...v.values()].every((q) => q.endsWith("!important")),
);
is("a page's own nested settings can't come between", v.size >= 10);
const lum = { CanvasText: 1, Canvas: 0, Highlight: 0.6 },
  mix = (q = "") => {
    const m = /oklab,(\w+) (\d+)%,(\w+)\)/.exec(q);
    return m ? (lum[m[1] as "Canvas"] * Number(m[2])) / 100 + lum[m[3] as "Canvas"] * (1 - Number(m[2]) / 100) : NaN;
  },
  L = ["strong", "soft", "quiet", "grid"].map((k) => mix(v.get(`--g-${k}`)));
is(
  "the finding stands out most, then the rest, then the greys, then the grid",
  L.every((x, i) => Number.isFinite(x) && (!i || x < L[i - 1]!)),
);
// Every rule that colours words takes one of those names, never a colour of its own.
for (const [, rule, body] of GRAPH_CSS.matchAll(/([^{}]*\.gx-(?:t|mute|title|each|foot)[^{}]*)\{([^{}]*)\}/g))
  for (const [, c] of body!.matchAll(/(?:^|;)(?:fill|color):([^;]+)/g))
    is(`${rule!.trim().slice(0, 60)}: ${c}`, /var\(--|inherit|currentColor|none/.test(c!));
console.log(`${ok} passed, ${bad} failed`);
if (bad) process.exit(1);
