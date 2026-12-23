import { exec, execSync, spawn, type ChildProcess } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { chromium, test } from "@playwright/test";

// Throwaway (break-off): the site before the start, and with it, both built as the live site is. Prints; asserts nothing.
const BASE = "58056b03a077d7fb8ce065882f3701218c1b2e91";
const root = process.cwd();
const dirs = { old: join(root, "..", "zzold"), new: join(root, "..", "zznew") } as const;
type Which = keyof typeof dirs;
const say = (s: string) => console.log(s.split("\n").map((l) => `ZZ| ${l}`).join("\n"));
const sh = (c: string, cwd = root) => execSync(c, { cwd, encoding: "utf8", maxBuffer: 1 << 28 });

const LIVE = { NODE_ENV: "production", EXHBT_PUBLIC: "1", NEXT_TELEMETRY_DISABLED: "1", NEXT_PUBLIC_SUPABASE_URL: "", NEXT_PUBLIC_SUPABASE_ANON_KEY: "", EXHBT_TEST_BUILD: "", NEXT_DIST_DIR: "" };
const cleanEnv = () => { const e = { ...process.env } as Record<string, string>; for (const k of Object.keys(e)) if (/^(EXHBT_|STRIPE_|NEXT_|E2E_|npm_)/.test(k)) delete e[k]; return e; };

function buildAs(which: Which): Promise<string> {
  return new Promise((res) => {
    exec("npx next build", { cwd: dirs[which], env: { ...cleanEnv(), ...LIVE, NODE_OPTIONS: "--max-old-space-size=4096" }, maxBuffer: 1 << 28 }, (err, out, errOut) => res(`${err ? `EXIT ${err.code}\n${errOut.slice(-3000)}\n` : ""}${out}`));
  });
}

const size = (dir: string, files: string[]) => {
  let raw = 0, gz = 0;
  for (const f of new Set(files)) { const b = readFileSync(join(dir, ".next", f)); raw += b.length; gz += gzipSync(b).length; }
  return { raw, gz };
};

test("both builds, side by side", async () => {
  test.setTimeout(1_800_000);
  say(`cpus ${sh("nproc").trim()} mem ${sh("free -m | awk '/^Mem/ {print $2}'").trim()}`);
  sh(`git fetch -q --depth=1 origin ${BASE}`);
  sh(`git worktree add -q --detach ${dirs.old} ${BASE}`);
  sh(`git worktree add -q --detach ${dirs.new} HEAD`);
  for (const w of ["old", "new"] as const) {
    sh(`cp -al ${root}/node_modules ${dirs[w]}/node_modules`);
    const cfg = join(dirs[w], "next.config.ts");
    writeFileSync(cfg, readFileSync(cfg, "utf8").replace("const nextConfig: NextConfig = {", "const nextConfig: NextConfig = {\n  typescript: { ignoreBuildErrors: true }, eslint: { ignoreDuringBuilds: true },"));
  }
  const t0 = Date.now();
  const [oldOut, newOut] = await Promise.all([buildAs("old"), buildAs("new")]);
  say(`builds took ${Math.round((Date.now() - t0) / 1000)}s`);
  say("== OLD ==\n" + oldOut.slice(oldOut.indexOf("Route (app)") >= 0 ? oldOut.indexOf("Route (app)") : -4000));
  say("== NEW ==\n" + newOut.slice(newOut.indexOf("Route (app)") >= 0 ? newOut.indexOf("Route (app)") : -4000));

  const read = (w: Which, f: string) => JSON.parse(readFileSync(join(dirs[w], ".next", f), "utf8"));
  // What is made once and kept.
  const kept = (w: Which) => new Set(Object.keys(read(w, "prerender-manifest.json").routes));
  const [ko, kn] = [kept("old"), kept("new")];
  say(`kept only in old: ${[...ko].filter((r) => !kn.has(r)).join(" ") || "none"}`);
  say(`kept only in new: ${[...kn].filter((r) => !ko.has(r)).join(" ") || "none"}`);
  say(`kept in both: ${[...ko].filter((r) => kn.has(r)).join(" ")}`);

  // First-load files of every page, from the build's own list.
  const pages = (w: Which) => read(w, "app-build-manifest.json").pages as Record<string, string[]>;
  const [po, pn] = [pages("old"), pages("new")];
  const layoutsOf = (p: Record<string, string[]>, page: string) => {
    const parts = page.split("/").slice(1, -1); const files: string[] = [];
    for (let i = 0; i <= parts.length; i++) files.push(...(p[`/${[...parts.slice(0, i), "layout"].join("/")}`.replace("//", "/")] ?? []));
    return files;
  };
  const rootFiles = (w: Which) => (read(w, "build-manifest.json").rootMainFiles as string[]);
  const row = (w: Which, p: Record<string, string[]>, page: string) => {
    if (!p[page]) return null;
    const all = [...rootFiles(w), ...layoutsOf(p, page), ...p[page]!];
    return { js: size(dirs[w], all.filter((f) => f.endsWith(".js"))), css: size(dirs[w], all.filter((f) => f.endsWith(".css"))) };
  };
  say("page | js gz old new diff | js raw diff | css gz old new diff | css raw old new diff");
  for (const page of [...new Set([...Object.keys(po), ...Object.keys(pn)])].filter((k) => k.endsWith("/page")).sort()) {
    const a = row("old", po, page), b = row("new", pn, page);
    if (!a || !b) { say(`${page} | ${a ? "only old" : "only new"} ${JSON.stringify(a ?? b)}`); continue; }
    say(`${page} | ${a.js.gz} ${b.js.gz} ${b.js.gz - a.js.gz} | ${b.js.raw - a.js.raw} | ${a.css.gz} ${b.css.gz} ${b.css.gz - a.css.gz} | ${a.css.raw} ${b.css.raw} ${b.css.raw - a.css.raw}`);
  }
  for (const w of ["old", "new"] as const) {
    const css = join(dirs[w], ".next/static/css"); if (existsSync(css)) say(`${w} css files: ${readdirSync(css).map((f) => `${f}:${statSync(join(css, f)).size}`).join(" ")}`);
    const mw = join(dirs[w], ".next/server/middleware.js"); if (existsSync(mw)) say(`${w} middleware.js ${statSync(mw).size}`);
    say(`${w} middleware matcher ${JSON.stringify(read(w, "server/middleware-manifest.json").middleware?.["/"]?.matchers ?? null)}`);
  }
});

