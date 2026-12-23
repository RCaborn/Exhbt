import { exec, execSync, spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "@playwright/test";

// Throwaway (break-off): the Worker itself, before the start and with it. A dry run only: nothing is deployed, and no address or key of ours is in it.
const BASE = "58056b03a077d7fb8ce065882f3701218c1b2e91";
const root = process.cwd();
const dirs = { old: join(root, "..", "zzold"), new: join(root, "..", "zznew") } as const;
const say = (s: string) => console.log(s.split("\n").map((l) => `ZZ| ${l}`).join("\n"));
const sh = (c: string, cwd = root) => execSync(c, { cwd, encoding: "utf8", maxBuffer: 1 << 28 });
const cleanEnv = () => { const e = { ...process.env } as Record<string, string>; for (const k of Object.keys(e)) if (/^(EXHBT_|STRIPE_|NEXT_|E2E_|npm_|CLOUDFLARE|CF_)/.test(k)) delete e[k]; return { ...e, NODE_ENV: "production", EXHBT_PUBLIC: "1", NEXT_TELEMETRY_DISABLED: "1", WRANGLER_SEND_METRICS: "false", CI: "1" }; };
const run = (c: string, cwd: string) => new Promise<string>((res) => exec(c, { cwd, env: { ...cleanEnv(), NODE_OPTIONS: "--max-old-space-size=4096" } as unknown as NodeJS.ProcessEnv, maxBuffer: 1 << 28 }, (err, out, errOut) => res(`${err ? `EXIT ${err.code}\n` : ""}${out}\n${errOut}`)));
const get = (port: number, path: string, headers: Record<string, string> = {}) =>
  new Promise<{ s: number; h: http.IncomingHttpHeaders; n: number; ms: number }>((res, rej) => {
    const t = performance.now();
    const r = http.request({ host: "127.0.0.1", port, path, headers }, (m) => { let n = 0; m.on("data", (d: Buffer) => (n += d.length)); m.on("end", () => res({ s: m.statusCode!, h: m.headers, n, ms: performance.now() - t })); });
    r.on("error", rej); r.setTimeout(30_000, () => r.destroy(new Error("30s"))); r.end();
  });

const servers: ChildProcess[] = [];
test.afterAll(() => { for (const s of servers) try { process.kill(-s.pid!, "SIGKILL"); } catch {} });

test("the Worker of both", async () => {
  test.setTimeout(2_400_000);
  sh(`git fetch -q --depth=1 origin ${BASE}`);
  sh(`git worktree add -q --detach ${dirs.old} ${BASE}`); sh(`git worktree add -q --detach ${dirs.new} HEAD`);
  for (const w of ["old", "new"] as const) {
    sh(`cp -al ${root}/node_modules ${dirs[w]}/node_modules`);
    const cfg = join(dirs[w], "next.config.ts");
    writeFileSync(cfg, readFileSync(cfg, "utf8").replace("const nextConfig: NextConfig = {", "const nextConfig: NextConfig = {\n  typescript: { ignoreBuildErrors: true }, eslint: { ignoreDuringBuilds: true },"));
    const wr = join(dirs[w], "wrangler.jsonc");
    writeFileSync(wr, readFileSync(wr, "utf8").replace(/https:\/\/[a-z]+\.supabase\.co/g, "").replace(/"price_[^"]+"/g, '""').replace(/"eyJ[^"]+"/g, '""').replace('"EXHBT_PHASE2": "1",', '"EXHBT_PHASE2": "1", "EXHBT_COOKIE_SECRET": "zz", "EXHBT_PORTFOLIO": "page",'));
  }
  const t0 = Date.now();
  const outs = await Promise.all((["old", "new"] as const).map((w) => run("npx opennextjs-cloudflare build", dirs[w])));
  say(`builds took ${Math.round((Date.now() - t0) / 1000)}s`);
  outs.forEach((o, i) => { if (/EXIT|rror/.test(o)) say(`${i ? "new" : "old"} build says: ${o.slice(-1500)}`); });
  for (const w of ["old", "new"] as const) {
    const out = await run(`npx wrangler deploy --dry-run --outdir ${mkdtempSync(join(tmpdir(), "zz"))}`, dirs[w]);
    say(`${w}: ${out.split("\n").filter((l) => /Total Upload|gzip|rror/i.test(l)).join(" | ").slice(0, 600)}`);
  }
  const ports = { old: 3501, new: 3502 } as const;
  for (const w of ["old", "new"] as const) servers.push(spawn("npx", ["wrangler", "dev", "--port", String(ports[w]), "--ip", "127.0.0.1", "--inspector-port", String(ports[w] + 700)], { cwd: dirs[w], detached: true, stdio: "ignore", env: cleanEnv() as unknown as NodeJS.ProcessEnv }));
  for (const w of ["old", "new"] as const) { let up = false; for (let i = 0; i < 60 && !up; i++) { up = await get(ports[w], "/icon.svg").then((r) => r.s === 200, () => false); if (!up) await new Promise((r) => setTimeout(r, 1000)); } say(`${w} worker up: ${up}`); }
  const keep = ["cache-control", "x-nextjs-cache", "x-nextjs-prerender", "x-nextjs-stale-time", "vary", "location", "content-type"];
  for (const [p, h] of [["/", {}], ["/pricing", {}], ["/legal/privacy", {}], ["/legal/terms", {}], ["/legal/cookies", {}], ["/legal/nope", {}], ["/legal/privacy?_rsc=a", { RSC: "1", "Next-Router-Prefetch": "1" }], ["/legal/privacy?_rsc=b", { RSC: "1" }], ["/login", {}], ["/build", {}], ["/build?pass=x.y", { cookie: "exhbt-try-start=x.y" }], ["/api/build/state", {}], ["/nowhere", {}], ["/build", { Host: "www.exhbt.co.uk" }], ["/build", { Host: "app.exhbt.co.uk" }], ["/login?a=1", { Host: "www.exhbt.co.uk" }], ["/legal/privacy", { Host: "app.exhbt.co.uk" }], ["/", { Host: "app.exhbt.co.uk" }]] as [string, Record<string, string>][]) {
    const line: string[] = [];
    for (const w of ["old", "new"] as const) { const r = await get(ports[w], p, h).catch((e: Error) => ({ s: 0, h: { error: e.message } as http.IncomingHttpHeaders, n: 0, ms: 0 })); line.push(`${w} ${r.s} ${r.n}b ${[...keep, "error"].filter((k) => r.h[k]).map((k) => `${k}=${r.h[k]}`).join("; ")}`); }
    say(`${p} ${JSON.stringify(h)}\n   ${line.join("\n   ")}`);
  }
  for (const p of ["/icon.svg", "/", "/pricing", "/legal/privacy", "/legal/terms", "/login", "/nowhere"]) for (const w of ["old", "new"] as const) {
    const ms: number[] = []; for (let i = 0; i < 40; i++) ms.push((await get(ports[w], p)).ms); ms.sort((a, b) => a - b);
    say(`time ${w} ${p} median ${ms[20]!.toFixed(1)}ms p90 ${ms[36]!.toFixed(1)}ms`);
  }
});
