// A reviewer's own, thrown away after the run: the live site's own build, before this change and with it, what each page weighs
// in it, the check that every save runs where it is sent, and the project's tests on that build. It makes another checkout,
// so it does nothing anywhere but on GitHub's machine.
import { spawn } from "node:child_process";
import { expect, test } from "@playwright/test";

const BASE = "4af8d6b2ef8523d79c206ce3711d18ad5c01f7be";
if (process.env.GITHUB_ACTIONS === "true") {
  const sh = (cmd: string, cwd = process.cwd()) =>
    new Promise<{ code: number | null; out: string }>((done) => {
      const env: NodeJS.ProcessEnv = { ...process.env, NODE_OPTIONS: "", NEXT_TELEMETRY_DISABLED: "1" };
      for (const k of ["NEXT_DIST_DIR", "E2E_BUILT", "EXHBT_TEST_BUILD", "E2E_PORT", "TEST_WORKER_INDEX", "TEST_PARALLEL_INDEX"]) delete env[k];
      const p = spawn("bash", ["-c", cmd], { cwd, env });
      let out = "";
      p.stdout.on("data", (d) => (out += d));
      p.stderr.on("data", (d) => (out += d));
      p.on("close", (code) => done({ code, out: out.replace(/\x1b\[[0-9;]*[A-Za-z]/g, "") }));
    });
  test.describe.configure({ mode: "parallel" });
  for (const [name, at] of [["with this change", "HEAD"], ["before this change", BASE]] as const)
    test(name, async () => {
      test.setTimeout(2_400_000);
      const dir = at === "HEAD" ? "../with" : "../before";
      const made = await sh(`${at === "HEAD" ? "" : `git fetch -q --depth=1 origin ${at} && `}git worktree add --detach ${dir} ${at} && cp -al node_modules ${dir}/node_modules && rm -f ${dir}/e2e/zz-*.spec.ts`);
      expect(made.code, made.out).toBe(0);
      const build = await sh("npm run build", dir);
      console.log(`\n### ${name}: the build ended with ${build.code}`);
      if (build.code !== 0) console.log(build.out.slice(-4000));
      for (const l of build.out.split("\n").filter((l) => /^[┌├└ +]/.test(l) && /\bk?B\b/.test(l))) console.log(`SIZE ${l.trimEnd()}`);
      const actions = await sh("npm run check:actions", dir);
      console.log(`### ${name}: check:actions ended with ${actions.code}\n${actions.out.split("\n").filter((l) => l.trim()).slice(-8).join("\n")}`);
      if (at === "HEAD") {
        const prod = await sh("npx playwright test -c playwright.prod.config.ts", dir);
        console.log(`### ${name}: the tests on the live site's own build ended with ${prod.code}\n${prod.out.split("\n").filter((l) => /^\s+[✓✘-]\s|^\s+\d+ (passed|failed|skipped|did not run)|Error:/.test(l)).map((l) => `  ${l.trim().slice(0, 230)}`).join("\n")}`);
      }
    });
}
