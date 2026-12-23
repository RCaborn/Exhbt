import { expect, test } from "@playwright/test";
import { publicDoc, type ExhbtDoc } from "../lib/exhbt/blocks";

// What a visitor's job page is sent once a link holds matches (decision 0049): the public page's own markup and data, read
// whole. In development React writes a server component's props into the page, so a field handed over and never drawn shows here.
// What a page draws is held elsewhere (portfolio-parity); no switch is needed, because nothing draws these fields yet.

/** A project, stored as publishing stores it: the whole of it in the working copy, and what publicDoc leaves live. */
const project = (key: string, title: string, more: object = {}) => {
  const working = words(title, more);
  return { key, slug: key, doc: publicDoc(working as unknown as ExhbtDoc), working };
};
const words = (title: string, more: object) => ({
  schemaVersion: 2,
  title,
  context: "",
  skills: ["Forecasting"],
  gap: [{ t: "Forecasts miss cold days." }],
  flow: [{ step: "Cleaned the data", said: "KEPTSAID" }, { step: "Tested it", turn: "KEPTTURN", turnSaid: "KEPTTOLD" }, { step: "Error halved" }],
  sections: [],
  ...more,
});

test("a visitor is never sent what is missing, a match nobody ticked, or a story's words on a page without one", async ({ request }) => {
  const username = "pages-visitor";
  const seeded = await request.post("/dev/portfolio-parity", {
    data: {
      username,
      person: { name: "Alex McNeil" },
      layout: { v: 1, slots: [], tiles: {}, header: { skills: true, linkedin: true }, hang: { size: { "00000000-0000-4000-8000-00000000dead": 4 }, shows: {} } },
      exhbts: [project("a", "First"), project("b", "Second"), project("c", "Third", { story: true })],
      featured: null,
      jobLinks: [
        {
          slug: "larkhill",
          company: "Larkhill Energy",
          roleTitle: "Analyst",
          missing: "KEPTMISSING",
          picks: [
            { exhbt: "a", reason: "", asks: "KEPTREFUSED", by: "Cleaned the data", yes: false },
            { exhbt: "b", reason: "", asks: "KEPTGONE", by: "A step since rewritten" },
            { exhbt: "c", reason: "", asks: "KEPTTHIRD", by: "Tested it" },
          ],
        },
      ],
    },
  });
  expect(seeded.status(), await seeded.text()).toBe(200);

  const read = async (path: string) => {
    const res = await request.get(path);
    expect(res.status(), path).toBe(200);
    return res.text();
  };
  const job = await read(`/p/${username}/larkhill`);
  expect(job).toContain("Larkhill Energy");
  for (const word of ["KEPTMISSING", "KEPTREFUSED", "KEPTGONE", "KEPTTHIRD"]) expect(job, word).not.toContain(word);

  const home = await read(`/p/${username}`);
  expect(home).toContain("Alex McNeil");
  expect(home).not.toContain("00000000-0000-4000-8000-00000000dead");

  const first = await read(`/p/${username}/a`);
  expect(first).toContain("Cleaned the data");
  for (const word of ["KEPTSAID", "KEPTTURN", "KEPTTOLD"]) expect(first, word).not.toContain(word);
});
