import { test } from "@playwright/test";
import { AskedSchema, askedAgain } from "../lib/graphs/asked";
import { oneThing } from "../lib/graphs/asked-one";
import { limitSide, multiplying, noLine, runsDown, twoNames, unsaid } from "../lib/graphs/asked-axes";
import { cant } from "../lib/graphs/cant";
import { read } from "../lib/graphs/forms/all";
import { lean } from "../components/graphs/draw/lean";
import { bind } from "../lib/graphs/forms/kit";
import { edited } from "./fixtures/graphs/cases/forms-kit";
import { ask, plan, withFile, wrote } from "./fixtures/graphs/cases/r15-asked-kit";
import { newer } from "./fixtures/graphs/cases/tools/older";
import { is } from "./graphs";

/** The newest shape of a plan: older answers turned into it, rates, several columns, hours, codes, and the one second try. */
test("the newest shape of a plan", async () => {
  /* An answer to an older question still reads. */
  const full = plan({ kind: "lines", file: { table: "a.csv", y: "Height", x: "day", how: "average" } }),
    { over: _o, times: _t, ...file } = full.file,
    { also: _a, ...rest } = full,
    old = { ...rest, file: { ...file, y: "Height" } },
    now = newer(old);
  is("one column in y becomes a list of one", now.file.y.join() === "Height");
  is("an empty y becomes an empty list", newer({ ...old, file: { ...old.file, y: "" } }).file.y.length === 0);
  is("over, times and also are there and empty", now.file.over === "" && now.file.times === "" && now.also.length === 0);
  is("a new answer stays as it is", newer({ ...full, file: { ...full.file, y: ["a", "b"], over: "c" } }).file.y.join() === "a,b");
  is("the site reads the new shape and no other", !AskedSchema.safeParse(old).success);

  /* A total is one total over the other. An average is of the rows' own rates, unless the write-up's numbers are the totals'. */
  const wardRows: (string | number)[][] = [
      ["ward", "month", "falls", "bed_days"],
      ...Array.from({ length: 48 }, (_, i) => [
        ["Ash", "Oak"][i % 2]!,
        1 + Math.floor(i / 8),
        i % 2 ? 2 : 1 + (i % 3),
        i % 2 ? 500 : 100 + 50 * (i % 5),
      ]),
    ],
    wards = await withFile("falls.csv", wardRows, "# Falls\n\nOak had fewer falls for each 1,000 bed days than Ash."),
    sum = (w: number, k: number) =>
      Array.from({ length: 48 }, (_, i) => (i % 2 === w ? (k ? (i % 2 ? 500 : 100 + 50 * (i % 5)) : i % 2 ? 2 : 1 + (i % 3)) : 0)).reduce(
        (a, b) => a + b,
        0,
      ),
    rate = (how: "average" | "median" | "sum" | "count", more = {}, from = wards) =>
      ask(from, {
        title: "Ash had more falls than Oak",
        measure: "Falls per 1,000 bed days",
        oneIs: "ward",
        file: { table: "falls.csv", y: "falls", over: "bed_days", times: "1000", x: "ward", how, ...more },
      });
  const [ash, oak] = [0, 1].map((w) => (1000 * sum(w, 0)) / sum(w, 1)),
    counted = await withFile(
      "falls.csv",
      wardRows,
      `# Falls\n\nThere were ${ash!.toFixed(2)} falls for each 1,000 bed days on Ash and ${oak!.toFixed(2)} on Oak.`,
    ),
    ownRates = Array.from({ length: 24 }, (_, i) => (1000 * (1 + ((2 * i) % 3))) / (100 + 50 * ((2 * i) % 5)));
  for (const how of ["average", "median"] as const) {
    const r = rate(how),
      l = [...ownRates].sort((a, b) => a - b),
      want = how === "average" ? l.reduce((a, b) => a + b, 0) / 24 : (l[11]! + l[12]!) / 2;
    is(
      `${how} of a rate is of the rows' own where nothing says otherwise`,
      r.v.some((v) => Math.abs(v! - want) < 0.002) && r.v.some((v) => Math.abs(v! - 4) < 0.002),
      r.cant || `${want} ${r.v.join()}`,
    );
  }
  for (const how of ["average", "median", "sum"] as const) {
    const r = rate(how, {}, how === "sum" ? wards : counted);
    is(
      `${how} of a rate is one total over the other`,
      r.v.length === 2 && [0, 1].every((w) => r.v.some((v) => Math.abs(v! - (1000 * sum(w, 0)) / sum(w, 1)) < 0.002)),
      r.cant || r.v.join(),
    );
  }
  is(
    "a rate says what it was divided by",
    rate("sum").g!.recipe.notes!.some((t) => /divided by/.test(t)),
  );
  is("a rate of rows can't be asked for", /can't be divided/.test(rate("count").cant));
  is("a multiplier that is no number is sent back", /no number to multiply/.test(rate("sum", { times: "per head" }).cant));
  is("dividing by words is sent back", /holds words/.test(rate("sum", { over: "ward" }).cant));
  const some = await withFile(
      "rate.csv",
      [["day", "sales", "visits"], ...Array.from({ length: 45 }, (_, i) => [i + 1, 10 + i, i === 7 ? 0 : 100 + i])],
      "# Shop\n\nMore of the visitors bought something as the weeks went by.",
    ),
    daily = ask(some, {
      kind: "lines",
      title: "More visitors bought something",
      measure: "Sales for each 100 visits",
      acrossName: "Day",
      oneIs: "day",
      file: { table: "rate.csv", y: "sales", over: "visits", times: "100", x: "day", how: "each" },
    });
  is(
    "each row by itself is its own rate",
    Math.abs(daily.v[0]! - 10) < 0.001 && Math.abs(daily.v[9]! - (100 * 19) / 109) < 0.001,
    daily.cant || daily.v.slice(0, 10).join(),
  );
  is("nought under the line is no mark", daily.v[7] === null);
  is(
    "and the picture's own words count it",
    daily.g!.recipe.notes!.some((t) => /^1 row has nought for visits/i.test(t)),
    daily.g?.recipe.notes?.join(" / "),
  );

  /* Several columns are the things compared. */
  const tide = await withFile(
      "temps.csv",
      [
        ["Hour", "Glass (°C)", "Mug (°C)", "Weight (g)", "Cup"],
        ...Array.from({ length: 44 }, (_, i) => [i, 90 - i, 92 - 0.5 * i, 200 - i, i % 2 ? "Tall" : "Short"]),
      ],
      "# Tea\n\nTea in the mug stayed warmer than tea in the glass.",
    ),
    both = (kind: "lines" | "sides" | "dots", y: string[], more = {}) =>
      ask(tide, {
        kind,
        title: "Tea stayed warmer in the mug",
        measure: "Temperature, °C",
        oneIs: "cup",
        file: { table: "temps.csv", y, how: kind === "lines" ? "each" : "average", ...more },
      });
  const two = both("lines", ["Glass (°C)", "Mug (°C)"], { x: "Hour" });
  is(
    "two columns are two lines, by their headings",
    two.v.length === 88 && /Glass/.test(two.words) && /Mug/.test(two.words),
    two.cant || two.words.slice(0, 200),
  );
  is(
    "two columns are two sides of each row",
    both("sides", ["Glass (°C)", "Mug (°C)"], { by: "Cup" }).v.length === 4,
    both("sides", ["Glass (°C)", "Mug (°C)"], { by: "Cup" }).cant,
  );
  is("two columns are two dots", both("dots", ["Glass (°C)", "Mug (°C)"]).v.length === 2 || both("dots", ["Glass (°C)", "Mug (°C)"]).v.length === 88);
  is("columns in different units are sent back", /different units/.test(both("lines", ["Glass (°C)", "Weight (g)"], { x: "Hour" }).cant));
  is(
    "a column that would split what is split already is sent back",
    /can't split them too/.test(both("lines", ["Glass (°C)", "Mug (°C)"], { x: "Hour", by: "Cup" }).cant),
  );

  /* Hours. */
  const pond = await withFile(
      "pond.csv",
      [
        ["time", "level"],
        ...Array.from({ length: 96 }, (_, i) => [
          `2025-03-0${1 + Math.floor(i / 48)} ${String(Math.floor((i % 48) / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`,
          10 + (i % 2),
        ]),
      ],
      "# Pond\n\nThe level went up and down over two days.",
    ),
    hourly = ask(pond, {
      kind: "lines",
      title: "The level went up and down",
      measure: "Level",
      acrossName: "Hour",
      oneIs: "hour",
      file: { table: "pond.csv", y: "level", x: "time", how: "average", step: "hour" },
    });
  is(
    "readings gather into hours",
    new Set(hourly.v).size > 0 && hourly.g?.data?.rows === 96 && hourly.v.length === 48,
    hourly.cant || String(hourly.v.length),
  );

  /* A share on a line is out of a hundred, and a code without a word is asked about. */
  const survey = await withFile(
      "survey.csv",
      [
        ["year", "home", "signed"],
        ...Array.from({ length: 120 }, (_, i) => [
          1850 + 10 * (i % 4),
          i > 116 ? 9 : ["Farm", "Town"][i % 2]!,
          (i * 7) % 10 < 3 + (i % 4) ? "yes" : "no",
        ]),
      ],
      "# Signatures\n\nMore people signed their names as the years went by.",
    ),
    signed = (kind: "lines" | "shares", f: object) =>
      ask(survey, {
        kind,
        title: "More people signed as the years went by",
        measure: "Share who signed, %",
        oneIs: "person",
        file: { table: "survey.csv", y: "signed", how: "share", values: ["yes"], ...f },
      });
  const yes = (k: number) => Array.from({ length: 30 }, (_, j) => 4 * j + k).filter((i) => (i * 7) % 10 < 3 + k).length;
  is(
    "a share along a line is a percentage",
    signed("lines", { x: "year" }).v.every((v, k) => Math.abs(v! - (100 * yes(k)) / 30) < 0.001),
    signed("lines", { x: "year" }).v.join(),
  );
  is(
    "a bare code among words is sent back",
    /holds 9 among its worded answers/.test(signed("shares", { by: "home" }).cant),
    signed("shares", { by: "home" }).cant,
  );
  is("and left out it draws", signed("shares", { by: "home", leaveOut: [{ column: "home", values: ["9"] }] }).v.length === 2);

  /* What a mark is and which one is the finding's, where the plan doesn't settle it. */
  const marks = await withFile(
      "marks.csv",
      [
        ["year", "signed", "speed", "height"],
        ...Array.from({ length: 41 }, (_, i) => [1580 + i, ["yes", "no", "?", "yes"][i % 4]!, 20 + (i % 9), 30 + ((i * 5) % 13)]),
      ],
      "# Registers\n\nHalf of the entries or more were signed. The measured drop was over the textbook's.",
    ),
    part = ask(marks, {
      kind: "lines",
      title: "Entries were signed",
      measure: "Share signed, %",
      acrossName: "Calendar year",
      oneIs: "year",
      file: { table: "marks.csv", y: "signed", x: "year", how: "share", values: ["yes"] },
    }),
    along = ask(marks, {
      kind: "lines",
      title: "The speed went up and down",
      measure: "Speed, m/s",
      acrossName: "Calendar year",
      oneIs: "year",
      file: { table: "marks.csv", y: "speed", x: "year", how: "each" },
    }),
    dots = ask(marks, {
      kind: "cloud",
      title: "Speed and height",
      measure: "Speed, m/s",
      acrossName: "Height, cm",
      oneIs: "entry",
      file: { table: "marks.csv", y: "speed", x: "height", how: "each" },
    });
  is("a question mark is no answer", part.v[2] === null, part.cant || part.v.slice(0, 5).join());
  is("years have no comma", /\b1600\b/.test(along.words) && !/1,[56]\d\d/.test(along.words), along.cant || along.words.slice(0, 300));
  is("where readings are too close for dots, the line is what is spoken of", /Each point on the line is one year/.test(along.words));
  is(
    "the scale along the bottom has no unit of the other one",
    /scale along the bottom starts at (?:about )?\d+(?: cm)?[.,]/.test(dots.words),
    dots.cant || dots.words.slice(-300),
  );
  const drop = await wrote(
    "# Drop\n\n| Flow | dP Ergun | dP meas |\n|---|---|---|\n| Low | 0.28 | 0.49 |\n| High | 7.61 | 9.66 |\n\nThe drop ran above the textbook formula.",
  );
  const sides = ask(drop, {
    kind: "sides",
    title: "The drop ran above the textbook formula",
    measure: "Drop, kPa",
    across: ["dP Ergun", "dP meas"],
    oneIs: "flow",
    rows: [
      ["Low", "0.28", "0.49"],
      ["High", "7.61", "9.66"],
    ],
  });
  is(
    "what was measured is the dark one beside a formula's",
    String(sides.g?.recipe.set?.darkAt) === "dP meas",
    sides.cant || JSON.stringify(sides.g?.recipe.set),
  );

  /* The rows' own units. */
  const shop = await wrote(
    "# Lamps\n\n| | Budget | Actual |\n|---|---|---|\n| Overhead (£) | 700 | 732 |\n| Lamps sold (units) | 500 | 540 |\n\nWe sold more lamps and paid more overhead.",
  );
  is(
    "rows in pounds and in lamps share no scale",
    /different units \(£ and units\)/.test(
      ask(shop, {
        kind: "pairs",
        title: "We sold more lamps",
        measure: "Budget and actual",
        across: ["Budget", "Actual"],
        rows: [
          ["Overhead (£)", "700", "732"],
          ["Lamps sold (units)", "500", "540"],
        ],
      }).cant,
    ),
  );

  /* What one mark is, said only where it reads well and is so. */
  for (const [said, one] of [
    ["cups a month", ""],
    ["brides", ""],
    ["N rate", ""],
    ["limit", ""],
    ["group mean", ""],
    ["2 cm sample", ""],
    ["fabric", "fabric"],
    ["one site", "site"],
    ["starting point", "starting point"],
    ["class", "class"],
    ["one a tenure group", "tenure group"],
  ] as const)
    is(`"${said}" after "one"`, oneThing(said) === one, oneThing(said));

  /* The two scales of a cloud. */
  const gdp = twoNames("Growth in GDP (%) against change in unemployment (points)", { up: "du_unemployment", along: "gdp_yoy" })!;
  is("the columns settle which name goes where", /unemployment/.test(gdp.up) && /GDP/.test(gdp.along));
  is("with no column to say, the first is the upright one", twoNames("Sprint time against jump height")!.up === "Sprint time");
  is(
    "a limit goes to the scale it is about",
    limitSide("Pooled effect", "Effect (Hedges g) and its standard error", "Standard error", "Hedges g") === "across",
  );
  is("and stays where nothing says", limitSide("Target", "Speed and height", "Speed", "Height") === null);
  is(
    "magnitudes run downwards",
    runsDown("V magnitude, smaller is brighter", "") && !runsDown("Earthquake magnitude", "") && !runsDown("Height, cm", "The axis starts at 5."),
  );
  is("a scale the write-up turned over is turned over", runsDown("Depth, m", "I plotted depth with the y axis inverted."));
  is(
    "octaves multiply, years don't",
    multiplying([63, 125, 250, 500, 1000]) && !multiplying([2000, 2005, 2010, 2015, 2020]) && !multiplying([1, 2, 3, 4, 5]),
  );
  const noise = Array.from({ length: 900 }, (_, i) => Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1);
  is(
    "a block of noise is no line",
    noLine(
      noise.map((_, i) => i),
      noise,
      false,
    ) &&
      !noLine(
        noise.map((_, i) => i),
        noise.map((_, i) => Math.sin(i / 40)),
        false,
      ),
  );
  is(
    "what a person was told to say is left out",
    unsaid("Nitrogen, kg N/ha (no unit beyond this)") === "Nitrogen, kg N/ha" &&
      unsaid("Lesson number (1 to 10, no unit)") === "Lesson number (1 to 10)",
    unsaid("Lesson number (1 to 10, no unit)"),
  );

  /* Where a scale starts, and whose row a note is in. */
  const near = await wrote(
    "# Kettles\n\n| Kettle | Before | After |\n|---|---|---|\n| Tall | 64.5 | 66.5 |\n| Wide | 66 | 69.5 |\n| Small | 67 | 69 |\n\nEach kettle got a little hotter.",
  );
  const kettles = ask(near, {
    kind: "pairs",
    title: "Each kettle got a little hotter",
    measure: "Temperature, °C",
    across: ["Before", "After"],
    oneIs: "kettle",
    rows: [
      ["Tall", "64.5", "66.5"],
      ["Wide", "66", "69.5"],
      ["Small", "67", "69"],
    ],
  });
  is("a cut scale says where it starts", /The scale starts at (?:about )?6\d/.test(kettles.words), kettles.cant || kettles.words.slice(-300));
  const r0 = kettles.g!.recipe,
    shorter = (v: string) => lean({ ...r0, names: { ...r0.names, v } }).names.v;
  is(
    "a page over its words keeps the thousands",
    shorter("Monthly footfall, thousands of visits") === "Monthly footfall, thousands of visits",
    shorter("Monthly footfall, thousands of visits"),
  );

  /* The editor's own words on a number that can't be. */
  const claims = await wrote(
      "# Claims\n\n| Who | Won | Heard |\n|---|---|---|\n| Alone | 25 | 87 |\n| With a solicitor | 33 | 57 |\n\nPeople with a solicitor won more often.",
    ),
    won = ask(claims, {
      kind: "shares",
      title: "People with a solicitor won more often",
      measure: "Share of claims won, %",
      oneIs: "claim",
      rows: [
        ["Alone", "25", "87"],
        ["With a solicitor", "33", "57"],
      ],
    }),
    over = edited(won.g!, { part: "v", row: 1, to: 60 });
  is("a share as read has nothing wrong with it", cant(read(won.g!)).length === 0);
  is(
    "more than the whole it is a share of is refused",
    cant(read(over)).some((c) => /more than the 57/.test(c.why)),
    JSON.stringify(cant(read(over))).slice(0, 200),
  );

  /* Degrees said in words are the column's own, so they follow an edit. */
  const hot = [{ key: "v:0", value: 840, dp: 0, unit: "°C", says: "Kiln" }];
  is(
    "840 degrees belongs to a column in °C",
    bind("It reached 840 degrees by noon", hot).facts.length === 1 && !bind("It reached 840 degrees by noon", hot).loose.length,
  );
  is("840 hours doesn't", bind("It took 840 hours in all", hot).facts.length === 0);

  /* The one second try. */
  const again = askedAgain("There are 46 rows, and 40 is the most a list can hold");
  is("the second try gives the one reason", again.includes("There are 46 rows, and 40 is the most a list can hold."));
  is("and asks for the whole object", /whole object/.test(again) && !/\bsecond\b|\blast\b/i.test(again));
});
