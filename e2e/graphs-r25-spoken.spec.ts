import { test } from "@playwright/test";
import { type Checked } from "../components/graphs/draw";
import { inOwnUnit } from "../lib/graphs/asked-axes";
import { crowd, limitOf, marksOf, names } from "../components/graphs/draw/asked/marks";
import { crossingOf, placesSaid, toldOf } from "../components/graphs/draw/asked/pointed";
import { figure } from "../components/graphs/draw/figure";
import { read } from "../lib/graphs/forms/all";
import { titleOf } from "../lib/graphs/forms/kit";
import { editedAgain } from "../lib/graphs/recount";
import { type Material } from "../lib/graphs/read-all";
import { stagesOf } from "../lib/graphs/stages";
import { is } from "./graphs";
import { ask, withFile, wrote } from "./fixtures/graphs/cases/r15-asked-kit";

test("r25-spoken", async () => {
  /** What a title speaks of is what a reader sees first, 26 December. Each rule with its opposite. Every project here is made up for the test. */

  const clean = (t: string): string =>
      t
        .replace(/<[^>]+>/g, "")
        .replace(/[\u00a0\s]+/g, " ")
        .trim(),
    svg = (g: Checked, w = 720): string => figure(g, [w], { id: "q" }).html,
    texts = (g: Checked, kind: string, w?: number): string[] =>
      [...svg(g, w).matchAll(/<text class="([^"]*)"[^>]*>([\s\S]*?)<\/text>/g)]
        .filter((t) => t[1]!.split(" ").includes(kind))
        .map((t) => clean(t[2]!)),
    /** The large numbers of a picture. */
    large = (g?: Checked, w?: number): string => (g ? texts(g, "gx-f", w).join(" | ") : "no picture"),
    bold = (g?: Checked): string[] => (g ? texts(g, "gx-b") : []),
    all1 = (g?: Checked): string => (g ? clean(svg(g).replace(/<\/(?:text|tspan)>/g, " ")) : "");
  type P = Parameters<typeof ask>[1];
  const line = (m: Material, title: string, more: P = {}) => ask(m, { kind: "lines", title, measure: "Calls to the clinic", ...more });

  /* ---------- The large number of a line ---------- */
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
    calls = [90, 71, 166, 152, 137, 124, 120, 111, 105, 99, 96, 43],
    year = (text: string) => withFile("calls.csv", [["month", "calls"], ...MONTHS.map((n, i) => [n, calls[i]!])], `# Calls\n\n${text}`),
    file = { table: "T1", x: "month", y: "calls" };
  {
    const m = await year("March brought 166 calls, against 71 in February. December had 43. Over the year they fell from 90 to 43.");
    const peak = line(m, "March brought more than twice February's calls", { file });
    is("two months named: the later is large, the other bold", large(peak.g) === "166" && bold(peak.g).includes("71"), large(peak.g), peak.cant);
    is("and where the line ends is only a detail", !bold(peak.g).includes("43") && all1(peak.g).includes("43"));
    const fell = line(m, "Calls to the clinic fell by half from 90 to 43", { file });
    is("a title of a change leaves its end large", large(fell.g) === "43" && bold(fell.g).includes("90"), large(fell.g), fell.cant);
    const flat = line(m, "Calls to the clinic through the year", { file });
    is("a title of no reading has no large number", !!flat.g && large(flat.g) === "", large(flat.g), flat.cant);
    const top = line(m, "Calls to the clinic peaked in spring", { file });
    is("a peak is the highest reading", large(top.g) === "166", large(top.g), top.cant);
  }
  {
    const m = await year("Calls eased after June, when a second nurse began.");
    const after = line(m, "Calls to the clinic eased after June", { file });
    is(
      "\u201cafter June\u201d is where something begins, and no reading",
      !!after.g && !toldOf(read(after.g)).marks.length,
      large(after.g),
      after.cant,
    );
    const at = line(m, "June still brought many calls", { file });
    is("\u201cJune\u201d is one", large(at.g) === "124", large(at.g), at.cant);
  }
  {
    // Ten weeks of which some week or other bears out any number.
    const v = [21, 25, 33, 23, 18, 12, 14, 19, 17, 20],
      m = await withFile(
        "waste.csv",
        [["week", "share"], ...v.map((x, i) => [i + 1, x])],
        "# Waste\n\nThe average fell from 24% before the posters to 17% after them. The lowest week had 12%.",
      ),
      f = { table: "T1", x: "week", y: "share" },
      by = line(m, "Waste fell from 24% to 17% after the posters", { measure: "Waste, %", file: f });
    is(
      "a week in the middle that is 17% by chance isn't the 17% of the title",
      !!by.g && !toldOf(read(by.g)).marks.length && large(by.g) === "",
      large(by.g),
      by.cant,
    );
    const low = line(m, "Waste was lowest at 12%", { measure: "Waste, %", file: f });
    is("the lowest week is", large(low.g) === "12%", large(low.g), low.cant);
    const week = line(m, "Waste was down to 14% in week 7", { measure: "Waste, %", file: f });
    is("and so is a week the title names", large(week.g) === "14%", large(week.g), week.cant);
  }
  {
    // Two lines, and the title gives one number of each.
    const m = await withFile(
        "loaves.csv",
        [
          ["day", "Rye", "Wheat"],
          ...[
            [1, 20, 22],
            [2, 24, 31],
            [3, 29, 40],
            [4, 31, 52],
            [5, 35, 47],
          ],
        ],
        "# Loaves\n\nOn day 4 wheat had risen 52 mm and rye 31 mm.",
      ),
      q = line(m, "Wheat rose 52 mm by day 4, against 31 mm for rye", {
        measure: "Rise, mm",
        file: { table: "T1", x: "day", y: ["Rye", "Wheat"] },
        strong: ["Wheat"],
      });
    is("two lines, a number each: the first is large and the other bold", large(q.g) === "52 mm" && bold(q.g).includes("31 mm"), large(q.g), q.cant);
  }

  /* ---------- The places a title names ---------- */
  {
    const at = async (steps: (string | number)[], name: string, title: string, over: P = {}) => {
      const m = await withFile("t.csv", [["at", "v"], ...steps.map((s, i) => [s, 11 + 3 * i])], "# T\n\nNothing more."),
        q = ask(m, { kind: "lines", title, measure: "Strength, MPa", acrossName: name, file: { table: "T1", x: "at", y: "v" }, ...over }),
        g = q.g && read(q.g);
      return g ? placesSaid(g, titleOf(g)).map((p) => p.at) : ["none", q.cant];
    };
    const days = ["1 day", "7 days", "28 days", "56 days"];
    is(
      "\u201c28-day strength\u201d is the row \u201c28 days\u201d",
      (await at(days, "Age", "28-day strength was the goal")).join() === "28",
      (await at(days, "Age", "28-day strength was the goal")).join(),
    );
    is("\u201c14-day strength\u201d is none of them", (await at(days, "Age", "14-day strength wasn't measured")).join() === "");
    const months = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
    is("\u201cmonth one\u201d is the first month", (await at(months, "Months from the start", "It was weakest in month one")).join() === "1");
    is("\u201cone month\u201d of something else is no place", (await at(months, "Weeks from the start", "It took one month to set")).join() === "");
    is("\u201c8 of 12 months\u201d counts them", (await at(months, "Months from the start", "It held in 8 of 12 months")).join() === "");
    is("\u201cin month 12\u201d is a place", (await at(months, "Months from the start", "It was strongest in month 12")).join() === "12");
    const km = [2, 4, 6, 8, 12];
    is("\u201c12 km out\u201d by the scale's unit", (await at(km, "Distance, km", "It was strongest 12 km out")).join() === "12");
    is("\u201c12 MPa\u201d is no distance", (await at(km, "Distance, km", "It stayed above 12 MPa")).join() === "");
    // Heights in metres along a beach in metres: only a number that no height has can be a place.
    const m = await withFile("b.csv", [["out", "height"], ...km.map((s, i) => [s, 6 - i])], "# Beach\n\nNothing more."),
      beach = (title: string) => {
        const q = ask(m, {
            kind: "lines",
            title,
            measure: "Height, m",
            acrossName: "Distance from the post, m",
            file: { table: "T1", x: "out", y: "height" },
          }),
          g = q.g && read(q.g);
        return g ? placesSaid(g, titleOf(g)).map((p) => p.at) : [q.cant];
      };
    is(
      "\u201c12 m out\u201d where no height is 12",
      beach("The beach was lowest 12 m out").join() === "12",
      beach("The beach was lowest 12 m out").join(),
    );
    is("\u201c4 m\u201d where a height is 4 as well", beach("The beach stood 4 m up").join() === "");
  }

  /* ---------- Where a title puts the peak ---------- */
  {
    const m = await year("Nothing more."),
      p = (title: string) => line(m, title, { file });
    is("a peak where the line has it", !!p("Calls to the clinic peaked in March").g, p("Calls to the clinic peaked in March").cant);
    is(
      "a peak where it has none is sent back, with where it is",
      !p("Calls to the clinic peaked in October").g && /March/.test(p("Calls to the clinic peaked in October").cant),
      p("Calls to the clinic peaked in October").cant,
    );
    is(
      "so is a lowest",
      !p("Calls were lowest in February").g && /December/.test(p("Calls were lowest in February").cant),
      p("Calls were lowest in February").cant,
    );
    is(
      "\u201cafter the March peak\u201d says when something else happened",
      !!p("Calls fell after the March peak").g,
      p("Calls fell after the March peak").cant,
    );
    const two = await withFile("two.csv", [["week", "flow"], ...[2, 9, 4, 3, 12, 5].map((v, i) => [i + 1, v])], "# Flow\n\nNothing more."),
      q = (title: string) => line(two, title, { measure: "Flow, m3/s", file: { table: "T1", x: "week", y: "flow" } });
    is(
      "a peak \u201cwithin 3 weeks\u201d is no peak in week 3",
      !!q("The river had a peak within 3 weeks").g,
      q("The river had a peak within 3 weeks").cant,
    );
    is("a smaller peak is a peak", !!q("The river peaked in week 2").g, q("The river peaked in week 2").cant);
    is("and not the highest", !q("The river was highest in week 2").g, q("The river was highest in week 2").cant);
    is("week 3 is neither", !q("The river peaked in week 3").g, q("The river peaked in week 3").cant);
  }

  /* ---------- The unit a scale's numbers are in ---------- */
  {
    is("another unit than the file's gives way to it", inOwnUnit("Distance, km", "m") === "Distance, m", inOwnUnit("Distance, km", "m"));
    is("also in the middle of a name", inOwnUnit("Depth per minute, cm, for each floor", "mm") === "Depth per minute, mm, for each floor");
    is("and written out", inOwnUnit("Weeks since sowing", "days") === "Days since sowing", inOwnUnit("Weeks since sowing", "days"));
    is("so much in so much", inOwnUnit("Dose, \u00b5g/L", "mg/L") === "Dose, mg/L", inOwnUnit("Dose, \u00b5g/L", "mg/L"));
    is("a name with none is given it", inOwnUnit("Distance", "m") === "Distance, m");
    for (const [name, own] of [
      ["Distance out, metres", "m"],
      ["Minutes in the oven", "min"],
      ["Heart rate in beats a minute", "bpm"],
      ["Median speed in megabits a second", "Mbit/s"],
      ["Knee bend in degrees, clinic and phone", "\u00b0"],
      ["Change in the rate, points", "%"],
      ["Percentage of sand", "%"],
      ["Load time, ms: the median of each group", "ms"],
      ["Score, points", "%"],
      ["Tokens given", undefined],
      ["Strength, N/mm2", "MPa"],
    ] as const)
      is(`\u201c${name}\u201d stays`, inOwnUnit(name, own) === name, inOwnUnit(name, own));
    const m = await withFile(
        "cubes.csv",
        [
          ["age", "strength (MPa)"],
          ["1 day", 11],
          ["7 days", 24],
          ["28 days", 38],
          ["56 days", 42],
        ],
        "# Cubes\n\nNothing more.",
      ),
      q = ask(m, {
        kind: "lines",
        title: "28-day strength was 38 MPa",
        measure: "Strength, kPa",
        acrossName: "Age",
        file: { table: "T1", x: "age", y: "strength (MPa)" },
      });
    is(
      "both scales of a picture say the file's own units",
      all1(q.g).includes("Age, days") && all1(q.g).includes("Strength, MPa") && !all1(q.g).includes("kPa"),
      all1(q.g).slice(0, 200),
      q.cant,
    );
    is("and the reading the title gives is large", large(q.g) === "38 MPa", large(q.g));
  }

  /* ---------- Where a line crosses a limit ---------- */
  {
    const run = (v: number[], title: string, text = "The phone warns at 20%.") =>
      withFile("b.csv", [["hours", "charge"], ...v.map((x, i) => [i * 2, x])], `# Battery\n\n${text}`).then((m) =>
        ask(m, {
          kind: "lines",
          title,
          measure: "Charge, %",
          acrossName: "Hours in use",
          file: { table: "T1", x: "hours", y: "charge" },
          limit: { low: "20", high: "20", name: "Low battery", on: "values" },
        }),
      );
    const once = await run([100, 82, 61, 30, 10, 4], "The battery is low after 7 hours"),
      g1 = once.g && read(once.g);
    is("it crosses 20% half way between 6 and 8 hours", !!g1 && crossingOf(g1, marksOf(g1), 0) === 7, once.cant);
    is(
      "the place is ringed, and its number is large",
      large(once.g) === "7 hours" && (svg(once.g!).match(/class="gx-ring"/g) ?? []).length === 1,
      large(once.g),
    );
    is("and nothing else is", !bold(once.g).includes("4%"), bold(once.g).join());
    const twice = await run([100, 82, 10, 30, 10, 4], "The battery ran low"),
      g2 = twice.g && read(twice.g);
    is("a line that crosses it three times has no one place", !!g2 && crossingOf(g2, marksOf(g2), 0) === null && !svg(twice.g!).includes("gx-ring"));
    const never = await run([100, 82, 61, 50, 40, 34], "The battery never ran low"),
      g3 = never.g && read(never.g);
    is("nor has one that never does", !!g3 && crossingOf(g3, marksOf(g3), 0) === null && !svg(never.g!).includes("gx-ring"));
    const wrong = await run([100, 82, 61, 30, 10, 4], "The battery is low after 9 hours");
    is("another hour than the line's own is sent back", !wrong.g && /9/.test(wrong.cant), wrong.cant);
    // The student types another reading in the editor, and the place moves with it.
    const now: Checked = structuredClone(once.g!),
      v = now.data!.cols.find((c) => c.name === "v")!;
    v.v![4] = 5 * 10 ** (v.dp ?? 0);
    const e = editedAgain(once.g!, now);
    is(
      "after an edit the title gives the new place",
      / 6\.8 hours| 7 hours/.test(titleOf(read(e.g))) && titleOf(read(e.g)) !== "The battery is low after 9 hours",
      titleOf(read(e.g)),
    );
  }

  /* ---------- The marks a title counts past a limit, or short of it ---------- */
  {
    // July had just 120: seven months are below it, and eight at most there.
    const m = await year("One nurse can take 120 calls."),
      lim = { low: "120", high: "120", name: "One nurse's day", on: "values" as const },
      few = line(m, "7 of 12 months fell short of 120 calls", { file, limit: lim }),
      g = few.g && read(few.g);
    is("the months short of it are counted from the file", !!g && toldOf(g).side === "short", few.cant);
    // Seven dark dots in the finding's own layer, and the line that joins them light.
    is("those are dark and the line is not", !!few.g && /gx-s-soft"[^>]*d="M/.test(svg(few.g)) && !/gx-s-strong"[^>]*d="M/.test(svg(few.g)));
    const nine = line(m, "9 of 12 months fell short of 120 calls", { file, limit: lim });
    is("a wrong count is sent back", !nine.g && /9/.test(nine.cant), nine.cant);
    const eight = line(m, "8 of 12 months had 120 calls at most", { file, limit: lim });
    is("a month that had just 120 is one with 120 at most", !!eight.g && toldOf(read(eight.g)).side === "short:at", eight.cant);
    const band = line(await year("Two nurses can take between 90 and 120 calls."), "5 of 12 months were outside the range", {
      file,
      limit: { low: "90", high: "120", name: "Two nurses' range", on: "values" },
    });
    is("outside a range is above it or under it", !band.g && /5/.test(band.cant), band.cant);
    const six = line(await year("Two nurses can take between 90 and 120 calls."), "6 of 12 months were outside the range", {
      file,
      limit: { low: "90", high: "120", name: "Two nurses' range", on: "values" },
    });
    is("six of them are", !!six.g && toldOf(read(six.g)).side === "out", six.cant, six.g && toldOf(read(six.g)).side);
    const none = line(m, "March brought 166 calls", { file });
    is("without a count the line is dark", !!none.g && /gx-s-strong"[^>]*d="M/.test(svg(none.g)));
  }

  /* ---------- How far apart two lines are ---------- */
  {
    const rows = [
        ["year", "Grooms", "Brides"],
        ["1845", 62.5, 34.5],
        ["1865", 81.1, 59.3],
        ["1885", 94.9, 88.1],
      ],
      go = async (title: string, text: string) =>
        line(await withFile("s.csv", rows, `# Signing\n\n${text}`), title, {
          measure: "Signed, %",
          acrossName: "Year",
          file: { table: "T1", x: "year", y: ["Grooms", "Brides"] },
        });
    const ends = await go("The gap between them closed to 7 points by 1885", "It was 7 points by 1885."),
      t = ends.g && toldOf(read(ends.g));
    is("the gap at the place a title names", t?.gaps?.length === 1 && t.gaps[0]!.text === "7 points", ends.cant);
    is("its words stand on the picture, and are bold", bold(ends.g).includes("7 points"), bold(ends.g).join());
    const slip = await go("Brides closed the gap: 27 points in 1845, 7 in 1885", "In 1845 62% and 35% signed, a gap of 27 points. By 1885 it was 7.");
    is(
      "two figures rounded before they were subtracted: the title gives the file's own gap",
      !!slip.g && titleOf(read(slip.g)) === "Brides closed the gap: 28 points in 1845, 7 in 1885",
      slip.g && titleOf(read(slip.g)),
      slip.cant,
    );
    is("and both gaps are drawn", large(slip.g) === "28 points" && bold(slip.g).includes("7 points"), large(slip.g));
    const own = await go("Brides closed the gap: 28 points in 1845, 7 in 1885", "It was 28 points in 1845 and 7 by 1885.");
    is("a right one stays", !!own.g && titleOf(read(own.g)) === "Brides closed the gap: 28 points in 1845, 7 in 1885");
    const far = await go("The gap between them was 22 points in 1845", "It was once 22 points.");
    is(
      "one that is far off isn't changed quietly",
      !!far.g && titleOf(read(far.g)).includes("22 points") && !toldOf(read(far.g)).gaps,
      far.g && titleOf(read(far.g)),
    );
    const other = await go("The gap between them closed to 22 points", "Nothing more.");
    is(
      "22 points is the gap of 1865, which the title doesn't name: nobody vouches for it",
      !other.g && /22/.test(other.cant),
      other.cant,
      other.g && titleOf(read(other.g)),
    );
    const pct = await go("Brides signed 45% less than grooms in 1845", "In 1845 brides signed 45% less often.");
    is(
      "\u201c45% less\u201d is another sum than 45 points",
      !!pct.g && titleOf(read(pct.g)).includes("45%") && !toldOf(read(pct.g)).gaps,
      pct.g && titleOf(read(pct.g)),
      pct.cant,
    );
  }

  /* ---------- One number by itself ---------- */
  {
    const m = await wrote("# Ramp\n\nThe wheel turned at 12.4 cm on average. The guide allows 15 cm."),
      one = (limit?: P["limit"]) =>
        ask(m, {
          kind: "dots",
          title: "The wheel turned at 12.4 cm",
          measure: "Turning circle, cm",
          rows: [["Wheel", "12.4"]],
          ...(limit ? { limit } : {}),
        });
    is("one number alone is sent back", !one().g && /one number/.test(one().cant), one().cant);
    const against = one({ low: "15", high: "15", name: "The guide allows", on: "values" });
    is("beside a guide it is a picture", !!against.g, against.cant);
    const band = one({ low: "11.9", high: "12.9", name: "95% range", on: "values" });
    is("with only its own uncertainty round it, it isn't", !band.g && /one number/.test(band.cant), band.cant);
  }

  /* ---------- Codes a reader can't know ---------- */
  {
    const m = await withFile(
        "answers.csv",
        [
          ["person", "Q7", "Q8", "Q9"],
          ...[
            [1, 4, 2, 3],
            [2, 5, 3, 3],
            [3, 4, 2, 4],
            [4, 3, 1, 4],
            [5, 5, 2, 2],
            [6, 4, 3, 3],
          ],
        ],
        "# Answers\n\nPeople rated the seating well (4.2) and the signs badly (2.2).",
      ),
      p = (called: { value: string; name: string }[]) =>
        ask(m, {
          kind: "dots",
          title: "Seating did well and signs badly",
          measure: "Rating, 1 to 5",
          file: { table: "T1", y: ["Q7", "Q8", "Q9"], how: "average", called },
        });
    is("a survey's codes are no names", !p([]).g && /codes/.test(p([]).cant), p([]).cant);
    const said = p([
      { value: "Q7", name: "Seating" },
      { value: "Q8", name: "Signs" },
      { value: "Q9", name: "Food" },
    ]);
    is("with names for them it is drawn", !!said.g && names(read(said.g)).join() === "Seating,Signs,Food", said.cant);
    const q = await withFile(
        "sales.csv",
        [["quarter", "sales"], ...[41, 52, 60, 48].map((v, i) => [`Q${i + 1}`, v])],
        "# Sales\n\nQ3 sold the most, 60.",
      ),
      quarters = line(q, "Q3 sold the most", { measure: "Sales", file: { table: "T1", x: "quarter", y: "sales" } });
    is("Q1 to Q4 are quarters", !!quarters.g && large(quarters.g) === "60", large(quarters.g), quarters.cant);
  }

  /* ---------- The parts a title adds up ---------- */
  {
    const m = await wrote("# Orders\n\nNo stock 52%, wrong item 20%, not ready 12%, late van 9%, other 7%."),
      parts = ["No stock", "Wrong item", "Not ready", "Late van", "Other"],
      p = (title: string, strong: string[]) =>
        ask(m, {
          kind: "whole",
          title,
          measure: "Failed orders, %",
          across: parts,
          rows: [["Failed orders", "52%", "20%", "12%", "9%", "7%"]],
          strong,
        }),
      dark = (q: ReturnType<typeof ask>) => (q.g ? ((read(q.g).r.set?.darkAt as string[] | undefined) ?? read(q.g).r.strongs ?? []).join() : q.cant);
    const three = p("Stock, wrong items and orders not ready made 84% of failures", ["No stock", "Wrong item"]);
    is("the third part of the 84% is found", dark(three) === "No stock,Wrong item,Not ready", dark(three));
    const two = p("Stock and wrong items made 72% of failures", ["No stock", "Wrong item"]);
    is("two that make the title's number stay two", dark(two) === "No stock,Wrong item", dark(two));
  }
  {
    const m = await wrote(
        "# Power\n\nFossil fuels made 72% of the island's power in 1990 and 31% in 2024.\n\n| Year | Coal | Oil | Gas | Renewables and nuclear |\n|-|-|-|-|-|\n| 1990 | 60 | 10 | 2 | 28 |\n| 2024 | 1 | 1 | 29 | 69 |",
      ),
      rows: [string, ...string[]][] = [
        ["1990", "60", "10", "2", "28"],
        ["2024", "1", "1", "29", "69"],
      ],
      p = (title: string) =>
        ask(m, { kind: "whole", title, measure: "Share of power, %", across: ["Coal", "Oil", "Gas", "Renewables and nuclear"], rows, strong: [] }),
      fossil = p("Fossil fuels fell from 72% of power to 31%");
    is(
      "neighbours that add up to both of the title's numbers are bold",
      !!fossil.g && bold(fossil.g).includes("Coal"),
      bold(fossil.g).join(),
      fossil.cant,
    );
    is("with their sums over them", large(fossil.g) === "72% | 31%", large(fossil.g));
    is("said so that it is true of rows and of columns", all1(fossil.g).includes("The parts of each add up to 100%"));
    const coal = p("Coal fell from 60% of power to 1%");
    is("a part of its own that bears them out stands alone", !!coal.g && large(coal.g) !== "72% | 31%", large(coal.g), coal.cant);
  }

  /* ---------- As many figures as the title has ---------- */
  {
    const m = await withFile(
        "fit.csv",
        [
          ["epoch", "Training", "Validation"],
          ...[
            [1, 61.32, 58.74],
            [5, 82.47, 71.18],
            [10, 91.05, 76.92],
            [20, 96.98, 77.93],
          ],
        ],
        "# Fit\n\nTraining reached 96.98% and validation 77.93%.",
      ),
      p = (title: string) =>
        line(m, title, { measure: "Accuracy, %", file: { table: "T1", x: "epoch", y: ["Training", "Validation"] }, strong: ["Training"] }),
      q = p("Training reached 97% while validation stopped at 78%");
    is(
      "the picture prints 97% and 78%, as its title does",
      large(q.g) === "97%" && all1(q.g).includes("78%") && !all1(q.g).includes("77.9%"),
      large(q.g),
    );
    const fine = p("Training reached 96.98% while validation stopped at 77.93%");
    is("and every figure where the title gives them", large(fine.g) === "96.98%", large(fine.g), fine.cant);
  }

  /* ---------- The average of a list ---------- */
  {
    const m = await wrote(
        "# Dose\n\nHalf the dose was gone after 2.1 hours on average.\n\n| Volunteer | Hours |\n|-|-|\n| Ann | 2.2 |\n| Bea | 1.6 |\n| Cal | 2.4 |\n| Dee | 2.2 |",
      ),
      rows: [string, ...string[]][] = [
        ["Ann", "2.2"],
        ["Bea", "1.6"],
        ["Cal", "2.4"],
        ["Dee", "2.2"],
      ],
      p = (title: string, r = rows) => ask(m, { kind: "dots", title, measure: "Half-life, hours", oneIs: "volunteer", rows: r }),
      q = p("Half the dose was gone in 2.1 hours on average");
    is("the average of a list has a line of its own", all1(q.g).includes("Average 2.1"), q.cant, all1(q.g).slice(0, 300));
    const stage = q.g ? stagesOf(q.g, [720], undefined as never).map((s) => s.says) : [];
    is("and the drawing in stages says so", !stage.length || stage.some((s) => /average/i.test(s)), stage.join(" / "));
    const no = p("Half the dose was gone soonest for Bea, in 1.6 hours");
    is("a title that speaks of no average has none", !!no.g && !all1(no.g).includes("Average"), no.cant);
  }

  /* ---------- Seconds under a title in minutes ---------- */
  {
    const s = Array.from({ length: 31 }, (_, i) => i * 60),
      m = await withFile("ride.csv", [["seconds", "rate"], ...s.map((t, i) => [t, 100 + i])], "# Ride\n\nThe ride took 30 minutes."),
      p = (title: string) =>
        ask(m, { kind: "lines", title, measure: "Heart rate, bpm", acrossName: "Time, seconds", file: { table: "T1", x: "seconds", y: "rate" } }),
      q = p("Heart rate crept up over 30 minutes"),
      own = p("Heart rate was up after 600 seconds");
    is(
      "the scale is in minutes, as the title is",
      all1(q.g).includes("Time, minutes") && !all1(q.g).includes("seconds"),
      all1(q.g).slice(0, 200),
      q.cant,
    );
    is("and in seconds where the title is", all1(own.g).includes("Time, seconds"), own.cant);
    is("a mark is the same reading either way", !!q.g && marksOf(read(q.g)).at(-1)!.at === 30, String(q.g && marksOf(read(q.g)).at(-1)!.at));
  }

  /* ---------- Answers that lie on one another ---------- */
  {
    const rows = (score: (i: number) => number) => [
        ["person", "page", "score"],
        ...Array.from({ length: 60 }, (_, i): (string | number)[] => [i + 1, i % 2 ? "New" : "Old", score(i)]),
      ],
      p = async (score: (i: number) => number) =>
        ask(await withFile("r.csv", rows(score), "# Ratings\n\nThe new page did better."), {
          kind: "dots",
          title: "The new page did better",
          measure: "Rating",
          file: { table: "T1", x: "page", y: "score", how: "average" },
        }),
      five = await p((i) => 1 + ((i * 7) % 5)),
      each = await p((i) => Math.round((1 + ((i * 37) % 60) / 14) * 100) / 100);
    is(
      "sixty answers on five values are dots by their number",
      !!five.g && !!crowd(read(five.g)) && /larger where several agree/.test(five.words),
      five.cant,
    );
    is("sixty answers of their own are sixty dots", !!each.g && !crowd(read(each.g)) && !/larger where/.test(each.words), each.cant);
    const c = five.g && crowd(read(five.g));
    is("every answer is in one of them", !!c && [...c.n.values()].reduce((a, b) => a + b, 0) === 60);
  }

  /* ---------- The limit's own number is no reading ---------- */
  {
    const m = await year("There is room for 170."),
      q = line(m, "Calls stayed below 170 all year", { file, limit: { low: "170", high: "170", name: "Room for", on: "values" } });
    is(
      "\u201cbelow 170\u201d is of the limit, and no line is large for it",
      !!q.g && !!limitOf(read(q.g)) && toldOf(read(q.g)).limit && large(q.g) === "",
      large(q.g),
      q.cant,
    );
  }
});
