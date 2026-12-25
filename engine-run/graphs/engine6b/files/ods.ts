import { squash } from "../num";
import { READ_LIMITS } from "../recipe";
import { attr, elements, openZip, xmlText } from "../zip";
import { cell, Refused } from "./bytes";
import type { Book, Sheet } from "./sheets";

/** LibreOffice's and Google's .ods: one file of XML with every sheet in it. A cell or a row said over and over is written once with a count, and the count is not to be trusted. */
export async function readOds(bytes: Uint8Array, file: string): Promise<Book> {
  const zip = await openZip(bytes),
    xml = await zip.text("content.xml"),
    sheets: Sheet[] = [],
    problems: string[] = [];
  if (!xml)
    throw new Refused(
      zip.names.some((n) => n === "META-INF/manifest.xml")
        ? "% is locked with a password. Save a copy without one and add that."
        : "We couldn't read %.",
    );
  const hidden = new Set<string>();
  for (const s of elements(xml, "style:style"))
    if (attr(s.attrs, "style:family") === "table" && /table:display="false"/.test(s.body)) hidden.add(attr(s.attrs, "style:name") ?? "");
  const all = [...elements(xml, "table:table")].filter((t) => !hidden.has(attr(t.attrs, "table:style-name") ?? ""));
  if (all.length > READ_LIMITS.sheets) problems.push(`${file} has ${all.length} sheets. The first ${READ_LIMITS.sheets} were read.`);
  for (const t of all.slice(0, READ_LIMITS.sheets)) {
    const s: Sheet = { name: attr(t.attrs, "table:name") ?? "", rows: [], shown: [], at: [], more: 0, merges: [] };
    let line = 1,
      cells = 0;
    for (const r of elements(t.body, "table:table-row")) {
      const again = times(r.attrs, "table:number-rows-repeated"),
        kept: string[] = [],
        look: string[] = [];
      let c = 0;
      for (const m of r.body.matchAll(/<table:(covered-)?table-cell\b/g)) {
        if (c >= READ_LIMITS.columns) break;
        const gt = r.body.indexOf(">", m.index);
        if (gt < 0) break;
        const shut = r.body[gt - 1] === "/",
          attrs = r.body.slice(m.index + m[0].length, shut ? gt - 1 : gt),
          end = shut ? gt : r.body.indexOf(`</table:${m[1] ?? ""}table-cell>`, gt),
          body = shut || end < 0 ? "" : r.body.slice(gt + 1, end),
          n = Math.min(times(attrs, "table:number-columns-repeated"), READ_LIMITS.columns - c);
        const note = body.indexOf("<office:annotation"),
          over = note < 0 ? -1 : body.indexOf("</office:annotation>", note); // a comment on the cell isn't in it
        let said = "";
        for (const p of elements(note < 0 ? body : body.slice(0, note) + (over < 0 ? "" : body.slice(over)), "text:p"))
          said += `${said ? " " : ""}${xmlText(p.body.replace(/<text:(?:s|tab|line-break)\b[^>]{0,200}>/g, " ").replace(/<[^>]{0,2000}>/g, ""))}`;
        said = squash(said);
        const v = value(attrs, said),
          w = Math.min(60, times(attrs, "table:number-columns-spanned")),
          h = Math.min(1000, times(attrs, "table:number-rows-spanned"));
        if (v && (w > 1 || h > 1) && s.merges.length < 2000) s.merges.push({ r0: line, c0: c, r1: line + h - 1, c1: c + w - 1 });
        for (let k = 0; k < n; k++) {
          if (v) {
            kept[c] = v;
            look[c] = said || v;
          }
          c++;
        }
      }
      if (kept.length)
        for (let k = 0; k < again; k++) {
          if (s.rows.length > READ_LIMITS.rows || cells > READ_LIMITS.cells) {
            s.more += again - k;
            break;
          }
          s.rows.push(Array.from(kept, (q) => q ?? ""));
          if (s.shown!.length < 200) s.shown!.push(Array.from(look, (q) => q ?? ""));
          s.at.push(line + k);
          cells += kept.length;
        }
      line += again;
    }
    sheets.push(s);
  }
  return { sheets, problems };
}
const times = (attrs: string, name: string) => {
  const n = Number(attr(attrs, name) ?? 1);
  return n >= 1 && n < 2 ** 31 ? Math.floor(n) : 1;
};
function value(attrs: string, said: string): string {
  const kind = attr(attrs, "office:value-type"),
    v = attr(attrs, "office:value");
  if (!kind) return said;
  if (kind === "date") return (attr(attrs, "office:date-value") ?? said).replace(/T00:00:00(?:\.0+)?$/, "").replace(/\.\d+$/, "");
  if (kind === "time") {
    const m = /^P(?:(\d+)D)?T(\d+)H(\d+)M(\d+)/.exec(attr(attrs, "office:time-value") ?? "");
    return m ? `${String(Number(m[2]) + 24 * Number(m[1] ?? 0)).padStart(2, "0")}:${m[3]}:${m[4]}` : said;
  }
  if (kind === "boolean") return attr(attrs, "office:boolean-value") === "true" ? "yes" : "no";
  // "#DIV/0!" is kept as text over a value of nought.
  if (/^(?:#|Err:)/.test(said)) return "";
  return kind !== "string" && v !== undefined && Number.isFinite(Number(v)) ? cell(Number(v)) : said;
}
