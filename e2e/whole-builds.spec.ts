import { expect, test } from "@playwright/test";
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/*
 * scripts/check-parts.mjs: no release goes out, and no test runs, on a build in which a page is missing one of its parts.
 * The builds here are made up, and as small as they can be: one page, one file it may load, and its list of parts.
 */

test.beforeEach(({}, info) => test.skip(info.project.name !== "desktop", "Reads files: once is enough."));

const BUILDER = "/work/app/(app)/portfolio/Builder.tsx", SHARE = "/work/components/Share.tsx", LINK = "/work/node_modules/next/link.js";
/** How Next writes that a page's server code uses a part a browser draws. */
const uses = (file: string, name: string) =>
  `(0,r.registerClientReference)(function(){throw Error("Attempted to call ${name}() from the server but ${name} is on the client. It's not possible to invoke a client function from the server.")},"${file}","${name}")`;
const whole = (file: string) => `8106:(e,t,r)=>{let{createProxy:a}=r(69298);e.exports=a("${file}")}`;

let dir: string;
test.beforeEach(() => void (dir = mkdtempSync(join(tmpdir(), "exhbt-build-"))));
test.afterEach(() => rmSync(dir, { recursive: true, force: true }));

/** Writes a build whose one page uses the three parts; `listed` are on its list, and `drawn` can be drawn on the server too. */
function build(at: string, listed: string[] = [BUILDER, SHARE, LINK], drawn = listed) {
  const page = join(at, "server/app/(app)/portfolio"), chunks = join(at, "server/chunks"), id = (f: string) => [BUILDER, SHARE, LINK].indexOf(f) + 1;
  mkdirSync(page, { recursive: true });
  mkdirSync(chunks, { recursive: true });
  writeFileSync(join(page, "page.js"), `(()=>{var e={1:(e,t,r)=>{let n=${uses(BUILDER, "Builder")}},${whole(LINK)}}})();`);
  writeFileSync(join(chunks, "7.js"), `exports.modules={2:(e,t,r)=>{let n=${uses(SHARE, "Share")}}};`);
  writeFileSync(join(page, "page.js.nft.json"), JSON.stringify({ version: 1, files: ["../../../chunks/7.js", "../../../../package.json"] }));
  const list = {
    clientModules: Object.fromEntries(listed.map((f) => [f, { id: id(f), name: "*", chunks: [], async: false }])),
    ssrModuleMapping: Object.fromEntries(drawn.map((f) => [id(f), { "*": { id: `9${id(f)}`, name: "*", chunks: [], async: false } }])),
  };
  writeFileSync(join(page, "page_client-reference-manifest.js"), `globalThis.__RSC_MANIFEST=(globalThis.__RSC_MANIFEST||{});globalThis.__RSC_MANIFEST["/(app)/portfolio/page"]=${JSON.stringify(list)};`);
}
const check = (...args: string[]) => {
  const { status, stdout, stderr } = spawnSync(process.execPath, ["scripts/check-parts.mjs", ...args], { encoding: "utf8" });
  return { status, said: stdout + stderr };
};

test("a page with all its parts passes, and one missing from its list is named", () => {
  build(join(dir, "good"));
  expect(check(join(dir, "good"))).toEqual({ status: 0, said: "check:parts: ok (1 pages and routes have all 3 parts they use)\n" });
  // In the page's own code, in a file it may load, and a whole file taken as one part.
  for (const [n, gone] of [BUILDER, SHARE, LINK].entries()) {
    build(join(dir, `bad${n}`), [BUILDER, SHARE, LINK].filter((f) => f !== gone));
    const { status, said } = check(join(dir, `bad${n}`));
    expect(status, said).toBe(1);
    expect(said).toContain("(app)/portfolio/page uses ");
    expect(said).toContain(`${gone.slice("/work/".length)}, and its list doesn't have it.`);
    expect(said.match(/ uses /g)).toHaveLength(1);
  }
});

test("a part the server has no way to draw is named too", () => {
  build(dir, [BUILDER, SHARE, LINK], [BUILDER, LINK]);
  const { status, said } = check(dir);
  expect(status).toBe(1);
  expect(said).toContain("components/Share.tsx, and its list has no way to draw that on the server.");
});

