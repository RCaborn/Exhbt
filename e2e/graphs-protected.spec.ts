import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { emptyDoc, normaliseDoc, text, validateForPublish, type ExhbtDoc } from "../lib/exhbt/blocks";
import { checkGraph, graphSection } from "../lib/graph-check";
import { isSaid, sayRight } from "../lib/graph-recipe";
import { choose, readAll, settle } from "../lib/graphs";
import { graph, publish, waitEditor } from "./editor";
import { asShown } from "./fixtures/graphs/cases/shown";
import { dirs, filesOf, FIXTURES } from "./graphs";

// "Protect the real numbers" on a graph drawn from a person's own rows (decision 0046, "How one is kept"): no row,
// row name or column reaches the public page, its data or any address. Run with the switch off, as it ships: a
// project that already holds one of these graphs goes on working, and one that doesn't is offered nothing.

const answers = JSON.parse(readFileSync(join(FIXTURES, "haiku-answers.json"), "utf8")) as Record<string, unknown>;
const sample = async (n: string) => {
  const m = settle(await readAll(filesOf(dirs().find((d) => d.startsWith(n))!)));
  return choose(m, asShown(n, m, answers[n])).graph!;
};

test("protected, a graph from someone's rows leaves none of them on the public page", async ({ page }) => {
  test.setTimeout(240_000);
  const small = await sample("08"), long = await sample("06"), c = checkGraph(small.recipe, small.data);
  if (!c.ok || !c.rows) throw new Error("the sample isn't kept");
  const section = graphSection("graph-1", c, { in: c.rows });
  const base: ExhbtDoc = {
    ...emptyDoc(),
    title: "Did the new menu help?",
    gap: text("Takings were flat. Would a new menu help?"),
    flow: [{ step: "Changed the menu" }, { step: "Counted takings" }, { step: "Compared the months" }],
    sections: [{ id: "findings", kind: "findings", items: [text("Takings rose."), text("The two hot weeks were left out.")] }],
  };
  expect(validateForPublish({ ...base, sections: [...base.sections, section] })).toEqual([]);
  const username = `rows${Date.now()}`, seed = async (slug: string, doc: ExhbtDoc) => {
    const res = await page.request.post("/dev/parity", { data: { username, slug, doc, plan: "premium" } });
    expect(res.status(), await res.text()).toBe(200);
    return ((await res.json()) as { id: string }).id;
  };
  const without = await seed("without", base), id = await seed("menu", { ...base, sections: [...base.sections, section] });
  const url = `/p/${username}/menu`;

  // The address that keeps a graph: the owner's only, and only for a project that has one while the switch is off.
  const body = { sectionId: "graph-2", recipe: long.recipe, rows: long.data };
  const send = (project: string, data: unknown) => page.request.post(`/api/exhbts/${project}/graph`, { data });
  expect((await send(id, body)).status()).toBe(401);
  await page.goto(`/auth/dev?email=${username}@example.com&next=/exhbts/${id}/edit`);
  await waitEditor(page);
  expect((await send(without, body)).status()).toBe(404);
  expect((await send(crypto.randomUUID(), body)).status()).toBe(404);
  expect((await send(id, { ...body, sectionId: "../x" })).status()).toBe(400);
  const lied = structuredClone(long.recipe);
  lied.facts[0]!.value *= 2;
  const no = await send(id, { ...body, recipe: lied });
  expect(no.status()).toBe(422);
  expect(((await no.json()) as { error: string }).error).not.toBe("");
  const yes = await send(id, body);
  expect(yes.status(), await yes.text()).toBe(200);
  const made = ((await yes.json()) as { section: { recipe: { data: { file: string; rows: number } }; chart: { title: string } } }).section;
  expect(made.recipe.data.rows).toBe(4986);
  const address = `/dev/files/${made.recipe.data.file}`;
  expect((await page.request.get(address)).status()).toBe(200);

  // Protected in the graph card, and published.
  await page.getByRole("button", { name: "Edit graph: Graph 1" }).click();
  const sheet = page.locator('dialog[data-sheet="chart"]');
  await sheet.locator("summary", { hasText: "Protect the real numbers" }).click();
  await sheet.getByRole("button", { name: "Show an index from 100" }).click();
  await expect(graph(page, 1).getByLabel("Protect the real numbers")).toHaveValue("index");
  await publish(page, { changes: true });

  const copies = (await (await page.request.get(`/dev/parity?id=${id}`)).json()) as { working: unknown; published: unknown };
  const live = normaliseDoc(copies.published as ExhbtDoc).sections.find((s) => s.kind === "graph");
  expect(live).toMatchObject({ kind: "graph", chart: { kind: "bar", title: "Takings", protect: "index" } });

  // Its columns, its groups as the file has them, its file, and its rows in the order they were kept.
  const { data } = small, secret = [
    small.recipe.from.file,
    ...data!.cols.map((k) => k.name),
    ...data!.cols.flatMap((k) => (k.v ? [k.v.slice(0, 12).join(",")] : [])),
    made.recipe.data.file,
    "graph-rows",
    // In the title code wrote, which gave way to "Takings".
    "4.6%",
  ];
  const looked: string[] = [];
  page.on("request", (r) => looked.push(r.url()));
  await page.goto(url);
  await expect(page.locator("figure[data-chart]")).toContainText("The real figures aren't shared.");
  const seen: [string, string][] = [["both stored copies", JSON.stringify(copies)], ["the page as it stands", await page.content()], ["every address asked for", looked.join("\n")]];
  for (const path of [url, `/p/${username}`]) {
    seen.push([path, await (await page.request.get(path)).text()]);
    seen.push([`${path}, its data`, await (await page.request.get(path, { headers: { RSC: "1" } })).text()]);
  }
  for (const [where, said] of seen) {
    expect(said.length, where).toBeGreaterThan(50);
    for (const s of secret) expect(said.includes(s), `${where} has ${s}`).toBe(false);
  }
  // The rows that were kept in a file went when the graph was protected, so its address opens nothing.
  expect((await page.request.get(address)).status()).toBe(404);
});

