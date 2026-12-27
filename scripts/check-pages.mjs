/**
 * Asks for every page a stranger can reach by pressing links: from Home, Log in, Create an account and the start, through every
 * link to our own two hosts. It fails when a page answers 500 or more, or not at all, or when a link on our pages leads nowhere (404).
 *
 *   npm run check:built   asks the built Worker (npm run build:worker), run on this machine as Cloudflare runs it, with the live
 *                         switches and no keys. It stands in the deploy between the build and the upload, so a release with a
 *                         broken page never goes out.
 *   npm run check:live    asks the live site, by hand after a deploy. Cloudflare turns GitHub's machines away with a 403, so it
 *                         can't be a step of the deploy.
 *
 * From 24 to 25 December 2026 the example's four projects answered 500 on the live site for a day. A test on a finished build
 * couldn't see it, because Next serves the copy the build made and hides the failure behind it. Our own copies at Cloudflare's edge
 * could hide one too (decision 0064), so a page that comes as an old copy is asked for again in a way that has it drawn.
 *
 * On 27 December about one request in seven got Cloudflare's error 1102, because the program had outgrown the 128 MB it may use.
 * This check asked such a page again and saw nothing. So the built Worker's memory is read after all those pages, and has a limit;
 * what a drawing leaves behind for good is measured too, and that a stranger gets a finished copy (decision 0064); and on the live
 * site every 503 on the way is counted and told.
 *
 * It never opens a person's own address, signs nobody in, sends no form and runs no script, so on the live site it adds nothing
 * to the page views.
 */
import { spawn } from "node:child_process";

const BUILT = process.argv.includes("--built");
const WWW = "www.exhbt.co.uk", APP = "app.exhbt.co.uk";
/** On app, what strangers get copies of. Asked for by itself too, so that no switch can take the link to it away. */
const APPS = ["/login", "/login/new", "/build"];
const START = [`https://${WWW}/`, ...APPS.map((path) => `https://${APP}${path}`)];
/** On www, what is drawn for everybody all the same: which page /start is depends on where the visitor comes from. */
const ALWAYS_DRAWN = ["/start"];
const MOST = 200, AT_ONCE = BUILT ? 4 : 6, TRIES = 3;
/** In MB, for what the program keeps. The rest of the 128 is for what a busy minute adds: many pages at once, uploads and pictures. */
const MEMORY = 80;
/** In KB, for what one drawing of a page leaves in the memory for good. Most leave about 5. The ones Next kept left 80 to 210. */
const LEAVES = 40, DRAWN = 40;
/** What is drawn that often, for each host: a page of each kind, with the address that isn't there. */
const WORN = { [WWW]: ["/", "/legal/privacy", "/what-is-an-exhbt", "/no-such-page"], [APP]: ["/login", "/no-such-page"] };
/** Where the built Worker answers for each host, on this machine. */
const HERE = { [WWW]: 8788, [APP]: 8789 };
/** Addresses that do something, and files. */
const LEAVE = /^\/(api|auth|_next|r|cdn-cgi)(\/|$)|\.(png|jpe?g|svg|ico|pdf|xml|txt|webmanifest)$/i;

const queue = [...START], from = new Map(START.map((url) => [url, "this check"])), answers = new Map();
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const place = (url) => {
  if (!BUILT) return url;
  const at = new URL(url);
  return `http://localhost:${HERE[at.host]}${at.pathname}${at.search}`;
};

/**
 * The built Worker, once for each host. Its database's address leads nowhere, so nothing real can be read or changed. The kind of
 * portfolio is a secret on the live site, and Home's buttons go by it. Each has a cache of its own, or one write in a hundred is lost.
 */
const workers = [];
async function serve() {
  for (const [host, port] of Object.entries(HERE)) {
    const args = ["dev", "--local", "--host", host, "--port", String(port), "--inspector-port", String(port + 1000), "--persist-to", `.wrangler/check-${port}`];
    const vars = ["NEXT_PUBLIC_SUPABASE_URL:http://127.0.0.1:9", "EXHBT_PORTFOLIO:page"].flatMap((v) => ["--var", v]);
    const w = spawn("node_modules/.bin/wrangler", [...args, ...vars, "--show-interactive-dev-session=false"], {
      detached: true,
      stdio: ["ignore", "pipe", "pipe"],
      // Without WRITE_LOGS a picture of the memory goes into a file of a hundred MB.
      env: { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false", WRANGLER_WRITE_LOGS: "false" },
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

/** The memory the built Worker keeps, in bytes, read the way a browser's own tools read a page's. */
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
        done(result.usedSize + result.backingStorageSize);
      }
    };
  });
}

const here = (host, path, headers = {}) => fetch(`http://localhost:${HERE[host]}${path}`, { redirect: "manual", headers: { "user-agent": "exhbt-deploy-check", ...headers }, signal: AbortSignal.timeout(30_000) });