test("no build, or a build that names no parts at all, is no pass", () => {
  expect(check(join(dir, "nothing"))).toMatchObject({ status: 1, said: expect.stringContaining("There is no finished build in") });
  build(dir);
  writeFileSync(join(dir, "server/app/(app)/portfolio/page.js"), "(()=>{})();");
  writeFileSync(join(dir, "server/chunks/7.js"), "exports.modules={};");
  expect(check(dir)).toMatchObject({ status: 1, said: expect.stringContaining("Has Next changed how it writes them?") });
  build(dir);
  writeFileSync(join(dir, "server/app/(app)/portfolio/page_client-reference-manifest.js"), "self.other={};");
  expect(check(dir)).toMatchObject({ status: 1, said: expect.stringContaining("its list of parts can't be read") });
});

test("a build too heavy for Cloudflare is no pass, unless it is the tests' own", () => {
  // Random bytes don't get smaller when they are zipped.
  const more = (at: string, mb: number) => writeFileSync(join(at, "server/chunks/8.js"), randomBytes(mb * 1e6));
  build(join(dir, "fits"));
  more(join(dir, "fits"), 7.9);
  expect(check(join(dir, "fits"))).toMatchObject({ status: 0 });
  for (const name of ["heavy", ".next-e2e"]) {
    build(join(dir, name));
    more(join(dir, name), 8.1);
  }
  expect(check(join(dir, "heavy"))).toMatchObject({ status: 1, said: expect.stringContaining("the server's code weighs 8.1 MB zipped, and 8 is the most the Worker's memory has room for") });
  expect(check(join(dir, ".next-e2e"))).toMatchObject({ status: 0 });
});

test("a build that isn't whole is made once more, and never a third time", () => {
  build(join(dir, "good"));
  build(join(dir, "bad"), [SHARE, LINK]);
  const out = join(dir, "out"), count = join(dir, "count"), made = () => readFileSync(count, "utf8").length;
  /** Stands in for the build: each go adds a mark, and lays down the next of these builds. */
  const command = (...goes: string[]) => {
    const f = join(dir, "make.cjs");
    writeFileSync(count, "");
    writeFileSync(f, `const fs=require("fs"),n=fs.readFileSync(${JSON.stringify(count)},"utf8").length;fs.appendFileSync(${JSON.stringify(count)},"x");fs.rmSync(${JSON.stringify(out)},{recursive:true,force:true});fs.cpSync(${JSON.stringify(dir)}+"/"+${JSON.stringify(goes)}[n],${JSON.stringify(out)},{recursive:true});`);
    return [out, "--build", "node", f];
  };

  expect(check(...command("good"))).toMatchObject({ status: 0 });
  expect(made()).toBe(1);

  const second = check(...command("bad", "good"));
  expect(second.status, second.said).toBe(0);
  expect(second.said).toContain("this build isn't whole, so it is made once more");
  expect(second.said).toContain("app/(app)/portfolio/Builder.tsx, and its list doesn't have it.");
  expect(made()).toBe(2);

  expect(check(...command("bad", "bad"))).toMatchObject({ status: 1, said: expect.stringContaining("a page would answer with an error") });
  expect(made()).toBe(2);
});

test("a build that fails ends there, with its own code", () => {
  const { status, said } = check(dir, "--build", "node", "-e", '"process.exit(3)"');
  expect(status).toBe(3);
  expect(said).not.toContain("made once more");
});

test("the build these tests run on is whole", () => {
  test.skip(!existsSync(".next-e2e/BUILD_ID"), "Only when a finished build is being tested (E2E_BUILT).");
  const { status, said } = check(".next-e2e");
  expect(status, said).toBe(0);
  // Every page of the site, and thousands of parts between them.
  expect(Number(/\((\d+) pages/.exec(said)?.[1])).toBeGreaterThan(80);
  expect(Number(/all (\d+) parts/.exec(said)?.[1])).toBeGreaterThan(2000);
});
