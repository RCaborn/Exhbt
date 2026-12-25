import { tickSize } from "@/components/graphs/draw/plane";
import { written } from "../../written";
import { answers, cap, dots, finish, footAxis, groups, leftAxis, list, low, made, near, number, r1, scale, set, under, EDGE } from "../kit";
import { count, isDark, median, nounsOf, ran, runsOf, straight, type Kin, type P, type Run } from "./shared";
import { lettered, lineAt, lone, longs, spelt, stretch, type Long } from "./long";
import type { Graph, Material, Table, Vouched } from "../types";

/**
 * Two measures that both run over many tens: both scales go up in steps of ten, every run is a dot, and the straight stretch of each line has its slope printed. A slope of 4
 * says that ten times the one is ten thousand times the other. It is drawn only where the slopes the write-up gives come back from its own readings.
 */

const SLOPE = /\b(?:orders?|slopes?|gradients?|exponents?|power laws?|scal(?:es|ing))\b/i,
  THEORY = /\b(?:theor\w+|predict\w*|expect\w*|should (?:be|have)|textbook|classical)\b/i;
type Law = { l: Long; from: number[]; to: number[]; theory: number[] };
const tens = (v: readonly number[]) => Math.log10(Math.max(...v) / Math.min(...v));
const logs = (p: readonly P[]): P[] => p.map(([x, y]): P => [Math.log10(x), Math.log10(y)]);
function lawOf(t: Table, m: Material): Law | null {
  if (t.from.kind === "doc-table" && t.n < 12) return null;
  const about = m.sentences.filter((q) => SLOPE.test(q.text));
  if (!about.length) return null;
  const told = about.flatMap((q) => written(q.text).map((w) => ({ ...w, s: q.text })));
  let best: { law: Law; score: number } | null = null;
  const one = lone(t);
  for (const l of [...longs(t, m, 6), ...(one ? [one] : [])]) {
    const ys = l.rows.map((r) => r.y),
      xs = l.rows.map((r) => r.x);
    if (l.rows.length < 8 || l.rows.length > 600 || Math.min(...ys, ...xs) <= 0 || tens(xs) < 1 || tens(ys) < 2) continue;
    const law: Law = { l, from: [], to: [], theory: [] };
    let score = 0;
    for (let k = 0; k < l.names.length; k++) {
      const p = logs(lineAt(l, k)),
        name = l.names[k]!.toLowerCase(),
        near1 = told
          .filter((w) => !w.unit && (w.dp > 0 || Number.isInteger(w.v)) && Math.abs(w.v) < 20 && w.s.toLowerCase().includes(name))
          .map((w) => {
            const at = [...w.s.toLowerCase().matchAll(new RegExp(name.replace(/[^\w ]/g, "\\$&"), "g"))].map(
              (h) => (h.index > w.at ? h.index - w.end : w.at - h.index - name.length) + (h.index > w.at ? 0 : 6),
            );
            return { w, d: Math.min(...at) - (w.dp >= 2 ? 30 : 0) };
          })
          .sort((a, b) => a.d - b.d);
      let got: [number, number] | null = null;
      for (const { w } of near1.slice(0, 4)) {
        const ends = written(w.s)
          .filter((q) => q.v > 0)
          .map((q) => Math.log10(q.v));
        got = w.dp > 0 ? stretch(p, w, (b) => b, { ends }) : null;
        if (got) break;
      }
      if (!got) break;
      law.from.push(got[0]);
      law.to.push(got[1]);
      const b = straight(p.slice(...got))!.b,
        th = m.sentences
          .filter((q) => THEORY.test(q.text) && SLOPE.test(q.text))
          .flatMap((q) => written(q.text))
          .filter((w) => !w.unit && Math.abs(w.v - b) <= Math.max(0.12, Math.abs(b) * 0.06) && w.dp <= 1)
          .sort((p, q) => p.dp - q.dp || Math.abs(p.v - b) - Math.abs(q.v - b))[0];
      law.theory.push(th ? th.v : 0);
      score += got[1] - got[0] + (th ? 5 : 0);
    }
    if (law.from.length < l.names.length) continue;
    // "Error against log(h)" says which of two columns that run together lies along the foot.
    const x = l.x.name
      .trim()
      .toLowerCase()
      .replace(/[^\w ]/g, "\\$&");
    if (m.sentences.some((q) => new RegExp(`\\b(?:against|versus|vs\\.?)\\s(?:the\\s)?(?:log\\w*\\s?\\(?\\s?)?${x}\\b`, "i").test(q.text)))
      score += 40;
    if (!best || score > best.score) best = { law, score };
  }
  return best?.law ?? null;
}

