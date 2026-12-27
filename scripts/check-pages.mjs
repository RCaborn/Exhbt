/**
 * Asks for every page a stranger can reach by pressing links: from Home, through every link to our own two hosts. It fails when
 * a page answers 500 or more, or not at all, or when a link on our pages leads nowhere (404).
 *
 *   npm run check:built   asks the built Worker (npm run build:worker), run on this machine as Cloudflare runs it, with the live
 *                         switches and no keys. It stands in the deploy between the build and the upload, so a release with a
 *                         broken page never goes out.
 *   npm run check:live    asks the live site, by hand after a deploy. Cloudflare turns GitHub's machines away with a 403, so it
 *                         can't be a step of the deploy.
 *
 * From 24 to 25 December 2026 the example's four projects answered 500 on the live site for a day. A test on a finished build
 * couldn't see it, because Next serves the copy the build made and hides the failure behind it. The Worker keeps no such copy.
 *
 * On 27 December about one request in seven got Cloudflare's error 1102, because the program had outgrown the 128 MB it may use.
 * This check asked such a page again and saw nothing. So the built Worker's memory is read after all those pages, and has a limit;
 * and on the live site every 503 on the way is counted and told.
 *
 * It never opens a person's own address, signs nobody in, sends no form and runs no script, so on the live site it adds nothing
 * to the page views.
 */
import { spawn } from "node:child_process";

const BUILT = process.argv.includes("--built");
const WWW = "www.exhbt.co.uk", APP = "app.exhbt.co.uk", START = `https://${WWW}/`;
const MOST = 200, AT_ONCE = BUILT ? 4 : 6, TRIES = 3;
/** In MB, for what the program keeps. The rest of the 128 is for what a busy minute adds: many pages at once, uploads and pictures. */
const MEMORY = 80;
/** Where the built Worker answers for each host, on this machine. */
const HERE = { [WWW]: 8788, [APP]: 8789 };
/** Addresses that do something, and files. */
const LEAVE = /^\/(api|auth|_next|r|cdn-cgi)(\/|$)|\.(png|jpe?g|svg|ico|pdf|xml|txt|webmanifest)$/i;

const queue = [START], from = new Map([[START, "the start"]]), answers = new Map();
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const place = (url) => {
  if (!BUILT) return url;
  const at = new URL(url);
  return `http://localhost:${HERE[at.host]}${at.pathname}${at.search}`;
};

/** The built Worker, once for each host. Its database's address leads nowhere, so nothing real can be read or changed. */
const workers = [];
async function serve() {
  for (const [host, port] of Object.entries(HERE)) {
    const args = ["dev", "--local", "--host", host, "--port", String(port), "--inspector-port", String(port + 1000)];
    const w = spawn("node_modules/.bin/wrangler", [...args, "--var", "NEXT_PUBLIC_SUPABASE_URL:http://127.0.0.1:9", "--show-interactive-dev-session=false"], {
      detached: true,
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" },
    });
    w.said = "";
    for (const out of [w.stdout, w.stderr]) out.on("data", (d) => (w.said = (w.said + d).slice(-20_000)));
    workers.push(w);
    let up = false;
    for (let s = 0; s < 120 && !up && w.exitCode === null; s++) {
      await wait(1000);
      up = await fetch(`http://localhost:${port}/icon.svg`, { signal: AbortSignal.timeout(5000) }).then((r) => r.ok, () => false);
    }
    if (!up) {
      console.log(`The built Worker didn't start for ${host}. Run npm run build:worker first.\n${w.said.slice(-3000)}`);
      stop();
      process.exit(2);
    }
  }
}
function stop() {
  for (const w of workers)
    try {
      process.kill(-w.pid, "SIGTERM");
    } catch {
      // It had stopped by itself.
    }
}

