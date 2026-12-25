// A reviewer's own, thrown away after the run: the live site's build with the live site's switches, before this change and with
// it, asked for each public page twice with more than a minute between, and whatever the server logs as it answers. It makes another
// checkout, so it does nothing anywhere but on GitHub's machine.
import { spawn } from "node:child_process";
import { expect, test } from "@playwright/test";
import { NEW_PAGES } from "../lib/home-switch";
import { liveParts } from "./live-vars";

const BASE = "4af8d6b2ef8523d79c206ce3711d18ad5c01f7be";
if (process.env.GITHUB_ACTIONS === "true") {
  const env: NodeJS.ProcessEnv = { ...process.env, NODE_OPTIONS: "", NEXT_TELEMETRY_DISABLED: "1", EXHBT_PHASE2: "1", EXHBT_PORTFOLIO: "page", EXHBT_ALLOW_MEMORY_STORE: "1", EXHBT_COOKIE_SECRET: "a-throwaway-run-only-not-a-real-secret-0123456789", STRIPE_SECRET_KEY: "sk_test_dummy", STRIPE_WEBHOOK_SECRET: "whsec_test", STRIPE_PRICE_PREMIUM: "price_test_premium", STRIPE_PRICE_MAX: "price_test_max" };
  for (const k of ["NEXT_DIST_DIR", "E2E_BUILT", "EXHBT_TEST_BUILD", "E2E_PORT", "TEST_WORKER_INDEX", "TEST_PARALLEL_INDEX"]) delete env[k];
  const sh = (cmd: string, cwd = process.cwd()) =>
    new Promise<{ code: number | null; out: string }>((done) => {
      const p = spawn("bash", ["-c", cmd], { cwd, env });
      let out = "";
      p.stdout.on("data", (d) => (out += d));
      p.stderr.on("data", (d) => (out += d));
      p.on("close", (code) => done({ code, out }));
    });
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
  test.describe.configure({ mode: "parallel" });
  for (const [name, at] of [["with this change", "HEAD"], ["before this change", BASE]] as const)
    test(name, async () => {
      test.setTimeout(2_400_000);
      const dir = at === "HEAD" ? "../with" : "../before";
      const made = await sh(`${at === "HEAD" ? "" : `git fetch -q --depth=1 origin ${at} && `}git worktree add --detach ${dir} ${at} && cp -al node_modules ${dir}/node_modules && rm -f ${dir}/e2e/zz-*.spec.ts`);
      expect(made.code, made.out).toBe(0);
      const build = await sh("npx next build", dir);
      expect(build.code, build.out.slice(-2000)).toBe(0);
      let said = "";
      const server = spawn("npx", ["next", "start", "-p", "3311"], { cwd: dir, env: { ...env, ...liveParts() }, detached: true });
      for (const s of [server.stdout, server.stderr]) s.on("data", (d) => (said += String(d).replace(/\x1b\[[0-9;]*[A-Za-z]/g, "")));
      try {
        for (let i = 0; i < 60 && !/Ready/.test(said); i++) await wait(1000);
        console.log(`\n### ${name}: the server is up: ${/Ready/.test(said)}`);
        const paths = [...Object.keys(NEW_PAGES), "/legal/privacy", "/legal/cookies", "/legal/terms", "/login", "/login/new", "/build", "/demo/alex", "/p/nobody-here"];
        for (const round of [1, 2, 3]) {
          for (const path of paths) {
            said = "";
            const res = await fetch(`http://localhost:3311${path}`, { redirect: "manual" });
            const body = await res.text();
            await wait(1500);
            const lines = said.split("\n").filter((l) => l.trim());
            console.log(`${name} | round ${round} | ${path} | ${res.status} ${res.headers.get("x-nextjs-cache") ?? "-"} ${body.length} | ${lines.length ? `LOGGED ${lines.join(" // ").slice(0, 700)}` : "nothing logged"}`);
          }
          if (round < 3) await wait(62_000);
        }
      } finally {
        process.kill(-server.pid!);
      }
    });
}
