import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import type { Checked } from "../components/graphs/draw";
import { thereAndBack } from "./graphs-own";

/*
 * A change that is put back leaves the graph exactly as it was: each cell set to what it already says, a number and a name changed and
 * changed back, a row added and taken out. It was once enough to change a person's age in a network to have all its links go to other people.
 * These are the graphs of e2e/fixtures/graphs/own.json; the form tests (graphs-form-*.spec.ts) try three more of every form there is.
 */
const graphs = JSON.parse(readFileSync("e2e/fixtures/graphs/own.json", "utf8")) as (Checked & { id: string })[];

for (const g of graphs)
  test(`there and back: ${g.id}, ${g.recipe.form}`, () => {
    test.setTimeout(120_000);
    const wrong: string[] = [];
    let tried = 0;
    thereAndBack((what, ok, more) => {
      tried++;
      if (!ok) wrong.push(`${what}: ${(more ?? "").slice(0, 300)}`);
    }, g);
    expect(wrong).toEqual([]);
    expect(tried).toBeGreaterThan(0);
  });