test("published before the person has said the graph is right, the page is the one it would be without it", async ({ page }) => {
  test.setTimeout(240_000);
  const small = await sample("08"), other = await sample("03");
  const base: ExhbtDoc = {
    ...emptyDoc(),
    title: "Did the stamp card help?",
    gap: text("Takings were flat. Would a stamp card help?"),
    sections: [{ id: "findings", kind: "findings", items: [text("Takings rose."), text("The two hot weeks were left out.")] }],
  };
  const username = `yes${Date.now()}`, email = `${username}@example.com`, asked = "Were the hot weeks right to leave out?";
  const seed = async (slug: string, doc: ExhbtDoc, working = doc) => {
    const res = await page.request.post("/dev/parity", { data: { username, slug, doc, working, plan: "premium" } });
    expect(res.status(), await res.text()).toBe(200);
    return ((await res.json()) as { id: string }).id;
  };
  const id = await seed("card", base);
  await page.goto(`/auth/dev?email=${email}&next=/exhbts/${id}/edit`);
  await waitEditor(page);
  // With the switch off, only a project that has one of these graphs may be sent another.
  const c = checkGraph(small.recipe, small.data);
  if (!c.ok || !c.rows) throw new Error("the sample isn't kept");
  const again = await seed("card", base, { ...base, sections: [...base.sections, graphSection("graph-1", c, { in: c.rows })] });
  const res = await page.request.post(`/api/exhbts/${again}/graph`, { data: { sectionId: "graph-1", recipe: small.recipe, rows: small.data, other: other.recipe, otherRows: other.data, ask: { questions: [asked], marked: ["stamp card"] } } });
  expect(res.status(), await res.text()).toBe(200);
  const section = ((await res.json()) as { section: ExhbtDoc["sections"][number] }).section;
  if (section.kind !== "graph") throw new Error("not a graph");
  expect(isSaid(section)).toBe(false);
  expect(section.other).toBeDefined();

  const live = async (graph: typeof section) => {
    const made = await seed("card", base, { ...base, sections: [...base.sections, graph] });
    await page.goto(`/exhbts/${made}/edit`);
    await waitEditor(page);
    await publish(page, { changes: true });
    const { published } = (await (await page.request.get(`/dev/parity?id=${made}`)).json()) as { published: ExhbtDoc };
    const sent = [`/p/${username}/card`, `/p/${username}`].flatMap((path) => [page.request.get(path), page.request.get(path, { headers: { RSC: "1" } })]);
    return { published, sent: (await Promise.all((await Promise.all(sent)).map((r) => r.text()))).join("\n") };
  };
  const secret = [asked, "cube_results", "\"said\"", "\"other\"", "\"ask\"", "\\\"said\\\"", "\\\"other\\\"", "\\\"ask\\\""];
  const waiting = await live(section);
  expect(normaliseDoc(waiting.published).sections.map((s) => s.kind)).toEqual(["findings"]);
  for (const s of [...secret, "cafe_takings", section.chart.title]) expect(waiting.sent.includes(s), s).toBe(false);
  await page.goto(`/p/${username}/card`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator("figure")).toHaveCount(0);

  const said = await live(sayRight(section));
  expect(normaliseDoc(said.published).sections.map((s) => s.kind)).toEqual(["findings", "graph"]);
  for (const s of secret) expect(said.sent.includes(s), s).toBe(false);
  await page.goto(`/p/${username}/card`);
  await expect(page.locator("figure")).toHaveCount(1);
});
