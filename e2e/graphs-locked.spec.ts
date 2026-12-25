import { test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { readFile } from "../lib/graphs/read";
import { is } from "./graphs";
import { PDFS, SMALL } from "./fixtures/graphs/cases/where";

/** A file nobody can open says why, in words. The PDF was locked with a password by pypdf; the Office files are the head of one with a password on. */
test("locked", async () => {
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
});
