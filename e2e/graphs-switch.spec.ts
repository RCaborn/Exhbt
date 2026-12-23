import { expect, test } from "@playwright/test";
import { graphsOn } from "../lib/graphs-switch";

// The graph engine's switch (decision 0046), run exactly as it ships. No page is opened.

test("off unless EXHBT_GRAPHS is exactly on", () => {
  expect(graphsOn(undefined)).toBe(false);
  for (const v of ["", "off", "ON", "On", " on", "true", "1", "yes"]) expect(graphsOn(v), JSON.stringify(v)).toBe(false);
  expect(graphsOn("on")).toBe(true);
});

test("the variable is read when asked, so it changes without a deploy", () => {
  const was = process.env.EXHBT_GRAPHS;
  try {
    delete process.env.EXHBT_GRAPHS;
    expect(graphsOn()).toBe(false);
    process.env.EXHBT_GRAPHS = "on";
    expect(graphsOn()).toBe(true);
  } finally {
    if (was === undefined) delete process.env.EXHBT_GRAPHS;
    else process.env.EXHBT_GRAPHS = was;
  }
});
