import { exec, execSync, spawn, type ChildProcess } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium, test, type BrowserContext, type Page } from "@playwright/test";

// Throwaway (break-off): the same steps on the site before the start and with it, both built for tests; what differs is printed. Asserts nothing.
const BASE = "609a7e0aef0f0834fa56bdfe143730095b5abe33";
const root = process.cwd();
const dirs = { old: join(root, "..", "zzold"), new: join(root, "..", "zznew") } as const;
const PORTS = { old: 3601, new: 3602 } as const;
type W = "old" | "new"; const BOTH = ["old", "new"] as const;
const say = (s: string) => console.log(s.split("\n").map((l) => `ZZ| ${l}`).join("\n"));
const sh = (c: string, cwd = root) => execSync(c, { cwd, encoding: "utf8", maxBuffer: 1 << 28 });
const cleanEnv = () => { const e = { ...process.env } as Record<string, string>; for (const k of Object.keys(e)) if (/^(EXHBT_|STRIPE_|NEXT_|E2E_|npm_)/.test(k)) delete e[k]; return { ...e, NODE_ENV: "production", EXHBT_TEST_BUILD: "1", NEXT_TELEMETRY_DISABLED: "1", NEXT_DIST_DIR: ".next-e2e", EXHBT_PER_IP_PER_DAY: "1000", EXHBT_PV_PER_MINUTE: "100000", EXHBT_LOGINS_PER_HOUR: "1000", EXHBT_FILE_READS_PER_DAY: "1000", STRIPE_SECRET_KEY: "sk_test_dummy", STRIPE_WEBHOOK_SECRET: "whsec_test", STRIPE_PRICE_PREMIUM: "p", STRIPE_PRICE_MAX: "m", EXHBT_EDITOR: "page", EXHBT_REFERRALS_TEST: "1", EXHBT_STRIPE_CANCEL_TEST: "1" }; };
const clean = (s: string) => s.replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g, "<id>").replace(/localhost(:|%3A)\d+/g, "<host>").replace(/\d{4}-\d\d-\d\dT[\d:.]+Z?/g, "<time>").replace(/\b\d{12,}\b/g, "<n>").replace(/zz(old|new)/g, "<w>");
const servers: ChildProcess[] = [];
test.afterAll(() => { for (const s of servers) try { process.kill(-s.pid!, "SIGKILL"); } catch {} });

/** What a page says and holds, without the ids React makes up. */
const snap = (p: Page) => p.evaluate(() => {
  const m = document.querySelector("#main") ?? document.body;
  const c = [...m.querySelectorAll<HTMLElement>("button,input,textarea,a[href]")].filter((e) => e.getClientRects().length).map((e) => `${e.tagName} "${e.getAttribute("aria-label") ?? e.textContent}" ${(e as HTMLButtonElement).disabled ?? ""} ${e.getAttribute("aria-disabled") ?? ""} ${(e as HTMLInputElement).value ?? ""} ${e.getAttribute("href") ?? ""}`);
  const live = [...document.querySelectorAll("[role=alert],[role=status],[aria-live]")].map((e) => `${e.getAttribute("role")}/${e.getAttribute("aria-live")}:${e.textContent}`).filter((x) => !x.endsWith(":") && !/files? selected$/.test(x));
  const html = m.innerHTML.replace(/\s(id|for|name|aria-describedby|aria-labelledby|aria-controls|popovertarget|style|src|srcset)="[^"]*"/g, "");
  return [(m as HTMLElement).innerText, ...c, ...live, `focus ${document.activeElement?.tagName} ${document.activeElement?.getAttribute("aria-label") ?? ""}`, `HTML ${html}`].join("\n");
});

