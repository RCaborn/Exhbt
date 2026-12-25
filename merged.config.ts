// A throwaway: on GitHub's machine, lays main's newer files over this branch before anything is built. Never kept.
import { execSync } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";
if (process.env.CI && !existsSync("merged.done")) {
  execSync("tar xzf merged.tgz");
  writeFileSync("merged.done", "");
  console.log(`laid over: ${execSync("git status --short | wc -l").toString().trim()} files; ${execSync("grep -c refreshSwitch lib/pages-switch-server.ts").toString().trim()} line with refreshSwitch`);
}
// eslint-disable-next-line @typescript-eslint/no-require-imports
export default require("./playwright.config").default;
