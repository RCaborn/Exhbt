/*
 * Reads a finished build and asks: does every page have all its parts?
 *
 * Next keeps a list for each page of the parts a browser draws. A page that uses a part its own list doesn't have answers 500 to
 * everybody who gets that part. On 25 December 2026 one build in four of the very same code left app/(app)/portfolio/Builder.tsx
 * off the portfolio's list ("Could not find the module … in the React Client Manifest"). Nothing in the code was wrong, so no test
 * of the code can promise it won't happen, and the portfolio needs a log-in, so asking the public pages wouldn't show it either.
 *
 *   npm run build && npm run check:parts                    reads .next
 *   node scripts/check-parts.mjs .next-e2e                  reads another build
 *   node scripts/check-parts.mjs .next --build <command>    makes the build first, and once more if a part is missing
 *
 * The Worker that goes out is made that way (npm run build:worker), and so are the builds the tests run on.
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

const [folder = ".next", flag, ...command] = process.argv.slice(2);
const server = resolve(folder, "server"), app = join(server, "app");
const LIST = "_client-reference-manifest.js";

/** The two ways a page's server code names a part: one export of a file, or the whole file. */
const EXPORT = /registerClientReference\)?\(function\(\)\{[^]{0,900}?\},"([^"]+)","([^"]+)"\)/g;
const WHOLE = /\{createProxy(?::([\w$]+))?\}=[^;,]{1,80}[;,][\w$.]+=([\w$]+)\("([^"]+)"\)/g;

/** The parts each page uses that its list, or the server's half of that list, doesn't have. */
function look() {
  if (!existsSync(app)) return { wrong: [`There is no finished build in ${folder}. Run npm run build first.`], pages: 0, parts: 0 };
  const named = new Map();
  const partsIn = (file) => {
    if (!named.has(file)) {
      const code = existsSync(file) ? readFileSync(file, "utf8") : "";
      named.set(file, [...[...code.matchAll(EXPORT)].map((m) => m[1]), ...[...code.matchAll(WHOLE)].filter((m) => m[2] === (m[1] ?? "createProxy")).map((m) => m[3])]);
    }
    return named.get(file);
  };
  const wrong = [];
  let pages = 0, parts = 0;
  for (const list of readdirSync(app, { recursive: true }).filter((f) => f.endsWith(LIST)).map((f) => join(app, f))) {
    const page = list.slice(0, -LIST.length) + ".js", name = relative(app, page).replace(/\.js$/, "");
    if (!existsSync(page)) continue;
    const text = readFileSync(list, "utf8"), from = text.indexOf("]=", text.indexOf("__RSC_MANIFEST[")) + 2;
    let has;
    try {
      has = JSON.parse(text.slice(from).trim().replace(/;$/, ""));
    } catch {
      wrong.push(`${name}: its list of parts can't be read. Has Next changed how it writes them?`);
      continue;
    }
    // The page's own code and every file it may load, which Next has traced beside it.
    const traced = existsSync(`${page}.nft.json`) ? JSON.parse(readFileSync(`${page}.nft.json`, "utf8")).files : [];
    const files = [page, ...traced.map((f) => resolve(dirname(page), f)).filter((f) => f.startsWith(server) && f.endsWith(".js") && !f.endsWith("manifest.js"))];
    const uses = new Set(files.flatMap(partsIn));
    pages++;
    parts += uses.size;
    for (const part of uses) {
      const known = has.clientModules[part];
      if (known && has.ssrModuleMapping[known.id]) continue;
      wrong.push(`${name} uses ${relative(process.cwd(), part)}, and its list ${known ? "has no way to draw that on the server" : "doesn't have it"}.`);
    }
  }
  if (!wrong.length && (!pages || !parts)) wrong.push("No page of this build names a part. Has Next changed how it writes them?");
  return { wrong, pages, parts };
}

function make() {
  const { status } = spawnSync(command.join(" "), { stdio: "inherit", shell: true });
  if (status) process.exit(status ?? 1);
}
const say = ({ wrong }) => `${wrong.slice(0, 12).map((w) => `  ${w}`).join("\n")}${wrong.length > 12 ? `\n  and ${wrong.length - 12} more` : ""}\n`;

const making = flag === "--build" && command.length > 0;
if (making) make();
let found = look();
if (making && found.wrong.length) {
  console.error(`check:parts: this build isn't whole, so it is made once more.\n\n${say(found)}`);
  make();
  found = look();
}
if (found.wrong.length) {
  console.error(`check:parts: a page would answer with an error.\n\n${say(found)}`);
  process.exit(1);
}
console.log(`check:parts: ok (${found.pages} pages and routes have all ${found.parts} parts they use)`);
