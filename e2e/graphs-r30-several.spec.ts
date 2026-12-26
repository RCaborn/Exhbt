import { test } from "@playwright/test";
import { type Checked } from "../components/graphs/draw";
import { figure } from "../components/graphs/draw/figure";
import { fill } from "../components/graphs/draw/text";
import { paperOf } from "../lib/graphs/paper";
import { severalIn } from "../lib/graphs/several";
import { type Col } from "../lib/graphs/table";
import { is } from "./graphs";
import { ask, type Out, withFile } from "./fixtures/graphs/cases/r15-asked-kit";

test("r30-several", async () => {
  /**
   * Several answers in one cell, 26 December: a question where people tick all that apply, as a form hands it over, and the themes that somebody typed beside a comment.
   * Each answer counts once for everybody who gave it. Each rule with what has to stay in one piece. Every project here is made up.
   */
  const html = (g: Checked | undefined, w = 720): string => (g ? figure(g, [w], { id: "q" }).html : ""),
    notes = (o: Out): string => (o.g?.recipe.notes ?? []).join(" ").replace(/\u00a0/g, " "),
    title = (o: Out): string => (o.g ? fill(o.g.recipe.title, o.g.recipe) : o.cant),
    counts = (o: Out): string => {
      const N = (o.g?.recipe.set?.names ?? o.g?.data?.cols.find((c) => c.name === "name")?.levels ?? []) as string[],
        row = o.g?.data?.cols.find((c) => c.name === "name")?.v ?? [];
      return [...new Set(row)]
        .map((k) => `${N[Number(k)]} ${o.v[row.indexOf(k)]}`)
        .sort()
        .join(", ");
    },
    column = (raw: string[]) => severalIn({ name: "answer", raw, type: "label", dp: 0, gaps: 0 } as unknown as Col);

  /** Thirty students, how they reach the library. Email 18, Chat 14, Phone 9, In person 7; two gave no answer. */
  const ways = [
      ...Array(6).fill("Email;Chat;"),
      ...Array(4).fill("Email;Phone;"),
      ...Array(3).fill("Email;Chat;In person;"),
      ...Array(5).fill("Email;"),
      ...Array(5).fill("Chat;"),
      ...Array(2).fill("Phone;In person;"),
      "In person;",
      "In person;",
      "Phone;",
      "Phone;",
      "Phone;",
      "",
      "",
    ] as string[],
    text =
      "# How students reach the library\n\nI asked 32 students how they get in touch with the library, and they could tick all that apply. Email came first, ticked by 18 of the 30 who answered (60%). Chat came next with 14.\n",
    rows = (sep: string) => [
      ["id", "year", "How do you reach us?"],
      ...ways.map((w, i) => [
        `S${i + 1}`,
        i % 2 ? "First year" : "Final year",
        w.split(";").filter(Boolean).join(sep) + (sep === ";" && w ? ";" : ""),
      ]),
    ];

  /* ---------- Counted one by one, whichever form it came from ---------- */
  for (const [name, sep] of [
    ["a semicolon and one at the end", ";"],
    ["a comma", ", "],
    ["a bar", " | "],
  ] as const) {
    const m = await withFile("answers.csv", rows(sep), text),
      o = ask(m, {
        kind: "dots",
        title: "Most students reach the library by email: 18 of 30",
        finding: "Email came first, ticked by 18 of the 30 who answered.",
        measure: "Students who ticked each way, count",
        file: { table: "T1", x: "How do you reach us?", how: "count", leaveOut: [{ column: "How do you reach us?", values: [""] }] },
      });
    is(`${name}: every answer is counted by itself`, counts(o) === "Chat 14, Email 18, In person 7, Phone 9", counts(o), o.cant);
    is(`${name}: the title stands`, title(o).includes("18 of 30"), title(o));
    is(`${name}: the question keeps its words`, /nothing under .How do you reach us\?/.test(notes(o)), notes(o));
    is(`${name}: the reader is told that they overlap`, /add up to 48, from 30 rows/.test(notes(o)), notes(o));
  }

  /* ---------- What Haiku reads of such a column ---------- */
  {
    const many = [...Array(3)].flatMap(() => rows(";").slice(1)).map((r, i) => [`S${i + 1}`, r[1]!, r[2]!]),
      m = await withFile("answers.csv", [rows(";")[0]!, ...many], text),
      { user } = paperOf(m);
    is(
      "the card lists the answers one by one",
      /holds several answers in a cell, each counted by itself: Email \(54\), Chat \(42\)/.test(user),
      user.match(/"How do.*/)?.[0],
    );
  }

  /* ---------- One answer in two groups, and shares out of the people ---------- */
  {
    const m = await withFile("answers.csv", rows(";"), text),
      one = ask(m, {
        kind: "shares",
        title: "Final years and first years email alike",
        finding: "Email was ticked by both years.",
        measure: "Share who ticked email, %",
        file: { table: "T1", x: "year", y: ["How do you reach us?"], how: "share", values: ["Email"] },
      }),
      of = (one.g?.data?.cols.find((c) => c.name === "of")?.v ?? []) as number[];
    is("a share is of everybody whose cell holds the answer", one.v.reduce<number>((a, v) => a + (v ?? 0), 0) === 18, one.v.join(), one.cant);
    is("and out of the people who answered", of.reduce((a, v) => a + v, 0) === 30, of.join());
    const all = ask(m, {
        kind: "shares",
        title: "60% of students reach the library by email",
        finding: "Email came first, ticked by 18 of the 30 who answered (60%).",
        measure: "Share of students who ticked each way, %",
        file: { table: "T1", x: "How do you reach us?", how: "count" },
      }),
      out = (all.g?.data?.cols.find((c) => c.name === "of")?.v ?? []) as number[];
    is("shares of every answer are out of the people too", out.length === 4 && out.every((v) => v === 30), out.join(), all.cant);
    is("60% is 18 of 30", /60%/.test(html(all.g)), title(all));
    const whole = ask(m, {
      kind: "whole",
      title: "Email is the largest part",
      finding: "Email came first.",
      measure: "Students who ticked each way",
      file: { table: "T1", x: "How do you reach us?", how: "count" },
    });
    is("answers that overlap are no parts of a whole", !whole.g && /overlap/.test(whole.cant), whole.cant);
  }

  /* ---------- A column to tick for each answer ---------- */
  {
    const T = [
        ["id", "Email", "Chat", "Phone"],
        ...ways.filter(Boolean).map((w, i) => [`S${i + 1}`, w.includes("Email") ? 1 : 0, w.includes("Chat") ? 1 : 0, w.includes("Phone") ? 1 : 0]),
      ],
      o = ask(await withFile("ticks.csv", T, text), {
        kind: "dots",
        title: "Most students reach the library by email: 18 of 30",
        finding: "Email came first, ticked by 18 of the 30 who answered.",
        measure: "Students who ticked each way, count",
        file: { table: "T1", y: ["Email", "Chat", "Phone"], how: "count" },
      });
    is("of ones and noughts the ones are counted", counts(o) === "Chat 14, Email 18, Phone 9", counts(o), o.cant);
  }

  /* ---------- What stays in one piece ---------- */
  {
    const x = (n: number, s: string): string[] => Array(n).fill(s) as string[];
    is("a town and its country", column([...x(5, "Leeds, UK"), ...x(5, "Cork, Ireland"), ...x(6, "Hull, UK")]) === null);
    is("one answer with a comma in it", column([...x(9, "Full-time, paid"), ...x(8, "Part-time, paid"), ...x(6, "Unemployed")]) === null);
    is(
      "one outcome with a semicolon in it",
      column([...x(9, "Investigation complete; no suspect identified"), ...x(8, "Under investigation"), ...x(6, "Offender charged")]) === null,
    );
    is("a comment", column(x(1, "Too loud; I left").concat(...["Good food", "Slow; cold", "Nice staff", "Long queue; no seats"])) === null);
    is("a key", column(x(4, "1 = agree; 2 = disagree; 3 = neither")) === null);
    const rent = column([
      ...x(5, "Rent, bills and food, Travel"),
      ...x(4, "Travel"),
      ...x(4, "Travel, Books"),
      ...x(3, "Books"),
      ...x(3, "Books, Going out"),
      ...x(3, "Going out, Travel"),
    ]);
    is(
      "an answer with a comma stays whole among others",
      !!rent?.names.some((q) => q.name === "Rent, bills and food"),
      rent?.names.map((q) => q.name).join(" / "),
    );
    const typed = column([...x(5, "email; Phone"), ...x(6, "Email"), ...x(4, "Phone; Email "), ...x(3, "phone")]);
    is(
      "one answer typed two ways is one",
      typed?.names.map((q) => `${q.name} ${q.n}`).join() === "Email 15,Phone 12",
      typed?.names.map((q) => `${q.name} ${q.n}`).join(),
    );
  }
});