/* ---------------- asking the graph ---------------- */

type Fit = { r: Run; on: Run["pts"]; b: number; at: (x: number) => number; theory: number };
const FITS = new WeakMap<Graph, Fit[]>();
function fitsOf(g: Graph): Fit[] {
  const had = FITS.get(g);
  if (had) return had;
  const from = set<number[]>(g, "from", []),
    to = set<number[]>(g, "to", []),
    out = runsOf(g).flatMap((r): Fit[] => {
      const pos = r.pts.filter((p) => p.x > 0 && p.y > 0),
        on = pos.slice(from[r.k] ?? 0, to[r.k] ?? pos.length),
        s = on.length > 1 ? straight(logs(on.map((p): P => [p.x, p.y]))) : null;
      return s ? [{ r, on, b: s.b, at: (x) => 10 ** (s.a + s.b * Math.log10(x)), theory: set<number[]>(g, "theory", [])[r.k] ?? 0 }] : [];
    });
  FITS.set(g, out);
  return out;
}
/** 10,233 is about 10,000, and 10.02 is 10. */
export const roundly = (v: number): string => {
  const p = 10 ** Math.floor(Math.log10(v)),
    k = v / p,
    q = Math.abs(k - Math.round(k)) < 0.06 || v >= 100 ? Math.round(k) * p : v;
  return number(q, q < 10 && q % 1 ? 1 : 0);
};
const SUP = "\u2070\u00b9\u00b2\u00b3\u2074\u2075\u2076\u2077\u2078\u2079";
export const ten = (p: number): string =>
  p >= -3 && p <= 3 ? number(10 ** p, Math.max(0, -p)) : `10${p < 0 ? "\u207b" : ""}${[...String(Math.abs(p))].map((d) => SUP[Number(d)]).join("")}`;
/** Powers of ten along a scale, no more than there is room for. */
export function tenTicks(lo: number, hi: number, most: number): { v: number; text: string }[] {
  const a = Math.ceil(Math.log10(lo) - 1e-9),
    b = Math.floor(Math.log10(hi) + 1e-9),
    by = [1, 2, 3, 5, 10, 20].find((k) => (b - a) / k + 1 <= most) ?? 50,
    out: { v: number; text: string }[] = [];
  for (let p = b; p >= a; p -= by) out.unshift({ v: 10 ** p, text: ten(p) });
  return out;
}
const withUnit = (g: Graph, part: string) => `${g.name(part)}${g.col(part)?.unit ? `, ${g.col(part)!.unit}` : ""}`;
const word1 = (g: Graph, part: string) => low(g.name(part).replace(/,.*$/, ""));

