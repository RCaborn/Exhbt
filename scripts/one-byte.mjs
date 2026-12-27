/*
 * Keeps the Worker's program at one byte a letter, which halves the memory it needs.
 *
 * Cloudflare gives a Worker 128 MB and keeps the text of the program in it. JavaScript holds a text at one byte a letter while all of
 * its letters are in Latin-1. One "’" or "€" anywhere, and the whole text takes two. On 27 December 2026 the program was 37 MB with
 * 683 such letters in it: 82 MB were gone before the first page was drawn, and about one request in seven got Cloudflare's error 1102.
 *
 * esbuild writes such letters as codes in strings, and leaves the ones in regular expressions as they are. So this writes every one of
 * them as \uXXXX, which means the same in a string, a template, a regular expression and a name. In String.raw it stays six letters,
 * and a RegExp made from them still reads the one: so use String.raw for patterns only, never for words somebody reads. Then it puts
 * the Worker together the way a release does, and fails if a letter got through.
 *
 *   node scripts/one-byte.mjs      after opennextjs-cloudflare build (npm run build:worker does both)
 */
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const BUILT = ".open-next", FOR_BROWSERS = join(BUILT, "assets");

/** The same code with every letter outside ASCII written as its code. "\’" means "’", so an odd backslash before one goes. */
export function plain(code) {
  return code.replace(/(\\*)([^\x00-\x7f])/g, (_, slashes, letter) => slashes.slice(slashes.length % 2) + "\\u" + letter.charCodeAt(0).toString(16).padStart(4, "0"));
}

function rewrite() {
  let files = 0;
  for (const f of readdirSync(BUILT, { recursive: true, withFileTypes: true })) {
    if (!f.isFile() || !/\.[cm]?js$/.test(f.name) || f.parentPath.startsWith(FOR_BROWSERS)) continue;
    const file = join(f.parentPath, f.name), code = readFileSync(file, "utf8"), next = plain(code);
    if (next === code) continue;
    writeFileSync(file, next);
    files++;
  }
  return files;
}

/** What Cloudflare would be sent, put together here and sent nowhere. */
function program() {
  const to = mkdtempSync(join(tmpdir(), "worker-"));
  try {
    const run = spawnSync("npx", ["--no-install", "wrangler", "deploy", "--dry-run", "--outdir", to], { encoding: "utf8", env: { ...process.env, WRANGLER_SEND_METRICS: "false", CI: "1" } });
    if (run.status !== 0) throw new Error(`The Worker couldn't be put together:\n${run.stdout}${run.stderr}`);
    return readFileSync(join(to, "worker.js"), "utf8");
  } finally {
    rmSync(to, { recursive: true, force: true });
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const files = rewrite(), text = program(), wide = [...text.matchAll(/[^\x00-\xff]/g)];
  const mb = (n) => (n / 1048576).toFixed(1);
  if (wide.length) {
    console.error(`Letters outside Latin-1 are still in the Worker (${wide.length}), so its ${mb(text.length)} MB of text would take ${mb(text.length * 2)} MB of the 128 it has.`);
    for (const m of wide.slice(0, 10)) console.error(`  ${JSON.stringify(text.slice(Math.max(0, m.index - 60), m.index + 40))}`);
    process.exit(1);
  }
  console.log(`The Worker's text is ${mb(text.length)} MB at one byte a letter (letters written as codes in ${files} files).`);
}
