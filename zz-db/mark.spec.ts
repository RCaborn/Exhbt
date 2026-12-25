import { expect, test } from "@playwright/test";
import { execFileSync } from "node:child_process";
import type { BuilderState } from "../app/(app)/portfolio/steps";

/** Every request the store makes: its method and its address, and what to do just before one is sent. */
const asked: { method: string; url: string }[] = [];
let before: ((method: string, url: string) => Promise<void>) | null = null;
const real = globalThis.fetch;
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = decodeURIComponent(String(input instanceof Request ? input.url : input)), method = init?.method ?? "GET";
  asked.push({ method, url });
  await before?.(method, url);
  return real(input, init);
}) as typeof fetch;

const only = require.resolve("server-only");
require.cache[only] = { id: only, filename: only, loaded: true, exports: {} } as unknown as NodeModule;
/* eslint-disable @typescript-eslint/no-require-imports */
const request = require("next/headers"), caches = require("next/cache"), auth = require("../lib/auth");
const { getStore, isSupabaseConfigured, supabaseAdmin } = require("../lib/store") as typeof import("../lib/store");
const { loadPortfolioData } = require("../app/(app)/portfolio/load") as typeof import("../app/(app)/portfolio/load");
const { savePortfolioAction } = require("../app/(app)/portfolio/actions") as typeof import("../app/(app)/portfolio/actions");
const { emptyDoc } = require("../lib/exhbt/blocks") as typeof import("../lib/exhbt/blocks");
const { savingChanges } = require("../lib/portfolio-changes") as typeof import("../lib/portfolio-changes");
const { afterUse, goBack, UPDATES } = require("../lib/updates") as typeof import("../lib/updates");
const { wear } = require("../components/portfolio-editor/tiles/first") as typeof import("../components/portfolio-editor/tiles/first");
/* eslint-enable @typescript-eslint/no-require-imports */

let me = { id: "", email: "" };
request.cookies = async () => ({ get: () => undefined });
request.headers = async () => new Headers({ host: "localhost:3000" });
caches.revalidatePath = () => {};
auth.getCurrentUser = async () => me;
Object.assign(process.env, { EXHBT_REFRESH: "on", EXHBT_THEMES: "on", EXHBT_TILES: "on", EXHBT_PHASE2: "1" });

const say = (...a: unknown[]) => console.log("SAY", ...a.map((x) => (typeof x === "string" ? x : JSON.stringify(x))));
const sql = (q: string) => execFileSync("psql", [process.env.DB_URL!, "-Atc", q], { encoding: "utf8" }).trim();
const lit = (v: unknown) => `'${JSON.stringify(v).replace(/'/g, "''")}'::jsonb`;
const s = getStore();
const DAY = UPDATES[0].from;
const later = (n = 26) => ({ on: `2026-12-${n}`, said: "later" as const });

