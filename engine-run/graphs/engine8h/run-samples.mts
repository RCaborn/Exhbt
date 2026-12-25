/**
 * Runs the engine over a folder of projects: `tsx run-samples.mts <samples folder> <output folder> [NN]`.
 * Each project is a folder of files. Writes NN.prompt.txt (what the model is sent), NN.card.json and
 * NN.fallback.json (the graph with no model). NN is the folder's leading number, or its whole name.
 */
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { byCode, cardOf, promptOf, readAll, settle } from "./index";
import { fill } from "./draw/text";

export const SAMPLES = join(dirname(fileURLToPath(import.meta.url)), "../samples");
export const nameOf = (dir: string) => /^\d+/.exec(dir)?.[0] ?? dir;
export const dirs = (from = SAMPLES) =>
  readdirSync(from)
    .filter((d) => /^[a-z\d]/i.test(d) && statSync(join(from, d)).isDirectory() && (from !== SAMPLES || /^\d\d-/.test(d)))
    .sort();
/** The files a person would send. A report that is there as a PDF is read from the PDF, never twice. */
export const filesOf = (dir: string, from = SAMPLES) => {
  const all = readdirSync(join(from, dir)).filter((f) => f !== "truth.json" && !/^[._]/.test(f) && statSync(join(from, dir, f)).isFile());
  return all
    .filter((f) => !(/\.md$/.test(f) && all.includes(f.replace(/\.md$/, ".pdf"))))
    .map((f) => ({ name: f, bytes: new Uint8Array(readFileSync(join(from, dir, f))) }));
};

if (process.argv[1]?.endsWith("run-samples.mts")) {
  const from = resolve(process.argv[2] ?? SAMPLES),
    out = resolve(process.argv[3] ?? join(SAMPLES, "../haiku3"));
  mkdirSync(out, { recursive: true });
  for (const dir of dirs(from).filter((d) => d.startsWith(process.argv[4] ?? ""))) {
    const nn = nameOf(dir),
      t0 = performance.now(),
      m = settle(await readAll(filesOf(dir, from))),
      t1 = performance.now();
    const p = promptOf(m, m.text),
      code = byCode(m),
      t2 = performance.now(),
      chars = p.system.length + p.user.length;
    writeFileSync(
      join(out, `${nn}.prompt.txt`),
      `[About ${Math.ceil(chars / 4).toLocaleString("en-GB")} tokens: ${chars.toLocaleString("en-GB")} characters at four a token. This line isn't sent.]\n\n===== SYSTEM =====\n${p.system}\n\n===== USER =====\n${p.user}\n`,
    );
    writeFileSync(join(out, `${nn}.card.json`), JSON.stringify(cardOf(m), null, 1));
    writeFileSync(
      join(out, `${nn}.fallback.json`),
      JSON.stringify(
        {
          origin: code.origin,
          questions: code.questions,
          unsure: code.unsure ?? false,
          recipe: code.graph?.recipe ?? null,
          data: code.graph?.data ?? null,
        },
        null,
        1,
      ),
    );
    const r = code.graph?.recipe;
    console.log(
      `${nn} ${r?.form} | ${r ? fill(r.title, r) : ""} | mark ${r?.mark ? fill(`{${r.mark}}`, r) : "-"} | note ${r?.note ? fill(r.note, r) : "-"} | line ${r?.guide?.name ?? "-"} | y ${r?.y} by ${r?.by} | asks ${code.questions.length} | tokens ${Math.ceil(chars / 4)} | read ${Math.round(t1 - t0)} ms choose ${Math.round(t2 - t1)} ms`,
    );
  }
}
