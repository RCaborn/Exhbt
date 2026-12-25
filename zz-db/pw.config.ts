import { defineConfig } from "@playwright/test";
import { liveParts } from "../e2e/live-vars";
for (const [part, set] of Object.entries(liveParts())) process.env[part] ??= set;
export default defineConfig({ testDir: ".", testMatch: "counts.spec.ts", reporter: "list", workers: 1, retries: 0, timeout: 180_000 });