/** The memory the built Worker keeps, in MB, read the way a browser's own tools read a page's. */
async function memory(port) {
  const [{ webSocketDebuggerUrl: at }] = await (await fetch(`http://127.0.0.1:${port + 1000}/json`)).json();
  // Wrangler lets only Cloudflare's own tools in.
  const line = new WebSocket(at, { headers: { Origin: "https://devtools.devprod.cloudflare.dev" } });
  return new Promise((done, no) => {
    setTimeout(() => no(new Error("no answer in two minutes")), 120_000).unref();
    const ask = (id, method) => line.send(JSON.stringify({ id, method }));
    line.onerror = () => no(new Error("the line was refused"));
    // A picture of the memory makes the engine first clear away whatever nothing uses any more.
    line.onopen = () => ask(1, "HeapProfiler.takeHeapSnapshot");
    line.onmessage = (m) => {
      if (m.data.startsWith('{"method"')) return;
      const { id, result, error } = JSON.parse(m.data);
      if (error) no(new Error(error.message));
      else if (id === 1) ask(2, "Runtime.getHeapUsage");
      else if (id === 2) {
        line.close();
        done(Math.round((result.usedSize + result.backingStorageSize) / 1048576));
      }
    };
  });
}

let refused = 0;
async function ask(url) {
  for (let go = 1; ; go++) {
    try {
      const res = await fetch(place(url), { redirect: "manual", headers: { "user-agent": "exhbt-deploy-check" }, signal: AbortSignal.timeout(30_000) });
      const html = (res.headers.get("content-type") ?? "").includes("text/html") ? await res.text() : "";
      if (res.status === 503) refused++;
      // A new version takes some seconds to reach every place, so a page that errs is asked again.
      if (res.status < 500 || go === TRIES) return { status: res.status, to: res.headers.get("location"), html };
    } catch (e) {
      if (go === TRIES) return { status: 0, to: null, html: "", why: String(e?.cause?.code ?? e?.name ?? e) };
    }
    await wait(go * (BUILT ? 500 : 4000));
  }
}

function follow(link, page) {
  let url;
  try {
    url = new URL(link.replaceAll("&amp;", "&"), page);
  } catch {
    return;
  }
  url.hash = "";
  if (![WWW, APP].includes(url.host) || LEAVE.test(url.pathname)) return;
  url.protocol = "https:";
  const at = url.toString();
  if (from.has(at) || from.size >= MOST) return;
  from.set(at, page);
  queue.push(at);
}

async function work() {
  for (;;) {
    const url = queue.shift();
    if (!url) return;
    const a = await ask(url);
    answers.set(url, a);
    if (a.to) follow(a.to, url);
    for (const m of a.html.matchAll(/<a\b[^>]*?\shref="([^"]+)"/g)) follow(m[1], url);
  }
}

if (BUILT) await serve();
while (queue.length) await Promise.all(Array.from({ length: Math.min(AT_ONCE, queue.length) }, work));
let heavy = false;
for (const [host, port] of BUILT ? Object.entries(HERE) : []) {
  const mb = await memory(port).catch((e) => e.message);
  // A check that couldn't read the memory has checked nothing, so that fails too.
  if (!(mb <= MEMORY)) heavy = true;
  console.log(typeof mb === "number" ? `${host}: the program keeps ${mb} MB of memory after those pages (at most ${MEMORY}).` : `${host}: the memory couldn't be read (${mb}).`);
}
stop();

const all = [...answers];
const bad = all.filter(([, a]) => a.status === 0 || a.status === 404 || a.status >= 500);
const away = all.filter(([, a]) => a.status === 403 || a.status === 429);
for (const [url, a] of bad) console.log(`${a.status || a.why}  ${url}\n     linked from ${from.get(url)}`);
if (away.length) console.log(`${away.length} turned this check away (403 or 429), so nothing is known about them: ${away.slice(0, 3).map(([url]) => url).join(", ")}`);
console.log(`${all.length} pages asked, ${bad.length} at fault.`);
if (refused) console.log(`${refused} answers on the way were a 503, which on the live site means that the Worker ran out of memory or time.`);
// A walk that found almost nothing has checked nothing, whatever the reason.
if (all.length < 20) console.log("Fewer than twenty pages were found, so this says nothing about the site.");
process.exit(bad.length || heavy || refused || all.length < 20 ? 1 : 0);
