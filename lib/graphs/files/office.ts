import { squash } from "../num";
import { attr, elements, xmlText, type Zip } from "../zip";
import type { Found, Held } from "./bytes";
import { chartTable } from "./charts";

/** What Office files hold beside their own words and cells: the charts drawn in them, the sheets kept behind those, and the tables on slides. */
const CHARTS = 40,
  SLIDES = 200,
  SHEETS = 12,
  PART = 4_000_000,
  ALL = 80_000_000;
const byNumber = (a: string, b: string) => Number(/(\d+)\.\w+$/.exec(a)?.[1] ?? 0) - Number(/(\d+)\.\w+$/.exec(b)?.[1] ?? 0) || (a < b ? -1 : 1);
/** Where a part's link leads: "../charts/chart1.xml" from ppt/slides is ppt/charts/chart1.xml. */
function links(rels: string, folder: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const r of elements(rels, "Relationship")) {
    const to = attr(r.attrs, "Target") ?? "",
      path = to.startsWith("/") ? [] : folder.split("/");
    for (const s of to.split("/"))
      if (s === "..") path.pop();
      else if (s && s !== ".") path.push(s);
    out.set(attr(r.attrs, "Id") ?? "", path.join("/"));
  }
  return out;
}
const relsOf = (path: string) => path.replace(/([^/]+)$/, "_rels/$1.rels"),
  folderOf = (path: string) => path.replace(/\/[^/]+$/, "");
const drawnIn = (xml: string, to: Map<string, string>) =>
  [...xml.matchAll(/<c(?:x\d?)?:chart\b[^>]{0,2000}?\br:id="([^"]{1,80})"/g)].flatMap((m) => to.get(m[1]!) ?? []);
const value = (c: string) => {
  const n = Number(c.replace(/[£$€,%\s]/g, ""));
  return c.trim() && Number.isFinite(n) ? Number((c.includes("%") ? n / 100 : n).toPrecision(9)) : null;
};
const values = (t: { rows: string[][] }) => t.rows.slice(0, 5000).flatMap((r) => r.flatMap((c) => value(c ?? "") ?? []));
/** Whether nearly every number of one table stands in another, so that reading both would show the same thing twice. */
const inside = (a: { rows: string[][] }, all: { rows: string[][] }[]) => {
  const v = values(a);
  return (
    v.length > 0 &&
    all.some((b) => {
      const has = new Set(values(b));
      return v.filter((n) => has.has(n)).length >= v.length * 0.8;
    })
  );
};
/** The rows Office puts behind a new chart before anyone types their own. */
const sample = (t: { head: string[]; rows: string[][] }) => /^Category 1$/i.test(t.rows[0]?.[0] ?? "") && /^Series 1$/i.test(t.head[1] ?? "");

