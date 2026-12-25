// A reviewer's own, thrown away after the run: one test of the job links that fails on Safari's engine whenever it is the first
// on a machine, run first on the code from before this change and on the code with it, with what it sees printed. It makes
// two more checkouts, so it does nothing anywhere but on GitHub's machine.
import { spawn } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

const BASE = "4af8d6b2ef8523d79c206ce3711d18ad5c01f7be";
if (process.env.GITHUB_ACTIONS === "true") {
  const sh = (cmd: string, cwd = process.cwd(), env: Record<string, string> = {}) =>
    new Promise<{ code: number | null; out: string }>((done) => {
      const p = spawn("bash", ["-c", cmd], { cwd, env: { ...process.env, NODE_OPTIONS: "", ...env } });
      let out = "";
      p.stdout.on("data", (d) => (out += d));
      p.stderr.on("data", (d) => (out += d));
      p.on("close", (code) => done({ code, out }));
    });
  /** Prints what the test sees, and changes nothing it does. */
  const EDITS: [string, string][] = [
    [
      'await page.evaluate(([job, text]) => window.__portfolioEditor!.api.changeJob(job, (d) => ({ ...d, intro: text })), [id, typed] as const);\n    await pickAct(page, QUEUE, "down");\n',
      'const t0 = Date.now();\n    page.on("request", (r) => void (r.method() === "POST" && r.headers()["next-action"] && (r.postData() ?? "").includes(id) && console.log("COLD asked at", Date.now() - t0, "typed:", (r.postData() ?? "").includes(typed), "sends:", (r.postData() ?? "").slice(0, 900))));\n    page.on("response", (r) => void (r.request().method() === "POST" && r.request().headers()["next-action"] && (r.request().postData() ?? "").includes(id) && console.log("COLD answered at", Date.now() - t0, r.status())));\n    await page.evaluate(([job, text]) => window.__portfolioEditor!.api.changeJob(job, (d) => ({ ...d, intro: text })), [id, typed] as const);\n    await pickAct(page, QUEUE, "down");\n    console.log("COLD moved at", Date.now() - t0, JSON.stringify(await pickTitles(page)));\n',
    ],
    ["for (const r of held.splice(0)) await r.continue();", 'console.log("COLD let go at", Date.now() - t0, "held:", held.length);\n    for (const r of held.splice(0)) await r.continue();'],
  ];
  test.describe.configure({ mode: "parallel" });
  for (const turn of [0, 1, 2, 3])
    test(`turn ${turn}`, async () => {
      test.setTimeout(2_400_000);
      const trees = [["before this change", BASE], ["with this change", "HEAD"]] as const;
      for (const [name, at] of turn % 2 ? trees : [...trees].reverse()) {
        const dir = `../${at === "HEAD" ? "with" : "before"}`;
        const made = await sh(`${at === "HEAD" ? "" : `git fetch -q --depth=1 origin ${at} && `}git worktree add --detach ${dir} ${at} && cp -al node_modules ${dir}/node_modules`);
        expect(made.code, made.out).toBe(0);
        const file = `${dir}/e2e/portfolio-joblinks.spec.ts`;
        let text = readFileSync(file, "utf8");
        for (const [from, to] of EDITS) {
          expect(text.split(from).length - 1, from.slice(0, 60)).toBe(1);
          text = text.replace(from, () => to);
        }
        writeFileSync(file, text);
        const { out } = await sh('npx playwright test --project=safari -g "Link settings pressed with a change not yet saved: the settings page waits" e2e/portfolio-joblinks.spec.ts --repeat-each=2 --retries=0 --reporter=list', dir, { E2E_BUILT: "1", E2E_WEBKIT: "1", E2E_PORT: "3377" });
        const lines = out.replace(/\x1b\[[0-9;]*[A-Za-z]/g, "").split("\n").filter((l) => /^COLD|^\s+[✓✘]|^\s+\d+ (passed|failed)|unexpected value|Error:/.test(l));
        console.log(`\n### turn ${turn}, ${name}\n${lines.map((l) => l.slice(0, 1100)).join("\n")}`);
        if (!lines.length) console.log(out.slice(-3000));
      }
    });
}
