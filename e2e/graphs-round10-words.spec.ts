import { test } from "@playwright/test";
import { besideNames, countWords, figure } from "../components/graphs/draw/figure";
import { lean, leaner } from "../components/graphs/draw/lean";
import { layout, type Checked } from "../components/graphs/draw";
import { is } from "./graphs";
import "../lib/graphs/forms/all";

/** Forty words in view: a page over them gives up the ones that say least, in turn, and what it gives up is behind the press. */
test("forty words in view", async () => {
  is(
    "a length of time is one thing",
    countWords("<text>7 min 38 s</text><text>1 h 5 min 2 s</text>") === 0 && countWords("<text>7 min walk</text>") === 2,
    String(countWords("<text>7 min 38 s</text><text>1 h 5 min 2 s</text>")),
  );
  const R = (names: object, y = ["w"], x = "h") => ({ x, y, names }) as never,
    cut = (names: object, y?: string[]) =>
      leaner(R(names, y))
        .map((q) => q[2])
        .join("|");
  is("the axis has it", cut({ w: "Mean pot weight by hour of shift", h: "Hour of shift (start time)" }) === "Mean pot weight");
  is(
    "a last part goes",
    cut({ scale: "Cars with two or more wheels on the pavement, three counts added", w: "x" }) === "Cars with two or more wheels on the pavement",
  );
  for (const t of [
    "Daylight at desk height, higher is brighter",
    "Wait at the door, average of six",
    "Price of a loaf, per kilo",
    "Speed on the hill, mph",
    "Rate in the ward, not adjusted",
  ])
    is(`stays: ${t}`, cut({ w: t }) === "", cut({ w: t }));
  const same = R({ w: "Weight" }) as Parameters<typeof lean>[0];
  is("nothing to give up is the same recipe", lean(same) === same);
  // Two groups on one line, 3 rows left out by name, on a page that is full.
  const pile = (title: string, notes: string[]): Checked => {
    const v = Array.from({ length: 60 }, (_, i) => 6 + ((i * 7) % 11) + (i % 2));
    return {
      recipe: {
        form: "piles",
        y: ["v"],
        by: "g",
        title,
        facts: [],
        stated: [],
        minis: [],
        names: { v: "Marks in the listening test, out of 30", rows: "people", row: "person", g: "Group" },
        notes,
        from: { kind: "file", file: "a.csv" },
        set: { told: true },
      },
      data: {
        rows: 60,
        cols: [
          { name: "v", type: "number", v, dp: 0 },
          { name: "g", type: "group", levels: ["Radio on in the room", "Radio off in the room"], v: v.map((_, i) => i % 2) },
        ],
      },
    } as never;
  };
  const view = (h: string) =>
      h
        .replace(/<ul>[\s\S]*?<\/ul>/g, " ")
        .replace(/<div class="gx-sr">[\s\S]*$/, " ")
        .replace(/ aria-label="[^"]*"/g, ""),
    words = (h: string) =>
      view(h)
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ");
  const full = figure(
      pile("Playing the radio quietly in the room made no clear difference to how they did in the test", [
        "Person P7, Person P12 and Person P40 are left out.",
      ]),
      [720],
      { id: "a" },
    ).html,
    few = figure(pile("The radio made no difference", ["Person P7 and Person P12 are left out."]), [720], { id: "a" }).html;
  is("a full page counts who was left out", /3 rows left out\./.test(words(full)) && !/P40/.test(words(full)), words(full));
  is("and names them behind the press", /P40/.test(/<ul>[\s\S]*?<\/ul>/.exec(full)?.[0] ?? ""), full.slice(-1500));
  is("a full page is forty words", besideNames(view(full)) <= 40, String(besideNames(view(full))));
  is("a page with room names them", /P7 and Person P12/.test(words(few)), words(few));
  is("the script is told how far it was cut", /data-thrift="\d"/.test(full) && !/data-thrift/.test(few));
  const logs = {
    recipe: {
      form: "time",
      x: "x",
      y: ["v"],
      title: "Slower",
      facts: [],
      stated: [],
      minis: [],
      names: { x: "Cost", v: "Time for one go" },
      log: ["y"],
      notes: [],
      from: { kind: "file", file: "a.csv" },
    },
    data: {
      rows: 5,
      cols: [
        { name: "x", type: "number", v: [1, 2, 3, 4, 5], dp: 0 },
        { name: "v", type: "number", v: [10, 60, 300, 2000, 12000], dp: 0 },
      ],
    },
  } as never as Checked;
  is(
    "ten times a line is said where there is room",
    /logarithmic|Each grid line/.test(words(figure(logs, [720], { id: "b" }).html)) && layout(logs, 720, { id: "b" }).said.length > 0,
    words(figure(logs, [720], { id: "b" }).html),
  );
});
