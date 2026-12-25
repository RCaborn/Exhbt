/**
 * Asks the live site for every page a stranger can reach by pressing links: from Home, through every link to our own two hosts.
 * The last step of a deploy (.github/workflows/deploy.yml), and `npm run check:live` by hand.
 *
 * It fails when a page answers 500 or more, or when a link on our pages leads nowhere (404). From 24 to 25 December 2026 the
 * example's four projects answered 500 for a day, and neither the tests nor the health page could see it.
 *
 * It never opens a person's own address, signs nobody in, sends no form and runs no script, so it adds nothing to the page
 * views. A 403 or a 429 is Cloudflare turning a robot away: it is said, and isn't a fault of ours.
 */
const START = process.argv[2] ?? "https://www.exhbt.co.uk/";
const HOSTS = new Set(["www.exhbt.co.uk", "app.exhbt.co.uk", new URL(START).host]);
const MOST = 200, AT_ONCE = 6, TRIES = 3;
/** Addresses that do something, and files. */
const LEAVE = /^\/(api|auth|_next|r|cdn-cgi)(\/|$)|\.(png|jpe?g|svg|ico|pdf|xml|txt|webmanifest)$/i;

const queue = [START], from = new Map([[START, "the start"]]), answers = new Map();
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

async function ask(url) {
  for (let go = 1; ; go++) {
    try {
      const res = await fetch(url, { redirect: "manual", headers: { "user-agent": "exhbt-deploy-check" }, signal: AbortSignal.timeout(30_000) });
      const html = (res.headers.get("content-type") ?? "").includes("text/html") ? await res.text() : "";
      // A new version takes some seconds to reach every place, so a page that errs is asked again.
      if (res.status < 500 || go === TRIES) return { status: res.status, to: res.headers.get("location"), html };
    } catch (e) {
      if (go === TRIES) return { status: 0, to: null, html: "", why: String(e?.cause?.code ?? e?.name ?? e) };
    }
    await wait(go * 4000);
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
  const at = url.toString();
  if (url.protocol !== "https:" && url.host !== new URL(START).host) return;
  if (!HOSTS.has(url.host) || LEAVE.test(url.pathname) || from.has(at) || from.size >= MOST) return;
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
while (queue.length) await Promise.all(Array.from({ length: Math.min(AT_ONCE, queue.length) }, work));

const all = [...answers], bad = all.filter(([, a]) => a.status === 0 || a.status === 404 || a.status >= 500), away = all.filter(([, a]) => a.status === 403 || a.status === 429);
for (const [url, a] of bad) console.log(`${a.status || a.why}  ${url}\n     linked from ${from.get(url)}`);
if (away.length) console.log(`${away.length} turned this check away (403 or 429), so nothing is known about them: ${away.slice(0, 3).map(([url]) => url).join(", ")}`);
console.log(`${all.length} pages asked, ${bad.length} at fault.`);
process.exit(bad.length ? 1 : 0);