/** What is wrong with the built Worker besides its pages: its memory, what drawing leaves behind, and who gets a copy. */
async function faults(host) {
  const wrong = [], port = HERE[host], before = await memory(port), mb = Math.round(before / 1048576);
  console.log(`${host}: the program keeps ${mb} MB of memory after those pages (at most ${MEMORY}).`);
  if (mb > MEMORY) wrong.push(`${host} keeps too much memory.`);
  // With a cookie nobody else has, each is drawn. The first few also fill what the program keeps for the next.
  const draw = async (path, times) => {
    for (let n = 0; n < times; n++) await (await here(host, path, { cookie: "drawn=1" })).text();
  };
  for (const path of WORN[host]) await draw(path, 5);
  let was = await memory(port);
  // Each by itself: one page that loses 130 KB is lost among three that don't.
  for (const path of WORN[host]) {
    await draw(path, DRAWN);
    const is = await memory(port), each = Math.round((is - was) / 1024 / DRAWN);
    was = is;
    console.log(`${host}${path}: ${each} KB stay behind each time it is drawn (at most ${LEAVES}).`);
    if (each > LEAVES) wrong.push(`${host}${path} loses memory with each drawing.`);
  }
  return [...wrong, ...(await shared(host))];
}

/** What is wrong with the copies: every public page has one, whole, for the second stranger who asks, and somebody with a cookie none. */
async function shared(host) {
  const wrong = [];
  let had = 0;
  for (const [url, { status, html }] of answers) {
    const at = new URL(url), path = at.pathname + at.search;
    if (at.host !== host || status !== 200 || !html) continue;
    if (host === APP ? !APPS.includes(path) : ALWAYS_DRAWN.includes(at.pathname) || !/^(\?look=[a-z0-9]+)?$/.test(at.search)) continue;
    const copy = await here(host, path), words = await copy.text();
    if (!copy.headers.has("x-exhbt-copy")) wrong.push(`${url} is drawn for everybody who asks. Give it a copy in PAGES (lib/edge-copies.ts), or name it in ALWAYS_DRAWN here.`);
    else if (copy.status !== 200 || Math.abs(words.length - html.length) > 500) wrong.push(`${url}: the copy isn't the page (${words.length} letters, and ${html.length} when it was drawn).`);
    else had++;
  }
  const first = WORN[host][0], drawn = await here(host, first, { cookie: "drawn=1" }), copy = await here(host, first);
  await Promise.all([drawn.text(), copy.text()]);
  if (drawn.headers.has("x-exhbt-copy")) wrong.push(`${host}${first}: somebody with a cookie got a copy.`);
  if (copy.headers.get("cache-control") !== drawn.headers.get("cache-control")) wrong.push(`${host}${first}: the copy tells a browser to keep it, and the page doesn't.`);
  // A search engine finds the title at the top of the page, and a press on a link gets a part of one. Neither may get a person's copy.
  for (const [who, headers, right] of [
    ["a robot", { "user-agent": "Twitterbot/1.0" }, (type, words) => type.includes("text/html") && words.slice(0, words.indexOf("</head>")).includes("<title>")],
    ["a press on a link", { rsc: "1" }, (type, words) => type.includes("text/x-component") && words.length > 0],
  ]) {
    const path = host === WWW ? "/pricing" : "/login", answered = [];
    for (const go of [1, 2]) {
      const res = await here(host, path, headers), words = await res.text();
      answered.push(right(res.headers.get("content-type") ?? "", words) && (go === 1 || res.headers.has("x-exhbt-copy")) ? words.length : `not right the ${go === 1 ? "first" : "second"} time`);
    }
    if (answered.some((a) => typeof a === "string") || Math.abs(answered[0] - answered[1]) > 500) wrong.push(`${host}${path}, for ${who}: ${answered.join(", ")}.`);
  }
  console.log(`${host}: ${had} public pages come as a copy the second time.`);
  return wrong;
}

let refused = 0, copies = 0;
async function ask(url) {
  // Somebody with a cookie is always drawn for.
  let who = {};
  for (let go = 1; ; go++) {
    try {
      const res = await fetch(place(url), { redirect: "manual", headers: { "user-agent": "exhbt-deploy-check", ...who }, signal: AbortSignal.timeout(30_000) });
      const html = (res.headers.get("content-type") ?? "").includes("text/html") ? await res.text() : "", age = res.headers.get("x-exhbt-copy");
      if (res.status === 503) refused++;
      if (age !== null) copies++;
      if (Number(age) > 60) {
        who = { cookie: "drawn=1" };
        go--;
        continue;
      }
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
const wrong = [];
// A check that couldn't read the memory has checked nothing, so that is a fault too.
for (const host of BUILT ? Object.keys(HERE) : []) wrong.push(...(await faults(host).catch((e) => [`${host}: the memory couldn't be read (${e.message}).`])));
stop();

const all = [...answers];
const bad = all.filter(([, a]) => a.status === 0 || a.status === 404 || a.status >= 500);
const away = all.filter(([, a]) => a.status === 403 || a.status === 429);
for (const [url, a] of bad) console.log(`${a.status || a.why}  ${url}\n     linked from ${from.get(url)}`);
if (away.length) console.log(`${away.length} turned this check away (403 or 429), so nothing is known about them: ${away.slice(0, 3).map(([url]) => url).join(", ")}`);
console.log(`${all.length} pages asked, ${bad.length} at fault${copies ? `, ${copies} answered with a copy` : ""}.`);
for (const w of wrong) console.log(w);
if (refused) console.log(`${refused} answers on the way were a 503, which on the live site means that the Worker ran out of memory or time.`);
// A walk that found almost nothing has checked nothing, whatever the reason.
if (all.length < 20) console.log("Fewer than twenty pages were found, so this says nothing about the site.");
process.exit(bad.length || wrong.length || refused || all.length < 20 ? 1 : 0);