let n = 0;
async function person(titles = "ABCDE") {
  const email = `mark-${++n}-${Date.now()}@example.com`;
  const r = await supabaseAdmin().auth.admin.createUser({ email, email_confirm: true });
  if (r.error) throw r.error;
  const id = r.data.user.id;
  sql(`update profiles set created_at = '2026-10-01', portfolio_theme = 'classic' where id = '${id}'`);
  sql(`insert into subscriptions (user_id, plan, status) values ('${id}', 'max', 'active')`);
  const ids: string[] = [];
  for (const title of titles) {
    const x = await s.createExhbt(id, { ...emptyDoc(), title });
    ids.push(x);
    expect(await s.publishExhbt(x, id, `p-${x.slice(0, 8)}`, { unchecked: true })).toBe(true);
  }
  if (ids.length > 2) sql(`update profiles set featured_exhbt_id = '${ids[2]}' where id = '${id}'`);
  me = { id, email };
  const layout = () => JSON.parse(sql(`select portfolio_layout from profiles where id = '${id}'`)) as Record<string, unknown>;
  const put = (v: unknown) => sql(`update profiles set portfolio_layout = ${lit(v)} where id = '${id}'`);
  const stored = () => {
    const [look, star] = sql(`select coalesce(portfolio_theme,'') || '|' || coalesce(featured_exhbt_id::text,'') from profiles where id = '${id}'`).split("|");
    const order = sql(`select id from exhbts where user_id = '${id}' order by position`).split("\n").map((k) => titles[ids.indexOf(k)]).join("");
    return { look, star: star ? titles[ids.indexOf(star)] : null, order, headline: sql(`select headline from profiles where id = '${id}'`) };
  };
  const open = async () => {
    me = { id, email };
    const data = await loadPortfolioData(id, "localhost:3000", false, { editor: true });
    const saving = savingChanges(data.builder.initial, (state) => savePortfolioAction(JSON.parse(JSON.stringify(state))));
    return { data, was: data.builder.initial, save: async (now: BuilderState) => expect(await saving.save(now)).toMatchObject({ ok: true }) };
  };
  return { id, ids, layout, put, stored, open };
}
const LAYOUT = { v: 1, slots: ["featured", "work", "about", "contact"], tiles: { about: { text: "I am recovering from an illness & so on, 100%" } }, header: { skills: true, linkedin: true }, aim: "Trainee solicitor" };
const use = (s0: BuilderState, look: string, data: Awaited<ReturnType<typeof loadPortfolioData>>) => afterUse(s0, wear(s0, data.builder.newThemes.find((t) => t.id === look)!, data), DAY);
const type = (s0: BuilderState, headline: string) => ({ ...s0, profile: { ...s0.profile, headline } });

test("it is a real database", () => {
  expect(isSupabaseConfigured()).toBe(true);
});

test("Not now is stored on a page with no mark, an empty one, a damaged one and one that has a mark, and no word of the page is in an address", async () => {
  const p = await person("A");
  const pages: [string, unknown, unknown][] = [["no mark", LAYOUT, LAYOUT], ["empty", {}, {}], ["damaged", [1, 2], {}], ["a mark", { ...LAYOUT, mark: "abcdefgh" }, LAYOUT]];
  for (const [name, was, kept] of pages) {
    p.put(was);
    asked.length = 0;
    expect(await s.answerRefresh(p.id, () => later()), name).toEqual(later());
    const { mark, ...now } = p.layout();
    expect(now, name).toEqual({ ...(kept as object), refresh: later() });
    expect(mark, name).toMatch(/^[a-z]{8}$/);
    expect(mark).not.toBe("abcdefgh");
    const written = asked.find((a) => a.method === "PATCH")!;
    say(`${name}: ${written.url.replace(/^.*\/rest/, "/rest").replace(p.id, "<id>")}`);
    for (const { url } of asked) expect(url).not.toMatch(/illness|solicitor|slots/);
  }
});

test("a page too long for any address takes it as well", async () => {
  const p = await person("A");
  const long = { ...LAYOUT, tiles: { about: { text: Array(40).fill("a".repeat(240)).join(" ") } } };
  p.put(long);
  expect(await s.answerRefresh(p.id, () => later())).toEqual(later());
  expect(await s.answerRefresh(p.id, () => later(27))).toEqual(later(27));
  expect(p.layout()).toMatchObject({ ...long, refresh: later(27) });
  say(`a page of ${JSON.stringify(long).length} characters: stored, longest address ${Math.max(...asked.map((a) => a.url.length))}`);
});

test("a save that lands between the read and the write is never lost, with a mark on the page and without", async () => {
  const p = await person("A");
  for (const mark of [{ mark: "abcdefgh" }, {}]) {
    for (const saves of [1, 2]) {
      p.put({ ...LAYOUT, ...mark });
      let left = saves, writes = 0;
      before = async (method, url) => {
        if (method !== "PATCH" || !url.includes("->>mark")) return;
        writes++;
        if (left-- > 0) await s.savePortfolioLayout(p.id, { layout: { ...LAYOUT, aim: `Save ${saves - left}` } as never, hiddenIds: [] });
      };
      expect(await s.answerRefresh(p.id, () => later())).toEqual(later());
      before = null;
      expect(p.layout()).toMatchObject({ aim: `Save ${saves}`, refresh: later() });
      say(`${"mark" in mark ? "with" : "without"} a mark, ${saves} landing in between: the save is there, and so is the answer, in ${writes} goes`);
    }
    // One every time: the page is theirs, and the answer goes without.
    p.put({ ...LAYOUT, ...mark });
    let k = 0;
    before = async (method, url) => {
      if (method === "PATCH" && url.includes("->>mark")) await s.savePortfolioLayout(p.id, { layout: { ...LAYOUT, aim: `Save ${++k}` } as never, hiddenIds: [] });
    };
    expect(await s.answerRefresh(p.id, () => later())).toBeUndefined();
    before = null;
    expect(p.layout()).toMatchObject({ aim: "Save 3" });
    expect(p.layout()).not.toHaveProperty("refresh");
  }
});

