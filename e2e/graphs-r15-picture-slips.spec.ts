import { test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { is } from "./graphs";
import { PICTURED } from "./fixtures/graphs/cases/where";
import { measure } from "../lib/graphs/picture/measure";
import { inksIn } from "../lib/graphs/picture/ink";
import { Picture, type Rgb } from "../lib/graphs/picture/pixels";
import { long, mixed } from "../lib/graphs/picture/words";
import { type PictureAnswer } from "../lib/graphs/picture/ask";
import { load, score, shaken, type Truth } from "./fixtures/graphs/cases/r15-picture-kit";

/**
 * Answers with one slip each, of the kinds the second look found or tried. Each is mended or refused: `sure` with a wrong number in it is
 * the one thing that may not happen. What can't be caught is written at the foot, and tested as such, so that nobody takes it for caught.
 */
test("answers with one slip each, of the kinds the second look found or tried", async () => {
  test.setTimeout(180_000);
  const at = `${PICTURED}/s2-`;
  type A = PictureAnswer;
  const swap = <T, K extends keyof T>(v: T[], i: number, j: number, k: K) => ([v[i]![k], v[j]![k]] = [v[j]![k], v[i]![k]]);
  async function go(name: string, slip: (a: A) => void) {
    const t = JSON.parse(readFileSync(`${at}${name}.json`, "utf8")) as Truth,
      a = shaken(t, 3, 3, 0.004);
    slip(a);
    const g = measure(await load(`${at}${name}.png`), a, `${name}.png`),
      s = score(t, g, a);
    return {
      g,
      s,
      wrong: g.sure && (!!t.trap || s.wrong + s.made + s.names > 0 || s.missed > 0),
      say: `${g.why.join()} right ${s.right} of ${s.of}, wrong ${s.wrong}, missed ${s.missed}, made up ${s.made}, named wrong ${s.names}`,
    };
  }
  const names = (a: A) => swap(a.sets, 0, 1, "name");
  const without = (set: number) => (a: A) => {
    a.sets.splice(set - 1, 1);
    a.marks = a.marks.filter((m) => m.set !== set);
  };
  const slips: [string, string, (a: A) => void][] = [
    [
      "cross",
      "two readings change lines at one week",
      (a) => {
        const [p, q] = a.marks.filter((m) => Number(m.at) === 5);
        [p!.value, q!.value, p!.y, q!.y] = [q!.value, p!.value, q!.y, p!.y];
      },
    ],
    [
      "cross",
      "the lines change over once they have crossed",
      (a) => {
        for (const m of a.marks) if (Number(m.at) > 3) m.set = 3 - m.set;
      },
    ],
    ["cross", "the key's names are the wrong way round", names],
    [
      "cross",
      "the key's names and places are the wrong way round, and the colours are right",
      (a) => {
        names(a);
        swap(a.sets, 0, 1, "keyX");
        swap(a.sets, 0, 1, "keyY");
      },
    ],
    [
      "cross",
      "the key's colours are the wrong way round",
      (a) => {
        swap(a.sets, 0, 1, "colour");
      },
    ],
    ["late", "a long name and a short one change places in the key", names],
    [
      "late",
      "one name along the bottom is left out",
      (a) => {
        a.bottom.ticks.splice(2, 1);
        a.marks = a.marks.filter((m) => m.at !== "East");
      },
    ],
    ["curved", "a long name and a short one change places in the key", names],
    [
      "few",
      "a mark is moved ten pixels, its reading too",
      (a) => {
        const m = a.marks[3]!;
        m.x += 7;
        m.y -= 7;
        m.value += 1.2;
        m.at = String(Number(m.at) + 0.15);
      },
    ],
    [
      "few",
      "every mark is ten pixels too high",
      (a) => {
        for (const m of a.marks) {
          m.y -= 10;
          m.value += 0.8;
        }
      },
    ],
    [
      "few",
      "a dot isn't mentioned",
      (a) => {
        a.marks.splice(2, 1);
      },
    ],
    [
      "fourticks",
      "the top tick is read wrong",
      (a) => {
        a.side.ticks[3]!.says = "70";
      },
    ],
    [
      "fourticks",
      "a middle tick is read wrong",
      (a) => {
        a.side.ticks[1]!.says = "20";
      },
    ],
    [
      "fourticks",
      "every tick is a place too high, the readings to match",
      (a) => {
        const s = a.side.ticks;
        a.side.ticks = [0, 1, 2].map((k) => ({ says: s[k]!.says, at: s[k + 1]!.at }));
        for (const m of a.marks) m.value -= 25;
      },
    ],
    [
      "fourticks",
      "every tick is ten times too big, the readings to match",
      (a) => {
        for (const t of a.side.ticks) if (t.says !== "0") t.says += "0";
        for (const m of a.marks) m.value *= 10;
      },
    ],
    [
      "fourticks",
      "one name along the bottom is left out",
      (a) => {
        a.bottom.ticks.splice(4, 1);
        a.marks.pop();
      },
    ],
    [
      "from40",
      "bars that stand on 40 are said to stand on 0",
      (a) => {
        a.side.ticks[0]!.says = "0";
      },
    ],
    [
      "tens",
      "a scale of tens is called plain",
      (a) => {
        a.side.type = "numbers";
      },
    ],
    [
      "tens",
      "a scale of tens is called plain, and has three ticks",
      (a) => {
        a.side.type = "numbers";
        a.side.ticks.splice(0, 1);
      },
    ],
    [
      "smooth",
      "a line with no marks is said to have them",
      (a) => {
        a.sets[0]!.drawn = "line with markers";
        a.marks = a.marks.filter((m) => Number(m.at) % 4 === 0);
      },
    ],
    [
      "smooth",
      "a line with no marks is said to be dots",
      (a) => {
        a.kind = "dots";
        a.sets[0]!.drawn = "dots";
      },
    ],
    ["three", "a third line isn't mentioned", without(3)],
    [
      "three",
      "a third line isn't mentioned, nor any key",
      (a) => {
        without(3)(a);
        for (const s of a.sets) s.keyX = s.keyY = null;
      },
    ],
    [
      "days",
      "Mar 14 is a day, not a month of 2014",
      (a) => {
        a.bottom.type = "dates";
      },
    ],
    ["second", "a second scale isn't mentioned", () => {}],
    [
      "upper",
      "the upper half of an interval is not a standard error",
      (a) => {
        a.errorBars = "mean, 95% CI";
      },
    ],
  ];
  for (const [name, slip, f] of slips) {
    const r = await go(name, f);
    is(`${name}: ${slip}: mended or refused`, !r.wrong, r.say);
  }
  {
    const { g } = await go("upper", (a) => {
      a.errorBars = "mean, 95% CI";
    });
    is(
      "no lower half is made up for an interval",
      !g.table?.head.some((h) => h.includes("±")) && g.notes.some((n) => n.includes("left out")),
      ...g.notes,
    );
    const se = await go("upper", () => {});
    is(
      "the upper half of a standard error is enough, and we say so",
      !!se.g.table?.head.some((h) => h.includes("± SE")) && se.g.notes.some((n) => n.includes("upper half")),
      ...se.g.notes,
    );
    const big = await go("few-soft", () => {});
    is(
      "a small picture made bigger says its numbers are rougher",
      big.g.notes.some((n) => n.includes("made bigger")),
      ...big.g.notes,
    );
    const plain = await go("few", () => {});
    is("an ordinary one doesn't", !plain.g.notes.some((n) => n.includes("made bigger")), ...plain.g.notes);
    const week = await go("days", (a) => {
      a.bottom.title = "";
    });
    is("days along the bottom are called days where nothing is written under them", week.g.table?.head[0] === "Day", ...(week.g.table?.head ?? []));
    const lost = await go("oddone", () => {});
    is("a dot in a colour nobody mentioned refuses the graph for that reason", lost.g.why.includes("left out"), ...lost.g.why);
    const ten = await go("fourticks", (a) => {
      for (const t of a.side.ticks) if (t.says !== "0") t.says += "0";
      for (const m of a.marks) m.value *= 10;
    });
    is("numbers longer than the print refuse the graph for that reason", ten.g.why.includes("tick size"), ...ten.g.why);
  }
  is("a long word is longer than a short one", long("Fertilised plots") > 3 * long("Bare"));
  is(
    "two names given to each other are seen when their lengths differ",
    mixed(
      ["Fertilised plots", "Bare"],
      [
        { wide: 30, tall: 10 },
        { wide: 110, tall: 12 },
      ],
    ),
  );
  is(
    "and when they are right nothing is said",
    !mixed(
      ["Bare", "Fertilised plots"],
      [
        { wide: 30, tall: 10 },
        { wide: 110, tall: 12 },
      ],
    ),
  );
  is(
    "names of one length can't be told apart, so nothing is said",
    !mixed(
      ["North", "West"],
      [
        { wide: 36, tall: 10 },
        { wide: 38, tall: 10 },
      ],
    ),
  );
  {
    // Two inks, a lot of the first and little of the second, on white.
    const inks = (much: Rgb, little: Rgb) => {
      const c = new Uint8Array(120 * 80 * 3).fill(255),
        put = (l: number, t: number, r: number, b: number, k: Rgb) => {
          for (let y = t; y < b; y++) for (let x = l; x < r; x++) c.set(k, (y * 120 + x) * 3);
        };
      put(5, 5, 60, 45, much);
      put(70, 60, 95, 64, little);
      return inksIn(new Picture({ w: 120, h: 80, c }), { l: 0, t: 0, r: 120, b: 80 }, [255, 255, 255]).length;
    };
    is("a thin part of a purple line is no second ink", inks([148, 1, 211], [186, 88, 226]) === 1);
    is("a dark blue line beside a dark grey axis is one", inks([61, 64, 66], [37, 69, 99]) === 2);
  }
  {
    // The known limit: two names of about one length given to each other. The student's own look at the picture beside ours is the guard.
    const r = await go("late", (a) => {
      const t = a.bottom.ticks;
      [t[0]!.says, t[3]!.says] = [t[3]!.says, t[0]!.says];
      for (const m of a.marks) m.at = m.at === "North" ? "West" : m.at === "West" ? "North" : m.at;
    });
    is("the limit, as it stands: North and West given to each other come through", r.g.sure && r.wrong, r.say);
  }
});
