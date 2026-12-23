import { execSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";

// SCRATCH: what the built copy holds. Never commit.
test("what the build holds", async () => {
  const dist = [".next", process.env.NEXT_DIST_DIR ?? "", ".next-e2e"].find((d) => d && existsSync(`${d}/server/server-reference-manifest.json`) && existsSync(`${d}/BUILD_ID`));
  console.log("DIST", dist);
  let out = "";
  try {
    out = execSync(`node scripts/check-actions.mjs ${dist}`, { encoding: "utf8", stdio: "pipe" });
  } catch (e) {
    out = `FAILED ${(e as { stdout?: string; stderr?: string }).stdout ?? ""}${(e as { stderr?: string }).stderr ?? ""}`;
  }
  console.log("CHECK", out);
  const size = (dir: string): number => readdirSync(dir, { withFileTypes: true }).reduce((n, f) => n + (f.isDirectory() ? size(join(dir, f.name)) : f.name.endsWith(".js") ? statSync(join(dir, f.name)).size : 0), 0);
  console.log("SERVER JS", Math.round(size(`${dist}/server`) / 1024), "KB; CLIENT JS", Math.round(size(`${dist}/static`) / 1024), "KB");
  for (const p of ["account", "portfolio", "roadmap", "login", "exhbts"]) {
    const f = `${dist}/server/app/(app)/${p}/page.js`;
    if (!existsSync(f)) { console.log("PAGE", p, "none"); continue; }
    const src = readFileSync(f, "utf8");
    const ids = /\.X\(0,\[([0-9,]+)\]/.exec(src)?.[1].split(",") ?? [];
    const kb = ids.reduce((n, id) => n + (existsSync(`${dist}/server/chunks/${id}.js`) ? statSync(`${dist}/server/chunks/${id}.js`).size : 0), 0);
    console.log("PAGE", p, Math.round(src.length / 1024), "KB itself,", ids.length, "chunks,", Math.round(kb / 1024), "KB of them");
  }
  const m = JSON.parse(readFileSync(`${dist}/server/server-reference-manifest.json`, "utf8")) as { node: Record<string, { exportedName: string; workers: object }> };
  for (const a of Object.values(m.node)) console.log("ACTION", a.exportedName, Object.keys(a.workers).length, Object.keys(a.workers)[0]);
  expect(out).toContain("check:actions: ok");
});
