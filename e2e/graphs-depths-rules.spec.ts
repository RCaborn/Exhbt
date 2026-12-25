import { gzipSync } from "node:zlib";
import { expect, test } from "@playwright/test";
import { build } from "esbuild";
import { depthsOf } from "../components/graphs/depths";
import { liveDoc, publicDoc } from "../lib/exhbt/blocks";
import { themeById } from "../lib/every-theme";
import { luckForReaders, luckOffered, rightMark } from "../lib/graph-recipe";
import { asBig, dealt, dot, forReaders, handOf } from "../lib/graphs/luck";
import { saysOf } from "../lib/graphs/luck-says";
import { staged, stagedSection, withLuck, GROUPS } from "./graphs-depths";
import { project } from "./graphs-reading";

/*
 * What the server hands over for "How it was done" and "Could it be luck?" (decision 0057), and who gets it. No page is opened.
 */

const theme = themeById("exhbt2")!;
const of = (id: string, apart?: true) => {
  const s = stagedSection(id, apart);
  return [s.recipe, s.recipe!.data && "in" in s.recipe!.data ? s.recipe!.data.in : undefined] as const;
};

test("readers are offered the question of luck where the engine says so, and nowhere else", () => {
  for (const shown of [true, false])
    for (const apart of [true, false, undefined]) {
      const luck = { ...staged[GROUPS]!.recipe.luck!, shown, apart };
      expect(luckOffered({ luck }), `${shown} ${apart}`).toBe(forReaders(luck));
      expect("luck" in luckForReaders({ luck }), `${shown} ${apart}`).toBe(forReaders(luck));
    }
  expect(luckOffered({}) || luckOffered()).toBe(false);
  const bare = { title: "x" };
  expect(luckForReaders(bare as { luck?: undefined })).toBe(bare);
});

test("a public copy has no trace of it until the student has said yes", () => {
  for (const make of [(d: ReturnType<typeof project>) => publicDoc(d), liveDoc]) {
    expect(JSON.stringify(make(project(stagedSection(GROUPS))))).not.toContain('"luck"');
    expect(JSON.stringify(make(project(stagedSection(GROUPS, true))))).toContain('"luck"');
  }
  expect(depthsOf(...of(GROUPS), theme)?.luck).toBeUndefined();
  expect(depthsOf(...of(GROUPS, true), theme)?.luck).toBeDefined();
  // Where a browser can't have the rows there is nothing to deal.
  expect(depthsOf(...of(GROUPS, true), theme, { rowsUrl: null })?.luck).toBeUndefined();
  // What only the student can answer isn't put to a reader.
  expect(depthsOf(...of(GROUPS, true), theme)!.luck).not.toHaveProperty("check");
});

test("saying yes to luck leaves the graph's own yes as it was", () => {
  expect(rightMark(stagedSection(GROUPS, true).recipe!)).toBe(rightMark(stagedSection(GROUPS).recipe!));
});

test("the sentence the server makes is the count of the deals a browser makes", () => {
  expect(withLuck.length).toBeGreaterThan(8);
  for (const [id, { recipe, data }] of withLuck) {
    const says = saysOf({ recipe, data })!, d = dealt(handOf(recipe.luck!, JSON.parse(JSON.stringify(data)))!), big = d.dealt.filter((_, k) => asBig(d, k)).length;
    expect(says.found, id).toContain(big ? `In ${big.toLocaleString("en-GB")} of ${d.dealt.length.toLocaleString("en-GB")} ` : "None of ");
    for (const k of [0, 416, d.dealt.length - 1]) expect(says.press(k), id).toBe(dot(k, d.dealt[k]! * says.times, says.dp, says.unit));
  }
});

test("every stage has a line that fits, the last is the finished graph, and no graph has only one", () => {
  test.slow();
  let any = 0;
  for (const id of Object.keys(staged).filter((_, i) => i % 9 === 0))
    for (const line of [false, true]) {
      const how = depthsOf(...of(id), theme, { line })?.how;
      if (!how) continue;
      any++;
      expect(how.length, id).toBeGreaterThan(1);
      expect(how.at(-1)!.at, id).toBe("finding");
      for (const s of how) expect(s.says.length, `${id}: ${s.says}`).toBeLessThanOrEqual(100);
    }
  expect(any).toBeGreaterThan(50);
});

test("what a first press loads is 6 KB at most, zipped, with the sums in it", async () => {
  const made = await build({ entryPoints: ["components/graphs/depths-press.ts"], bundle: true, minify: true, write: false, format: "esm", target: "es2020", metafile: true });
  expect(gzipSync(made.outputFiles[0]!.contents).length).toBeLessThanOrEqual(6 * 1024);
  // The stages' own code, the forms and the words stay on the server.
  expect(Object.keys(made.metafile.inputs).sort()).toEqual(["components/graphs/depths-press.ts", "lib/graphs/luck.ts"]);
});