export const powers: Kin = {
  offers(t, m) {
    const q = lawOf(t, m);
    if (!q) return [];
    return [
      {
        form: "family",
        table: t.id,
        parts: { x: q.l.x.name, y: q.l.y?.name ?? "" },
        set: { kind: "powers" },
        says: `${low(q.l.y ? spelt(q.l.y, m) : "each")} along ${low(q.l.y ? lettered(q.l.x, q.l.y, m) : q.l.x.name).replace(/, \w{1,2}$/, "")}, in steps of ten, with each slope`,
      },
    ];
  },
  made(f, o, told, m) {
    const t = m.tables.find((q) => q.id === o.table)!,
      q = lawOf(t, m);
    if (!q) return { miss: "no slopes came back" };
    const { l } = q,
      R = l.names.flatMap((_, k) => lineAt(l, k).map(([x, y]) => ({ k, x, y }))),
      dp = (v: number[]) => Math.max(0, Math.min(20, Math.ceil(-Math.log10(Math.min(...v))) + 3)),
      [one, many] = nounsOf(told, l.by?.name.replace(/_/g, " ") ?? "");
    return finish(
      f,
      {
        t,
        data: {
          rows: R.length,
          cols: [
            groups(
              "name",
              R.map((r) => l.names[r.k] || (l.y ? spelt(l.y, m) : "")),
              l.names.map((n) => n || (l.y ? spelt(l.y, m) : "")),
            ),
            made(
              "x",
              R.map((r) => r.x),
              dp(R.map((r) => r.x)),
              l.x.unit,
            ),
            made(
              "y",
              R.map((r) => r.y),
              dp(R.map((r) => r.y)),
              l.y?.unit,
            ),
          ],
        },
        names: { name: cap(one), x: l.y ? lettered(l.x, l.y, m) : l.x.name, y: l.y ? spelt(l.y, m) : "Reading", row: one, rows: many },
        set: { kind: "powers", from: q.from, to: q.to, theory: q.theory },
        y: ["y"],
        notes: ["Each slope is fitted to the bold dots. The faint ones weren't used for it."],
      },
      told,
      m.wrote ?? m.text,
    );
  },
  facts(g) {
    const out: Vouched[] = [],
      put = (key: string, value: number, dp: number, says: string) => out.push({ key, value, dp, says });
    for (const q of fitsOf(g)) put(`slope:${q.r.name}`, q.b, 2, `${q.r.name} slope order gradient exponent rate`);
    for (const q of fitsOf(g)) {
      put(`tens:${q.r.name}`, 10 ** Math.abs(q.b), 0, `${q.r.name} times as much for ten times ${word1(g, "x")}`);
      if (q.theory) put(`theory:${q.r.name}`, q.theory, q.theory % 1 ? 1 : 0, `${q.r.name} theory expected slope order`);
      put(`used:${q.r.name}`, q.on.length, 0, `${q.r.name} readings the slope is fitted to`);
    }
    for (const r of runsOf(g)) {
      const lo = r.pts.reduce((a, b) => (b.y < a.y ? b : a));
      put(`least:${r.name}`, lo.y, g.col("y")?.dp ?? 3, `${r.name} smallest lowest ${word1(g, "y")}`);
    }
    put("n", g.n, 0, "readings runs in all");
    return out;
  },
  draw(f, s, g) {
    const F = fitsOf(g),
      R = runsOf(g),
      pts = R.flatMap((r) => r.pts.filter((p) => p.x > 0 && p.y > 0)),
      z = tickSize(s);
    if (!pts.length) {
      s.h = 60;
      return;
    }
    const X = pts.map((p) => p.x),
      Y = pts.map((p) => p.y),
      [x0, x1, y0, y1] = [Math.min(...X), Math.max(...X), Math.min(...Y), Math.max(...Y)],
      yT = tenTicks(y0 / 1.4, y1 * 1.4, s.phone ? 6 : 8),
      left = Math.ceil(Math.max(...yT.map((t) => s.m(t.text, z, "r")))) + 12,
      right = s.w - EDGE - 6,
      top = z * 1.24 + 16,
      foot = top + (s.phone ? 320 : 380),
      wide = Math.log10(x1 / x0) * 0.04,
      x = scale(x0 / 10 ** wide, x1 * 10 ** wide, left, right, true),
      y = scale(Math.min(y0 / 2, 10 ** Math.floor(Math.log10(y0))), y1 * 2, foot, top, true),
      any = R.some((r) => isDark(g, r.name));
    leftAxis(s, y, yT, left, right, withUnit(g, "y"), 0, { grid: true });
    const at = (p: { x: number; y: number }): P => [x(p.x), y(p.y)],
      rad = Math.max(2.4, Math.min(4.4, 60 / Math.sqrt(pts.length))) * (s.phone ? 0.85 : 1),
      used = new Set(F.flatMap((q) => q.on.map((p) => p.i)));
    for (const r of R) {
      const dark = !any || isDark(g, r.name);
      dots(s, "marks", "soft", r.pts.filter((p) => p.x > 0 && p.y > 0 && !(dark && used.has(p.i))).map(at), rad * 0.8);
    }
    for (const q of F) {
      const [a, b] = [q.on[0]!.x, q.on.at(-1)!.x],
        dark = !any || isDark(g, q.r.name);
      ran(
        s,
        dark ? "finding" : "marks",
        dark ? "strong" : "soft",
        [a, b].map((v): P => [x(v), y(q.at(v))]),
        dark ? 2 : 1.4,
      );
      if (dark) dots(s, "finding", "strong", q.on.map(at), rad);
      // What theory says, a thin broken line of its own slope a little above the readings, so that the two can be seen to run alongside.
      if (q.theory) {
        const mx = median([Math.log10(a), Math.log10(b)]),
          my = Math.log10(q.at(10 ** mx)),
          t = (v: number) => 10 ** (my + q.theory * (Math.log10(v) - mx)),
          lift = s.phone ? 11 : 14;
        s.line("guides", `M${r1(x(a))} ${r1(y(t(a)) - lift)}L${r1(x(b))} ${r1(y(t(b)) - lift)}`, "gx-s-ink gx-gap");
        s.room.line([x(a), y(t(a)) - lift], [x(b), y(t(b)) - lift], 1);
      }
    }
    const box = { x: left + 4, y: top - 4, w: right - left - 4, h: foot - top };
    for (const q of F) {
      const name = { text: cap(q.r.name), weight: "b" as const, size: s.tag + 2, at: "finding>marks" as const },
        slope = `slope ${number(q.b, 2)}`,
        theory = q.theory ? `theory ${number(q.theory, q.theory % 1 ? 1 : 0)}` : "",
        lines = [
          ...(theory
            ? [
                // The broken line is explained at the first of them, and the rest are drawn the same.
                [name, { text: slope }, { text: `${theory}${q === F.find((p) => p.theory) ? ", dashed" : ""}` }],
                [name, { text: `${slope}, ${theory}` }],
              ]
            : []),
          [name, { text: slope }],
        ],
        spots = [0.45, 0.3, 0.6, 0.15, 0.8, 0]
          .map((k) => q.on[Math.floor((q.on.length - 1) * k)]!)
          .map((p) => ({ x: x(p.x), y: y(q.at(p.x)), r: 6 }));
      const put = lines.some((l) =>
        spots.some((p) => s.callout("finding", [l], p, box, { far: 90, near: 12, prefer: [q.b > 0 ? 0.7 : -0.7, 1], only: true, line: false })),
      );
      if (!put)
        near(
          s,
          "finding",
          `${q.r.name}, slope ${number(q.b, 2)}${q.theory ? `, theory ${number(q.theory, q.theory % 1 ? 1 : 0)}` : ""}`,
          spots[0]!,
          box,
          { bold: true, far: 200 },
        );
    }
    s.h = footAxis(s, x, tenTicks(x0 / 10 ** wide, x1 * 10 ** wide, s.phone ? 5 : 8), foot, left, right, withUnit(g, "x"));
    // One of the pale dots says for all of them that the slopes were fitted without them.
    const pale = R.filter((r) => !any || isDark(g, r.name))
      .flatMap((r) => r.pts.filter((p) => p.x > 0 && p.y > 0 && !used.has(p.i)))
      .sort((p, q) => p.x - q.x);
    if (pale.length) {
      const p = pale[Math.floor((pale.length - 1) / 3)]!,
        told = near(s, "groups>marks", "not fitted", { x: x(p.x), y: y(p.y), r: 4 }, box, { far: 60 });
      under(s, "The faint dots aren\u2019t in the slopes.", told);
    }
    answers(
      s,
      f,
      g,
      R.flatMap((r) =>
        r.pts
          .filter((p) => p.x > 0 && p.y > 0)
          .map((p) => ({ x: x(p.x), y: y(p.y), k: p.i, shade: used.has(p.i) ? ("strong" as const) : ("soft" as const) })),
      ),
      F.flatMap((q) => q.on.map((p) => p.i)),
    );
  },
  tile(s, g) {
    const pts = runsOf(g).flatMap((r) => r.pts.filter((p) => p.x > 0 && p.y > 0)),
      H = s.tall ?? 180;
    s.h = H;
    if (!pts.length) return null;
    const x = scale(Math.min(...pts.map((p) => p.x)), Math.max(...pts.map((p) => p.x)), 12, s.w - 12, true),
      y = scale(Math.min(...pts.map((p) => p.y)), Math.max(...pts.map((p) => p.y)), H - 12, 12, true),
      used = new Set(fitsOf(g).flatMap((q) => q.on.map((p) => p.i)));
    dots(
      s,
      "marks",
      "soft",
      pts.filter((p) => !used.has(p.i)).map((p): P => [x(p.x), y(p.y)]),
      3,
    );
    for (const q of fitsOf(g)) {
      ran(
        s,
        "finding",
        "strong",
        [q.on[0]!, q.on.at(-1)!].map((p): P => [x(p.x), y(q.at(p.x))]),
        2.6,
      );
      dots(
        s,
        "finding",
        "strong",
        q.on.map((p): P => [x(p.x), y(p.y)]),
        4,
      );
    }
    return [x, y];
  },
  count(g, short) {
    const F = fitsOf(g),
      up = F.every((q) => q.b > 0) && F.length <= 3 && F.length > 0,
      one = short ? "One dot a reading." : `${count(g.n, "reading")}, one dot each.`;
    if (!up) return `${one} Both scales go up in ${short ? "tens" : "steps of ten"}.`;
    const says = F.map((q, k) =>
      F.length > 1 && F.every((p) => !/\s/.test(p.r.name))
        ? `${roundly(10 ** q.b)} times ${owns(q.r.name)}${k ? "" : ` ${word1(g, "y").split(" ").at(-1)}`}`
        : `${roundly(10 ** q.b)}${k ? "" : ` times the ${word1(g, "y").split(" ").at(-1)}`}${F.length > 1 ? ` for ${q.r.name}` : ""}`,
    ).join(F.length === 2 ? " and " : ", ");
    if (short) return `Ten times the ${word1(g, "x")} gives about ${says}.`;
    return `${one} Ten times the ${word1(g, "x")} gives about ${says}.`;
  },
  speak(g) {
    return `${count(g.n, "reading")}, one dot each, on two scales that go up in tens. ${fitsOf(g)
      .map(
        (q) =>
          `${q.r.name} has a slope of ${number(q.b, 2)}${q.theory ? ` where theory says ${number(q.theory, q.theory % 1 ? 1 : 0)}` : ""}, so ten times the ${word1(g, "x")} gives about ${roundly(10 ** Math.abs(q.b))} times ${q.b < 0 ? "less" : "the"} ${word1(g, "y")}.`,
      )
      .join(" ")}`;
  },
  table(g) {
    const used = new Set(fitsOf(g).flatMap((q) => q.on.map((p) => p.i)));
    return {
      heads: [g.name("name"), g.name("x"), g.name("y"), "In the slope"],
      rows: [
        ...runsOf(g).flatMap((r) => r.pts.map((p) => [r.name, sig(p.x), sig(p.y), used.has(p.i) ? "Yes" : "No"])),
        ...fitsOf(g).map((q) => [`${q.r.name}, slope`, "", number(q.b, 2), q.theory ? `Theory ${number(q.theory, q.theory % 1 ? 1 : 0)}` : ""]),
      ],
    };
  },
  press(g, k) {
    const r = runsOf(g).find((q) => q.pts.some((p) => p.i === k)),
      p = r?.pts.find((q) => q.i === k);
    if (!r || !p) return { title: "", rows: [] };
    const used = fitsOf(g).some((q) => q.on.some((t) => t.i === k));
    return {
      title: r.name,
      rows: [{ text: `${g.name("x")}: ${sig(p.x)}` }, { text: `${g.name("y")}: ${sig(p.y)}` }, ...(used ? [] : [{ text: "Not used for the slope" }])],
    };
  },
  own(g) {
    const F = fitsOf(g);
    if (!F.length) return `${cap(word1(g, "y"))} along ${word1(g, "x")}`;
    return F.length < 4
      ? `The slopes are ${list(F.map((q) => `${number(q.b, 2)} for ${q.r.name}`))}`
      : `${F[0]!.r.name} has a slope of ${number(F[0]!.b, 2)}`;
  },
  means: () => [],
};
const owns = (n: string): string => `${n}\u2019${/s$/.test(n) ? "" : "s"}`;
/** Three figures of a number of any size: "0.0469", "4.89 x 10-15" written with its small raised figures. */
export const sig = (v: number): string => {
  if (!v) return "0";
  const p = Math.floor(Math.log10(Math.abs(v)));
  return p < -4 || p > 6 ? `${number(v / 10 ** p, 2)} \u00d7 ${ten(p)}` : number(v, Math.max(0, Math.min(6, 2 - p)));
};
