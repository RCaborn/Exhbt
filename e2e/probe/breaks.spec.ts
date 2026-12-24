// A throwaway probe: breaks the code in one place at a time and runs the test that should notice. Never kept.
import { spawn } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { BREAKS } from "./list";

test.describe.configure({ mode: "parallel" });
const run = (args: string[]) =>
  new Promise<{ code: number | null; out: string }>((done) => {
    const p = spawn("npx", ["playwright", "test", "-c", "probe.config.ts", "--retries=0", "--reporter=line", ...args], { env: { ...process.env, NODE_OPTIONS: "" } });
    let out = "";
    p.stdout.on("data", (d) => (out += d));
    p.stderr.on("data", (d) => (out += d));
    p.on("close", (code) => done({ code, out }));
  });
for (const [i, b] of BREAKS.entries())
  test(`${String(i).padStart(2, "0")} ${b.name}`, async () => {
    test.setTimeout(900_000);
    const was = new Map<string, string>();
    try {
      for (const [file, from, to] of b.edits) {
        const now = readFileSync(file, "utf8");
        expect(now.split(from).length - 1, `${file} has once: ${from}`).toBe(1);
        if (!was.has(file)) was.set(file, now);
        writeFileSync(file, now.replace(from, () => to));
      }
      await new Promise((r) => setTimeout(r, 1500));
      const { code, out } = await run([`--project=${b.project ?? "desktop"}`, b.spec ?? "e2e/refresh.spec.ts", "-g", b.test]);
      const plain = out.replace(/\x1b\[[0-9;]*[A-Za-z]/g, "");
      const lines = plain.split("\n");
      const at = lines.findIndex((l) => /^\s+(Error|TimeoutError|Test timeout)/.test(l));
      const said = [...lines.slice(at, at + 12), ...lines.filter((l) => /^\s*> *\d+ \|/.test(l)).slice(0, 2), ...lines.filter((l) => /^\s+\d+ (passed|failed|skipped|did not run)/.test(l))].filter((l) => l.trim()).map((l) => `      ${l.trim().slice(0, 190)}`).join("\n");
      console.log(`\n### ${String(i).padStart(2, "0")} ${b.name}: ${b.passes ? (code === 0 ? "PASSES, as it should" : "FAILS AND SHOULD PASS") : code === 0 ? "NOT NOTICED" : "noticed"}\n${said}`);
      expect(code === 0, plain.slice(-3000)).toBe(Boolean(b.passes));
      if (!b.passes) expect(plain, "a test ran and failed").toMatch(/\n\s+1 failed/);
    } finally {
      for (const [file, text] of was) writeFileSync(file, text);
      await new Promise((r) => setTimeout(r, 1500));
    }
  });
