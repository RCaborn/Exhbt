import { test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { readFile } from "../lib/graphs/read";
import { is } from "./graphs";
import { PDFS, SMALL } from "./fixtures/graphs/cases/where";

/** A file nobody can open says why, in words. The PDF was locked with a password by pypdf; the Office files are the head of one with a password on. */
test("a file nobody can open says why, in words", async () => {
  const at = (n: string) => new Uint8Array(readFileSync(join(n === "locked.pdf" ? SMALL : PDFS, n)));
  const said = async (name: string, bytes: Uint8Array) => (await readFile({ name, bytes })).problems.join(" ");
  const want = (n: string) => `${n} is locked with a password. Save a copy without the password and add that.`;
  is("a locked PDF", (await said("report.pdf", at("locked.pdf"))) === want("report.pdf"), await said("report.pdf", at("locked.pdf")));
  const ole = (inside: string) =>
    new Uint8Array([
      0xd0,
      0xcf,
      0x11,
      0xe0,
      0xa1,
      0xb1,
      0x1a,
      0xe1,
      ...Array(500).fill(0),
      ...[...inside].flatMap((c) => [c.charCodeAt(0), 0]),
      ...Array(64).fill(0),
    ]);
  for (const n of ["marks.xlsx", "report.docx", "talk.pptx", "old.xls"])
    is(`a locked ${n}`, (await said(n, ole("EncryptedPackage"))) === want(n), await said(n, ole("EncryptedPackage")));
  // An old Excel file is the same kind of box with nothing shut inside, and a file cut short isn't locked.
  is("an old kind of box that isn't locked", !/password/.test(await said("old.xls", ole("Workbook"))));
  is(
    "half a PDF isn't called locked",
    (await said("half.pdf", at("scan.pdf").slice(0, 300))) === "We couldn't read half.pdf.",
    await said("half.pdf", at("scan.pdf").slice(0, 300)),
  );
  is("a scan is called a scan", /looks like a scan/.test(await said("scan.pdf", at("scan.pdf"))));
  // Nothing at all, cut short, or a page with nothing on it: none of them is too big, and only a page with a picture on it is a scan.
  const none = new Uint8Array(0),
    empty = (n: string) => `${n} is empty. Open it to check, then save it again and add that.`;
  for (const n of ["report.docx", "marks.xlsx", "report.pdf", "marks.csv", "marks.ods"])
    is(`an empty ${n}`, (await said(n, none)) === empty(n), await said(n, none));
  for (const n of ["report.docx", "marks.xlsx", "talk.pptx"]) {
    const t = await said(n, new Uint8Array([0x50, 0x4b, 3, 4, ...Array(400).fill(7)]));
    is(`half a ${n} can't be read, and isn't called big`, t === `We couldn't read ${n}.`, t);
  }
  const page = (stream: string) => {
    const parts = [
      "<</Type/Catalog/Pages 2 0 R>>",
      "<</Type/Pages/Kids[3 0 R]/Count 1>>",
      "<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 300]/Resources<<>>/Contents 4 0 R>>",
      `<</Length ${stream.length}>>stream\n${stream}\nendstream`,
    ];
    let s = "%PDF-1.4\n";
    const at1 = parts.map((p, i) => {
      const here = s.length;
      s += `${i + 1} 0 obj${p}endobj\n`;
      return here;
    });
    const x = s.length;
    s += `xref\n0 5\n0000000000 65535 f \n${at1.map((n) => `${String(n).padStart(10, "0")} 00000 n \n`).join("")}trailer<</Size 5/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`;
    return new TextEncoder().encode(s);
  };
  const blank = await said("blank.pdf", page("0 0 m"));
  is("a blank page isn't called a scan", blank === "We found no words or numbers in blank.pdf.", blank);
  const photo = await said("photo.pdf", page("300 0 0 300 0 0 cm BI /W 2 /H 2 /CS /G /BPC 8 ID abcd EI"));
  is("near miss: a page that is one picture is", /looks like a scan/.test(photo), photo);
});