test("saves and answers at the same moment, forty times: the last save is always what is there", async () => {
  const p = await person("A");
  let took = 0;
  for (let round = 0; round < 40; round++) {
    const saves = (async () => {
      for (let i = 1; i <= 4; i++) await s.savePortfolioLayout(p.id, { layout: { ...LAYOUT, aim: `Round ${round}, save ${i}` } as never, hiddenIds: [] });
    })();
    const answers = Promise.all([1, 2, 3].map(async (i) => ((await s.answerRefresh(p.id, () => later(25 + i))) ? 1 : 0)));
    await saves;
    took += (await answers).reduce<number>((a, b) => a + b, 0);
    expect(p.layout().aim, `round ${round}`).toBe(`Round ${round}, save 4`);
  }
  say(`160 saves among 120 answers: no save lost; ${took} answers were stored as they were made`);
});

test("the star and the order stay as they are stored when a save leaves them out", async () => {
  const p = await person();
  const was = p.stored();
  await s.savePortfolioLayout(p.id, { layout: LAYOUT as never, hiddenIds: [] });
  expect(p.stored()).toEqual(was);
  await s.savePortfolioLayout(p.id, { layout: LAYOUT as never, hiddenIds: [], featuredExhbtId: null, order: [...p.ids].reverse() });
  expect(p.stored()).toMatchObject({ star: null, order: "EDCBA" });
});

test("two windows, by the site's own load and save: Use and a word both ways round, going back and a word, and a draft published between", async () => {
  const p = await person();
  const first = await p.open(), second = await p.open();
  const used = use(first.was, "plate", first.data);
  await first.save(used);
  await second.save(type(second.was, "A word"));
  expect(p.stored()).toEqual({ look: "plate", star: null, order: "CABDE", headline: "A word" });
  say("Use in one window, then a word in the other:", p.stored());
  const third = await p.open(), fourth = await p.open();
  await third.save(goBack(third.was));
  await fourth.save(type(fourth.was, "Another word"));
  expect(p.stored()).toEqual({ look: "classic", star: "C", order: "ABCDE", headline: "Another word" });
  expect(p.layout()).toMatchObject({ refresh: { said: "later" } });
  expect(p.layout()).not.toHaveProperty("hang");
  say("Go back to it in one, then a word in the other:", p.stored());
  // B is taken down, the page is refreshed, B is published again and A is deleted.
  await s.unpublishExhbt(p.ids[1]!, p.id);
  const fifth = await p.open();
  await fifth.save(use(fifth.was, "field", fifth.data));
  await s.publishExhbt(p.ids[1]!, p.id, `p-${p.ids[1]!.slice(0, 8)}`, { unchecked: true });
  await s.deleteExhbt(p.ids[0]!, p.id);
  const sixth = await p.open();
  await sixth.save(goBack(sixth.was));
  expect(p.stored()).toMatchObject({ look: "classic", star: "C", order: "BCDE" });
  say("a draft published and another deleted, then back:", p.stored());
  // The mark reaches nobody: not the editor, and not a page.
  const { mark } = p.layout() as { mark: string };
  expect(JSON.stringify([(await p.open()).data, await s.getPortfolioProfile(p.id), await s.getOwnPortfolioProfile(p.id)])).not.toContain(mark);
  expect(JSON.stringify(await s.exportUserData(p.id))).toContain(mark);
});