const servers: ChildProcess[] = [];
test.afterAll(() => { for (const s of servers) try { process.kill(-s.pid!, "SIGKILL"); } catch {} });

test("the public pages of both, asked for and read", async () => {
  test.setTimeout(900_000);
  const ports = { old: 3401, new: 3402 } as const;
  for (const w of ["old", "new"] as const) {
    const s = spawn("npx", ["next", "start", "-p", String(ports[w])], { cwd: dirs[w], detached: true, stdio: "ignore", env: { ...cleanEnv(), ...LIVE, EXHBT_COOKIE_SECRET: "zz-secret", EXHBT_PORTFOLIO: "page" } });
    servers.push(s);
  }
  for (const w of ["old", "new"] as const) for (let i = 0; i < 60; i++) { try { const r = await fetch(`http://localhost:${ports[w]}/icon.svg`); if (r.ok) break; } catch {} await new Promise((r) => setTimeout(r, 1000)); }
  const norm = (h: string) => h.replace(/\/_next\/static\/[^"'\\ )]+/g, "CHUNK").replace(/"b":"[^"]+"/g, '"b":"B"').replace(/\\"b\\":\\"[^"\\]+\\"/g, "B").replace(/nonce="[^"]*"/g, "");
  const textOf = (h: string) => h.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<style[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, "\n").replace(/&nbsp;/g, " ").split("\n").map((s) => s.trim()).filter(Boolean);
  const paths = ["/", "/pricing", "/legal/privacy", "/legal/terms", "/legal/cookies", "/legal/nope", "/login", "/login/new", "/login/forgot", "/start", "/universities", "/what-is-an-exhbt", "/how-to-read-an-exhbt", "/build", "/build?pass=abc", "/build/x", "/api/build/state", "/api/build/link", "/api/build/event", "/admin", "/admin/try", "/api/admin/try", "/robots.txt", "/sitemap.xml", "/api/username/check?name=abc", "/portfolio", "/exhbts/new", "/exhbts", "/account", "/roadmap/new", "/nowhere"];
  for (const p of paths) {
    const got: Record<string, { s: number; h: Record<string, string>; t: string }> = {};
    for (const w of ["old", "new"] as const) {
      const r = await fetch(`http://localhost:${ports[w]}${p}`, { redirect: "manual" });
      const h: Record<string, string> = {}; r.headers.forEach((v, k) => { if (!/^(date|connection|keep-alive|etag|content-length|transfer-encoding)$/.test(k)) h[k] = v; });
      got[w] = { s: r.status, h, t: await r.text() };
    }
    const [a, b] = [got.old!, got.new!];
    const heads = [...new Set([...Object.keys(a.h), ...Object.keys(b.h)])].filter((k) => a.h[k] !== b.h[k]).map((k) => `${k}: ${a.h[k] ?? "-"} => ${b.h[k] ?? "-"}`);
    const [ta, tb] = [textOf(a.t), textOf(b.t)];
    const lost = ta.filter((l) => !tb.includes(l)), gained = tb.filter((l) => !ta.includes(l));
    say(`${p} status ${a.s}/${b.s} bytes ${a.t.length}/${b.t.length} same-html ${norm(a.t) === norm(b.t)} same-words ${ta.join("\n") === tb.join("\n")}${heads.length ? `\n   heads: ${heads.join(" ;; ").slice(0, 900)}` : ""}${lost.length || gained.length ? `\n   lost: ${lost.join(" / ").slice(0, 600)}\n   gained: ${gained.join(" / ").slice(0, 600)}` : ""}`);
  }
  for (const p of ["/legal/privacy", "/legal/terms", "/", "/pricing"]) for (const w of ["old", "new"] as const) {
    const ms: number[] = [];
    for (let i = 0; i < 60; i++) { const t = performance.now(); await (await fetch(`http://localhost:${ports[w]}${p}`)).text(); ms.push(performance.now() - t); }
    ms.sort((x, y) => x - y); say(`time ${w} ${p} median ${ms[30]!.toFixed(1)}ms p90 ${ms[54]!.toFixed(1)}ms`);
  }

  // What the browser fetches, and what a press on Privacy in the foot waits for.
  const browser = await chromium.launch();
  for (const w of ["old", "new"] as const) {
    for (const p of ["/", "/pricing", "/login", "/legal/privacy", "/start"]) {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      const page = await ctx.newPage();
      const cdp = await ctx.newCDPSession(page); await cdp.send("Network.enable");
      const kinds = new Map<string, string>(), tally: Record<string, number> = {}; const asked: string[] = [];
      cdp.on("Network.responseReceived", (e) => { const u = new URL(e.response.url); kinds.set(e.requestId, u.searchParams.has("_rsc") ? "rsc" : u.pathname.endsWith(".css") ? "css" : u.pathname.endsWith(".js") ? "js" : e.type === "Font" ? "font" : e.type === "Image" ? "img" : e.type === "Document" ? "html" : "other"); if (u.searchParams.has("_rsc")) asked.push(`${u.pathname}(${e.response.headers["x-nextjs-prerender"] ? "kept" : "made"},${e.response.headers["Cache-Control"] ?? e.response.headers["cache-control"] ?? ""})`); });
      cdp.on("Network.loadingFinished", (e) => { const k = kinds.get(e.requestId); if (k) tally[k] = (tally[k] ?? 0) + e.encodedDataLength; });
      await page.goto(`http://localhost:${ports[w]}${p}`, { waitUntil: "networkidle" });
      await page.evaluate(() => scrollTo(0, document.body.scrollHeight)); await page.waitForTimeout(1500);
      say(`fetched ${w} ${p} ${JSON.stringify(tally)} prefetched ${[...new Set(asked)].join(" ")}`);
      await ctx.close();
    }
    for (const wait of [0, 300]) {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      const page = await ctx.newPage();
      await page.goto(`http://localhost:${ports[w]}/pricing`, { waitUntil: "networkidle" });
      await page.evaluate(() => scrollTo(0, document.body.scrollHeight)); await page.waitForTimeout(2500);
      const cdp = await ctx.newCDPSession(page); await cdp.send("Network.enable");
      if (wait) await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: wait, downloadThroughput: 1_000_000, uploadThroughput: 500_000 });
      for (const name of ["Privacy", "Terms"]) {
        const t = Date.now();
        await page.getByRole("contentinfo").getByRole("link", { name, exact: true }).click();
        await page.getByRole("heading", { level: 1, name: name === "Privacy" ? "Privacy policy" : /terms/i }).waitFor({ timeout: 20_000 });
        say(`press ${w} ${name} with ${wait}ms latency: ${Date.now() - t}ms`);
        await page.evaluate(() => scrollTo(0, document.body.scrollHeight)); await page.waitForTimeout(2500);
      }
      await ctx.close();
    }
  }
  await browser.close();
});
