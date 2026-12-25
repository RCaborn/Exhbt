import type { Checked } from "@/components/graphs/draw";
import type { Fact, PlotData, Recipe, Stated } from "@/lib/graphs/recipe";

/** Copied rows, as round five asks Haiku for them, straight to a recipe with the new fields in it (strongs, noteOn, flip, say, an upright limit). Only the drawing's own tests and pages use this: the engine's own way in is Part A's. */
export type Ans = {
  finding: string;
  kind: string;
  measure: string;
  across: string[];
  acrossName: string;
  rows: { name: string; values: string[] }[];
  rowIs: string;
  from: string;
  strong: string[];
  limit: { value: string; name: string; on?: string };
  title: string;
  note: { text: string; on: string; at: string };
  tested: string;
};
export type Cell = { v: number; dp: number; unit: string; bound: "" | "+" | "<" | ">" };
export function cell(raw: string): Cell | null {
  const t = raw
    .replace(/[\u2212\u2013]/g, "-")
    .replace(/[\u00a0\u202f]/g, " ")
    .trim();
  if (!t) return null;
  const m = /\d[\d,]*(?:\.\d+)?|\.\d+/.exec(t);
  if (!m) return null;
  const n = m[0].replace(/,/g, ""),
    neg = /^\(.*\)$/.test(t) || /^[£$€]?\s*-/.test(t) || /^-/.test(t),
    rest = (t.slice(0, m.index) + t.slice(m.index + m[0].length)).replace(/[()\-+<>\s]/g, "");
  return {
    v: neg ? -Number(n) : Number(n),
    dp: n.split(".")[1]?.length ?? 0,
    unit: rest,
    bound: /\+\s*\)?$/.test(t) ? "+" : /^</.test(t) ? "<" : /^>/.test(t) ? ">" : "",
  };
}
const splitUnit = (m: string): [string, string] => {
  const k = /^(.*?)[,]\s*([^,\s]{1,7}|[^,]{1,14})$/.exec(m.trim()) ?? /^(.*?)\s*\(([^()\s]{1,7})\)$/.exec(m.trim());
  return k && !/^(?:in|for|out|by|to|per|of)\b/i.test(k[2]!) ? [k[1]!, k[2]!] : [m.trim(), ""];
};
const round = (v: number, dp: number) => Math.round(v * 10 ** dp);

