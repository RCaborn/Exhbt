// A reviewer's own, thrown away after the run: the project's tests of the live site's build, on the code before this change and
// with it, with what the server logs beside them; then each address that test asks for, one at a time, in a browser and without
// one, so an error the server logs can be put to its page. It makes another checkout, so it does nothing but on GitHub's machine.
import { spawn } from "node:child_process";
import { expect, test } from "@playwright/test";
import { NEW_PAGES } from "../lib/home-switch";
import { liveParts } from "./live-vars";

const BASE = "4af8d6b2ef8523d79c206ce3711d18ad5c01f7be";
if (process.env.GITHUB_ACTIONS === "true") {
  const base: NodeJS.ProcessEnv = { ...process.env, NODE_OPTIONS: "", NEXT_TELEMETRY_DISABLED: "1" };
  for (const k of ["NEXT_DIST_DIR", "E2E_BUILT", "EXHBT_TEST_BUILD", "E2E_PORT", "TEST_WORKER_INDEX", "TEST_PARALLEL_INDEX"]) delete base[k];
  const plain = (s: string) => s.replace(/\x1b\[[0-9;]*[A-Za-z]/g, "");
  const sh = (cmd: string, cwd = process.cwd()) =>
    new Promise<{ code: number | null; out: string }>((done) => {
      const p = spawn("bash", ["-c", cmd], { cwd, env: base });
      let out = "";
      p.stdout.on("data", (d) => (out += d));
      p.stderr.on("data", (d) => (out += d));
      p.on("close", (code) => done({ code, out: plain(out) }));
    });
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
  test.describe.configure({ mode: "parallel" });
  for (const [name, at] of [["with this change", "HEAD"], ["before this change", BASE]] as const)
    test(name, async ({ page }) => {
      test.setTimeout(2_400_000);
      const dir = at === "HEAD" ? "../with" : "../before";
      const made = await sh(`${at === "HEAD" ? "" : `git fetch -q --depth=1 origin ${at} && `}git worktree add --detach ${dir} ${at} && cp -al node_modules ${dir}/node_modules && rm -f ${dir}/e2e/zz-*.spec.ts`);
      expect(made.code, made.out).toBe(0);
      const prod = await sh("npx playwright test -c playwright.prod.config.ts", dir);
      console.log(`\n### ${name}: the tests on the live site's own build ended with ${prod.code}`);
      console.log(prod.out.split("\n").filter((l) => /^\s+[✓✘-]\s|^\s+\d+ (passed|failed|skipped|did not run)|Error|digest|Page changed/.test(l)).map((l) => `  ${l.trim().slice(0, 260)}`).join("\n"));
      // The build is there now. The live site's server again, and one address at a time.
      const env = { ...base, EXHBT_PHASE2: "1", EXHBT_PORTFOLIO: "page", EXHBT_ALLOW_MEMORY_STORE: "1", EXHBT_COOKIE_SECRET: "a-throwaway-run-only-not-a-real-secret-0123456789", STRIPE_SECRET_KEY: "sk_test_dummy", STRIPE_WEBHOOK_SECRET: "whsec_test", STRIPE_PRICE_PREMIUM: "price_test_premium", STRIPE_PRICE_MAX: "price_test_max", ...liveParts() };
      let said = "";
      const server = spawn("npx", ["next", "start", "-p", "3311"], { cwd: dir, env, detached: true });
      for (const s of [server.stdout, server.stderr]) s.on("data", (d) => (said += plain(String(d))));
      try {
        for (let i = 0; i < 60 && !/Ready/.test(said); i++) await wait(1000);
        const tell = async (what: string, answer: string) => {
          await wait(2000);
          const lines = said.split("\n").filter((l) => l.trim());
          said = "";
          console.log(`${name} | ${what} | ${answer} | ${lines.length ? `LOGGED ${lines.join(" // ").slice(0, 600)}` : "nothing logged"}`);
        };
        said = "";
        for (const round of [1, 2]) {
          for (const path of ["/new", "/new/pricing", "/dev/home?switch=off", "/dev/front/home", "/admin/try", ...Object.values(NEW_PAGES).filter((p) => p !== "/new" && p !== "/new/pricing")]) {
            const res = await fetch(`http://localhost:3311${path}`, { redirect: "manual" });
            await res.text();
            await tell(`round ${round} asked for ${path}`, String(res.status));
          }
          for (const path of [...Object.keys(NEW_PAGES), "/login", "/login/new"]) {
            const res = await page.goto(`http://localhost:3311${path}`);
            await wait(1500);
            await tell(`round ${round} opened in a browser ${path}`, String(res?.status()));
          }
          if (round === 1) await wait(62_000);
        }
      } finally {
        process.kill(-server.pid!);
      }
    });
}
