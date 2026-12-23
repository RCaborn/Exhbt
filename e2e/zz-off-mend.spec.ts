import { exec, execSync, spawn, type ChildProcess } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import http from "node:http";
import { join } from "node:path";
import { test } from "@playwright/test";

// Throwaway (break-off): would the legal pages, kept again with a short life, still follow the switch on the Worker? Nothing is deployed.
const root = process.cwd(), dir = join(root, "..", "zzmend");
const say = (s: string) => console.log(s.split("\n").map((l) => `ZZ| ${l}`).join("\n"));
const sh = (c: string, cwd = root) => execSync(c, { cwd, encoding: "utf8", maxBuffer: 1 << 28 });
const cleanEnv = () => { const e = { ...process.env } as Record<string, string>; for (const k of Object.keys(e)) if (/^(EXHBT_|STRIPE_|NEXT_|E2E_|npm_|CLOUDFLARE|CF_)/.test(k)) delete e[k]; return { ...e, NODE_ENV: "production", EXHBT_PUBLIC: "1", NEXT_TELEMETRY_DISABLED: "1", WRANGLER_SEND_METRICS: "false", CI: "1" }; };
const get = (port: number, path: string, headers: Record<string, string> = {}) => new Promise<{ s: number; h: http.IncomingHttpHeaders; t: string }>((res, rej) => { const r = http.request({ host: "127.0.0.1", port, path, headers }, (m) => { let t = ""; m.on("data", (d: Buffer) => (t += d.toString())); m.on("end", () => res({ s: m.statusCode!, h: m.headers, t })); }); r.on("error", rej); r.setTimeout(30_000, () => r.destroy(new Error("30s"))); r.end(); });
const servers: ChildProcess[] = [];
test.afterAll(() => { for (const s of servers) try { process.kill(-s.pid!, "SIGKILL"); } catch {} });

test("the legal pages, kept again", async () => {
  test.setTimeout(1_800_000);
  sh(`git worktree add -q --detach ${dir} HEAD`); sh(`cp -al ${root}/node_modules ${dir}/node_modules`);
  const cfg = join(dir, "next.config.ts"); writeFileSync(cfg, readFileSync(cfg, "utf8").replace("const nextConfig: NextConfig = {", "const nextConfig: NextConfig = {\n  typescript: { ignoreBuildErrors: true }, eslint: { ignoreDuringBuilds: true },"));
  const wr = join(dir, "wrangler.jsonc"); writeFileSync(wr, readFileSync(wr, "utf8").replace(/https:\/\/[a-z]+\.supabase\.co/g, "").replace(/"price_[^"]+"/g, '""').replace(/"eyJ[^"]+"/g, '""').replace('"EXHBT_PHASE2": "1",', '"EXHBT_PHASE2": "1", "EXHBT_COOKIE_SECRET": "zz",'));
  const pg = join(dir, "app/(marketing)/legal/[doc]/page.tsx"); const was = readFileSync(pg, "utf8");
  const now = was.replace('export const dynamic = "force-dynamic";', "export const revalidate = 60;\nexport function generateStaticParams() {\n  return Object.keys(LEGAL_UPDATED).map((doc) => ({ doc }));\n}"); say(`page changed: ${now !== was}`); writeFileSync(pg, now);
  const out = await new Promise<string>((res) => exec("npx opennextjs-cloudflare build", { cwd: dir, env: { ...cleanEnv(), NODE_OPTIONS: "--max-old-space-size=4096" } as unknown as NodeJS.ProcessEnv, maxBuffer: 1 << 28 }, (err, o, e) => res(`${err ? `EXIT ${err.code}\n` : ""}${o}\n${e}`)));
  say(out.split("\n").filter((l) => /legal|EXIT|Revalidate/.test(l)).slice(0, 8).join("\n"));
  const P = { off: 3701, quiet: 3702, next: 3703, nextQuiet: 3704 } as const;
  for (const w of ["off", "quiet"] as const) servers.push(spawn("npx", ["wrangler", "dev", "--port", String(P[w]), "--ip", "127.0.0.1", "--inspector-port", String(P[w] + 700), ...(w === "quiet" ? ["--var", "EXHBT_START:quiet"] : [])], { cwd: dir, detached: true, stdio: "ignore", env: cleanEnv() as unknown as NodeJS.ProcessEnv }));
  for (const w of ["next", "nextQuiet"] as const) servers.push(spawn("npx", ["next", "start", "-p", String(P[w])], { cwd: dir, detached: true, stdio: "ignore", env: { ...cleanEnv(), EXHBT_PHASE2: "1", EXHBT_COOKIE_SECRET: "zz", EXHBT_ALLOW_MEMORY_STORE: "1", ...(w === "nextQuiet" ? { EXHBT_START: "quiet" } : {}) } as unknown as NodeJS.ProcessEnv }));
  for (const w of Object.keys(P) as (keyof typeof P)[]) { let up = false; for (let i = 0; i < 60 && !up; i++) { up = await get(P[w], "/icon.svg").then((r) => r.s === 200, () => false); if (!up) await new Promise((r) => setTimeout(r, 1000)); } say(`${w} up: ${up}`); }
  const look = async (when: string) => { for (const w of Object.keys(P) as (keyof typeof P)[]) for (const [p, h] of [["/legal/cookies", {}], ["/legal/cookies?_rsc=a", { RSC: "1", "Next-Router-Prefetch": "1" }], ["/legal/privacy", {}], ["/legal/nope", {}]] as [string, Record<string, string>][]) { const r = await get(P[w], p, h).catch((e: Error) => ({ s: 0, h: {} as http.IncomingHttpHeaders, t: e.message })); say(`${when} ${w} ${p} ${r.s} ${r.t.length}b cache-control=${r.h["cache-control"]} x-nextjs-cache=${r.h["x-nextjs-cache"]} start's line: ${r.t.includes("The page where you start your")}`); } };
  await look("first"); await new Promise((r) => setTimeout(r, 66_000)); await look("after a minute"); await new Promise((r) => setTimeout(r, 3000)); await look("and again");
});
