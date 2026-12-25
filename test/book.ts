import JSZip from "jszip";

/** Makes the files a student would send, small enough to write by hand in a test. */
export const enc = new TextEncoder();
export const file = (name: string, text: string) => ({ name, bytes: enc.encode(text) });

const col = (i: number): string => (i > 25 ? String.fromCharCode(64 + Math.floor(i / 26)) : "") + String.fromCharCode(65 + (i % 26));
const xml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/** A cell: words, a number, a number under a format, or null for an empty one. */
export type Put = string | number | null | { v: number; f: string };
export type Sheet = { name: string; rows: Put[][]; merged?: string[]; hidden?: boolean };
/** A workbook as Excel would save it: strings in the cells, formats by number, joined cells by reference. */
export async function book(name: string, sheets: Sheet[]) {
  const z = new JSZip(),
    codes: string[] = [],
    style = (f: string) => {
      const i = codes.indexOf(f);
      return i < 0 ? codes.push(f) : i + 1;
    };
  sheets.forEach((s, n) => {
    const rows = s.rows
      .map((r, i) =>
        r.some((c) => c !== null && c !== "")
          ? `<row r="${i + 1}">${r.map((c, j) => (c === null || c === "" ? "" : typeof c === "string" ? `<c r="${col(j)}${i + 1}" t="inlineStr"><is><t>${xml(c)}</t></is></c>` : typeof c === "number" ? `<c r="${col(j)}${i + 1}"><v>${c}</v></c>` : `<c r="${col(j)}${i + 1}" s="${style(c.f)}"><v>${c.v}</v></c>`)).join("")}</row>`
          : "",
      )
      .join("");
    z.file(
      `xl/worksheets/sheet${n + 1}.xml`,
      `<worksheet><sheetData>${rows}</sheetData>${s.merged?.length ? `<mergeCells>${s.merged.map((m) => `<mergeCell ref="${m}"/>`).join("")}</mergeCells>` : ""}</worksheet>`,
    );
  });
  z.file(
    "xl/styles.xml",
    `<styleSheet><numFmts>${codes.map((c, i) => `<numFmt numFmtId="${200 + i}" formatCode="${xml(c)}"/>`).join("")}</numFmts><cellXfs><xf numFmtId="0"/>${codes.map((_, i) => `<xf numFmtId="${200 + i}"/>`).join("")}</cellXfs></styleSheet>`,
  );
  z.file(
    "xl/workbook.xml",
    `<workbook><sheets>${sheets.map((s, i) => `<sheet name="${xml(s.name)}" sheetId="${i + 1}"${s.hidden ? ' state="hidden"' : ""} r:id="r${i + 1}"/>`).join("")}</sheets></workbook>`,
  );
  z.file(
    "xl/_rels/workbook.xml.rels",
    `<Relationships>${sheets.map((_, i) => `<Relationship Id="r${i + 1}" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}</Relationships>`,
  );
  return { name, bytes: await z.generateAsync({ type: "uint8array" }) };
}
/** Days since the end of 1899, as Excel keeps a date. */
export const serial = (iso: string) => Date.parse(iso) / 86_400_000 + 25569;
/** Rows as a CSV, quoted where they need to be. */
export const csv = (name: string, rows: (string | number)[][]) =>
  file(name, rows.map((r) => r.map((c) => (/[",\n]/.test(String(c)) ? `"${String(c).replace(/"/g, '""')}"` : c)).join(",")).join("\n"));
