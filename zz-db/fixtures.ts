import { writeFileSync } from "node:fs";
import { NEW_THEMES } from "../lib/every-theme";
import { fullFixture } from "../e2e/fixtures/portfolio-pages";
const looks = [...NEW_THEMES.map((t) => t.id), "classic-ochre", "night", "studio-pink"];
const all = looks.flatMap((look, i) => [false, true].map((matched) => ({
  ...fullFixture(`same-${i}-${matched ? "tiles" : "list"}`, look, "max"),
  jobLinks: [{ slug: "northfield", company: "Northfield Foods", roleTitle: "Graduate Operations Analyst", intro: "I like measuring things.", ...(matched ? { matched: ["queue", "survey"] } : {}),
    picks: [{ exhbt: "queue", reason: "A timed trial.", asks: "analyse data", yes: true }, { exhbt: "survey", reason: "Measured a change." }] }],
})));
writeFileSync("/tmp/fixtures.json", JSON.stringify(all));
