import { test } from "@playwright/test";
/* eslint-disable @typescript-eslint/no-explicit-any -- the engine's own check, which looks inside a finished graph by hand */
import { is as check } from "./graphs";
import { graphOf, planOf } from "../lib/graphs/graph5";
import { layout, type Checked } from "../components/graphs/draw";
import { besideNames, countWords, figure } from "../components/graphs/draw/figure";
import { GRAPH_CSS } from "../components/graphs/draw/css";
import { parseDay } from "../lib/graphs/num";

/**
 * Round eight, the drawings there were already, each rule held to what a reader sees. Every project here is made up for this file.
 * Colour belongs to what the title names. A long list says how many of its names wait. A scale that is cut prints its numbers.
 * A rating starts at its own first step. A leader is short. A share in a tile says what it is of. A logger keeps its time of day.
 */
test("the known kinds of row are still drawn as they were", async () => {
  const is = (what: string, good: boolean, got?: unknown) =>
    check(what, good, got === undefined ? "" : typeof got === "string" ? got : (JSON.stringify(got) ?? String(got)).slice(0, 700));
  const file = (name: string, text: string) => ({ name, bytes: new TextEncoder().encode(text) }) as any,
    none = { table: "", form: "", x: "", y: [], by: "", groups: [], mark: "" };
  const answer = (a: any) => ({
    kind: "dots",
    rowIs: "",
    rowsAre: "",
    across: [],
    acrossName: "",
    strong: [],
    limit: { value: "", name: "", on: "" },
    note: { text: "", on: "", at: "" },
    tested: "",
    file: none,
    ...a,
  });
  const both = async (text: string, a: any, more: any[] = []) => {
    const { paper } = await planOf([file("report.md", text), ...more]);
    return graphOf(paper.m, paper, answer(a));
  };
  const shades = (g: Checked, w = 720, by = (t: string, rows: string) => `${t} ${rows}`) => {
    const { hits } = layout(g, w, { id: "s" });
    return hits.y.map((_: number, i: number) => ({
      shade: (hits as any).shade[i] as string,
      said: by(
        hits.read(i).title,
        hits
          .read(i)
          .rows.map((q: any) => q.text)
          .join(" "),
      ),
    }));
  };
  const page = (g: Checked, w: number) => {
    const { html, drawings } = figure(g, [w]);
    return {
      svg: drawings.at(-1)!.svg,
      shown: html
        .replace(/<ul>[\s\S]*?<\/ul>/g, " ")
        .replace(/<div class="gx-sr">[\s\S]*$/, " ")
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " "),
      press: [...html.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => m[1]!.replace(/<[^>]+>/g, "")).join(" "),
    };
  };
  const list = (names: string[], v: number[][]) => names.map((name, i) => ({ name, values: v[i]!.map(String) })),
    prose = (names: string[], v: number[][], head: string[]) =>
      `| Name | ${head.join(" | ")} |\n|${"---|".repeat(head.length + 1)}\n${names.map((n, i) => `| ${n} | ${v[i]!.join(" | ")} |`).join("\n")}\n`;

  /* ---- colour ---- */
  const SHELVES = ["Atlases", "Cookery", "Poetry", "Travel", "Plays"],
    LOANS = [
      [14, 22],
      [41, 88],
      [23, 29],
      [40, 61],
      [12, 19],
    ],
    loans = `I counted the loans from five shelves of a small library in May and in June, after moving them to the door.\n\n${prose(SHELVES, LOANS, ["May", "June"])}\nCookery went from 41 loans to 88.\n`;
  const shelves = (title: string, strong: string[]) =>
    both(loans, {
      finding: title,
      kind: "pairs",
      measure: "Loans in the month",
      across: ["May", "June"],
      rows: list(SHELVES, LOANS),
      rowIs: "shelf",
      rowsAre: "shelves",
      strong,
      title,
    }).then((q) => q.plain);
  const named = await shelves("Cookery gained most from the move to the door", ["Cookery"]),
    whole = await shelves("Every shelf was borrowed from more after the move", []);
  is("five shelves are drawn whether the title names one or not", !!named && !!whole);
  if (named) {
    const q = shades(named);
    is(
      "the row the title names keeps the theme's two colours",
      q
        .filter((s) => /Cookery/.test(s.said))
        .map((s) => s.shade)
        .sort()
        .join() === "soft,strong",
      q,
    );
    is(
      "and the others go grey",
      q.filter((s) => !/Cookery/.test(s.said)).length === 8 && q.filter((s) => !/Cookery/.test(s.said)).every((s) => s.shade === "quiet"),
      q,
    );
  }
  if (whole) {
    const q = shades(whole);
    is(
      "where the title names no row, none goes grey",
      q.every((s) => s.shade !== "quiet"),
      q,
    );
  }
  /* The model may mark one row for a note of its own under a title about them all. */
  const all5 = await shelves("All five shelves gained; Cookery gained most", ["Cookery"]);
  is("a title that counts every row keeps every one in colour", !!all5 && shades(all5).every((q) => q.shade !== "quiet"), all5 && shades(all5));
  const TILLS = ["Front desk", "Back desk", "Kiosk", "Shop floor"],
    WAIT = [
      [90, 60],
      [84, 51],
      [40, 66],
      [35, 58],
    ],
    waits = `I timed queues at four tills before and after the new rota.\n\n${prose(TILLS, WAIT, ["Before", "After"])}\nBoth desks got quicker.\n`;
  const tills = (title: string, strong: string[]) =>
    both(waits, {
      finding: title,
      kind: "pairs",
      measure: "Seconds in the queue",
      across: ["Before", "After"],
      rows: list(TILLS, WAIT),
      rowIs: "till",
      rowsAre: "tills",
      strong,
      title,
    }).then((q) => q.plain);
  const halves = await tills("Queues fell at the desks but rose at the kiosk and shop floor", ["Front desk", "Back desk"]),
    some = await tills("Front and back desk queues fell", ["Front desk", "Back desk"]);
  is(
    "a title in two halves, one rising and one falling, names every row",
    !!halves && shades(halves).every((q) => q.shade !== "quiet"),
    halves && shades(halves),
  );
  is("and one half on its own names only its rows", !!some && shades(some).filter((q) => q.shade === "quiet").length === 4, some && shades(some));

  /* ---- a step below the least that is nought itself ---- */
  const ROOMS = ["Hall", "Studio", "Library", "Office"],
    ECHO = [
      [1.62, 1.01],
      [1.37, 0.76],
      [1.2, 0.67],
      [0.85, 0.54],
    ],
    echo = `I measured the echo in four rooms before and after hanging panels.\n\n${prose(ROOMS, ECHO, ["Before", "After"])}\nThe hall fell from 1.62 s to 1.01 s.\n`;
  const rooms = (
    await both(echo, {
      finding: "The hall kept the longest echo",
      kind: "pairs",
      measure: "Echo, s",
      across: ["Before", "After"],
      rows: list(ROOMS, ECHO),
      rowIs: "room",
      rowsAre: "rooms",
      strong: ["Hall"],
      title: "The hall kept the longest echo",
    })
  ).plain;
  is(
    "a scale that starts at nought isn't said to be cut",
    !!rooms && [340, 720].every((w) => !/not zero|above zero/.test(page(rooms, w).shown)),
    rooms && page(rooms, 720).shown,
  );

  /* ---- a long list ---- */
  const PLACES = [
      "The market square in town",
      "A side road by the school",
      "The bus station at night",
      "A lane behind the bakery",
      "The path along the canal",
      "A bridge over the ring road",
      "The steps down to the beach",
      "A car park near the stadium",
      "The gate of the old mill",
      "A crossing by the hospital",
      "The corner of the park",
      "An alley off the high street",
      "The yard at the depot",
      "A bend in the river path",
      "The front of the library",
      "A lay-by on the hill",
      "The taxi rank by the hotel",
      "A gate into the allotments",
      "The underpass to the station",
      "A verge near the roundabout",
    ],
    LUX = PLACES.map((_, i) => [40 + ((i * 7) % 11), 61 + ((i * 5) % 13)]);
  const lampsOf = async (n: number) =>
    (
      await both(
        `I measured the light at ${n} places before and after the new lamps.\n\n${prose(PLACES.slice(0, n), LUX.slice(0, n), ["Before", "After"])}\n`,
        {
          finding: "The path along the canal gained most light from the new lamps.",
          kind: "pairs",
          measure: "Light at the ground, lux",
          across: ["Before", "After"],
          rows: list(PLACES.slice(0, n), LUX.slice(0, n)),
          rowIs: "place",
          rowsAre: "places",
          strong: ["The path along the canal"],
          title: "The path along the canal gained light from the new lamps",
          tested: `${n} places, each measured on two dry nights in November with the same meter`,
        },
      )
    ).plain;
  const short11 = await lampsOf(11),
    lamps = await lampsOf(20),
    written = (svg: string) => svg.replace(/<\/text>\s*<text[^>]*>|<[^>]+>/g, " ").replace(/\s+/g, " ");
  is("lists of eleven and of twenty long names are drawn", !!lamps && !!short11);
  if (short11)
    for (const w of [340, 720]) {
      const p = page(short11, w),
        html = figure(short11, [w])
          .html.replace(/<ul>[\s\S]*?<\/ul>/g, " ")
          .replace(/<div class="gx-sr">[\s\S]*$/, " ")
          .replace(/ aria-label="[^"]*"/g, "");
      is(
        `${w}: a list of eleven names every row, whatever else the page says`,
        PLACES.slice(0, 11).every((q) => written(p.svg).includes(q)) && !/\d+ more\b/.test(p.shown),
        p.shown,
      );
      is(
        `${w}: and what else it says keeps to forty words`,
        besideNames(html) <= 40,
        `${besideNames(html)} beside the names, ${countWords(html)} in all`,
      );
    }
  if (lamps)
    for (const w of [340, 720]) {
      const p = page(lamps, w),
        n = [...p.shown.matchAll(/(\d+) more\b/g)].reduce((q, m) => q + Number(m[1]), 0),
        said = PLACES.filter((q) => written(p.svg).includes(q)).length;
      is(`${w}: a list too long for the page says how many of its names wait, and it adds up`, n > 2 && n + said === 20, [n, said, p.shown]);
      is(`${w}: the names that wait are behind the press`, /The rows without a name are/.test(p.press), p.press);
      is(`${w}: the row the title names keeps its name`, /path along the canal/.test(p.svg.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ")), p.shown);
      is(`${w}: every row is still drawn`, layout(lamps, w, { id: "n" }).hits.y.length === 40);
    }

  /* ---- a scale that is cut, and one with a first step of its own ---- */
  const cut = (
    await both("I weighed three loaves.\n\n| Flour | Mass, g |\n|---|---|\n| White | 802 |\n| Rye | 811 |\n| Spelt | 806 |\n", {
      finding: "Rye made the heaviest loaf, 811 g.",
      measure: "Mass of a loaf, g",
      rows: list(["White", "Rye", "Spelt"], [[802], [811], [806]]),
      rowIs: "flour",
      rowsAre: "flours",
      strong: ["Rye"],
      title: "Rye made the heaviest loaf",
    })
  ).plain;
  is("three loaves within 9 g are drawn", !!cut);
  if (cut)
    for (const w of [340, 720]) {
      const t = [...layout(cut, w, { id: "c" }).svg.matchAll(/<text class="[^"]*gx-tk[^"]*"[^>]*>([^<]*)</g)].map((m) =>
        Number(m[1]!.replace(/,/g, "")),
      );
      is(`${w}: a scale that leaves most of itself out prints at least three of its numbers`, t.length >= 3 && t.every((q) => q > 700), t);
    }
  const cups = (
    await both(
      "Forty people rated two teas, hot and iced, from 1 (very bitter) to 10 (very sweet).\n\n| Tea | Hot | Iced |\n|---|---|---|\n| Assam | 3.1 | 5.2 |\n| Mint | 6.4 | 8.0 |\n",
      {
        finding: "Iced tea tasted sweeter than hot.",
        kind: "pairs",
        measure: "Mean sweetness rating, 1 (very bitter) to 10 (very sweet)",
        across: ["Hot", "Iced"],
        rows: list(
          ["Assam", "Mint"],
          [
            [3.1, 5.2],
            [6.4, 8],
          ],
        ),
        rowIs: "tea",
        rowsAre: "teas",
        title: "Iced tea tasted sweeter than hot",
      },
    )
  ).plain;
  is("two teas, each rated twice, are drawn", !!cups);
  if (cups)
    for (const w of [340, 720]) {
      const l = layout(cups, w, { id: "r" }),
        at = [...l.svg.matchAll(/<text class="[^"]*gx-tk[^"]*" x="(-?[\d.]+)"[^>]*>(\d+)</g)].map((m) => [Number(m[1]), Number(m[2])] as const);
      is(
        `${w}: a rating from 1 to 10 has a scale from 1 to 10, and no nought`,
        at.some((q) => q[1] === 1) && at.some((q) => q[1] === 10) && !at.some((q) => q[1] === 0),
        at,
      );
    }

  /* ---- a line that is cut beside a small share ---- */
  const DAYS = ["0", "2", "4", "6", "8"],
    C = [60, 58.8, 57.1, 55.5, 54],
    milk = (
      await both(
        `I tested milk for eight days. The first bottle fell 10%.\n\n${prose(
          DAYS,
          C.map((v) => [v]),
          ["Vitamin B2"],
        )}\n`,
        {
          finding: "Milk lost 10% of its vitamin B2 in eight days.",
          kind: "lines",
          measure: "Vitamin B2, \u00b5g per 100 ml",
          across: DAYS,
          acrossName: "Days in the fridge",
          rows: [{ name: "Milk", values: C.map(String) }],
          rowIs: "milk",
          title: "Milk lost 10% of its vitamin B2 in eight days",
        },
      )
    ).plain;
  is("eight days of milk are drawn", !!milk);
  if (milk)
    for (const w of [340, 720]) {
      const l = layout(milk, w, { id: "m" }),
        ys = l.hits.y as number[],
        foot = l.height * 0.9;
      is(`${w}: a fall of a tenth doesn't end on the floor of the picture`, Math.max(...ys) < foot - (Math.max(...ys) - Math.min(...ys)) * 0.5, {
        ys,
        h: l.height,
      });
    }

  /* ---- a tile says what its share is of ---- */
  const PARTS = ["Handed back without a single answer", "Handed back with some answers", "Handed back with every answer"],
    SURVEY = [
      [65, "65%"],
      [20, "20%"],
      [15, "15%"],
    ] as const;
  const tile = (
    await both(
      `Forty people took a quiz sheet home.\n\n| Sheet | People | Share |\n|---|---|---|\n| ${PARTS[0]} | 26 | 65% |\n| ${PARTS[1]} | 8 | 20% |\n| ${PARTS[2]} | 6 | 15% |\n\nMost sheets, 65%, came back without a single answer.\n`,
      {
        finding: "65% of the sheets were handed back without a single answer.",
        kind: "whole",
        measure: "Share of the sheets, %",
        rows: PARTS.map((name, i) => ({ name, values: [String(SURVEY[i]![0])] })),
        rowIs: "sheet",
        rowsAre: "sheets",
        strong: [PARTS[0]!],
        title: "Most sheets came back without a single answer",
      },
    )
  ).plain;
  is("a quiz sheet in three parts is drawn as a whole", tile?.recipe.form === "whole", [tile?.recipe.form, tile?.recipe.small]);
  if (tile)
    for (const [w, h] of [
      [300, 225],
      [300, 140],
      [420, 260],
    ] as const) {
      const t = layout(tile, w, { height: h, id: "t" })
        .svg.replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ");
      is(`${w} by ${h}: the number has beside it, or under the marks, what it counts`, /65%/.test(t) && /without a single answer/i.test(t), t);
    }

  /* ---- a logger's times ---- */
  const at = (t: string, mdy = false) => {
      const q = parseDay(t, mdy);
      return q ? [Math.floor(q.d), Math.round((q.d % 1) * 1440), q.grain] : null;
    },
    day = Date.UTC(2026, 1, 3) / 864e5;
  for (const [t, m] of [
    ["03/02/2026 02:55", 175],
    ["03/02/2026 14:05:30", 846],
    ["03/02/2026, 2:55 pm", 895],
    ["3/2/26 12:05am", 5],
  ] as const)
    is(`${t} keeps its time of day`, JSON.stringify(at(t)) === JSON.stringify([day, m, "time"]), at(t));
  is("a date alone is a day", JSON.stringify(at("03/02/2026")) === JSON.stringify([day, 0, "day"]), at("03/02/2026"));
  is("a clock that can't be is no date", at("03/02/2026 25:10") === null, at("03/02/2026 25:10"));
  is("the month may come first", JSON.stringify(at("02/03/2026 02:55", true)) === JSON.stringify([day, 175, "time"]), at("02/03/2026 02:55", true));

  /* ---- a reader's own colours ---- */
  is(
    "in a contrast theme every colour of a drawing is the reader's",
    ["ground", "ink", "muted", "faint", "grid", "strong", "soft", "quiet"].every((n) =>
      new RegExp(`forced-colors:active\\)\\{[^@]*--g-${n}:[^;]*(?:Canvas|Highlight)`).test(GRAPH_CSS),
    ),
  );
  is("and no colour is written out", !/#[0-9a-f]{3,8}\b|\brgb/i.test(/\{(--g-ground:Canvas[^}]*)\}/.exec(GRAPH_CSS)?.[1] ?? "#fff"));
});
