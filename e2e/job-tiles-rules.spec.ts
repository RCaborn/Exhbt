import { createHash } from "node:crypto";
import { expect, test } from "@playwright/test";
import { on } from "./graphs-stores";
import { advertsOrder, answerPick, movePick, overruled } from "../components/portfolio-editor/jobs/drafts";
import { EXHBTS_PER_JOB_LINK } from "../lib/entitlements";
import { ownMatches, publicPicks } from "../lib/jobs/pick";
import { mockTiles, tidyTiles, type MatchCandidate } from "../lib/jobs/rank";

// A page for a job made of tiles (decision 0049): what the AI is asked, what of its answer is kept, and what the student's
// own choices do to it. No page is opened and no AI is called. What counts as a phrase of the advert is jobs-phrase.spec.ts's,
// and the page itself is job-tiles.spec.ts's.

on("memory"); // graphs-stores answers `server-only`, which the file below carries.
/* eslint-disable-next-line @typescript-eslint/no-require-imports */
const ai = require("../lib/ai/job-match") as typeof import("../lib/ai/job-match");
test.beforeAll(() => {
  delete process.env.ANTHROPIC_API_KEY;
  delete process.env.ANTHROPIC_API_KEYS;
});

const ADVERT = `Skerrow Energy is hiring a demand forecaster.
What you'll do:
- Make next-day forecasts of power demand and test them against real winters.
- Use machine learning where it beats a simpler model, rather than Excel.
- Present to site teams each month.
What you'll need:
- SQL and Python.
- A degree in a numerate subject and two years of experience.
A knowledge of Tableau is a bonus.`;
const PROJECTS: MatchCandidate[] = [
  { id: "power", title: "Does heat loss make a better power forecast?", context: "", skills: ["Time series", "Python"], findings: ["Error fell from 4.1% to 2.6%."], steps: ["Cleaned five winters", "Added heat loss", "Tested forecasts on an unseen winter"] },
  { id: "galaxies", title: "Can four colours tell you how far away a galaxy is?", context: "", skills: ["Machine learning"], findings: [], steps: ["Took four colours", "Trained on 160,000 galaxies"] },
  { id: "rota", title: "When do volunteers turn up?", context: "", skills: ["Interviews"], findings: [], steps: ["Interviewed three organisers"] },
];
const JOB = { company: "Skerrow Energy", roleTitle: "Demand forecaster" };
const INPUT = { ...JOB, description: ADVERT, candidates: PROJECTS.map((c) => ({ id: c.id, title: c.title, context: c.context, skills: c.skills, findings: c.findings })) };
const answer = (picks: [id: string, asks: string, by: string][], missing = "") => ({ picks: picks.map(([exhbtId, asks, by]) => ({ exhbtId, reason: "", asks, by })), intro: "", missing });
const kept = (picks: [string, string, string][], missing?: string) => tidyTiles(answer(picks, missing), ADVERT, PROJECTS, JOB);

test.describe("What is asked", () => {
  // The whole request as it was before a page of tiles existed. A change to the prompt changes this on purpose, and nothing else should.
  // The room for the answer is no part of what is asked, so it stands here as it was: it grew on 24 December 2026, when answers were cut off (decision 0029).
  test("a link without tiles asks exactly what it always asked", () => {
    const hash = createHash("sha256").update(JSON.stringify({ ...ai.jobMatchRequest(INPUT), max_tokens: 2000 })).digest("hex").slice(0, 16);
    expect(hash).toBe("f9176aecf969cf52");
    expect(JSON.stringify(ai.jobMatchRequest(INPUT))).not.toContain('"phrase"');
  });

  test("a link of tiles sends each project's steps, and asks for the advert's phrase, the step and what is missing", () => {
    const req = ai.jobMatchRequest({ ...INPUT, candidates: PROJECTS, tiles: true });
    const said = JSON.stringify(req.messages);
    for (const step of PROJECTS.flatMap((p) => p.steps ?? [])) expect(said).toContain(step);
    for (const rule of ['"phrase"', '"step"', '"missing"', "letter for letter", "years of experience, pay"]) expect(req.system).toContain(rule);
    expect(JSON.stringify(req.output_config.format)).toContain("missing");
    expect(req.model).toBe(ai.jobMatchRequest(INPUT).model);
  });
});