export function fromRows(a: Ans): Checked | null {
  if (a.kind === "none" || a.kind === "file" || !a.rows.length) return null;
  const cells = a.rows.map((r) => r.values.map(cell)),
    flat = cells.flat().filter((c): c is Cell => !!c);
  if (!flat.length) return null;
  const dp = Math.max(...flat.map((c) => c.dp)),
    own = flat.find((c) => c.unit)?.unit ?? "",
    [name, u] = splitUnit(a.measure),
    short =
      own ||
      (/^£/.test(u) ? "£" : "") ||
      (/^percentage\b|^per ?cent\b/i.test(a.measure) ? "%" : "") ||
      (/^(?:%|£|s|ms|mm|cm|m|km|kg|g|N|W|MPa|°C|min|minutes|weeks|days|hours|marks)$/.test(u) ? u : ""),
    unit = /^(?:minutes)$/.test(short) ? "min" : short;
  const by1 = cap(a.rowIs || "Name"),
    by = [...a.across, splitUnit(a.acrossName)[0], name].some((n) => n.toLowerCase() === by1.toLowerCase()) ? `${by1} (row)` : by1,
    names = a.rows.map((r) => r.name),
    group = { name: by, type: "group" as const, levels: names, v: names.map((_, i) => i) };
  const stated: Stated[] = [],
    facts: Fact[] = [],
    said = (v: number) =>
      unit === "£"
        ? `${v < 0 ? "\u2212" : ""}£${Math.abs(v).toLocaleString("en-GB", { minimumFractionDigits: dp, maximumFractionDigits: dp })}`
        : `${v < 0 ? "\u2212" : ""}${Math.abs(v).toLocaleString("en-GB", { minimumFractionDigits: dp, maximumFractionDigits: dp })}${unit ? (unit === "%" ? "%" : ` ${unit}`) : ""}`;
  const measure = a.measure.replace(/\s*\(brackets mean[^)]*\)/i, "").trim(),
    flip = /\bmagnitude\b|\b(?:finishing )?(?:place|position)\b/i.test(name);
  const base = {
    v: 1 as const,
    table: "T1",
    names: { [by]: by, row: a.rowIs || "row" } as Record<string, string>,
    title: a.title,
    ...(flip ? { flip: true } : {}),
    ...(a.strong.filter((n) => a.rows.some((r) => r.name === n)).length
      ? { strongs: a.strong.filter((n) => a.rows.some((r) => r.name === n)).slice(0, 2) }
      : { strong: "" }),
    ...(a.note.text ? { note: a.note.text } : {}),
    ...(a.tested ? { tested: a.tested } : {}),
    minis: [],
    from: { kind: "typed" as const, file: "" },
    origin: "ai" as const,
    misses: [],
  };
  const lim = cell(a.limit.value),
    lo = Math.min(...flat.map((c) => c.v)),
    hi = Math.max(...flat.map((c) => c.v)),
    span = hi - lo || Math.abs(hi) || 1,
    upright = a.limit.on === "across",
    near = lim && (upright || (lim.v >= lo - span * 1.2 && lim.v <= hi + span * 1.2));
  const guide = near ? { kind: "level" as const, at: "S1", axis: upright ? ("x" as const) : ("y" as const), name: a.limit.name } : undefined;
  if (near) stated.push({ id: "S1", text: a.limit.value.trim(), value: lim!.v, quote: "" });
  const strong = a.strong.map((n) => names.indexOf(n)).filter((i) => i >= 0),
    on = names.indexOf(a.note.on),
    lead = strong.length === 1 ? strong[0]! : on >= 0 && !strong.length ? on : strong.includes(on) ? on : -1;
  const fact = (cols: string[], where: string, v: number) => {
    facts.push({ id: `F${facts.length + 1}`, kind: "value", table: "T1", cols, where, value: v, text: said(v), from: "all" });
    return `F${facts.length}`;
  };
  const done = (r: Omit<Recipe, keyof typeof base | "facts" | "stated">, data: PlotData): Checked => ({
    recipe: { ...base, ...r, names: { ...base.names, ...((r as Recipe).names ?? {}) }, facts, stated, ...(guide ? { guide } : {}) } as Recipe,
    data,
  });
  const M = name || "Value",
    num = (n: string, vs: (Cell | null)[], raw: string[]) => {
      const say = vs.map((c, i) => {
        if (!c) return "";
        const t = raw[i]!.replace(/[()\u2212-]/g, "")
            .replace(/\s/g, "")
            .replace(/[a-z\u00b0%]+$/i, "")
            .replace(/[\u00a3$]/g, ""),
          as = Math.abs(c.v).toLocaleString("en-GB", { minimumFractionDigits: dp, maximumFractionDigits: dp });
        return t.replace(/,/g, "") === as.replace(/,/g, "") ? "" : `${c.v < 0 ? "\u2212" : ""}${t}`;
      });
      return {
        name: n,
        type: "number" as const,
        dp,
        ...(unit ? { unit } : {}),
        v: vs.map((c) => (c ? round(c.v, dp) : null)),
        ...(say.some(Boolean) ? { say } : {}),
      };
    };
  const noteOn = (at?: string) => (a.note.text && on >= 0 ? { noteOn: `${by} = ${names[on]}${at ? ` and ${at}` : ""}` } : {}),
    raws = a.rows.map((r) => r.values);

  if (a.kind === "dots" || a.kind === "numbers") {
    const mark = lead >= 0 && cells[lead]![0] ? fact([M, by], `${by} = ${names[lead]}`, cells[lead]![0]!.v) : undefined;
    return done({ form: "marks", small: "names", y: [M], by, mark, ...noteOn(), names: { [M]: (unit && u === unit) || !u ? M : measure } } as never, {
      rows: names.length,
      cols: [
        group,
        num(
          M,
          cells.map((r) => r[0] ?? null),
          raws.map((r) => r[0] ?? ""),
        ),
      ],
    });
  }
  if (a.kind === "pairs") {
    const [p, q] = a.across as [string, string],
      mark = lead >= 0 && cells[lead]![1] ? fact([q, by], `${by} = ${names[lead]}`, cells[lead]![1]!.v) : undefined;
    const atJ = a.across.indexOf(a.note.at),
      atV = on >= 0 && atJ >= 0 ? cells[on]![atJ] : null;
    if (names.length === 1) {
      const two = { name: "Of", type: "group" as const, levels: a.across, v: a.across.map((_, i) => i) };
      return done(
        {
          form: "marks",
          small: "names",
          y: [M],
          by: "Of",
          ...(a.note.text && atJ >= 0 ? { noteOn: `Of = ${a.note.at}` } : {}),
          names: { [M]: (unit && u === unit) || !u ? M : measure, Of: by },
        } as never,
        { rows: a.across.length, cols: [two, num(M, cells[0]!, raws[0]!)] },
      );
    }
    return done(
      {
        form: "marks",
        small: "pair",
        y: [p, q],
        by,
        mark,
        ...noteOn(atV ? `${a.note.at} = ${atV.v}` : undefined),
        names: { [p]: p, [q]: q, scale: measure },
      } as never,
      {
        rows: names.length,
        cols: [
          group,
          num(
            p,
            cells.map((r) => r[0] ?? null),
            raws.map((r) => r[0] ?? ""),
          ),
          num(
            q,
            cells.map((r) => r[1] ?? null),
            raws.map((r) => r[1] ?? ""),
          ),
        ],
      },
    );
  }
  if (a.kind === "lines") {
    const X = a.acrossName || "When",
      xs = a.across.map(cell),
      even = a.across.every((t) => /^[-\u2212]?[\d.,]+$/.test(t.trim())),
      log = false,
      k = a.across.length,
      rows = names.flatMap((_, i) => a.across.map((_, j) => ({ i, j })));
    void log;
    const at = even ? xs.map((c) => c!.v) : undefined,
      [xn, xu] = splitUnit(X);
    const cx = {
      name: xn,
      type: "order" as const,
      levels: a.across,
      v: rows.map((r) => r.j),
      ...(at && at.some((v, j) => v !== at[0]! + j) ? { at } : {}),
      ...(xu ? { unit: xu } : {}),
    };
    const j = a.note.at ? a.across.indexOf(a.note.at) : -1,
      line = lead >= 0 ? lead : (strong[0] ?? -1),
      spot = j >= 0 && on >= 0 ? { i: on, j } : line >= 0 ? { i: line, j: k - 1 } : null,
      sc = spot && cells[spot.i]![spot.j];
    const mark = spot && sc ? fact([M, by, xn], `${by} = ${names[spot.i]} and ${xn} = ${a.across[spot.j]}`, sc.v) : undefined;
    return done(
      {
        form: "time",
        small: "run",
        x: xn,
        y: [M],
        by,
        mark,
        ...noteOn(j >= 0 ? `${xn} = ${a.note.at}` : undefined),
        names: { [M]: (unit && u === unit) || !u ? M : measure, [xn]: X },
      } as never,
      {
        rows: rows.length,
        cols: [
          { ...group, v: rows.map((r) => r.i) },
          cx,
          num(
            M,
            rows.map((r) => cells[r.i]![r.j] ?? null),
            rows.map((r) => raws[r.i]![r.j] ?? ""),
          ),
        ],
      },
    );
  }
  if (a.kind === "shares") {
    const [p, w] = a.across as [string, string],
      col = (n: string, j: number) => ({ name: n, type: "number" as const, dp: 0, v: cells.map((r) => r[j]?.v ?? null) });
    return done({ form: "shares", x: by, y: [p, w], ...noteOn(), names: { [p]: p, [w]: w } } as never, {
      rows: names.length,
      cols: [group, col(p, 0), col(w, 1)],
    });
  }
  if (a.kind === "cloud") {
    const [p, q] = a.across as [string, string],
      d = [0, 1].map((j) => Math.max(...cells.map((r) => r[j]?.dp ?? 0))),
      col = (n: string, j: number) => ({
        name: splitUnit(n)[0],
        type: "number" as const,
        dp: d[j]!,
        ...(splitUnit(n)[1] ? { unit: splitUnit(n)[1] } : {}),
        v: cells.map((r) => (r[j] ? round(r[j]!.v, d[j]!) : null)),
      });
    const A = col(p, 0),
      B = col(q, 1),
      mark = lead >= 0 && cells[lead]![1] ? fact([B.name, by], `${by} = ${names[lead]}`, cells[lead]![1]!.v) : undefined;
    return done(
      { form: "cloud", small: "points", x: A.name, y: [B.name], by, mark, ...noteOn(), names: { [A.name]: A.name, [B.name]: B.name } } as never,
      { rows: names.length, cols: [group, A, B] },
    );
  }
  return null;
}
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
