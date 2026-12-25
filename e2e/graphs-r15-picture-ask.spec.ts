import { test } from "@playwright/test";
import { createRequire } from "node:module";
import { is } from "./graphs";
import { PICTURE_LIMITS, PictureAnswer, SYSTEM, readAnswer, sizeToSend, toOriginal, wordsFor } from "../lib/graphs/picture/ask";
import { labelDay, labelNumber } from "../lib/graphs/picture/axes";
import { WHY } from "../lib/graphs/picture/why";
import { answerOf, type Truth } from "./fixtures/graphs/cases/r15-picture-kit";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PICTURED } from "./fixtures/graphs/cases/where";

/** The question about a picture: how large it is sent, its places brought back, an answer in odd words put right, and a shape the site can send. */
test("the question about a picture", async () => {
  const squares = (s: { width: number; height: number }) => Math.ceil(s.width / 28) * Math.ceil(s.height / 28);
  for (const [w, h] of [
    [320, 240],
    [1100, 700],
    [1568, 784],
    [1500, 930],
    [4032, 3024],
    [3000, 400],
    [600, 5000],
  ] as const) {
    const s = sizeToSend(w, h);
    is(
      `${w} by ${h} is sent small enough to keep its places`,
      Math.max(s.width, s.height) <= 1568 && squares(s) <= 1568 && s.width <= w && s.height <= h,
      JSON.stringify(s),
    );
    is(`${w} by ${h} keeps its shape`, Math.abs(s.width / s.height / (w / h) - 1) < 0.01, JSON.stringify(s));
  }
  is("a small picture is sent as it is", JSON.stringify(sizeToSend(900, 600)) === '{"width":900,"height":600}');
  is("the words beside the picture give its size", wordsFor({ width: 900, height: 600 }).includes("900 pixels wide and 600 pixels high"));

  const t = JSON.parse(readFileSync(join(PICTURED, "three.json"), "utf8")) as Truth,
    a = answerOf(t),
    back = toOriginal(a, { width: 500, height: 360 }, { width: 1000, height: 720 });
  is(
    "places come back in the picture's own pixels",
    back.marks[4]!.x === a.marks[4]!.x * 2 && back.side.ticks[1]!.at === a.side.ticks[1]!.at * 2 && back.sets[1]!.keyY === a.sets[1]!.keyY! * 2,
  );
  is("values are left alone", back.marks[4]!.value === a.marks[4]!.value);
  is("a whole answer comes through unchanged", JSON.stringify(readAnswer(a)) === JSON.stringify(a));

  const odd = readAnswer({
    ...a,
    kind: "Line graph?",
    bottom: { ...a.bottom, type: "Numbers" },
    sets: a.sets.map((s) => ({ ...s, drawn: "line-with-markers" })),
    marks: [...a.marks, { set: 1, at: "x", value: "none", x: 1, y: 2 }],
  });
  is("a kind in words of its own falls on the safe side", odd?.kind === "another graph", odd?.kind);
  is("a scale's name in another case is understood", odd?.bottom.type === "numbers");
  is("a way of drawing with dashes is understood", odd?.sets[0]?.drawn === "line with markers");
  is("a mark without a number is dropped", odd?.marks.length === a.marks.length);
  for (const v of [null, "text", 4, [], {}]) {
    const g = readAnswer(v);
    is(`an answer of ${JSON.stringify(v)} gives no graph`, !g || g.kind === "another graph", g?.kind);
  }

  const req = createRequire(join(process.cwd(), "x.js")),
    { zodOutputFormat } = req("@anthropic-ai/sdk/helpers/zod") as { zodOutputFormat: (s: unknown) => { schema: Record<string, unknown> } },
    shape = JSON.stringify(zodOutputFormat(PictureAnswer).schema);
  is("the shape can be sent by the site", shape.includes('"additionalProperties":false') && shape.length < 12000, shape.length);
  is("the question names how many marks to give", SYSTEM.includes(`${PICTURE_LIMITS.marksAsked} marks or fewer`));

  for (const [says, v] of [
    ["12", 12],
    ["1,500", 1500],
    ["\u22124", -4],
    ["30%", 30],
    ["0.05", 0.05],
    ["10\u2075", 1e5],
  ] as const)
    is(`"${says}" on an axis`, labelNumber(says) === v, labelNumber(says));
  is("days on an axis are a day apart", labelDay("2 Mar 2024")! - labelDay("1 Mar 2024")! === 1);

  for (const [k, s] of Object.entries(WHY))
    is(`"${k}" is said in one or two plain sentences`, /^[A-Z][^\u2014:]+\.$/.test(s) && s.split(/[.] /).length <= 2 && s.length < 150, s);
});