type Tables = { head: string[]; rows: string[][] }[];
/** Charts, then the sheets behind them that say more than the charts do. `sheets` reads a workbook inside this one, and nothing inside that. */
export async function readOffice(
  zip: Zip,
  file: string,
  own: Tables,
  sheets: (name: string, bytes: Uint8Array) => Promise<Tables>,
): Promise<{ charts: Held; slides: Held; text: string }> {
  const charts: Held = { tables: [], problems: [] },
    slides: Held = { tables: [], problems: [] },
    said: string[] = [],
    done = new Set<string>();
  let read = 0,
    unread = 0;
  const text = async (p: string) => {
    if (read > ALL) return "";
    const s = await zip.text(p, PART).catch(() => {
      unread++;
      return "";
    });
    read += s.length;
    return s;
  };
  const chart = async (path: string, part: string, title = "") => {
    if (done.has(path) || done.size >= CHARTS || !zip.names.includes(path)) return;
    done.add(path);
    let t: Found | null = null;
    try {
      t = chartTable(await text(path));
    } catch {
      unread++;
    }
    // In a workbook the chart's numbers are nearly always on a sheet that was read already.
    if (t && !sample(t) && !inside(t, own)) charts.tables.push({ ...t, part, ...(t.caption || title ? { caption: t.caption || title } : {}) });
  };
  if (zip.names.includes("ppt/presentation.xml")) {
    const to = links(await text("ppt/_rels/presentation.xml.rels"), "ppt"),
      order = [...(await text("ppt/presentation.xml")).matchAll(/<p:sldId\b[^>]{0,400}?\br:id="([^"]{1,80})"/g)].flatMap((m) => to.get(m[1]!) ?? []);
    const paths = order.length ? order : zip.names.filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n)).sort(byNumber);
    if (paths.length > SLIDES) slides.problems.push(`${file} has ${paths.length} slides. The first ${SLIDES} were read.`);
    for (const [k, path] of paths.slice(0, SLIDES).entries()) {
      const xml = await text(path),
        rel = links(await text(relsOf(path)), folderOf(path)),
        shapes = [...elements(xml, "p:sp")].map((s) => ({ title: /<p:ph\b[^>]*type="(?:title|ctrTitle)"/.test(s.body), lines: paragraphs(s.body) })),
        title = shapes.find((s) => s.title)?.lines.join(" ") ?? "",
        tables = [...elements(xml, "a:tbl")].slice(0, 20);
      tables.forEach((t, i) => {
        const g = slideTable(t.body);
        if (g)
          slides.tables.push({ ...g, part: `slide ${k + 1}${tables.length > 1 ? `, table ${i + 1}` : ""}`, ...(title ? { caption: title } : {}) });
      });
      const drawn = drawnIn(xml, rel);
      for (const [i, c] of drawn.entries()) await chart(c, `chart${drawn.length > 1 ? ` ${i + 1}` : ""} on slide ${k + 1}`, title);
      const notes = [...rel.values()].find((p) => /\/notesSlides\//.test(p));
      said.push(
        ...shapes.sort((a, b) => Number(b.title) - Number(a.title)).flatMap((s) => s.lines),
        ...(notes
          ? [...elements(await text(notes), "p:sp")].filter((s) => /<p:ph\b[^>]*type="body"/.test(s.body)).flatMap((s) => paragraphs(s.body))
          : []),
      );
    }
  } else if (zip.names.includes("word/document.xml")) {
    const all = drawnIn(await zip.text("word/document.xml"), links(await text("word/_rels/document.xml.rels"), "word"));
    for (const [i, c] of all.entries()) await chart(c, `chart ${i + 1}`);
  }
  if (!zip.names.includes("ppt/presentation.xml"))
    for (const p of zip.names.filter((n) => /^(?:word|xl)\/charts\/chart(?:Ex)?\d*\.xml$/.test(n)).sort(byNumber))
      await chart(p, `chart ${done.size + 1}`);
  for (const p of zip.names
    .filter((n) => /^(?:word|ppt)\/embeddings\/[^/]+\.xlsx$/i.test(n))
    .sort(byNumber)
    .slice(0, SHEETS)) {
    const bytes = await zip.bytes(p, 10_000_000).catch(() => null);
    read += bytes?.length ?? 0;
    if (!bytes || read > ALL) continue;
    for (const t of await sheets(p, bytes))
      if (!sample(t) && !inside(t, [...own, ...slides.tables, ...charts.tables])) charts.tables.push({ ...t, part: "a sheet kept inside it" });
  }
  if (unread) charts.problems.push(`${unread === 1 ? "One chart or slide" : `${unread} charts or slides`} in ${file} couldn't be read.`);
  return { charts, slides, text: said.join("\n\n") };
}

const paragraphs = (xml: string) =>
  [...elements(xml, "a:p")]
    .map((p) => {
      let s = "",
        in1 = "";
      /* a field is the slide's own number or the date */ for (const m of p.body.matchAll(/<a:(r|br|fld)\b|<a:t>([^<]*)<\/a:t>/g))
        if (m[1]) {
          in1 = m[1];
          if (in1 === "br") s += " ";
        } else if (in1 !== "fld") s += xmlText(m[2]!);
      return squash(s);
    })
    .filter(Boolean);

/** A slide's table, with a joined cell's words over each column it covers, so that two rows of headings read as one. */
function slideTable(xml: string): { head: string[]; rows: string[][] } | null {
  const grid: string[][] = [],
    over: boolean[] = [];
  for (const r of elements(xml, "a:tr")) {
    if (grid.length >= 2000) break;
    const line: string[] = [];
    let joined = false;
    for (const c of elements(r.body, "a:tc")) {
      if (line.length >= 60) break;
      const mine = paragraphs(c.body).join(" ");
      if (attr(c.attrs, "gridSpan")) joined = true;
      line.push(
        attr(c.attrs, "hMerge") ? (grid.length ? "" : (line.at(-1) ?? "")) : attr(c.attrs, "vMerge") ? (grid.at(-1)?.[line.length] ?? "") : mine,
      );
    }
    grid.push(line);
    over.push(joined);
  }
  const rows = grid.filter((r) => r.some(Boolean));
  if (rows.length < 2) return null;
  const two = over[0] && rows.length > 2 && !rows[1]!.slice(1).some((c) => /^[-\u2212£$€]?[\d.,]+%?$/.test(c)),
    head = two ? rows[0]!.map((h, i) => [...new Set([h, rows[1]![i] ?? ""])].filter(Boolean).join(" / ")) : rows[0]!;
  return { head, rows: rows.slice(two ? 2 : 1) };
}
