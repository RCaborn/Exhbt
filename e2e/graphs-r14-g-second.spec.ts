import { test } from "@playwright/test";
import { bothMove } from "../lib/graphs/both";
import { isLimit, limitApart } from "../lib/graphs/ceiling";
import { faced } from "../lib/graphs/facing";
import { askAgain } from "../lib/graphs/graph5";
import { tooSoon } from "../lib/graphs/halved";
import { rowsAt } from "../lib/graphs/moment";
import { headingUnit } from "../lib/graphs/num";
import { noFinding } from "../lib/graphs/no-finding";
import { codedPeople } from "../lib/graphs/person";
import { figure } from "../components/graphs/draw/figure";
import { layout } from "../components/graphs/draw";
import { go, type Row } from "./fixtures/graphs/cases/r14-g-kit";
import { is } from "./graphs";

/** The safeguards read by a second pair of eyes: other words, other headings, and what they must leave alone. */
test("the safeguards read by a second pair of eyes", async () => {
  // 1. What a row is called isn't its measure, and copied rows are asked for again as well.
  const roofs: Row[] = [
      ["roof", "pitch_deg", "snow_days"],
      ["Farm", 12, 31],
      ["Barn", 35, 14],
      ["Church", 52, 6],
      ["Shed", 20, 25],
    ],
    two = (t: Row[], k: number): Row[] => t.slice(1).map((r) => [r[0]!, r[k]!]);
  {
    const say = "The flat roofs held snow for longest.",
      title = "Flat roofs held snow the longest",
      bad = await go({ title, measure: "Pitch, degrees", rows: two(roofs, 1), rowIs: "roof" }, { say, csv: roofs }),
      good = await go({ title, measure: "Days of snow", rows: two(roofs, 2), rowIs: "roof" }, { say, csv: roofs });
    is(
      "the slope of roofs isn't their snow",
      bad.d.misses.some((m) => /which the files measure/.test(m.what)),
      bad.d.show,
    );
    is("copied rows go back with the reason", /isn't|aren't that/.test(askAgain(bad.a, bad.paper) ?? ""), askAgain(bad.a, bad.paper));
    is("the snow itself stands", !good.d.misses.some((m) => /which the files measure/.test(m.what)) && good.d.show !== "none", good.d.show);
  }
  {
    const t: Row[] = [
        ["Salt (%)", "Crust (mm)", "Rise (cm)"],
        [0.5, 2.1, 9.4],
        [1, 2.6, 8.8],
        [1.5, 3.3, 8.1],
        [2, 4.2, 6.9],
      ],
      { d } = await go(
        {
          title: "2% salt gave the thickest crust",
          measure: "Crust, mm",
          rows: t.slice(1).map((r) => [`${r[0]}%`, r[1]!]),
          rowIs: "loaf",
          strong: ["2%"],
        },
        { say: "2% salt gave the thickest crust, 4.2 mm.", csv: t },
      );
    is("a column that names the rows is on the picture", !d.misses.some((m) => /which the files measure/.test(m.what)), d.show);
  }
  {
    const t: Row[] = [
        ["Hall", "Seats", "Rent (\u00a3)"],
        ["Regent", 410, 900],
        ["Mill", 220, 350],
        ["Quay", 150, 280],
        ["Drum", 90, 120],
      ],
      { d } = await go(
        { title: "Regent is the largest hall", measure: "Seats", rows: two(t, 1), rowIs: "hall" },
        { say: "Regent seats 410.", csv: t },
      );
    is("a name spelt nearly like a heading is no measure", !d.misses.some((m) => /which the files measure/.test(m.what)), d.show);
  }

  // 3. Limits by other names, and groups that only sound like one.
  for (const [n, t] of [
    ["EU limit value", ""],
    ["Limit value", ""],
    ["Safe maximum", ""],
    ["Building regs maximum", ""],
    ["Statutory minimum", ""],
    ["Alarm level", ""],
    ["Target time", ""],
    ["National living wage", ""],
    ["Allowed daily dose", ""],
    ["Recommended", "Children slept less than recommended"],
  ] as const)
    is(`a limit: ${n}`, isLimit(n, t));
  for (const [n, t] of [
    ["Allowed in class", "Pupils read less where phones were allowed"],
    ["Recommended by staff", "Recommended titles were borrowed twice as often"],
    ["Recommended", "Recommended titles were borrowed twice as often"],
    ["Required reading", "Required reading was finished least"],
    ["Permitted parking", "Permitted parking filled first"],
    ["Required overtime", "Required overtime rose"],
    ["Ceiling", "Damp was worst on the ceiling"],
    ["Kitchen ceiling", "Damp was worst on the kitchen ceiling"],
  ] as const)
    is(`no limit: ${n}`, !isLimit(n, t));
  const cell = (v: number) => ({ v, dp: 0, text: String(v) }),
    dots = (title: string, rows: [string, number][]) => ({
      kind: "dots" as const,
      title,
      measure: "Crashes a year",
      across: [{ name: "Crashes" }],
      rows: rows.map(([name, v]) => ({ name, cells: [cell(v)] })),
      rowIs: "road",
      rowsAre: "roads",
      strong: [],
      leftOut: [],
      from: {} as never,
    });
  is(
    "beside no limit, a limit is a group",
    !limitApart(
      dots("Crashes fell with a limit", [
        ["No limit", 14],
        ["20 mph limit", 9],
      ]),
    ).limit,
  );
  is(
    "beside a reading it is a line",
    !!limitApart(
      dots("Vans went past the limit", [
        ["Vans", 34],
        ["Speed limit", 30],
      ]),
    ).limit,
  );

  // 4. Other ways to say that all of it went, and an end that the write-up does give.
  for (const [t, say] of [
    ["The head on the stout collapsed in 90 seconds", "The half-life of the head was 1.5 minutes."],
    ["The torch was flat in 40 minutes", "Its charge halved every 40 minutes."],
    ["No dye remained after 6 hours", "The dye had a half-life of 6 h."],
    ["All of the ozone was removed in 3 days", "Ozone's half-life was 72 hours."],
    ["The soup went cold in 12 minutes", "The time constant was 12 min."],
  ] as const)
    is(`too soon: ${t}`, tooSoon(t, say) !== null);
  for (const [t, say] of [
    ["The lock emptied in six hours", "The lock was empty after 6 hours, and its level had halved in 3 hours."],
    ["The queue cleared in 15 minutes", "The new till halved the queue, which cleared in 15 minutes."],
    ["Players finished in 8 minutes", "Half-time is 8 minutes long, and the players used all of it."],
    ["The torch was flat in 40 minutes", "It lost half its charge in 9 minutes. It was flat after 40 minutes."],
  ] as const)
    is(`left alone: ${t}`, tooSoon(t, say) === null, tooSoon(t, say)?.why);
  is(
    "what follows from the halving is the same mistake",
    tooSoon("The dye cleared in 9 days", "Its half-life was 9 days, so it cleared in 9 days.") !== null,
  );

  // 5. A place on the line in other words, and an amount that is none.
  const depth = { at: [0, 1.5, 3, 4.5, 6], dated: false, unit: "m", name: "Depth" },
    mins = { at: [-10, -5, 0, 5, 10, 20], dated: false, unit: "min", name: "Time" },
    weeks = { at: [1, 2, 3, 4, 8], dated: false, name: "Week" },
    years = { at: [1998, 1999, 2000, 2001], dated: false, name: "Year" },
    months = { at: [1, 2, 3, 4].map((m) => Date.UTC(2024, m, 1) / 864e5), dated: true, name: "Month" };
  for (const [t, l, want] of [
    ["Clay gave way to sand 4.5 m down", depth, [3]],
    ["Clay gave way to sand at 4\u00bd m", depth, [3]],
    ["Pulse peaked five minutes after the whistle", mins, [3]],
    ["Pulse dipped at \u22125 min", mins, [1]],
    ["Pulse peaked at minute 10", mins, [4]],
    ["Weeds took over in the fourth week", weeks, [3]],
    ["Weeds took over by the 8th week", weeks, [4]],
    ["Herring collapsed in 1999", years, [1]],
    ["Rain peaked in April", months, [2]],
    ["The bank fell by 3 m", depth, []],
    ["Weeds took over in 4 weeks", weeks, []],
    ["Herring fell from 1998 to 2001", years, []],
    ["Catches passed 2,000 tonnes", years, []],
  ] as [string, Parameters<typeof rowsAt>[1], number[]][])
    is(`the moment: ${t}`, JSON.stringify(rowsAt(t, l)) === JSON.stringify(want), JSON.stringify(rowsAt(t, l)));

  // 6. Other movements, other joins, and a heading longer than the word a title has for it.
  for (const [t, a, b, want] of [
    ["Foxes multiplied as rabbits dwindled", "Foxes", "rabbits", true],
    ["Oil sank as gas surged", "Oil", "gas", true],
    ["Print shrank, digital grew", "Print", "digital", true],
    ["Cod gave way to crab", "Cod", "crab", true],
    ["Rents rose, but wages stood still", "Rents", "wages", true],
    ["Hull rose as fast as Ayr did", "Hull", "Ayr", false],
    ["Bees fell and wasps, too, were counted", "Bees", "wasps", false],
  ] as const)
    is(`${want ? "both" : "not both"}: ${t}`, bothMove(t, { at: t.indexOf(a), name: a }, { at: t.indexOf(b), name: b }) === want);
  is("a longer heading", bothMove("Oxygen fell as iron rose", { at: 0, name: "Dissolved oxygen" }, { at: 15, name: "Iron in solution" }));

  // 5 and 6 on a core: uneven steps, a gap, and a measure that goes below nothing.
  {
    const D = [0, 1, 2, 4, 6, 8, 10, 12, 15, 20, 25, 30],
      O = [10.1, 10, 9.8, 9.1, 8.4, 6.2, 3.1, 0.4, 0.2, 0.1, 0.1, 0],
      F = [0.02, 0.02, 0.03, 0.04, 0.05, 0.1, 0.4, 1.9, 3.6, "", 4.8, 5.1],
      R = [310, 305, 300, 290, 270, 220, 120, -40, -110, -150, -165, -170],
      csv: Row[] = [["Depth (m)", "Dissolved oxygen (mg/L)", "Iron (mg/L)", "Redox (mV)"], ...D.map((d, i): Row => [d, O[i]!, F[i]!, R[i]!])],
      say = "We lowered a probe through a reservoir. Dissolved oxygen dwindled with depth and iron surged. Redox turned negative at 12 m.";
    for (const [title, want, dark] of [
      ["Oxygen dwindled as iron surged, and was gone 12 m down", /0\.4 mg\/L at 12 m/, 2 / 3],
      ["Redox turned negative at 12 m", /\u221240 mV at 12 m/, 1 / 3],
    ] as const) {
      const { g } = await go({ title, takes: "tracks" }, { say, csv }),
        t = g
          ? figure(g, [720])
              .html.replace(/<table[\s\S]*<\/table>/g, "")
              .replace(/<[^>]+>/g, " ")
          : "",
        h = g ? layout(g, 720).hits.shade : [];
      is(`the depth is marked: ${title}`, want.test(t), g?.recipe.form);
      is(`what moves is dark: ${title}`, Math.abs(h.filter((q) => q === "strong").length / h.length - dark) < 0.08, h.length);
    }
  }

  // 8. The plural of a name, and "ones".
  {
    const p = {
        kind: "sides" as const,
        title: "White roofs stayed cooler than black ones by day, not at night",
        measure: "Roof minus air, \u00b0C",
        across: [{ name: "Midday" }, { name: "Midnight" }],
        rows: [
          { name: "White roof", cells: [cell(3), cell(-4)] },
          { name: "Black roof", cells: [cell(25), cell(-5)] },
        ],
        rowIs: "roof",
        rowsAre: "roofs",
        strong: [],
        leftOut: [],
        from: {} as never,
      },
      q = faced(p);
    is("white beside black", q.across.map((x) => x.name).join() === "Black roof,White roof", q.across.map((x) => x.name).join());
    is("midday against midnight is left as it was", ((r) => faced(r) === r)({ ...p, title: "Midday was hotter than midnight on every roof" }));
  }

  // 10. Machines, stones and birds that end as a job does keep their codes.
  for (const w of ["Generator", "Compressor", "Radiator", "Inverter", "Glacier", "Boulder", "Propeller", "Elevator"])
    is(`no person: ${w}`, !codedPeople([`${w[0]}1`, `${w[0]}2`], w));
  for (const w of ["Operator", "Climber", "Educator", "Volunteer"]) is(`a person: ${w}`, codedPeople([`${w[0]}1`, `${w[0]}2`], w));
  is("a long code is a code", codedPeople(["CUST0001", "CUST0002"], "customer"));

  // A rate in a logger's heading is a rate.
  for (const [h, unit, short] of [
    ["leak_L_min", "L/min", "leak"],
    ["speed_km_h", "km/h", "speed"],
    ["wind_speed_m_s", "m/s", "wind_speed"],
    ["dur_min", "min", "dur"],
    ["level_db", "dB", "level"],
  ] as const)
    is(`the unit of ${h}`, headingUnit(h).unit === unit && headingUnit(h).short === short, JSON.stringify(headingUnit(h)));
  is("a least depth is no speed", headingUnit("depth_m_min").unit !== "m/min", headingUnit("depth_m_min").unit);

  // Titles that say something, though they begin like those that don't, and headings that say nothing.
  for (const t of [
    "Rents varied by a factor of nine",
    "Bread prices varied from \u00a31 to \u00a34",
    "The survey shows support for the night tram",
    "The chart shows Leeds ahead of York",
    "The project tracked a falling water table",
    "The two methods had different winners",
    "There was no difference between the ovens",
    "The effect of light faded by noon",
  ])
    is(`says something: ${t}`, noFinding(t) === null, noFinding(t));
  for (const t of [
    "The effect of light on growth",
    "Results of the soil survey",
    "There were differences between the ovens",
    "Each brand had a different strength",
    "The graph shows visitors by room",
    "The chart shows the results",
  ])
    is(`says nothing: ${t}`, noFinding(t) !== null);
});