test.describe("What is kept of the answer", () => {
  test("a phrase and a step that are both true are kept, in the advert's own spelling and the project's", () => {
    expect(kept([["power", "Next-Day Forecasts", "tested forecasts on an unseen winter"]]).picks[0]).toMatchObject({ exhbtId: "power", asks: "next-day forecasts", by: "Tested forecasts on an unseen winter" });
  });

  test("words the advert doesn't have, or that it turns down, wants of the person or calls a bonus, never get as far as the link", () => {
    for (const phrase of ["deep learning", "Excel", "Tableau", "A degree in a numerate subject", "two years of experience", "Skerrow Energy", "demand forecaster"]) {
      const [pick] = kept([["rota", phrase, "Interviewed three organisers"]]).picks;
      expect(pick, phrase).toEqual({ exhbtId: "rota", reason: "" });
    }
  });

  test("a step the project hasn't got gives way to a skill both name, or to an ordinary tile", () => {
    const { picks } = kept([["power", "next-day forecasts", "Won a national prize"], ["rota", "Present to site teams", "Gave ten talks"]]);
    expect(picks[0]).toEqual({ exhbtId: "power", reason: expect.any(String), asks: "Python" });
    expect(picks[1]!.asks).toBeUndefined();
  });

  test("what is missing is named only when the advert asks for it and no project shows it", () => {
    expect(kept([], "SQL").missing).toBe("SQL");
    for (const shown of ["Python", "machine learning", "Kubernetes", "A degree"]) expect(kept([], shown).missing, shown).toBeUndefined();
  });

  test("every project they have is picked, up to the page's limit, whatever the AI left out", () => {
    expect(kept([]).picks.map((p) => p.exhbtId).sort()).toEqual(["galaxies", "power", "rota"]);
    const many = Array.from({ length: 9 }, (_, i) => ({ ...PROJECTS[0]!, id: `p${i}` }));
    expect(tidyTiles(answer([]), ADVERT, many, JOB).picks).toHaveLength(EXHBTS_PER_JOB_LINK);
  });

  test("the stand-in's own answer passes the same checks, so development shows what the live site would", async () => {
    const raw = mockTiles(ADVERT, PROJECTS, JOB.company, JOB);
    const { picks, missing } = await ai.matchExhbtsToJob({ ...INPUT, candidates: PROJECTS, tiles: true });
    expect(missing).toBe("SQL");
    expect(missing).toBe(raw.missing);
    const matched = picks.filter((p) => p.asks);
    expect(matched.length).toBeGreaterThan(0);
    for (const p of matched) expect(ADVERT).toContain(p.asks);
    // A link without tiles has none of it.
    const old = await ai.matchExhbtsToJob(INPUT);
    expect(old).not.toHaveProperty("missing");
    expect(old.picks.some((p) => "asks" in p || "by" in p)).toBe(false);
  });
});

test.describe("What the student does", () => {
  const shown = Object.fromEntries(PROJECTS.map((p) => [p.id, { steps: p.steps!, skills: p.skills }]));
  const draft = {
    intro: "Hello",
    picks: [
      { exhbtId: "power", reason: "", asks: "next-day forecasts", by: "Tested forecasts on an unseen winter" },
      { exhbtId: "galaxies", reason: "", asks: "machine learning" },
      { exhbtId: "rota", reason: "", asks: "Present to site teams", by: "Interviewed three organisers" },
    ],
  };
  const matched = ["power", "galaxies", "rota"];
  const on2 = (d: typeof draft) => ownMatches(d.picks, shown).filter((m) => m.on).map((m) => m.id);

  test("the first two are printed, the third waits for a tick, and a clear takes one off", () => {
    expect(on2(draft)).toEqual(["power", "galaxies"]);
    const ticked = answerPick(answerPick(draft, "rota", true), "power", false) as typeof draft;
    expect(on2(ticked)).toEqual(["galaxies", "rota"]);
    const sent = publicPicks(ticked.picks, shown);
    expect(sent.power).toEqual({});
    expect(sent.rota).toEqual({ match: { asks: "Present to site teams", by: "Interviewed three organisers" } });
  });

  test("moving a project never prints a match the student hasn't seen ticked: only the first two, and only when code is sure", () => {
    expect(on2(movePick(draft, "rota", 0) as typeof draft)).toEqual(["power"]);
  });

  test("Advert's order puts the order and sizes back, keeps the ticks, and is offered only when there is something to put back", () => {
    expect(overruled(draft, matched)).toBe(false);
    expect(overruled(answerPick(draft, "rota", true), matched)).toBe(false);
    const moved = movePick(answerPick(draft, "rota", true), "rota", 0);
    const sized = { ...moved, picks: moved.picks.map((p) => (p.exhbtId === "power" ? { ...p, size: 1 as const, shows: "number" as const } : p)) };
    expect(overruled(sized, matched)).toBe(true);
    expect(advertsOrder(sized, matched)).toEqual(answerPick(draft, "rota", true));
    // One taken out stays out, and one picked since comes last.
    const other = { ...sized, picks: [{ exhbtId: "new", reason: "" }, ...sized.picks.filter((p) => p.exhbtId !== "galaxies")] };
    expect(advertsOrder(other, matched).picks.map((p) => p.exhbtId)).toEqual(["power", "rota", "new"]);
    // A link made before tiles has no order to go back to.
    expect(overruled(sized, undefined)).toBe(false);
  });
});
