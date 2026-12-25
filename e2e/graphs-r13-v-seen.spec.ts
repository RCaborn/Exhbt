import { test } from "@playwright/test";
import { layout, rowsOf, type Checked } from "../components/graphs/draw";
import { formOf } from "../lib/graphs/forms/all";
import { Graph } from "../components/graphs/draw/scene";
import { headedOnce } from "../lib/graphs/forms/kit";
import { TABLES } from "./fixtures/graphs/cases/clock/tables";
import { drawn, material } from "./fixtures/graphs/cases/forms-kit";
import { CASES as EVENS } from "./fixtures/graphs/cases/made-evens";
import { CASES as CONTROL } from "./fixtures/graphs/cases/made-control";
import { CASES as VOLCANO } from "./fixtures/graphs/cases/made-volcano";
import { figure } from "../components/graphs/draw/figure";
import { guess } from "../components/graphs/draw/text";
import { asDrawn, marksOf, readLook } from "../components/graphs/draw/look";
import { readAll } from "../lib/graphs/read-all";
import { csv, file } from "./fixtures/graphs/cases/book";
import { LOOKS } from "./fixtures/graphs/cases/looks";
import { is } from "./graphs";

/** What the pictures of the newer kinds showed on a visitor's page: a share picked out by a mark of another size, an axis with no name, a line that spoke of "its" with nothing before it. */
test("what the pictures of the newer kinds showed on a visitor's page", async () => {
  const make = async (form: string, C: readonly { name: string; file: string }[], name: string, title?: string): Promise<Checked | null> => {
      const c = C.find((q) => q.name === name) as unknown as (typeof EVENS)[number];
      return drawn(form, await material(c.file, c.rows, c.report), title ? { ...c.told, title } : c.told);
    },
    strong = (svg: string) => [...svg.matchAll(/<path class="gx-l [^"]*gx-s-strong[^"]*"[^>]* d="([^"]*)"/g)].map((q) => q[1]!),
    points = (d: string) => [...d.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)].map((q) => [Number(q[1]), Number(q[2])] as const);

  // What the top ones hold is the climb from their dot to the whole.
  for (const w of [320, 520, 680]) {
    const g = await make("evens", EVENS, "farms", "The largest tenth of farms held 62% of the land"),
      svg = g ? layout(g, w, { id: "g" }).svg : "",
      runs = strong(svg).map(points),
      grid = [...svg.matchAll(/<text class="[^"]*gx-tk[^"]*"[^>]* y="([\d.]+)"[^>]*>(\d+)%</g)].map((q) => [Number(q[2]), Number(q[1])] as const),
      /* How many pixels a hundredth is, by the numbers up the side. */ ys = grid.filter(
        (q) => Math.abs(q[1] - (grid.find((z) => z[0] === 0)?.[1] ?? 0)) > 0 || q[0] === 0,
      ),
      top = ys.find((q) => q[0] === 100),
      foot = ys.find((q) => q[0] === 0),
      climb = runs.find((p) => p.length > 1);
    is(`the largest tenth at ${w}: the climb is picked out`, !!climb, JSON.stringify(runs));
    if (climb && top && foot) {
      const share = ((climb[0]![1] - climb.at(-1)![1]) / (foot[1] - top[1])) * 100;
      is(`and it is as tall as the share the words give at ${w}`, Math.abs(share - 62) < 2, share.toFixed(1));
    }
  }
  {
    const low = await make("evens", EVENS, "farms", "The smallest half of farms held 7.8% of the land"),
      rain = await make("evens", EVENS, "rain");
    for (const [n, g] of [
      ["the smallest half", low],
      ["a forecast", rain],
    ] as const)
      is(
        `near miss: ${n} is its own dot and the stem over it`,
        !!g && strong(layout(g, 680, { id: "g" }).svg).every((d) => /^M[\d.]+ [\d.]+V[\d.]+$/.test(d)),
      );
  }
  // An axis keeps a name on the page with the fewest words.
  for (const c of VOLCANO.filter((q) => ["yeast", "leaf", "soil"].includes(q.name)))
    for (const brief of [false, true]) {
      const g = await make("volcano", VOLCANO, c.name),
        svg = g ? layout(g, 320, { id: "g", brief }).svg : "";
      is(
        `${c.name}${brief ? ", in few words" : ""}: the line across says what it measures`,
        brief ? />(?:Change|How much it changed)</.test(svg) : />[^<]*(?:changed|change|difference)[^<]*</i.test(svg),
        [...svg.matchAll(/>([^<>]+)<\/text>/g)]
          .map((q) => q[1])
          .join(" | ")
          .slice(0, 200),
      );
    }
  // Between the dashed lines.
  for (const c of CONTROL.slice(0, 7)) {
    const g = await make("control", CONTROL, c.name),
      said = g ? formOf("control")!.count(new Graph(g.recipe, rowsOf(g)), false) : "";
    is(`${c.name}: whose variation it is doesn't hang on a word that isn't there`, !!said && !/\bits usual variation/.test(said), said);
  }
  // A theme that draws strokes and squares has no dots, and the words over its graph don't speak of any.
  const ledger = readLook((n) => ({ "--g-soft-shape": "stroke", "--g-strong-shape": "square" })[n]),
    both = marksOf(["stroke", "square"], ledger);
  for (const [form, C, name] of [
    ["evens", EVENS, "farms"],
    ["evens", EVENS, "rain"],
    ["control", CONTROL, "jars"],
    ["control", CONTROL, "till"],
  ] as const) {
    const g = await make(form, C, name),
      text = (look?: typeof ledger) =>
        g ? figure(g, [320, 680], { id: "g", ...(look ? { look } : {}) }).html.replace(/<svg[\s\S]*?<\/svg>|<[^>]+>/g, " ") : "";
    is(
      `${name}: strokes and squares aren't called dots`,
      /\b(?:stroke|square)s?\b/.test(text(ledger)) && !/\bdots?\b/.test(text(ledger)),
      text(ledger).slice(0, 300),
    );
    is(`near miss: ${name} drawn in dots says dots`, /\bdots?\b/.test(text()), text().slice(0, 200));
  }
  is(
    "one of them, and several",
    asDrawn("Each dot is 2 farms. Larger dots are more rain.", both) === "Each stroke or square is 2 farms. Larger strokes or squares are more rain.",
    asDrawn("Each dot is 2 farms. Larger dots are more rain.", both),
  );
  // What a finger is told. A yes or a no is written with its heading already.
  is(
    "a heading isn't said twice",
    headedOnce("Used again", "Used again: yes") === "Used again: yes" &&
      headedOnce("Metres", "290") === "Metres: 290" &&
      headedOnce("Used", "Used again: yes") === "Used: Used again: yes",
  );
  {
    const { rows, report, title, rowIs, rowsAre } = TABLES.boxes!,
      g = drawn("clock", await material("nests.csv", rows, report), { title, rowIs, rowsAre }),
      told = g
        ? Array.from({ length: 54 }, (_, k) =>
            formOf("clock")!
              .press(new Graph(g.recipe, rowsOf(g)), k)
              .rows.map((r) => r.text)
              .join(" | "),
          )
        : [];
    is(
      "a nest says once whether it was used again",
      told.some((t) => /Used again: (?:yes|no)/i.test(t)) && !told.some((t) => /Used again: Used again/i.test(t)),
      told[0] ?? "no graph",
    );
  }
  {
    const g = await make("evens", EVENS, "rain"),
      t = g ? formOf("evens")!.count(new Graph(g.recipe, rowsOf(g)), true) : "";
    is("a bigger dot says what it has more of", /^A bigger dot has more \w+/.test(t) && !/behind it/.test(t), t);
  }
  // Two curves called yes and no: a title about "Yes" is about nothing.
  {
    const of = (d: string, k: number) => Array.from({ length: 12 }, (_, i) => [i * 5, 20 + Math.round(k * Math.sin((i / 11) * 3) * 10) / 10, d]),
      title = async (a: string, b: string) => {
        const m = await material(
            "fan.csv",
            [["Time (min)", "Temp (°C)", "Lid on"], ...of(a, 30), ...of(b, 12)],
            "# A cooling box\n\nI warmed a box with its lid on and off.",
          ),
          g = drawn("curve", m, { title: "The box warmed and cooled again", rowIs: "reading", rowsAre: "readings" });
        return g ? formOf("curve")!.own(new Graph(g.recipe, rowsOf(g))) : "no graph";
      };
    const t = await title("Yes", "No"),
      u = await title("Lid", "Bare");
    is("no title is about a curve called Yes", /^The highest temp(?:erature)? was 49\.9\s?°C$/i.test(t), t);
    is("near miss: a curve with a name of its own is what its title is about", /^Lid peaked at 49\.9\s?°C$/.test(u), u);
  }
  // The small ones behind an average are the theme's quiet ones, and those aren't what "large" is said of.
  for (const [quiet, want] of [
    ["disc", "Each large stroke or square averages 5 small ones."],
    ["ring", "Each large stroke or square averages 5 small ones."],
  ] as const) {
    const l = readLook((n) => ({ "--g-soft-shape": "stroke", "--g-strong-shape": "square", "--g-quiet-shape": quiet })[n]),
      t = asDrawn("Each large dot averages 5 small ones.", marksOf(["stroke", "square", quiet], l));
    is(`large ones before small ${quiet}s are called what they are`, t === want, t);
  }
  {
    const plate = readLook((n) => ({ "--g-quiet-shape": "ring" })[n]),
      t = asDrawn("30 samples in order, each large dot the average of 5.", marksOf(["disc", "ring"], plate));
    is("and a large dot before small rings is a dot", t === "30 samples in order, each large dot the average of 5.", t);
  }
  is(
    "near miss: dots that are the file's own things stay dots",
    asDrawn("40 quantum dots, one dot each.", both, "Quantum dots | size") === "40 quantum dots, one dot each.",
  );
  is("near miss: a dotted line isn't one of them", asDrawn("One dot a week.", both, "Dotted line | week") === "One stroke or square a week.");
  is(
    "near miss: a path's open dot is a dot in every theme",
    asDrawn("The track, from the open dot to the full one.", both) === "The track, from the open dot to the full one.",
  );

  // In faces whose figures stand equally wide, a 1 takes twice the room ours does: "11" ran into the words after it.
  const songs = drawn(
      "tree",
      await readAll([
        csv("linkage.csv", [
          ["idx1", "idx2", "distance", "count"],
          [0, 1, 11, 2],
          [2, 3, 14, 2],
          [6, 4, 19, 3],
          [7, 5, 22, 3],
          [8, 9, 41, 6],
        ]),
        csv("songs.csv", [
          ["song", "beats a minute"],
          ["Alder", 92],
          ["Briar", 95],
          ["Cedar", 140],
          ["Damson", 143],
          ["Elder", 99],
          ["Furze", 151],
        ]),
        file("report.md", "# Six songs\n\nWhich of my songs sound alike."),
      ]),
      { title: "Alder and Briar are the most alike, 11 apart", strong: ["Alder", "Briar"], rowIs: "song", rowsAre: "songs" },
    ),
    room = (name: string): number => {
      const svg = songs ? layout(songs, 320, { id: "g", look: LOOKS.find((l) => l.name === name)!.look }).svg : "",
        q = / x="([\d.]+)"[^>]*font-size="([\d.]+)"[^>]*>11<\/text><text[^>]* x="([\d.]+)"[^>]*>where Alder/.exec(svg);
      return q ? (Number(q[3]) - Number(q[1])) / Number(q[2]) : NaN;
    };
  is("an 11 in a face with even figures has its own room before the words", room("ledger") > 2 * 0.6, String(room("ledger")));
  is("near miss: in our own face, with its narrow 1, the words stay close", room("exhbt") < 1.05, String(room("exhbt")));
  is(
    "the server's guess gives a figure what the look says",
    guess(1, 60)("1,511", 100, "f") >= 4 * 60 && guess(1, 60)("kJ", 100, "f") === guess(1)("kJ", 100, "f"),
  );
});
