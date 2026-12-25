E='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine6/'
def edit(p,*pairs):
    s=open(E+p,encoding='utf8').read()
    for a,b in pairs:
        assert s.count(a)==1,(p,s.count(a),a[:120]); s=s.replace(a,b)
    open(E+p,'w',encoding='utf8').write(s)
edit('forms/names.ts',
('''const mark = (g: Graph, v: Vouched) =>''','''/** "Restudy, the average at Later": the panel only where there are several. */
const inside1 = (v: Vouched, words: string) => (nth(v, 1) ? `${nth(v, 1)}, ${words}` : words);
const mark = (g: Graph, v: Vouched) =>'''),
('''  piles: {
    n: (g, v)''','''  people: {
    n: (g, v) => inside1(v, `${g.r.names.rows ?? "people"} in all`),
    mid: (g, v) => inside1(v, `${set<string>(g, "mid", "") === "median" ? "the middle" : "the average"}, ${v.key.split(":").slice(2).join(":")}`),
    up: (g, v) => inside1(v, `${g.r.names.rows ?? "people"} who went up`),
    down: (g, v) => inside1(v, `${g.r.names.rows ?? "people"} who went down`),
    level: (g, v) => inside1(v, `${g.r.names.rows ?? "people"} who stayed the same`),
    gap: (_, v) => inside1(v, "difference between the first average and the last"),
    pct: (_, v) => inside1(v, "difference between the first average and the last, as a share"),
  },
  piles: {
    n: (g, v)'''))
edit('gainsaid.ts',
('''import { count as countOf } from "./claims";
import type { Checked } from "./draw";
''','''import { count as countOf } from "./claims";
import type { Checked } from "./draw";
import { Graph } from "./draw/scene";
import { formOf } from "./forms";
'''),
('''  if (!pair && r.form !== "time" && r.form !== "curve") return null;
''','''  if (!pair && r.form !== "time" && r.form !== "curve" && r.form !== "people") return null;
'''),
('''  const L = lines(g);
  // Over a curve the foot''','''  // Everybody's own line from the first to the last, in a picture of people: its own counts of who went which way.
  if (r.form === "people") {
    if (namesIn(cols(g).find((c) => c.name === "by")?.levels ?? [], title).length) return null;
    const F = formOf("people")!.facts(new Graph(g.recipe, g.data!)),
      sum = (k: string) => F.filter((v) => v.key.startsWith(`${k}:`)).reduce((s, v) => s + v.value, 0),
      [as, other] = way > 0 ? [sum("up"), sum("down")] : [sum("down"), sum("up")];
    return as + other > 2 && as / (as + other) < 0.2 ? `${other} of the ${as + other} that moved went the other way` : null;
  }
  const L = lines(g);
  // Over a curve the foot'''))
print('ok')
