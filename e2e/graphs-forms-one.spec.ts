import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";
import { is } from "./graphs";

test("a page fetches the code of one form and no other", () => {
  // Everything another spec loaded would still be there in a worker they shared.
  const told = JSON.parse(
    execFileSync(process.execPath, ["node_modules/tsx/dist/cli.mjs", "e2e/fixtures/graphs/cases/forms-one.ts"], { encoding: "utf8" }),
  ) as [name: string, ok: boolean, more: string][];
  expect(told.length, "how many things were looked at").toBeGreaterThan(9);
  for (const [name, ok, more] of told) is(name, ok, more);
});