type Rec = { out: string[]; wire: string[] };
type Step = (p: Page, r: Rec, note: (label: string) => Promise<void>) => Promise<void>;
const FIX = join(root, "evals/figure-pick/fixtures"), F = join(root, "e2e/fixtures");
const buf = (name: string, mimeType: string, text: string | Buffer) => ({ name, mimeType, buffer: Buffer.isBuffer(text) ? text : Buffer.from(text) });
const essay = (n: number, seed = "winter") => Array.from({ length: n }, (_, i) => `${seed}${i % 7 === 0 ? "." : ""} demand rose ${i}% when it froze`).join(" ");
const settle = async (p: Page, ms = 900) => { for (let i = 0; i < 60; i++) { const t = await p.locator("#main").innerText().catch(() => ""); if (!/Reading…|Reading\.\.\.|Uploading|Transcribing/i.test(t)) break; await p.waitForTimeout(250); } await p.waitForTimeout(ms); };
const TYPES: Record<string, string> = { pdf: "application/pdf", png: "image/png", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation" };
const files = (p: Page, f: (string | ReturnType<typeof buf>)[]) => p.locator("#files").setInputFiles(f.map((x) => (typeof x === "string" ? buf(x.split("/").pop()!, TYPES[x.split(".").pop()!] ?? "", readFileSync(x)) : x)));
const draft = (p: Page) => p.getByRole("button", { name: "Draft my write-up" });
const inEditor = async (p: Page, note: (l: string) => Promise<void>, r: Rec) => { await p.waitForURL(/\/exhbts\/[0-9a-f-]{36}\/edit/, { timeout: 40_000 }).catch(() => undefined); r.out.push(`address ${clean(p.url())}`); void note; const doc = await p.request.get("/api/account/export").then((x) => x.json()).then((j: { exhbts: { doc: unknown; status?: string }[] }) => JSON.stringify(j.exhbts.map((e) => e.doc))).catch((e: Error) => `no export ${e.message}`); r.out.push(`stored ${clean(doc)}`); };

const STEPS: Record<string, Step> = {
  "every kind of file": async (p, r, note) => {
    await files(p, [buf("notes.txt", "text/plain", essay(60)), buf("log.md", "text/markdown", "# Log\n\n" + essay(40)), buf("data.csv", "text/csv", "a,b\n1,2\n3,4"), `${FIX}/15-word-chart-picture.docx`, `${FIX}/16-pptx-chart-and-photo.pptx`, `${F}/report-with-chart.pdf`, `${F}/scan-report.pdf`, `${FIX}/17-uploaded-pictures-poster.png`, buf("photo.heic", "image/heic", "not a picture"), buf("old.doc", "application/msword", "x"), buf("all.zip", "application/zip", "PK"), buf("noend", "", "hello there"), buf("empty.txt", "text/plain", ""), buf("broken.pdf", "application/pdf", "%PDF-1.4 broken"), buf("broken.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "PK broken"), buf("strange.gif", "image/gif", "GIF89a")]);
    await settle(p, 2500); await note("added");
    const names = await p.getByRole("button", { name: /^Remove / }).evaluateAll((b) => b.map((x) => x.getAttribute("aria-label")!));
    for (const n of names) { await p.getByRole("button", { name: n, exact: true }).first().click(); await p.waitForTimeout(150); r.out.push(`${n}: ${await p.locator("#main").innerText()}`); }
    await note("all removed");
  },
  "a scan and a photo, read and kept unread": async (p, r, note) => {
    await files(p, [`${F}/scan-report.pdf`, `${FIX}/17-uploaded-pictures-poster.png`, `${FIX}/17-uploaded-pictures-desk.png`]); await settle(p, 1500); await note("asked");
    const g = p.getByRole("group", { name: /^Read / }); r.out.push(`asks ${await g.count()}`);
    await g.nth(0).getByRole("button").first().click(); await settle(p); await note("scan read");
    await g.nth(0).getByRole("button").first().click(); await settle(p); await note("photo read");
    await g.nth(0).getByRole("button").nth(1).click(); await settle(p); await note("other kept unread");
    await draft(p).click(); await inEditor(p, note, r);
  },
  "removed while it reads": async (p, r, note) => {
    await p.route("**/api/files/transcribe", async (x) => { await new Promise((f) => setTimeout(f, 2500)); await x.continue(); });
    await files(p, [`${F}/scan-report.pdf`, buf("keep.txt", "text/plain", essay(50))]); await settle(p); 
    await p.getByRole("group", { name: /^Read / }).getByRole("button").first().click(); await p.waitForTimeout(400); await note("reading");
    await p.getByRole("button", { name: "Remove scan-report.pdf" }).click(); await p.waitForTimeout(300); await note("removed"); await p.waitForTimeout(3500); await note("after the answer");
    await files(p, [`${F}/report-long-text.pdf`]); await p.getByRole("button", { name: "Remove report-long-text.pdf" }).click(); await p.waitForTimeout(3500); await note("long one removed at once");
    await files(p, [buf("keep.txt", "text/plain", essay(50))]); await settle(p); await note("the same file twice");
  },
  "too big, too many": async (p, r, note) => {
    await files(p, [buf("huge.pdf", "application/pdf", Buffer.alloc(16 * 1024 * 1024 + 1, 0x20)), buf("just-over.txt", "text/plain", Buffer.alloc(10 * 1024 * 1024 + 1, 0x61)), buf("at-two.txt", "text/plain", essay(60000))]); await settle(p, 2500); await note("big");
    for (const n of ["huge.pdf", "just-over.txt", "at-two.txt"]) await p.getByRole("button", { name: `Remove ${n}` }).click();
    await files(p, Array.from({ length: 24 }, (_, i) => buf(`part-${i}.txt`, "text/plain", essay(300, `w${i}`)))); await settle(p, 2500); await note("24 files");
    await draft(p).click(); await p.waitForTimeout(6000); r.out.push(`address ${clean(p.url())}`); if (p.url().includes("/exhbts/new")) await note("answer to 24 files"); else await inEditor(p, note, r);
  },
  "pressed twice, notes and a link": async (p, r, note) => {
    await p.getByLabel("Notes (optional)").fill(essay(3)); await note("a few words");
    await p.getByLabel("Notes (optional)").fill(essay(30)); await p.getByLabel("Link to the work (optional)").fill(" https://example.com/work?a=1#b "); await note("enough words");
    await draft(p).dblclick(); await p.keyboard.press("Enter").catch(() => undefined); await inEditor(p, note, r);
  },
  "links it may refuse": async (p, r, note) => {
    await p.getByLabel("Notes (optional)").fill(essay(30));
    for (const link of ["not a link", "javascript:alert(1)", "example.com", "ftp://example.com", `https://example.com/${"a".repeat(3000)}`]) { await p.getByLabel("Link to the work (optional)").fill(link); await p.route("**/api/exhbts/draft", async (x) => { const res = await x.fetch(); r.out.push(`link ${link.slice(0, 30)}: ${res.status()} ${clean(await res.text()).slice(0, 300)}`); await x.fulfill({ status: 500, json: { error: "held" } }); }); await (await draft(p).isVisible() ? draft(p) : p.getByRole("button", { name: "Try again" })).click(); await p.waitForTimeout(1500); await p.unroute("**/api/exhbts/draft"); }
    await note("after five links");
  },
  "the draft fails": async (p, r, note) => {
    await files(p, [`${F}/report-with-chart.pdf`, buf("n.txt", "text/plain", essay(50))]); await settle(p, 2000);
    const answers: [string, (x: import("@playwright/test").Route) => Promise<void>][] = [["500", (x) => x.fulfill({ status: 500, json: { error: "Words from the server." } })], ["500 with no body", (x) => x.fulfill({ status: 500, body: "" })], ["502 page", (x) => x.fulfill({ status: 502, contentType: "text/html", body: "<h1>Bad gateway</h1>" })], ["429", (x) => x.fulfill({ status: 429, json: { error: "A limit.", upgradeTo: "premium" } })], ["403 with no plan above", (x) => x.fulfill({ status: 403, json: { error: "A limit.", upgradeTo: null } })], ["400", (x) => x.fulfill({ status: 400, json: { error: "Add more." } })], ["200 with no id", (x) => x.fulfill({ status: 200, json: {} })], ["no connection", (x) => x.abort()]];
    for (const [name, how] of answers) { await p.route("**/api/exhbts/draft", how); const again = p.getByRole("button", { name: "Try again" }).locator("visible=true"); await ((await again.count()) ? again.first() : draft(p)).click(); await p.waitForTimeout(1300); await note(name); await p.unroute("**/api/exhbts/draft"); }
    const again = p.getByRole("button", { name: "Try again" }).locator("visible=true"); await ((await again.count()) ? again.first() : draft(p)).click(); await inEditor(p, note, r);
  },
  "the upload fails": async (p, r, note) => {
    let n = 0; await p.route("**/api/files/upload-url", async (x) => { n++; if (n === 1) return x.fulfill({ status: 500, json: { error: "Upload words." } }); if (n === 2) return x.abort(); if (n === 3) return x.fulfill({ status: 200, json: {} }); return x.continue(); });
    for (const f of ["a", "b", "c", "d"]) { await files(p, [buf(`${f}.txt`, "text/plain", essay(40, f))]); await settle(p, 700); } await note("three failed");
    await p.route("**/dev/files/**", (x) => (x.request().method() === "PUT" ? x.abort() : x.continue())); await files(p, [buf("e.txt", "text/plain", essay(40, "e"))]); await settle(p, 900); await note("sent off, then cut"); await p.unroute("**/dev/files/**");
    await draft(p).click(); await inEditor(p, note, r);
  },
  "a PDF with a chart": async (p, r, note) => { await files(p, [`${F}/report-with-chart.pdf`]); await settle(p, 1500); await note("read"); await draft(p).click(); await inEditor(p, note, r); },
  "a Word file and pictures": async (p, r, note) => { await files(p, [`${FIX}/15-word-chart-picture.docx`, `${FIX}/17-uploaded-pictures-sketch.png`]); await settle(p, 1500); await p.getByRole("group", { name: /^Read / }).getByRole("button").nth(1).click(); await settle(p); await note("read"); await draft(p).click(); await inEditor(p, note, r); },
};

test("side by side", async () => {
  test.setTimeout(2_000_000);
  sh(`git fetch -q --depth=1 origin ${BASE}`); sh(`git worktree add -q --detach ${dirs.old} ${BASE}`); sh(`git worktree add -q --detach ${dirs.new} HEAD`);
  for (const w of BOTH) {
    sh(`cp -al ${root}/node_modules ${dirs[w]}/node_modules`);
    const cfg = join(dirs[w], "next.config.ts"); const was = readFileSync(cfg, "utf8");
    const now = was.replace(`if (!isServer) config.optimization.chunkIds = "named";`, `if (!isServer) { config.optimization.chunkIds = "named"; config.plugins.push({ apply: (c: any) => c.hooks.done.tap("zz", (s: any) => require("node:fs").writeFileSync(join(process.cwd(), "zz-stats.json"), JSON.stringify(s.toJson({ all: false, chunks: true, chunkModules: true, dependentModules: true, modules: true, nestedModules: true, ids: true, chunkModulesSpace: 1e6, modulesSpace: 1e6, nestedModulesSpace: 1e6 })))) }); }`);
    say(`${w} config patched: ${now !== was}`); writeFileSync(cfg, now);
  }
  const t0 = Date.now();
  const outs = await Promise.all(BOTH.map((w) => new Promise<string>((res) => exec("npx next build --no-mangling", { cwd: dirs[w], env: { ...cleanEnv(), NODE_OPTIONS: "--max-old-space-size=4096" } as unknown as NodeJS.ProcessEnv, maxBuffer: 1 << 28 }, (err, out, e2) => res(err ? `EXIT ${err.code} ${out.slice(-600)} ${e2.slice(-1500)}` : "ok")))));
  say(`builds took ${Math.round((Date.now() - t0) / 1000)}s: ${outs.join(" / ")}`);
  // What each page's scripts are made of.
  try {
    const held = (w: W) => { const st = JSON.parse(readFileSync(join(dirs[w], "zz-stats.json"), "utf8")) as { chunks: { files: string[]; modules: { name: string; size: number; modules?: { name: string; size: number }[] }[] }[] }; const pages = (JSON.parse(readFileSync(join(dirs[w], ".next-e2e/app-build-manifest.json"), "utf8")) as { pages: Record<string, string[]> }).pages; return (page: string) => { const parts = page.split("/").slice(1, -1), fs = new Set(pages[page] ?? []); for (let i = 0; i <= parts.length; i++) for (const f of pages[`/${[...parts.slice(0, i), "layout"].join("/")}`.replace("//", "/")] ?? []) fs.add(f); const m = new Map<string, number>(); for (const c of st.chunks) if (c.files.some((f) => fs.has(f))) for (const x of c.modules) for (const y of x.modules?.length ? x.modules : [x]) m.set((y.name ?? "(no name)").replace(/^\.\//, "").replace(/ \+ \d+ modules$/, ""), y.size); return m; }; };
    const [a, b] = [held("old"), held("new")];
    for (const page of ["/(marketing)/page", "/(marketing)/what-is-an-exhbt/page", "/(marketing)/pricing/page", "/(portfolio)/p/[username]/[slug]/page", "/(portfolio)/p/[username]/page", "/(app)/login/page", "/(app)/exhbts/new/page", "/(app)/portfolio/page", "/(app)/roadmap/new/page", "/(app)/exhbts/[id]/edit/page"]) {
      const [x, y] = [a(page), b(page)]; const more = [...y].filter(([n]) => !x.has(n)).sort((p, q) => q[1] - p[1]), less = [...x].filter(([n]) => !y.has(n)).sort((p, q) => q[1] - p[1]), grew = [...y].filter(([n, s]) => x.has(n) && Math.abs(s - x.get(n)!) > 120).map(([n, s]) => [n, s - x.get(n)!] as const).sort((p, q) => Math.abs(q[1]) - Math.abs(p[1]));
      say(`made of ${page}: new ${more.slice(0, 14).map(([n, s]) => `${n} ${s}`).join(", ") || "nothing"} || gone ${less.slice(0, 8).map(([n, s]) => `${n} ${s}`).join(", ") || "nothing"} || changed ${grew.slice(0, 10).map(([n, s]) => `${n} ${s > 0 ? "+" : ""}${s}`).join(", ") || "nothing"}`);
    }
  } catch (e) { say(`no list of modules: ${(e as Error).message}`); }
  for (const w of BOTH) servers.push(spawn("npx", ["next", "start", "-p", String(PORTS[w]), "--keepAliveTimeout", "120000"], { cwd: dirs[w], detached: true, stdio: "ignore", env: cleanEnv() as unknown as NodeJS.ProcessEnv }));
  for (const w of BOTH) { let up = false; for (let i = 0; i < 60 && !up; i++) { up = await fetch(`http://localhost:${PORTS[w]}/icon.svg`).then((r) => r.ok, () => false); if (!up) await new Promise((r) => setTimeout(r, 500)); } say(`${w} up: ${up}`); }

  // Addresses a log-in may be sent on to, by plain requests.
  const NEXTS = ["", "/portfolio", "/exhbts/new?start=draft", "/build", "/build?step=make", "/build/", "/buildx", "//evil.example", "/\\evil.example", "https://evil.example", "/%2F%2Fevil.example", "/build//evil.example", "/build?next=//evil.example", "/build?pass=x.y", "/roadmap/new", "/account?a=1#b", "javascript:alert(1)", "/ build", "/BUILD", "/api/build/state", "/admin/try"];
  let same = 0; const odd: string[] = [];
  for (const path of ["/login", "/login/new", "/login/link", "/login/reset", "/login/password", "/check-email", "/auth/callback", "/auth/callback?code=x", "/auth/confirm", "/auth/confirm?token_hash=x&type=email", "/auth/google", "/account", "/admin", "/roadmap", "/start"]) for (const n of NEXTS) {
    const got = await Promise.all(BOTH.map(async (w) => { const r = await fetch(`http://localhost:${PORTS[w]}${path}${n ? `${path.includes("?") ? "&" : "?"}next=${encodeURIComponent(n)}` : ""}`, { redirect: "manual" }); const t = await r.text(); return clean([r.status, r.headers.get("location"), r.headers.get("set-cookie"), r.headers.get("cache-control"), ...[...t.matchAll(/<input[^>]*type="hidden"[^>]*>/g)].map((m) => m[0]).filter((x) => !/ACTION/.test(x)), ...[...t.matchAll(/href="([^"]*)"/g)].map((m) => m[1]).filter((h) => !h!.includes("/_next/")), t.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, "|").replace(/\|+/g, "|")].join("\n")); }));
    if (got[0] === got[1]) same++; else { const [x, y] = got.map((g) => g!.split("\n")); odd.push(`${path} next=${n}: old ${x!.filter((l) => !y!.includes(l)).join(" ~ ").slice(0, 260)} => new ${y!.filter((l) => !x!.includes(l)).join(" ~ ").slice(0, 260)}`); }
  }
  say(`log-in addresses the same: ${same}, different: ${odd.length}${odd.length ? `\n${odd.slice(0, 14).join("\n")}` : ""}`);

  const browser = await chromium.launch(process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {});
  const ctxFor = (w: W): Promise<BrowserContext> => browser.newContext({ baseURL: `http://localhost:${PORTS[w]}`, viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
  // A link name, checked as it is typed, on each plan, with none and with one; and the claim itself.
  const names: Record<W, string[]> = { old: [], new: [] };
  for (const w of BOTH) for (const plan of ["free", "premium", "max", "institutional"]) {
    const c = await ctxFor(w); const r = c.request; await r.get(`/auth/dev?email=zz-${plan}%40example.com&next=/account`); await r.get(`/dev/plan?plan=${plan}&next=/account`);
    for (const turn of ["none", "one"]) {
      if (turn === "one") { const p = await c.newPage(); await p.goto("/portfolio"); await p.waitForTimeout(400); names[w].push(`${plan} export ${clean(await (await r.get("/api/account/export")).text()).slice(0, 400)}`); await p.close(); }
      for (const n of [`zz-${plan}`, "admin", "build", "www", "ab", "a", "UPPER-Case", "has space", "-dash", "x".repeat(40), "", "zoë", "alex-taylor", "free-name-9"]) { const a = await r.get(`/api/username/check?name=${encodeURIComponent(n)}`); const b = await r.get(`/api/username/check?username=${encodeURIComponent(n)}`); names[w].push(`${plan} ${turn} "${n.slice(0, 14)}": ${a.status()} ${await a.text()} / ${b.status()} ${await b.text()}`); }
    }
    await c.close();
  }
  const nd = names.old.map((l, i) => [l, names.new[i]!] as const).filter(([x, y]) => x !== y);
  say(`link names: ${names.old.length} answers, ${nd.length} different ${nd.slice(0, 6).map(([x, y]) => `\n${x.slice(0, 300)}\n=> ${y.slice(0, 300)}`).join("")}`); say(`an answer, for example: ${names.old.filter((l) => l.includes("free-name-9")).join(" || ").slice(0, 700)}`);

  for (const [name, step] of Object.entries(STEPS)) {
    const t = Date.now(); const recs = {} as Record<W, Rec>;
    await Promise.all(BOTH.map(async (w) => {
      const c = await ctxFor(w); const p = await c.newPage(); const r: Rec = { out: [], wire: [] }; recs[w] = r;
      p.on("pageerror", (e) => r.out.push(`PAGE ERROR ${e.message}`)); p.on("dialog", (d) => { r.out.push(`dialog ${d.message()}`); void d.accept(); });
      p.on("request", (q) => { const u = new URL(q.url()); if (u.hostname !== "localhost" || u.pathname.startsWith("/_next") || u.pathname === "/api/pv" || (q.method() === "GET" && !u.pathname.startsWith("/api"))) return; const b = q.postDataBuffer(); const type = q.headers()["content-type"] ?? ""; r.wire.push(clean(`${q.method()} ${u.pathname}${u.search} ${type.replace(/boundary=.*/, "")} ${type.includes("json") ? b?.toString() : `${b?.length ?? 0} bytes`}`)); });
      p.on("response", async (q) => { const u = new URL(q.url()); if (!u.pathname.startsWith("/api") || u.pathname === "/api/pv") return; const s = await q.text().catch(() => "?"); r.wire.push(clean(`= ${q.status()} ${u.pathname} ${s.slice(0, 1500)}`)); });
      const note = async (label: string) => { r.out.push(`## ${label}`, clean(await snap(p))); };
      try {
        await p.goto(`/auth/dev?email=${encodeURIComponent(`zz-${name.replace(/[^a-z]/g, "").slice(0, 14)}@example.com`)}&next=${encodeURIComponent("/exhbts/new?start=draft")}`); await p.locator("form[data-ready=true]").waitFor({ state: "attached", timeout: 15_000 }).catch(() => undefined);
        if (!(await p.locator("#files").count())) { const l = p.locator('a[href^="/exhbts/new"]').first(); r.out.push(`no form at ${clean(p.url())}`); if (await l.count()) await l.click(); await p.locator("form[data-ready=true]").waitFor({ state: "attached", timeout: 15_000 }); }
        await note("arrived"); await Promise.race([step(p, r, note), new Promise((_, no) => setTimeout(() => no(new Error("three minutes went by")), 180_000))]);
      } catch (e) { r.out.push(`STOPPED ${clean(String(e)).slice(0, 400)}`); }
      await p.waitForTimeout(300); await c.close();
    }));
    const lines = (x: string[]) => x.join("\n").split("\n"); const [a, b] = [lines(recs.old.out), lines(recs.new.out)];
    const diff = a.join("\n") === b.join("\n"); const [wa, wb] = [recs.old.wire, recs.new.wire]; const sorted = (x: string[]) => [...x].sort().join("\n");
    say(`"${name}" (${Math.round((Date.now() - t) / 1000)}s): page ${diff ? "the same" : "DIFFERENT"} (${a.length} lines, ${recs.old.out.filter((l) => l.startsWith("##")).length} looks), sent and answered ${sorted(wa) === sorted(wb) ? `the same${wa.join() === wb.join() ? "" : ", in another order"}` : "DIFFERENT"} (${wa.length}/${wb.length})${[...recs.old.out, ...recs.new.out].filter((l) => /^(STOPPED|PAGE ERROR)/.test(l)).map((l) => `\n   ${l}`).join("")}`);
    if (!diff) { const x = a.filter((l) => !b.includes(l)), y = b.filter((l) => !a.includes(l)); const at = a.findIndex((l, i) => l !== b[i]); const first = (l = "", m = "") => { let i = 0; while (i < l.length && l[i] === m[i]) i++; return `at letter ${i}: old …${l.slice(Math.max(0, i - 80), i + 160)}… new …${m.slice(Math.max(0, i - 80), i + 160)}…`; }; say(`   only old: ${x.slice(0, 5).map((l) => l.slice(0, 200)).join(" ~ ")}\n   only new: ${y.slice(0, 5).map((l) => l.slice(0, 200)).join(" ~ ")}\n   first at line ${at}: ${first(a[at], b[at])}`); }
    if (sorted(wa) !== sorted(wb)) say(`   sent only by old: ${wa.filter((l) => !wb.includes(l)).slice(0, 5).map((l) => l.slice(0, 300)).join(" ~ ")}\n   sent only by new: ${wb.filter((l) => !wa.includes(l)).slice(0, 5).map((l) => l.slice(0, 300)).join(" ~ ")}`);
    if (name === "every kind of file" || name === "the draft fails") say(`   as it stood: ${recs.new.out.filter((l) => l.startsWith("##")).join(" ")} wire ${wb.map((l) => l.slice(0, 60)).slice(0, 12).join(" | ")}`);
    if (recs.new.out.some((l) => l.startsWith("address"))) say(`   ended ${recs.new.out.filter((l) => l.startsWith("address")).join(" ")}`);
  }
  await browser.close();
});
