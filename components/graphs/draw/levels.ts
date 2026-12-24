import type { Fact } from "@/lib/graphs/recipe";
import { BIG, cap, fronted, lighter, short } from "./kit";
import { r1 } from "./marks";
import { seg, tickSize } from "./plane";
import type { Graph, Line, Scene } from "./scene";
import { match } from "./slice";
import type { Both } from "./tells";
import { wrap } from "./text";

/** Which of the level lines the finding is: the marked number, or the stretch its note stands by. None when the note brings another number of its own. */
export function mainStep(g: Graph, facts: readonly Fact[]): number {
  const note = g.note(),
    noted = g.noted()?.rows,
    same = (f: Fact) => {
      const m = f.where ? match(g.data, f.where) : null;
      return !!m && m.filter(Boolean).length === noted!.length && noted!.every((i) => m[i]);
    },
    digits = (t: string) => t.replace(/[^\d.,\u2212-]/g, "");
  const k = noted ? facts.findIndex(same) : facts.findIndex((f) => f.id === g.r.mark);
  return k >= 0 && (!note?.big || digits(note.big) === digits(facts[k]!.text)) ? k : -1;
}

/**
 * Level lines: each fact's value drawn over the stretch of rows it describes, and printed on it.
 * The lines are drawn at once; the words come when the returned function is called, after the note.
 * Where rows in between don't belong to it, the line breaks, so it never covers what it leaves out.
 * The one that is the finding (`main`) has the large number, and the note's words under it.
 */
