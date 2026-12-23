import { exec, execSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { test } from "@playwright/test";

// Throwaway: what each page loads, on the site before and with this branch, both built as the live site is. Prints; asserts nothing.
const BASE = "609a7e0aef0f0834fa56bdfe143730095b5abe33";
const root = process.cwd();
const dirs = { old: join(root, "..", "zzold"), new: join(root, "..", "zznew") } as const;
type W = "old" | "new"; const BOTH = ["old", "new"] as const;
const say = (s: string) => console.log(s.split("\n").map((l) => `ZZ| ${l}`).join("\n"));
const sh = (c: string, cwd = root) => execSync(c, { cwd, encoding: "utf8", maxBuffer: 1 << 28 });
const env = () => { const e = { ...process.env } as Record<string, string>; for (const k of Object.keys(e)) if (/^(EXHBT_|STRIPE_|NEXT_|E2E_|npm_)/.test(k)) delete e[k]; return { ...e, NODE_ENV: "production", NEXT_TELEMETRY_DISABLED: "1", NODE_OPTIONS: "--max-old-space-size=4096" }; };

test("weigh", async () => {
  test.setTimeout(1_200_000);
  sh(`git fetch -q --depth=1 origin ${BASE}`); sh(`git worktree add -q --detach ${dirs.old} ${BASE}`); sh(`git worktree add -q --detach ${dirs.new} HEAD`);
  for (const w of BOTH) sh(`cp -al ${root}/node_modules ${dirs[w]}/node_modules`);
  const outs = await Promise.all(BOTH.map((w) => new Promise<string>((res) => exec("npx next build", { cwd: dirs[w], env: env() as unknown as NodeJS.ProcessEnv, maxBuffer: 1 << 28 }, (err, out, e2) => res(err ? `EXIT ${err.code} ${out.slice(-900)} ${e2.slice(-1500)}` : "ok")))));
  say(`builds: ${outs.join(" / ")}`);
  const sizes = new Map<string, number>();
  const weigh = (w: W) => {
    const dir = join(dirs[w], ".next"); const pages = (JSON.parse(readFileSync(join(dir, "app-build-manifest.json"), "utf8")) as { pages: Record<string, string[]> }).pages;
    const gz = (f: string) => { const k = join(dir, f); if (!sizes.has(k)) sizes.set(k, existsSync(k) ? gzipSync(readFileSync(k), { level: 9 }).length : 0); return sizes.get(k)!; };
    const out: Record<string, { js: number; css: number; files: number }> = {};
    for (const page of Object.keys(pages).filter((p) => p.endsWith("/page"))) {
      const parts = page.split("/").slice(1, -1); const fs = new Set(pages[page]);
      for (let i = 0; i <= parts.length; i++) for (const f of pages[`/${[...parts.slice(0, i), "layout"].join("/")}`] ?? []) fs.add(f);
      out[page] = { js: [...fs].filter((f) => f.endsWith(".js")).reduce((a, f) => a + gz(f), 0), css: [...fs].filter((f) => f.endsWith(".css")).reduce((a, f) => a + gz(f), 0), files: fs.size };
    }
    return out;
  };
  const [a, b] = [weigh("old"), weigh("new")];
  for (const page of [...new Set([...Object.keys(a), ...Object.keys(b)])].sort()) {
    const [x, y] = [a[page], b[page]];
    say(`${page}: script ${x ? x.js : "-"} -> ${y ? y.js : "-"} (${x && y ? y.js - x.js : "new"}), css ${x ? x.css : "-"} -> ${y ? y.css : "-"} (${x && y ? y.css - x.css : "new"})`);
  }
});
