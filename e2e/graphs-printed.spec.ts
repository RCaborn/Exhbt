import { test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { choose, readAll, settle, type Outcome, type Settled } from "../lib/graphs";
import { figure } from "../components/graphs/draw/figure";
import { fill } from "../components/graphs/draw/text";
import { conditions, match } from "../components/graphs/draw/slice";
import { type Fact, type Pick, type PlotData, type Recipe } from "../lib/graphs/recipe";
import { dirs, filesOf, is } from "./graphs";
import { CASES, filesFor } from "./fixtures/graphs/cases/cases3";
import { CASES4 } from "./fixtures/graphs/cases/cases4";
import { CASES5, CASES6, CASES7, RIGHT5, RIGHT6, RIGHT7 } from "./fixtures/graphs/cases/cases5";
import { MORE_RIGHT4, RIGHT4, answer } from "./fixtures/graphs/cases/picks4";
import { asShown } from "./fixtures/graphs/cases/shown";
import { ANSWERS } from "./fixtures/graphs/cases/where";
import { unseen } from "./fixtures/graphs/cases/title-seen";

/**
 * Reads back every word a graph prints, at 720 and 340 px, takes each number out and works it out again
 * from the rows drawn, with its unit and its "for each". The sums here are this file's own: it borrows the
 * reading of slices from the drawing and nothing else, so a wrong sum in the engine can't pass itself.
 *
 *   SHOW=1  prints each number with what vouches for it
 */
test("every number a graph prints is worked out again from its rows", async () => {
  test.setTimeout(240_000);
  /* ---- this file's own sums ---- */
  const sum = (v: number[]) => v.reduce((a, b) => a + b, 0),
    mean = (v: number[]) => sum(v) / v.length,
    asc = (v: number[]) => [...v].sort((a, b) => a - b);
  const at = (v: number[], p: number) => {
    const s = asc(v),
      k = (s.length - 1) * p,
      i = Math.floor(k);
    return s[i]! + (k - i) * ((s[i + 1] ?? s[i]!) - s[i]!);
  };
  const line = (x: number[], y: number[]) => {
    const mx = mean(x),
      my = mean(y),
      xy = sum(x.map((v, i) => (v - mx) * (y[i]! - my))),
      xx = sum(x.map((v) => (v - mx) ** 2)),
      yy = sum(y.map((v) => (v - my) ** 2));
    return { slope: xy / xx, r: xy / Math.sqrt(xx * yy) };
  };
  const ranks = (v: number[]) => {
    const s = asc(v);
    return v.map((q) => (s.indexOf(q) + s.lastIndexOf(q)) / 2 + 1);
  };

  type Vouch = { v: number; unit?: string; why: string; dp?: number };
  /** Every number the rows give, each with the unit it must carry. */
  function sums(r: Recipe, d: PlotData, full: Settled): Vouch[] {
    const out: Vouch[] = [],
      col = (n?: string) => d.cols.find((c) => c.name === n),
      num = (n?: string) => {
        const c = col(n);
        return !!c?.v && !c.levels;
      },
      all = d.cols.filter((c) => c.levels),
      ys = r.y.filter(num);
    const slices: { why: string; on: boolean[] }[] = [{ why: "all rows", on: new Array(d.rows).fill(true) }];
    for (const c of all) c.levels!.forEach((l, k) => slices.push({ why: `${c.name} = ${l}`, on: c.v!.map((v) => v === k) }));
    for (const f of r.facts) {
      const on = match(d, f.where);
      if (on) slices.push({ why: f.where ?? "all rows", on });
    }
    if (r.guide?.where) {
      const on = match(d, r.guide.where);
      if (on) slices.push({ why: r.guide.where, on });
    }
    // Two conditions at once is what a marked dot in a split table is.
    for (const s of slices) {
      const of = (n: string) => col(n)!.v!.filter((v, i): v is number => s.on[i]! && v !== null),
        n = s.on.filter(Boolean).length;
      if (!n) continue;
      out.push({ v: n, why: `rows, ${s.why}` });
      for (const c of d.cols.filter((q) => q.v && !q.levels && q.type !== "date")) {
        const v = of(c.name);
        if (!v.length) continue;
        const u = c.unit;
        for (const [k, q] of [
          ["mean", mean(v)],
          ["median", at(v, 0.5)],
          ["p95", at(v, 0.95)],
          ["smallest", Math.min(...v)],
          ["largest", Math.max(...v)],
          ["sum", sum(v)],
        ] as const)
          out.push({ v: q, unit: u, why: `${k} ${c.name}, ${s.why}` });
      }
      if (r.form === "shares" && ys.length === 2) {
        const a = sum(of(ys[0]!)),
          b = sum(of(ys[1]!));
        out.push({ v: (100 * a) / b, unit: "%", why: `share, ${s.why}` });
      }
      // The same slice cut again by each group: a count of it, and its share.
      for (const t of slices) {
        const k = s.on.filter((q, i) => q && t.on[i]).length;
        if (k) out.push({ v: k, why: `rows, ${s.why} and ${t.why}` }, { v: (100 * k) / n, unit: "%", why: `share of ${s.why} that is ${t.why}` });
      }
    }
    for (const c of d.cols) if (c.levels) out.push({ v: c.levels.length, why: `groups in ${c.name}` });
    for (const s of r.stated)
      out.push(
        { v: s.value, unit: s.unit ?? s.tail, why: `written: ${s.quote.slice(0, 60)}` },
        ...(s.of ? [{ v: s.of, why: "written, out of" }] : []),
      );
    for (const t of full.tables)
      out.push(
        { v: t.n, why: "rows in the file" },
        { v: t.keep.filter(Boolean).length, why: "rows kept" },
        { v: t.keep.filter((k) => !k).length, why: "rows left out" },
      );
    return out;
  }
  /** What one fact is, worked out again: null when its slice isn't in the rows sent. */
  function again(r: Recipe, d: PlotData, f: Fact): number[] | null {
    // Where a line stands with no sum behind it (no difference, a day) is a place on the scale.
    if (f.kind === "min" && !f.where && f.id === r.guide?.at) return [f.value];
    const on = match(d, f.where),
      col = (n?: string) => d.cols.find((c) => c.name === n),
      num = (n?: string) => {
        const c = col(n);
        return !!c?.v && !c.levels;
      };
    if (!on) return null;
    const v = (n: string, w = on) => col(n)!.v!.filter((q, i): q is number => w[i]! && q !== null),
      [a, b] = f.cols,
      n = on.filter(Boolean).length,
      cs =
        conditions(
          f.where,
          d.cols.map((c) => c.name),
        ) ?? [],
      pair = num(a) && num(b);
    const wholes = () =>
      cs
        .map(
          (c) =>
            match(
              d,
              cs
                .filter((q) => q !== c)
                .map((q) => `${q.col} ${q.op} ${q.value}`)
                .join(" and "),
            )!.filter(Boolean).length,
        )
        .concat(d.rows);
    const part = (id: string) => {
      const q = r.facts.find((x) => x.id === id) ?? r.stated.find((x) => x.id === id);
      return q?.value;
    };
    switch (f.kind) {
      case "rows":
        return [n, ...wholes()];
      case "count":
      case "tail":
      case "top":
        return pair ? [sum(v(a!))] : [n];
      case "share":
        return pair ? [(100 * sum(v(a!))) / sum(v(b!))] : wholes().map((w) => (100 * n) / w);
      case "mean":
        return num(a) ? [mean(v(a!))] : null;
      case "sum":
        return num(a) ? [sum(v(a!))] : null;
      case "median":
        return num(a) ? [at(v(a!), 0.5)] : null;
      case "p95":
        return num(a) ? [at(v(a!), 0.95)] : null;
      case "min":
        return num(a) ? [Math.min(...v(a!))] : null;
      case "max":
        return num(a) ? [Math.max(...v(a!))] : null;
      case "value":
        return num(a) && v(a!).length === 1 ? v(a!) : null;
      case "link":
      case "slope":
      case "fit": {
        if (!pair) return null;
        const ok = on.map((q, i) => q && col(a)!.v![i] !== null && col(b)!.v![i] !== null),
          Y = v(a!, ok),
          X = v(b!, ok),
          l = line(X, Y);
        return f.kind === "slope" ? [l.slope * (f.step ?? 1)] : f.kind === "fit" ? [l.r ** 2] : [l.r, line(ranks(X), ranks(Y)).r];
      }
      case "past": {
        const p = f.parts?.[0],
          q = f.against;
        if (!p || !q || part(p) === undefined || part(q) === undefined) return null;
        return [part(p)! - part(q)!];
      }
      case "diff":
      case "change":
      case "percent":
      case "ratio": {
        const gap = (p: number, q: number) => (f.kind === "percent" ? (100 * (q - p)) / p : f.kind === "ratio" ? Math.max(p / q, q / p) : q - p);
        const got = (f.parts ?? []).map((id) => r.facts.find((x) => x.id === id)).map((x) => (x ? again(r, d, x) : null));
        if (got.length === 2 && got[0] && got[1]) return got[0].flatMap((p) => got[1]!.map((q) => gap(p, q)));
        return null;
      }
    }
  }
  const near = (v: number, text: string, want: number) => {
    const dp = /\.(\d+)/.exec(text)?.[1]!.length ?? 0;
    return Math.abs(v - want) <= 0.5 * 10 ** -dp + 1e-9;
  };
  const value = (t: string) => Number(t.replace(/[,£$€]/g, "").replace("−", "-"));

  /* ---- reading a page back ---- */
  const plain = (h: string) =>
    h
      .replace(/<br\s*\/?>/g, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&#39;|&rsquo;/g, "’")
      .replace(/&quot;/g, '"')
      .replace(/\u00a0/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  const NUM = /(?<![\w.])([−-]?[£$€]?\d(?:[\d,]*\d)?(?:\.\d+)?)(?:\s?(%|points|times|[a-zµ°Ω²³/⁻¹·]+(?:\s?mol⁻¹)?|[A-Z][A-Za-z/²³⁻¹]*))?/g;
  let seen = 0;
  const kinds = new Map<string, number>();
  function page(name: string, m: Settled, o: Outcome) {
    const g = o.graph;
    if (!g) return;
    const r = g.recipe,
      sent: PlotData | undefined = g.data ?? (r.data && "in" in r.data ? r.data.in : undefined);
    // The rows travel as whole numbers with a count of decimals.
    const d = sent && {
      ...sent,
      cols: sent.cols.map((c) => (c.v && !c.levels && c.dp ? { ...c, dp: 0, v: c.v.map((k) => (k === null ? null : k / 10 ** c.dp!)) } : c)),
    };
    // 1. Every fact kept in the recipe, from the rows alone.
    const good = new Set<string>(),
      open: string[] = [];
    if (d)
      for (const f of r.facts) {
        const v = again(r, d, f);
        if (v === null) {
          open.push(`${f.id} ${f.kind} ${f.where ?? ""} ${f.text}`);
          continue;
        }
        const ok = v.some(
          (q) =>
            Math.abs(q - f.value) <= 1e-6 * Math.max(1, Math.abs(q)) ||
            (f.value > 0 &&
              Math.abs(-q - f.value) <= 1e-6 * f.value &&
              new RegExp(`\\b(?:down|lost|fell by|dropped by|loss)\\b[^{]*\\{${f.id}\\}`, "i").test(r.title)) ||
            near(q, f.text, value(f.text.replace(/[^\d.,−-]/g, "") || "NaN")) ||
            near(q, f.say ?? "x", value((f.say ?? "NaN").replace(/[^\d.,−-]/g, ""))),
        );
        is(`${name} ${f.id} ${f.kind} ${f.text} is what the rows give`, ok, `${v.slice(0, 4).join(", ")} where ${f.where} cols ${f.cols}`);
        if (ok) good.add(f.id);
      }
    // 2. Every number printed, on a laptop and on a phone, each as its own page.
    for (const wide of [720, 340]) {
      const h = figure(g, [wide], { id: "p" }).html.split('<div class="gx-sr">')[0]!,
        marked = [...new Set([...h.matchAll(/<path id="[^"]*" d="([^"]*)"/g)].map((q) => q[1]!))].map((q) => (q.match(/h\.01/g) ?? []).length),
        dots = [sum(marked), sum(marked.filter((n) => n > 1))]; // A lone mark may be the one that stands beside a set's name.
      const lines = [...h.matchAll(/<text class="([^"]*)"[^>]*>([\s\S]*?)<\/text>/g)].filter((q) => !/gx-tk/.test(q[1]!)).map((q) => plain(q[2]!)),
        rest = plain(h.replace(/<svg[\s\S]*?<\/svg>/g, " ").replace(/<ul>[\s\S]*?<\/ul>/g, " ")),
        more = [...h.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((q) => plain(q[1]!));
      const vs = d ? sums(r, d, m) : r.stated.map((s) => ({ v: s.value, unit: s.unit, why: "written" })),
        names = [...(d?.cols.flatMap((c) => [c.name, ...(c.levels ?? [])]) ?? []), ...Object.values(r.names), r.guide?.name ?? "", r.only ?? ""],
        units = new Set([...(d?.cols.map((c) => c.unit) ?? []), ...r.stated.map((s) => s.unit), "%", "points"].filter(Boolean) as string[]);
      const lowest = () =>
        [720, 340].map((w) =>
          Math.min(
            ...[...figure(g, [w], { id: "p" }).html.matchAll(/<text class="[^"]*gx-tk[^"]*"[^>]*>([\s\S]*?)<\/text>/g)]
              .map((q) => plain(q[1]!))
              .filter((q) => /^[\d.,]+$/.test(q))
              .map(value),
          ),
        );
      const factUnit = (f: Fact) => {
        const u = d?.cols.find((c) => c.name === f.cols[0])?.unit;
        return ["share", "percent"].includes(f.kind)
          ? "%"
          : ["count", "rows", "tail", "top", "ratio", "link", "fit"].includes(f.kind)
            ? undefined
            : u === "%" && ["diff", "change", "past", "slope"].includes(f.kind)
              ? "points"
              : u;
      };
      for (const t of [...new Set([...lines, rest, ...more])])
        for (const q of t.matchAll(NUM)) {
          const text = q[1]!,
            unit = q[2],
            v = value(text);
          seen++;
          const said = unit && (units.has(unit) ? unit : undefined),
            money = /[£$€]/.exec(text)?.[0],
            fits = (u?: string) =>
              money ? u === money : !said || u === said || (u ?? "").startsWith(`${said} `) || (u ?? "").startsWith(`${said}/`);
          const f =
            r.facts.find((x) => good.has(x.id) && near(Math.abs(x.value), text, Math.abs(v)) && fits(factUnit(x))) ??
            r.stated.find((x) => near(Math.abs(x.value), text, Math.abs(v)) && fits(x.unit));
          const from = f
            ? `fact ${f.id}`
            : (vs.find((w) => near(Math.abs(w.v), text, Math.abs(v)) && fits(w.unit))?.why ??
              (names.some((n) => new RegExp(`(?<![\\d.])${text.replace(/[.+]/g, "\\$&")}(?![\\d])`).test(n)) ? "a name" : undefined) ??
              (d?.cols.some(
                (c) => c.type === "date" && c.v!.some((k) => k !== null && new Date(k * 864e5).toISOString().split("-").map(Number).includes(v)),
              )
                ? "a date"
                : undefined) ??
              (d?.cols.some((c) => c.v && !c.levels && c.type !== "date" && fits(c.unit) && c.v.includes(v)) ? "a cell" : undefined) ??
              // A place on the scale that a slice is cut at: "weeks 1 to 10".
              (r.facts.some((x) => (conditions(x.where, d?.cols.map((c) => c.name) ?? []) ?? []).some((c) => Number(c.value) === v))
                ? "where a slice is cut"
                : undefined) ??
              // How the rows were read is said from the write-up or the file, and is checked against them.
              // Where a scale starts is its own lowest tick, and a line number is the source's own.
              (new RegExp(`starts at ${text}`).test(t) && (h.includes(`>${text}<`) || h.includes(`>${q[0].trim()}<`))
                ? "the lowest tick"
                : undefined) ??
              // With every value printed and no scale beside them, the start only has to be under them all.
              (new RegExp(`starts at ${text}`).test(t) &&
              r.small === "run" &&
              !/gx-grid/.test(h) &&
              r.y.every((n) => d!.cols.find((c) => c.name === n)!.v!.every((k) => k === null || k > v))
                ? "under every value"
                : undefined) ??
              // The page says where the scale starts once for both widths: it is the lowest tick on one of them.
              (new RegExp(`starts at ${text}`).test(t) && lowest().includes(v) ? "the lowest tick, on one width" : undefined) ??
              // "For each 1%" is the step of the slope, and part 3 below works the slope out again for that step.
              (new RegExp(`for each ${text}`).test(t) && r.facts.some((x) => x.kind === "slope" && (x.step ?? 1) === v) ? "the step" : undefined) ??
              ((r.from.part ?? "").includes(text) ? "the source" : undefined) ??
              // How many of the rows are drawn is counted off the drawing.
              (/chosen evenly|counted, [\d,]+ drawn/.test(t) &&
              dots.some(
                (n) =>
                  v === n || (/of each set|Each set shows/.test(t) && v * (d!.cols.find((c) => c.name === r.by)?.levels?.length ?? r.y.length) === n),
              )
                ? "marks counted"
                : undefined) ??
              (new RegExp(`(?<![\\d.,])${text.replace(/[.+]/g, "\\$&")}(?![\\d])`).test(m.text) ||
              m.tables.some((k) => k.notes.join(" ").includes(text))
                ? "the write-up"
                : undefined));
          is(
            `${name} prints ${q[0].trim()} in "${t.length > 90 ? t.slice(Math.max(0, q.index - 40), q.index + 40) : t}"`,
            !!from,
            "nothing in the rows or the write-up gives it",
          );
          if (from) kinds.set(from.split(/[ ,:]/)[0]!, (kinds.get(from.split(/[ ,:]/)[0]!) ?? 0) + 1);
        }
    }
    // 3. "For each": the step printed is the step the number is for.
    const lines = [720, 340].flatMap((w) =>
      [...figure(g, [w], { id: "p" }).html.matchAll(/<text[^>]*>([\s\S]*?)<\/text>/g)].map((q) => plain(q[1]!)),
    );
    // A number in the title is in the picture as it is written, or the two it is made of are.
    // Two of the sceptic's titles give a number the picture doesn't print: a 60 °C the write-up sets, and a share it pools over two of the groups shown.
    const known =
      r.title === "The mug of tea fell below {S3} after {S1}" && name.startsWith("a4 ")
        ? "S3 "
        : r.title === "{S1} of vegans and vegetarians cook from scratch most days" && name.startsWith("c1 ")
          ? "S1 "
          : "none";
    const gone = unseen(g).filter((q) => !q.startsWith(known));
    is(`${name} the title's numbers are in the picture`, !gone.length, `${r.title}: ${gone.join(" // ")}`);
    for (const t of [...lines, plain(fill(r.title, r)), fill(r.note ?? "", r)]) {
      const e = /([−-]?[£$€]?\d[\d,.]*)\s?([^\s]*(?: [^\s]+){0,3}?) (?:for each|for every|a|per) (\d[\d,.]*)?\s?([^\s,.]*)/.exec(t),
        f = r.facts.find((x) => x.kind === "slope");
      if (!e || !f || !d) continue;
      const got = again(r, d, { ...f, step: 1 })![0]!,
        step = e[3] ? value(e[3]) : 1;
      is(
        `${name} "${e[0]}" is the gradient for that step`,
        near(Math.abs(got * step), e[1]!, Math.abs(value(e[1]!))),
        `${got} for one, ${got * step} for ${step}`,
      );
    }

    return open.length;
  }

  const A = JSON.parse(readFileSync(ANSWERS[0], "utf8")) as Record<string, Pick>,
    B = JSON.parse(readFileSync(ANSWERS[1], "utf8")) as Record<string, Pick>;
  let open = 0;
  for (const x of dirs()) {
    const nn = x.slice(0, 2),
      m = settle(await readAll(filesOf(x)));
    open += page(`${nn} no model`, m, choose(m)) ?? 0;
    open += page(`${nn} try 1`, m, choose(m, asShown(nn, m, A[nn]))) ?? 0;
    open += page(`${nn} try 2`, m, choose(m, asShown(nn, m, B[nn]))) ?? 0;
  }
  for (const c of CASES) {
    const m = settle(await readAll(filesFor(c))),
      o = choose(m);
    open += page(c.id, m, o) ?? 0;
    for (const [k, g] of (o.options ?? []).entries()) open += page(`${c.id} pick ${k + 1}`, m, { ...o, graph: g }) ?? 0;
  }
  // The sceptic's projects, with no model and with the right answer for each.
  for (const c of [...CASES4, ...CASES5, ...CASES6, ...CASES7]) {
    const m = settle(await readAll(filesFor(c))),
      o = choose(m);
    open += page(c.id, m, o) ?? 0;
    for (const [k, g] of (o.options ?? []).entries()) open += page(`${c.id} pick ${k + 1}`, m, { ...o, graph: g }) ?? 0;
    for (const [id, q] of [...RIGHT4, ...MORE_RIGHT4, ...RIGHT5, ...RIGHT6, ...RIGHT7])
      if (id === c.id) open += page(`${c.id} "${q.title.slice(0, 30)}"`, m, answer(m, q)) ?? 0;
  }
  is("the pages were read, and the rows sent settle their facts", seen > 2000 && open <= 1, `${seen} numbers, ${open} facts left open`);
});