export function levels(
  s: Scene,
  g: Graph,
  facts: Fact[],
  x: (v: number) => number,
  y: (v: number) => number,
  span: [number, number],
  all: { x: number; y: number; w: number; h: number },
  margin?: number,
  main = -1,
  /** Where a line runs, when its rows stand among others at the same steps. */ over?: (f: Fact) => [number, number][],
): () => void {
  const X = g.val(g.r.x!),
    every = [...new Set(X.filter((v): v is number => v !== null))].sort((a, b) => a - b),
    half = every.length > 1 ? 0.42 * Math.min(...every.slice(1).map((v, i) => v - every[i])) : 0;
  const done: {
      v: number;
      text: string;
      name: string;
      /** What the write-up calls this stretch, where its scale doesn't say it. */ own: string;
      /** Which it is, in words: "at the left", "second from the left". */ place: string;
      main: boolean;
      pts: [number, number][];
      boxes: (typeof all)[];
    }[] = [],
    several = g.r.y.length > 1 && new Set(facts.map((f) => f.cols?.[0])).size > 1;
  for (const [j, f] of facts.entries()) {
    const m = f.where ? match(g.data, f.where) : null,
      on = new Set(X.filter((v, i) => v !== null && (!m || m[i]))),
      runs: [number, number][] = [];
    every.forEach((v, i) => {
      if (!on.has(v)) return;
      if (i && on.has(every[i - 1])) runs[runs.length - 1][1] = v;
      else runs.push([v, v]);
    });
    if (!runs.length) continue;
    const ends = over?.(f) ?? runs.map(([p, q]): [number, number] => [x(Math.max(span[0], p - half)), x(Math.min(span[1], q + half))]),
      d = ends.map(([p, q]) => `M${r1(p)} ${r1(y(f.value))}H${r1(q)}`).join("");
    s.line("guides", d, "gx-level-back");
    s.line("guides", d, "gx-level");
    const pts = ends.flatMap(([p, q]) => seg([p, y(f.value)], [q, y(f.value)], Math.max(4, Math.round((q - p) / 9))));
    for (const [p, q] of ends) s.room.line([p, y(f.value)], [q, y(f.value)], 1.5);
    // Its words stay over its own stretch, so nobody reads them against the wrong part.
    const boxes = [...ends]
      .sort((a, b) => b[1] - b[0] - (a[1] - a[0]))
      .filter(([p, q]) => q - p > 50)
      .map(([p, q]) => ({ ...all, x: Math.max(all.x, p), w: Math.min(all.x + all.w, q) - Math.max(all.x, p) }));
    done.push({
      v: f.value,
      text: f.text,
      place:
        facts.length < 2
          ? ""
          : !j
            ? "at the left"
            : j === facts.length - 1
              ? "at the right"
              : facts.length === 3
                ? "in the middle"
                : `${["", "second", "third", "fourth"][j] ?? `number ${j + 1}`} from the left`,
      name: several && f.cols ? short(g.name(f.cols[0])) : "",
      own: g.r.names[f.id] ?? "",
      main: j === main,
      pts,
      boxes: [...(boxes.length ? boxes : [all]), all],
    });
  }
  const label = () => {
    if (margin && s.words) {
      // One line per measure: each is named where it ends, in the margin kept for it, pushed apart if they are close.
      const e = done
        .map((q) => {
          const lines: Line[] = [
            { text: q.text, size: s.phone ? 17 : 22, weight: "f" },
            ...wrap(q.name, s.phone ? 74 : 110, s.tag, "b", s.m).map((text) => ({ text, weight: "b" as const })),
          ];
          return { lines, h: s.size(lines).h, y: q.pts[0][1] - (s.phone ? 17 : 22) * 0.62 };
        })
        .sort((a, b) => a.y - b.y);
      for (let i = 1; i < e.length; i++) {
        const over = e[i - 1].y + e[i - 1].h + 6 - e[i].y;
        if (over > 0) {
          e[i - 1].y -= over * 0.6;
          e[i].y += over * 0.4;
        }
      }
      for (const q of e) s.write("guides", q.lines, margin, q.y);
      return;
    }
    // "4.6% more" with the second of two averages: the title's own number, where both it comes from are printed here.
    const duos = several ? [] : done.flatMap((a, i) => done.slice(i + 1).map((b) => ({ a, b }))),
      sums = g.worked(
        g.r.y[0]!,
        duos.map(
          ({ a, b }): Both => ({
            a: a.v,
            b: b.v,
            ta: a.text,
            tb: b.text,
            either: true,
            ...(a.main === b.main ? {} : { hot: b.main ? ("b" as const) : ("a" as const) }),
            ...(done.length > 2 ? { which: true } : {}),
          }),
        ),
        done.map((q) => q.own),
      ),
      sumOf = (q: (typeof done)[number]): Line[] => {
        const m = sums.find((k) => duos[k.pair]![k.at] === q);
        return m ? [{ text: m.text, tone: "muted" }] : [];
      };
    const roomy = all.w > 10 * s.room.marks,
      n = main >= 0 ? g.note() : null,
      words = n ? [n.text, n.chance].filter(Boolean).join(". ") : "";
    for (const q of [...done].sort((a, b) => Number(b.main) - Number(a.main))) {
      const big = q.main ? Math.max(BIG(s), s.phone ? 16 : 18) : s.phone ? 16 : 18,
        num: Line = { text: q.main && n?.big ? n.big : q.text, size: big, weight: "f" },
        said1 = q.main ? lighter(words, q.text) : "",
        more = (max: number): Line[] => (said1 ? wrap(said1, max, s.tag, "r", s.m).map((text) => ({ text })) : []),
        twice = !!said1 && !!q.own && said1.toLowerCase().startsWith(q.own.toLowerCase()),
        named = (max: number): Line[] =>
          q.own && !twice ? wrap(q.own, max, s.tag, q.main ? "b" : "r", s.m).map((text) => ({ text, ...(q.main ? { weight: "b" as const } : {}) })) : [],
        base = (max: number): Line[] => [num, ...(q.name ? [{ text: q.name, weight: "b" as const }] : []), ...named(max)];
      const wide1 = said1 ? [s.phone ? 130 : 190, s.phone ? 180 : 280, s.phone ? 96 : 130] : q.own ? [s.phone ? 150 : 260, s.phone ? 104 : 150, 84] : [0],
        forms = wide1.map((m) => [...base(m), ...more(m)]),
        least = base(wide1[0]!),
        layer = q.main ? ("finding" as const) : ("guides" as const),
        mid = q.pts[Math.floor(q.pts.length / 2)];
      if (!s.words) continue;
      // On the line where it is clear of every mark, or off the marks with a hairline to it.
      const sum = sumOf(q),
        /* Over a short stretch it may be a size smaller, as the numbers along the scale are. */ full = sum.length
          ? [s.tag, tickSize(s)].flatMap((size) => wide1.map((m) => [...base(m), ...sum.map((l) => ({ ...l, size })), ...more(m)]))
          : [],
        tryAt = (forms: Line[][]) =>
          q.boxes.slice(0, -1).some((box) => {
            const own = q.pts.filter(([a]) => a >= box.x - 1 && a <= box.x + box.w + 1);
            if (forms.some((lines) => s.along(layer, lines, own, box, { gap: 5, clean: true }))) return true;
            const spots = own
              .filter((_, i) => roomy || i % 2 === 0)
              .map((p) => ({
                p,
                b: s.room.place(
                  forms.map((l) => s.size(l)),
                  { x: p[0], y: p[1], r: 2 },
                  box,
                  { near: 8, far: 200, line: true, clean: true, strict: "guides" },
                ),
              }))
              .filter((k) => k.b);
            if (!spots.length) return false;
            // The hairline is short, upright where it can be, and passes between the marks where it can.
            const far = (k: (typeof spots)[number]) => k.b!.long + 1.5 * Math.abs(k.b!.from[0] - k.p[0]) + 24 * s.room.met(...k.b!.from, ...k.b!.end),
              best = spots.reduce((a, b) => (far(b) < far(a) ? b : a)).p;
            return !!s.callout(layer, forms, { x: best[0], y: best[1], r: 2 }, box, { near: 8, far: 200, strict: "guides" });
          }),
        told = !!full.length && tryAt(full),
        put = told || tryAt(forms);
      if (told) s.sums.push(sum[0]!.text);
      else if (full.length && put && !s.last) {
        s.want = 20;
        s.asks++;
      }
      if (!put && !s.last) {
        s.want = 20;
        s.asks++;
        continue;
      }
      if (put) continue;
      // With no clear place even then, the words go under the graph, and the number with them if it has none either.
      const to = { x: mid[0], y: mid[1], r: 2 },
        line1 = !q.place
          ? "The thick line"
          : q.place.startsWith("a") || q.place.startsWith("i")
            ? `The thick line ${q.place}`
            : `The ${q.place.replace(" from", " thick line from")}`,
        say = q.own ? `${q.own}${q.place ? ` (${q.place})` : ""}: ${num.text}` : `${line1} is ${num.text}`,
        note1 = said1 && fronted(q.own, said1);
      if (said1 && least.length < forms[0]!.length) {
        if (
          s.along(layer, least, q.pts, q.boxes[0], { clean: true }) ??
          s.callout(layer, [least], to, all, { near: 8, far: 200, only: true, strict: "guides" })
        )
          s.below.push(note1);
        else s.below.push(`${say}. ${cap(said1)}`);
      } else s.callout(layer, forms, to, all, { near: 8, far: 200, must: true, only: true, strict: "guides", say });
    }
  };
  const kinds = new Set(facts.map((f) => f.kind));
  if (done.length && kinds.size === 1) {
    const k = [...kinds][0],
      w =
        k === "mean"
          ? "average"
          : k === "median"
            ? "median"
            : /* Each week is a share as well: the thick line is all of them together. */ k === "share"
              ? "overall share"
              : "";
    if (w) s.said.push(several ? `Thick lines are the ${w}s` : done.length > 1 ? `Thick lines are ${w}s` : `The thick line is the ${w}`);
  }
  return label;
}
