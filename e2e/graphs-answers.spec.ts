import { test } from "@playwright/test";
import { TITLE_ASK, choose, readAll, settle, type Outcome, type Settled } from "../lib/graphs";
import { RecipeSchema, type Pick } from "../lib/graphs/recipe";
import { dirs, filesOf, is } from "./graphs";

/** What the checker does with a model's answer: good ones pass untouched, wrong ones are put right or refused. */
test("a model's answer: right ones pass as they are, wrong ones are put right or refused", async () => {
  test.setTimeout(90_000);
  const loaded = new Map<string, Settled>();
  const load = async (nn: string) => {
    if (!loaded.has(nn)) loaded.set(nn, settle(await readAll(filesOf(dirs().find((d) => d.startsWith(nn))!))));
    return loaded.get(nn)!;
  };
  const EMPTY: Pick = { form: "none", table: "", x: "", y: [], by: "", mark: "", also: [], title: "", note: "", tested: "", line: "", names: [] };
  const fact = (m: Settled, kind: string, words: RegExp) => {
    const f = m.facts.find((q) => q.kind === kind && words.test(q.words));
    if (!f) throw new Error(`no ${kind} ${words}`);
    return f.id;
  };
  const ask = (m: Settled, p: Partial<Pick>) => choose(m, { ...EMPTY, ...p });
  const said = (o: Outcome) => {
    const r = o.graph!.recipe;
    return r.title.replace(/\{([FS]\d+)\}/g, (_, i) => r.facts.find((f) => f.id === i)?.text ?? r.stated.find((f) => f.id === i)?.text ?? "??");
  };
  const missed = (o: Outcome, id: string) => o.misses.some((q) => q.id === id);
  const show = (o: Outcome) => `${o.origin} ${o.graph?.recipe.form} "${o.graph ? said(o) : ""}" ${JSON.stringify(o.misses)}`;

  /* Right answers pass as they are. */
  const cache = await load("06"),
    T6 = cache.views[0]!.table,
    a = fact(cache, "p95", /no_cache/),
    b = fact(cache, "p95", /[, ]cache$/),
    P6 = { form: "spreads" as const, table: T6, y: ["dur_ms"], by: "run", mark: b };
  let o = ask(cache, {
    ...P6,
    title: `The slowest 5% went from {${a}} to {${b}}`,
    tested: "The same requests with and without a cache",
    names: ["Response time", "Run", "request"],
  });
  is("06 a right answer passes untouched", o.origin === "ai" && o.misses.length === 0 && o.graph!.recipe.form === "spreads", show(o));
  is("06 its title keeps its slots", said(o) === "The slowest 5% went from 1,207.2 ms to 295.8 ms", said(o));
  const w7 = await load("07"),
    T7 = w7.views[0]!.table,
    s2 = fact(w7, "share", /weeks 11 to 18$/),
    s3 = fact(w7, "share", /weeks 19 to 26$/);
  o = ask(w7, {
    form: "shares",
    table: T7,
    x: "Wk no.",
    y: ["HH done", "Opps seen"],
    by: "Ward",
    mark: s2,
    title: `Hand cleaning rose to {${s2}}, then slipped to {${s3}}`,
  });
  is("07 a rise and a slip in one title passes", o.origin === "ai" && /81\.3%, then slipped to 74\.2%/.test(said(o)), show(o));

  /* Wrong columns. */
  o = ask(cache, { ...P6, y: ["Dur MS"], title: `The slowest 5% went from {${a}} to {${b}}` });
  is("a column in another case is put right", o.origin === "ai-repaired" && missed(o, "column") && o.graph!.recipe.y[0] === "dur_ms", show(o));
  o = ask(cache, { ...P6, y: ["latency"], title: "x y z" });
  is(
    "a column that isn't there is mended, and a title of nothing is not kept",
    o.origin === "ai-repaired" &&
      missed(o, "column") &&
      missed(o, "words") &&
      o.graph!.recipe.y[0] === "dur_ms" &&
      said(o) === "Duration by run" &&
      o.questions.includes(TITLE_ASK),
    show(o),
  );
  o = ask(cache, { ...P6, y: ["run"], by: "dur_ms", title: "A made shape of words" });
  is(
    "a group where a number goes is refused or put right",
    missed(o, "fit") && RecipeSchema.safeParse(o.graph!.recipe).success && o.graph!.recipe.y[0] === "dur_ms",
    show(o),
  );
  o = ask(cache, { ...P6, table: "T99", title: `The slowest 5% went from {${a}} to {${b}}` });
  is("a table that isn't there", missed(o, "table") && !!o.graph, show(o));
  const g3 = await load("03"),
    T3 = g3.views[0]!.table;
  o = ask(g3, {
    form: "cloud",
    table: "T2",
    x: "Slump mm",
    y: ["Glass %"],
    title: "Slump against glass in the mixes",
    mark: fact(g3, "mean", /Glass 20%, 28 d/),
  });
  is("five rows are too few for a cloud", o.graph === null || o.graph.recipe.form !== "cloud" || o.graph.recipe.table !== "T2", show(o));

  /* A typed or invented number. */
  o = ask(cache, { ...P6, title: "Responses are 73% faster with the cache" });
  is("an invented number never reaches the page", missed(o, "digits") && !/73/.test(said(o)), show(o));
  o = ask(cache, { ...P6, title: `The slowest 5% fell to {${b}}`, note: "{F999} requests were saved" });
  is("a slot that isn't in the card drops the note", missed(o, "slots") && !(o.graph!.recipe.note ?? "").includes("999"), show(o));
  o = ask(await load("10"), {
    form: "shares",
    table: "T1",
    x: "Group",
    y: ["Count", "Out of"],
    mark: "F1",
    title: "83% found the hours with the new signs",
  });
  is("10 a percentage worked out by the model is refused", missed(o, "digits") && !/%/.test(said(o)), show(o));
  o = ask(cache, { ...P6, title: `Nine times quicker at {${b}}` });
  is("a number in words is checked too", (missed(o, "digits") || missed(o, "claim")) && !/nine/i.test(said(o)), show(o));

  /* A title that claims too much. */
  const d2 = await load("02"),
    T2 = d2.views[0]!.table,
    y2 = d2.views[0]!.y[0]!,
    m2 = d2.views[0]!.mark!.id,
    P2 = { form: "marks" as const, table: T2, y: [y2], mark: m2 };
  for (const [title, why] of [
    ["Everyone was slower with a phone nearby", "everyone"],
    ["A phone on the desk causes slower reactions", "cause"],
    ["This proves phones slow you down", "proof"],
    [`Phones halved reaction speed by {${m2}}`, "halved"],
    [`Reactions fell because of the phone`, "because"],
  ] as const) {
    o = ask(d2, { ...P2, title });
    is(`02 refused: ${why}`, missed(o, "claim") && said(o) !== title, show(o));
  }
  o = ask(d2, { ...P2, title: `Reactions averaged {${m2}} slower with the phone there` });
  is("02 the fair claim passes", o.origin === "ai", show(o));
  o = ask(cache, { ...P6, title: `Response times rose from {${a}} to {${b}}` });
  is("06 rose, and the numbers fall", missed(o, "claim") && !/rose/.test(said(o)), show(o));
  o = ask(cache, { ...P6, title: `The slowest 5% halved, {${a}} to {${b}}` });
  is("06 halved, and it is a quarter", missed(o, "claim"), show(o));
  o = ask(cache, { ...P6, title: `The slowest 5% are four times quicker at {${b}}`, mark: fact(cache, "ratio", /95th/) });
  is("06 four times passes, since the ratio is 4.1", !missed(o, "claim") && !missed(o, "digits"), show(o));
  const w5 = await load("05"),
    V5 = w5.views[0]!,
    P5 = { form: "marks" as const, table: V5.table, y: V5.y, by: V5.by!, mark: V5.mark!.id };
  o = ask(w5, { ...P5, title: "The wage rise cut youth employment" });
  is("05 a difference the scatter could make isn't a fall", missed(o, "claim") && !/cut/.test(said(o)), show(o));
  o = ask(w5, { ...P5, form: "nothing", title: "The wage rise had no effect on youth jobs" });
  is("05 no effect isn't proved", missed(o, "claim") && !/no effect/.test(said(o)), show(o));
  o = ask(w5, { ...P5, form: "nothing", title: "No clear difference in youth jobs after the rise" });
  is("05 no clear difference passes", o.origin === "ai" && o.graph!.recipe.form === "nothing", show(o));
  o = ask(g3, {
    form: "nothing",
    table: T3,
    y: ["Strength N/mm2"],
    by: "Glass % (of sand)",
    mark: fact(g3, "diff", /Glass 40%, 28 d against Glass 0%, 28 d/),
    title: "No clear difference in strength",
  });
  is("03 'nothing changed' is refused where it did", missed(o, "claim") && o.graph!.recipe.form !== "nothing" && !/No clear/.test(said(o)), show(o));

  /* A mean where the spread matters. */
  const mean = fact(cache, "mean", /no_cache/),
    cut = fact(cache, "percent", /mean dur, cache against no_cache$/);
  for (const [name, p] of Object.entries({
    "the mean": { mark: mean, title: `Requests averaged {${mean}} before the cache` },
    "the 54% cut in the mean": { mark: cut, title: `The cache cut response times by {${cut}}` },
  })) {
    o = ask(cache, { ...P6, form: "marks", ...p });
    const mk = o.graph!.recipe.facts.find((f) => f.id === o.graph!.recipe.mark)!;
    is(
      `06 ${name} isn't picked out`,
      missed(o, "centre") && !["mean"].includes(mk.kind) && !/173|54/.test(said(o)),
      `${show(o)} mark ${mk.kind} ${mk.text}`,
    );
  }

  o = ask(cache, {
    ...P6,
    mark: fact(cache, "percent", /95th percentile of dur, cache against/),
    title: `The slowest 5% fell by {${fact(cache, "percent", /95th percentile of dur, cache against/)}}`,
  });
  is("06 a fall prints without a minus sign", said(o) === "The slowest 5% fell by 75.5%", show(o));

  /* Odd shapes. */
  for (const raw of [
    null,
    7,
    "",
    "not json",
    [],
    {},
    { form: "pie" },
    { form: "spreads", y: 7, also: { a: 1 }, title: [] },
    { graph: { form: "marks" } },
  ]) {
    o = choose(cache, raw);
    is(`odd answer ${JSON.stringify(raw)}`, !!o.graph && RecipeSchema.safeParse(o.graph.recipe).success && o.misses.length > 0, show(o));
  }
  o = ask(cache, { ...P6, title: "Read more at www.example.com today" });
  is("a link in a title", missed(o, "words") && !/www/.test(said(o)), show(o));
  o = ask(cache, { ...P6, title: "Is the cache faster at the slow end?" });
  is("a question for a title", missed(o, "words"), show(o));
  o = ask(cache, { ...P6, title: "The cache made the slowest requests in the whole test run very much quicker than they ever were before" });
  is("a title that runs on", missed(o, "words"), show(o));
  o = choose(cache, JSON.stringify({ ...EMPTY, ...P6, title: `The slowest 5% fell to {${b}}` }));
  is("an answer sent as text", o.origin === "ai", show(o));
});
