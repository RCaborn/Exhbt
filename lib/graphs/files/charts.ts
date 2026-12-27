import { headingUnit, squash } from "../num";
import { attr, elements, xmlText } from "../zip";
import { cell, moment, type Found } from "./bytes";

/**
 * A chart drawn in Word, PowerPoint or Excel keeps the numbers behind the picture. Each one becomes a
 * table: its title over it, its axis titles and the names of its lines as headings. The numbers are the
 * ones Office saved with the chart, so the sheet they came from needn't be there.
 */
type Line = {
  name: string;
  levels: string[][];
  x: string[];
  y: string[];
  size: string[];
  bars: { head: string; cells: string[] }[];
  across: string;
  up: string;
  scatter: boolean;
};
const POINTS = 20_000;

/** Office writes c:chart and openpyxl writes chart: the letters before the colon are dropped. */
const bare = (xml: string) => xml.replace(/<(\/?)[A-Za-z][\w.-]{0,30}:/g, "<$1");
const one = (xml: string, tag: string) => {
  for (const e of elements(xml, tag)) return e;
  return undefined;
};
const words = (xml?: string) => {
  let s = "";
  for (const p of elements(xml ?? "", "p")) {
    for (const t of elements(p.body, "t")) s += xmlText(t.body);
    s += " ";
  }
  return squash(s);
};
/** The points of a list, each in the place its number gives it. A list may leave points out, and may lie about how many it has. */
function points(xml: string, from = 25_569): string[] {
  const out: string[] = [],
    code = xmlText(one(xml, "formatCode")?.body ?? ""),
    plain = code.replace(/"[^"]*"|\[[^\]]*\]|\\./g, ""),
    date = /[dy]/i.test(plain) && !/general/i.test(code),
    num = /<(?:numCache|numLit)\b/.test(xml);
  const share = plain.includes("%"),
    money = /\[\$([£€$])/.exec(code)?.[1] ?? /[£€]/.exec(code)?.[0] ?? (/(?:^|["\\;])\$/.test(code) ? "$" : ""),
    shown = (n: number) => (share ? `${cell(n * 100)}%` : money ? `${n < 0 ? "-" : ""}${money}${cell(Math.abs(n))}` : cell(n));
  for (const p of elements(xml, "pt")) {
    const i = Number(attr(p.attrs, "idx") ?? out.length),
      v = xmlText(one(p.body, "v")?.body ?? "");
    if (!(i >= 0 && i < POINTS)) continue;
    const n = Number(v);
    out[i] = num && v.trim() && Number.isFinite(n) ? (date && n > 0 && n < 2_958_466 ? moment((n - from) * 864e5) : shown(n)) : num ? "" : squash(v);
  }
  return Array.from(out, (v) => v ?? "");
}
/** Names in more than one row under the axis, "2023: Spring, Summer": the outer one is written once and holds until the next. */
function levels(xml: string, from: number): string[][] {
  const many = one(xml, "multiLvlStrCache");
  if (!many) return [points(xml, from)];
  const got = [...elements(many.body, "lvl")].slice(0, 4).map((l) => points(l.body)),
    n = Math.max(0, ...got.map((g) => g.length));
  return got
    .map((g, k) =>
      Array.from({ length: n }, (_, i) => {
        if (!k) return g[i] ?? "";
        for (let j = i; j >= 0; j--) if (g[j]) return g[j]!;
        return "";
      }),
    )
    .reverse();
}

export function chartTable(source: string): Found | null {
  const xml = bare(source);
  if (/<chartData>/.test(xml)) return newer(xml);
  const plot = one(xml, "plotArea")?.body;
  if (!plot) return null;
  const before = xml.slice(0, xml.indexOf("<plotArea")),
    title = words(one(before, "title")?.body),
    axes = new Map<string, { said: string; up: boolean }>(),
    notes: string[] = [];
  const lines: Line[] = [],
    from = /<date1904 val="(?:1|true)"/.test(before) ? 24_107 : 25_569;
  for (const tag of ["catAx", "dateAx", "valAx", "serAx"])
    for (const a of elements(plot, tag)) {
      const id = attr(one(a.body, "axId")?.attrs ?? "", "val"),
        pos = attr(one(a.body, "axPos")?.attrs ?? "", "val");
      if (id) axes.set(id, { said: words(one(a.body, "title")?.body), up: tag === "valAx" && pos !== undefined });
    }
  for (const m of plot.matchAll(/<((?:bar|line|pie|doughnut|ofPie|area|radar|scatter|bubble|stock|surface)(?:3D)?Chart)>/g)) {
    const end = plot.indexOf(`</${m[1]}>`, m.index),
      body = end < 0 ? "" : plot.slice(m.index, end),
      scatter = /^(?:scatter|bubble)/.test(m[1]!);
    const ids = [...elements(body.slice(body.lastIndexOf("</ser>")), "axId")].map((a) => attr(a.attrs, "val") ?? ""),
      across = axes.get(ids[0] ?? "")?.said ?? "",
      up = axes.get(ids[1] ?? "")?.said ?? "";
    for (const s of elements(body, "ser")) {
      if (lines.length >= 60) break;
      const name = squash(xmlText(one(one(s.body, "tx")?.body ?? "", "v")?.body ?? "")),
        y = points(one(s.body, scatter ? "yVal" : "val")?.body ?? ""),
        at = one(s.body, scatter ? "xVal" : "cat")?.body ?? "";
      if (!y.some(Boolean)) {
        if (name && notes.length < 6) notes.push(`"${name.slice(0, 40)}" is in the chart, and the file holds no numbers for it.`);
        continue;
      }
      lines.push({
        name,
        levels: scatter ? [] : levels(at, from),
        x: scatter ? points(at, from) : [],
        y,
        size: points(one(s.body, "bubbleSize")?.body ?? ""),
        bars: spreads(s.body, name, y.length, notes),
        across,
        up,
        scatter,
      });
    }
  }
  return laid(lines, title, notes);
}

/** The error bars someone gave a line. The chart doesn't say whether they are an SD, an SE or a range, so neither do we. */
function spreads(ser: string, name: string, n: number, notes: string[]): Line["bars"] {
  const out: Line["bars"] = [];
  for (const e of [...elements(ser, "errBars")].slice(0, 2)) {
    const kind = attr(one(e.body, "errValType")?.attrs ?? "", "val"),
      val = attr(one(e.body, "val")?.attrs ?? "", "val"),
      way = attr(one(e.body, "errDir")?.attrs ?? "", "val") === "x" ? " across" : "",
      of = name ? ` on "${name}"` : "";
    if (kind === "cust") {
      const list = (k: string) => {
          const p = points(one(e.body, k)?.body ?? "");
          return p.length === 1 && n > 1 ? new Array<string>(n).fill(p[0]!) : p;
        },
        plus = list("plus"),
        minus = list("minus"),
        same = !minus.some(Boolean) || !plus.some(Boolean) || plus.join() === minus.join();
      if (same) {
        const p = plus.some(Boolean) ? plus : minus;
        if (p.some(Boolean)) out.push({ head: `error${way}`, cells: p });
      } else out.push({ head: `error up${way}`, cells: plus }, { head: `error down${way}`, cells: minus });
    } else if (kind && val && notes.length < 6)
      notes.push(
        kind === "percentage"
          ? `The chart's error bars${of} are ${val}% either way.`
          : kind === "fixedVal"
            ? `The chart's error bars${of} are ${val} either way.`
            : kind === "stdDev"
              ? `The chart's error bars${of} are ${val} SD of its own points.`
              : `The chart's error bars${of} are the standard error of its own points.`,
      );
    else if (kind === "stdErr" && notes.length < 6) notes.push(`The chart's error bars${of} are the standard error of its own points.`);
  }
  return out;
}

const same = (a: string[], b: string[]) => a.length === b.length && a.every((v, i) => v === b[i]);
function laid(lines: Line[], title: string, notes: string[]): Found | null {
  if (!lines.length) return null;
  const extra = { ...(title ? { caption: title } : {}), ...(notes.length ? { notes } : {}) },
    l0 = lines[0]!,
    many = lines.length > 1;
  const named = (l: Line, k: number) => l.name || (many ? `Set ${k + 1}` : ""),
    first = l0.scatter ? l0.x : [];
  const level = lines.every((l) => l.scatter) ? lines.every((l) => same(l.x, first)) : lines.every((l) => !l.scatter);
  if (!level || (l0.scatter && many && new Set(first).size < first.length)) {
    // Lines measured at different places: a row for each point, with the line it is on beside it.
    const err = lines.some((l) => l.bars.length),
      size = lines.some((l) => l.size.some(Boolean)),
      up = l0.up || "Value",
      across = l0.across || "Across";
    const rows = lines
      .flatMap((l, k) =>
        l.y.map((y, i) => [
          l.scatter ? (l.x[i] ?? "") : (l.levels.at(-1)?.[i] ?? ""),
          y,
          ...(size ? [l.size[i] ?? ""] : []),
          ...(err ? [l.bars[0]?.cells[i] ?? ""] : []),
          ...(many ? [named(l, k)] : []),
        ]),
      )
      .filter((r) => r[0] || r[1]);
    return rows.length > 1
      ? {
          head: [across, up === across ? `${up} (up)` : up, ...(size ? ["Size"] : []), ...(err ? ["Error"] : []), ...(many ? ["Set"] : [])],
          rows,
          ...(err ? { errors: [undefined, undefined, ...(size ? [undefined] : []), up, ...(many ? [undefined] : [])] } : {}),
          ...extra,
        }
      : null;
  }
  const n = Math.max(...lines.map((l) => l.y.length)),
    names = l0.scatter
      ? [first]
      : lines.reduce((a, l) => (l.levels.length > a.length || l.levels.at(-1)!.length > a.at(-1)!.length ? l.levels : a), l0.levels);
  // Under the outer row of names stands no title of its own: years say what they are.
  const outer = (c: string[]) => (c.every((q) => !q || /^(?:19|20)\d\d$/.test(q)) ? "Year" : "Group");
  const cols: { head: string; cells: string[]; of?: string; names?: boolean }[] = names.map((cells, k) => ({
    head: k < names.length - 1 ? outer(cells) : l0.across || (k ? "Name" : ""),
    cells,
    names: !l0.scatter,
  }));
  let left = "";
  if (!l0.scatter && !names.some((c) => c.some(Boolean)))
    cols.splice(0, cols.length, { head: l0.across || "Number", cells: Array.from({ length: n }, (_, i) => String(i + 1)) });
  lines.forEach((l, k) => {
    const own = named(l, k),
      unit = headingUnit(l.up).unit,
      axis = l.up.replace(/\s*[([][^()[\]]*[)\]]\s*$/, "").trim();
    // "Yield (kg)" up the side and "Compost" for the line is one heading, "Yield / Compost (kg)". Where that is too long to read, the axis goes with the title.
    const both = `${axis} / ${own}${unit ? ` (${unit})` : ""}`,
      short = `${own}${unit && !headingUnit(own).unit ? ` (${unit})` : ""}`,
      head = !many ? l.up || own || title || "Value" : !l.up || own.toLowerCase() === l.up.toLowerCase() ? own : both.length <= 40 ? both : short;
    if (many && l.up && head === short) left ||= l.up;
    cols.push({ head, cells: l.y });
    for (const b of l.bars)
      cols.push({ head: many ? `${own} ${b.head}` : b.head.charAt(0).toUpperCase() + b.head.slice(1), cells: b.cells, of: head });
    if (l.size.some(Boolean)) cols.push({ head: many ? `${own} size` : "Size", cells: l.size });
  });
  const rows = Array.from({ length: n }, (_, i) => cols.map((c) => c.cells[i] ?? "")).filter((r) => r.some(Boolean)),
    caption = [title, left].filter(Boolean).join(": ");
  // The names keep the chart's own order, unless they are numbers or dates and have one already.
  const order = cols.map((c) => {
      const q = c.names ? [...new Set(c.cells.filter(Boolean))] : [];
      return q.some((x) => /[a-z]/i.test(x)) ? q : undefined;
    }),
    errors = cols.map((c) => c.of);
  return rows.length > 1
    ? {
        head: cols.map((c) => c.head),
        rows,
        ...(order.some(Boolean) ? { order } : {}),
        ...(errors.some(Boolean) ? { errors } : {}),
        ...extra,
        ...(caption ? { caption } : {}),
      }
    : null;
}

/** The kinds Office added in 2016: box plots, histograms, waterfalls, funnels and treemaps. They keep the readings themselves. */
function newer(xml: string): Found | null {
  const title = words(
      one(
        xml
          .slice(0, Math.max(0, xml.indexOf("<plotArea>")))
          .split("<chart>")
          .pop() ?? "",
        "title",
      )?.body,
    ),
    names = new Map<string, string>(),
    rows: string[][] = [];
  const axes = [...elements(xml, "axis")].map((a) => words(one(a.body, "title")?.body)),
    sets = [...elements(xml, "data")].slice(0, 60);
  for (const s of elements(xml, "series"))
    names.set(attr(one(s.body, "dataId")?.attrs ?? "", "val") ?? "", squash(xmlText(one(one(s.body, "tx")?.body ?? "", "v")?.body ?? "")));
  const read = (b: string) => {
    const out: string[] = [];
    for (const p of elements(one(b, "lvl")?.body ?? "", "pt")) {
      const i = Number(attr(p.attrs, "idx") ?? out.length);
      if (i >= 0 && i < POINTS) out[i] = squash(xmlText(p.body));
    }
    return Array.from(out, (v) => v ?? "");
  };
  let cats = false;
  for (const d of sets) {
    const str = one(d.body, "strDim"),
      num = one(d.body, "numDim");
    if (!num) continue;
    const c = str ? read(str.body) : [],
      y = read(num.body),
      of = names.get(attr(d.attrs, "id") ?? "") ?? "";
    if (c.some(Boolean)) cats = true;
    y.forEach((v, i) => {
      if (v && rows.length < POINTS) rows.push([c[i] ?? "", v && Number.isFinite(Number(v)) ? cell(Number(v)) : v, of]);
    });
  }
  const many = new Set(rows.map((r) => r[2])).size > 1,
    only = !many && rows[0]?.[2];
  if (rows.length < 2) return null;
  return {
    head: [...(cats ? [axes[0] || "Group"] : []), axes[1] || only || "Value", ...(many ? ["Set"] : [])],
    rows: rows.map((r) => [...(cats ? [r[0]!] : []), r[1]!, ...(many ? [r[2]!] : [])]),
    ...(title ? { caption: title } : {}),
  };
}
