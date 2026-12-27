import { test } from "@playwright/test";
import { figure } from "../components/graphs/draw/figure";
import { marksOf, names } from "../components/graphs/draw/asked/marks";
import { askedGraph, candidates, chosen } from "../lib/graphs/eye";
import { read } from "../lib/graphs/forms/all";
import { paperOf } from "../lib/graphs/paper";
import { readAll, type Material } from "../lib/graphs/read-all";
import { is } from "./graphs";
import { plan } from "./fixtures/graphs/cases/r15-asked-kit";

/**
 * Round 37, the whole set. A write-up gives the averages of two or three questions and its file has answers to six: all six are drawn, and the ones the write-up names are the
 * dark ones. Only where nothing has to be guessed. Every project here is made up.
 */
test("round 37, the whole set", async () => {
  const enc = new TextEncoder(),
    files = (l: Record<string, string>) => readAll(Object.entries(l).map(([name, t]) => ({ name, bytes: enc.encode(t) }))),
    TOPICS = ["Queues", "Signs", "Seating", "Toilets", "Cafe prices", "Staff help"],
    /** Twelve visitors to a museum, who said of six things how much each matters and how good it was, both from 1 to 5. */
    answer = (q: number, side: number, i: number): number =>
      Math.max(1, Math.min(5, (side ? [2, 3, 3, 4, 2, 4] : [5, 4, 4, 3, 4, 4])[q]! + ((i * (q + 2) + side * 3) % 3) - 1)),
    mean = (q: number, side: number, n = 12): number => Array.from({ length: n }, (_, i) => answer(q, side, i)).reduce((a, b) => a + b, 0) / n,
    two = (v: number): string => v.toFixed(2),
    heads = (of: (q: number, side: number) => string): string[] => [0, 1].flatMap((s) => TOPICS.map((_, q) => of(q, s))),
    sheet = (of: (q: number, side: number) => string, o: { n?: number; more?: (i: number) => (string | number)[]; head?: string[] } = {}): string =>
      [
        ["visitor", ...heads(of), ...(o.head ?? [])],
        ...Array.from({ length: o.n ?? 12 }, (_, i) => [
          i + 1,
          ...[0, 1].flatMap((s) => TOPICS.map((_, q) => answer(q, s, i))),
          ...(o.more?.(i) ?? []),
        ]),
      ]
        .map((r) => r.join(","))
        .join("\n"),
    coded = (q: number, s: number) => `${s ? "P" : "I"}_Q${q + 1}`,
    KEY = `\n\n| Code | Question |\n|---|---|\n${TOPICS.map((t, q) => `| Q${q + 1} | ${t} |`).join("\n")}\n`,
    text = (key: boolean, said = [0, 1]) =>
      `# What do visitors to a small museum want?\n\nTwelve visitors scored six things for importance and for performance, from 1 to 5. ${said
        .map((q) => `${TOPICS[q]} averaged ${two(mean(q, 0))} for importance and ${two(mean(q, 1))} for performance.`)
        .join(" ")} The other things were closer together.${key ? KEY : ""}`,
    ROWS = (qs: number[]): [string, ...string[]][] => qs.map((q) => [TOPICS[q]!, two(mean(q, 0)), two(mean(q, 1))]),
    PLAN = (rows: [string, ...string[]][], kind: "cloud" | "pairs" | "sides" = "pairs") =>
      plan({
        kind,
        title: "Queues and signs matter most and score worst",
        finding: "Queues and signs matter most to visitors and score worst.",
        measure: "Average score, 1 to 5",
        across: ["Importance", "Performance"],
        rows,
        strong: rows.map((r) => r[0]),
        oneIs: "question",
      });
  async function whole(m: Material, p: ReturnType<typeof plan>) {
    const { paper } = paperOf(m),
      a = await askedGraph(m, paper, p);
    if ("cant" in a) return { cant: a.cant };
    // Two rows are too few for a cloud, so there the six are the plan's own picture.
    return { a, whole: a.whole ?? (p.kind === "cloud" ? a.g : undefined), list: candidates(m, paper, p, a) };
  }
  const said = (r: Awaited<ReturnType<typeof whole>>): string =>
    "cant" in r ? `refused: ${r.cant}` : r.whole ? `drawn: ${names(read(r.whole)).join(", ")}` : "only the plan's own";

  const m = await files({ "scores.csv": sheet(coded), "report.md": text(true) });
  for (const kind of ["pairs", "sides", "cloud"] as const) {
    const r = await whole(m, PLAN(ROWS([0, 1]), kind));
    if ("cant" in r || !r.whole) {
      is(`${kind}: all six are drawn`, false, said(r));
      continue;
    }
    const g = read(r.whole),
      N = names(g);
    is(`${kind}: all six are drawn, by the words of the project's own key`, N.length === 6 && TOPICS.every((t) => N.includes(t)), N.join(", "));
    is(
      `${kind}: the two that the write-up names are the dark ones`,
      (r.whole.recipe.strongs ?? []).join() === "Queues,Signs",
      JSON.stringify(r.whole.recipe.strongs),
    );
    const at = (q: number) => marksOf(g).filter((x) => x.row === N.indexOf(TOPICS[q]!));
    is(
      `${kind}: every number is the average of its own column`,
      TOPICS.every((_, q) => at(q).some((x) => two(x.v!) === two(mean(q, 1)))),
      TOPICS.map(
        (_, q) =>
          `${at(q)
            .map((x) => x.v)
            .join("/")} for ${two(mean(q, 1))}`,
      ).join(", "),
    );
    // The look says yes to every one of them: the fullest opens, and the plan's own is still there to swap to.
    const seen = chosen(r.list, {
      pictures: r.list.map((c) => ({ letter: c.letter, told: "Two things that matter and score badly.", shows: "yes" as const, untrue: [] })),
      best: r.list[0]!.letter,
      why: "",
    });
    is(
      `${kind}: the one with all six opens, and the plan's own is offered beside it`,
      "g" in seen &&
        names(read(seen.g)).length === 6 &&
        (kind === "cloud" || r.list.some((c) => c.from === "asked" && names(read(c.g)).length === 2)),
      "cant" in seen ? seen.cant : r.list.map((c) => c.from).join(),
    );
    const page = figure(r.whole, [720], { id: "w" }).html.replace(/<[^>]+>/g, " ");
    is(`${kind}: the page says where the numbers come from`, /average of one column/i.test(page) && !/coded/i.test(page), page.slice(-400));
  }
  /* Headings that are words need no key. */
  {
    const words = await files({
        "scores.csv": sheet((q, s) => `${s ? "perf" : "imp"}_${["queues", "signs", "seating", "toilets", "prices", "help"][q]}`),
        "report.md": text(false),
      }),
      r = await whole(words, PLAN(ROWS([0, 1])));
    is("headings that are words themselves need no key", "whole" in r && !!r.whole && names(read(r.whole)).length === 6, said(r));
  }
  /* One number a row, as dots. */
  {
    const p = plan({
        kind: "dots",
        title: "Queues matter most to visitors",
        finding: "Queues matter most to visitors.",
        measure: "Average importance, 1 to 5",
        rows: [0, 1, 3].map((q) => [TOPICS[q]!, two(mean(q, 0))]),
        strong: ["Queues"],
        oneIs: "question",
      }),
      file = await files({
        "scores.csv": sheet((q, s) => `${s ? "P_" : ""}Q${q + 1}`)
          .split("\n")
          .map((l) => l.split(",").slice(0, 7).join(","))
          .join("\n"),
        "report.md": text(true, [0, 1, 3]),
      }),
      r = await whole(file, p);
    is("one number a row: all six stand under each other", "whole" in r && !!r.whole && names(read(r.whole)).length === 6, said(r));
  }
  /* Nobody is guessed at. */
  const none = async (what: string, l: Record<string, string>, rows = ROWS([0, 1])) => {
    const r = await whole(await files(l), PLAN(rows));
    is(what, !("whole" in r && r.whole), said(r));
  };
  await none("codes without a key are left alone: nobody can say what Q3 asks", { "scores.csv": sheet(coded), "report.md": text(false) });
  {
    const off: [string, ...string[]][] = [["Queues", two(mean(0, 0)), two(mean(0, 1) + 0.2)], ROWS([1])[0]!],
      t = text(true).replace(`and ${two(mean(0, 1))} for performance`, `and ${two(mean(0, 1) + 0.2)} for performance`);
    await none("a copied number that is no column's average stops it", { "scores.csv": sheet(coded), "report.md": t }, off);
  }
  await none("one copied row is no set", { "scores.csv": sheet(coded), "report.md": text(true, [0]) }, ROWS([0]));
  {
    const few = 6,
      t = text(true).replace(/averaged [\d.]+ for importance and [\d.]+ for performance/g, "averaged X"),
      q = [0, 1].map((k): [string, ...string[]] => [TOPICS[k]!, two(mean(k, 0, few)), two(mean(k, 1, few))]);
    let i = 0;
    await none(
      "six rows are a table of results, and no file of answers",
      {
        "scores.csv": sheet(coded, { n: few }),
        "report.md": t.replace(/averaged X/g, () => `averaged ${q[i]![1]} for importance and ${q[i++]![2]} for performance`),
      },
      q,
    );
  }
  {
    const t = text(true)
      .replace(/Queues averaged/, "Car park averaged")
      .replace("What do visitors", "What do people");
    await none("a name that the key gives to another question stops it", { "scores.csv": sheet(coded), "report.md": t }, [
      ["Car park", ...ROWS([0])[0]!.slice(1)] as [string, ...string[]],
      ROWS([1])[0]!,
    ]);
  }
  {
    // The same scores a second time under other letters: two sets fit, and code can't say which was meant.
    const again = heads((q, s) => `${s ? "B" : "A"}_Q${q + 1}`);
    await none("two sets of columns that both fit stop it", {
      "scores.csv": sheet(coded, { head: again, more: (i) => [0, 1].flatMap((s) => TOPICS.map((_, q) => answer(q, s, i))) }),
      "report.md": text(true),
    });
  }
  /* A code for no answer, which the averages of the write-up prove. */
  {
    const lines = sheet(coded).split("\n"),
      // Two more visitors, who left most of the page blank and are typed as 99.
      more = [13, 14].map((v) => [v, ...Array.from({ length: 12 }, () => 99)].join(",")),
      r = await whole(await files({ "scores.csv": [...lines, ...more].join("\n"), "report.md": text(true) }), PLAN(ROWS([0, 1])));
    is("99 is no score, and the averages say so", "whole" in r && !!r.whole && marksOf(read(r.whole)).every((x) => x.v! <= 5), said(r));
    if ("whole" in r && r.whole) {
      const page = figure(r.whole, [720], { id: "c" }).html.replace(/<[^>]+>/g, " ");
      is("the page says it in one short line", /Answers coded 99 are left out, as in the write-up\./.test(page), page.slice(-500));
    }
  }
});
