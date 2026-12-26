import { test } from "@playwright/test";
import { fill } from "../components/graphs/draw/text";
import { average, dirOf, hourName, inside, pointOf, settled, type Kind, zones } from "../lib/graphs/forms/clock-read";
import { Graph } from "../components/graphs/draw/scene";
import { formOf } from "../lib/graphs/forms/all";
import { recounted } from "../lib/graphs/recount";
import { axes, lineOf, project, vector } from "../lib/graphs/forms/clock-net";
import { AXIS, NOT_ROCK, ROCK } from "./fixtures/graphs/cases/clock/rock";
import { NOT_WHEEL, WHEEL } from "./fixtures/graphs/cases/clock/wheel";
import { NOT, TABLES } from "./fixtures/graphs/cases/clock/tables";
import { drawn, edited, keeps, material, seen } from "./fixtures/graphs/cases/forms-kit";
import { is } from "./graphs";
import "./fixtures/graphs/cases/book";
import "../lib/graphs/graph5";

/** Things that come round again: read however a table writes them, and each picture through everything a form keeps. */
test("the clock form: what it is offered for, what it draws and says, and what it won't draw", async () => {
  const near = (a: number, b: number, by = 0.01) => Math.abs(a - b) <= by,
    ones = (l: number[]) => l.map(() => 1),
    title = (g: NonNullable<ReturnType<typeof drawn>>) => fill(g.recipe.title, g.recipe);

  /* sums on a round */
  {
    const a = average([350, 10], [1, 1], 360);
    is("350 and 10 average to nought", near(Math.min(a.at, 360 - a.at), 0) && near(a.r, Math.cos(Math.PI / 18)));
    is("opposite ways cancel", near(average([0, 180], [1, 1], 360).r, 0));
    is(
      "a line that points both ways agrees with itself turned round",
      near(average([5, 185], [1, 1], 360, true).at, 5) && near(average([5, 185], [1, 1], 360, true).r, 1),
    );
    is("11 pm and 1 am average to midnight", near(average([23, 1], [1, 1], 24).at % 24, 0) || near(average([23, 1], [1, 1], 24).at, 24));
    // Zar's table: n = 10 and r = 0.540 is about the edge at 5%, n = 20 and r = 0.385 too.
    const p = (n: number, r: number) => {
      const R = r * n;
      return Math.exp(Math.sqrt(1 + 4 * n + 4 * (n * n - R * R)) - (1 + 2 * n));
    };
    is("Rayleigh's test at the edge of 5%", near(p(10, 0.54), 0.05, 0.003) && near(p(20, 0.385), 0.05, 0.003));
    is(
      "all ways alike is no direction",
      average(
        Array.from({ length: 36 }, (_, i) => i * 10),
        ones(Array(36).fill(0)),
        360,
      ).p > 0.99,
    );
  }

  /* what is read */
  for (const [w, v] of [
    ["N", 0],
    ["NNE", 22.5],
    ["north-east", 45],
    ["North East", 45],
    ["Northeast", 45],
    ["N.E.", 45],
    ["wsw", 247.5],
    ["north-westerly", 315],
    ["052°", 52],
    ["52 deg", 52],
    ["N45E", 45],
    ["S30W", 210],
    ["N 20° W", 340],
    ["360", 0],
  ] as const)
    is(`${w} is ${v} degrees`, dirOf(w)?.at === v, String(dirOf(w)?.at));
  for (const w of ["none", "Inbound", "new", "sewn", "400", "-20", "N95E", "", "NW3"]) is(`${w || "a gap"} is no direction`, dirOf(w) === null);
  is("points in words", pointOf(52) === "north-east" && pointOf(350) === "north" && pointOf(30, 16) === "north-north-east");
  is("hours in words", hourName(0) === "midnight" && hourName(12) === "noon" && hourName(17.5) === "5.30 pm" && hourName(24.25) === "12.15 am");
  const Z = (t: string, k: Kind, both = false) =>
    zones(t, k, both)
      .map((z) => `${z.a}-${z.b}`)
      .join();
  for (const [t, k, want] of [
    ["between north and east", "compass", "0-90"],
    ["face east and north", "compass", "0-90"],
    ["north-west to north-east", "compass", "315-45"],
    ["north, north-east or east", "compass", "0-90"],
    ["north- to east-facing", "compass", "0-90"],
    ["face south-west", "compass", "202.5-247.5"],
    ["between 300° and 40°", "compass", "300-40"],
    ["in North Wales", "compass", ""],
    ["the Northern Line", "compass", ""],
    ["between 5pm and midnight", "hour", "17-24"],
    ["5 to 7 pm", "hour", "17-19"],
    ["11 to 1 pm", "hour", "11-13"],
    ["from 22:00 to 06:00", "hour", "22-6"],
    ["at 7 pm", "hour", "19-20"],
    ["after midnight", "hour", "0-6"],
    ["in the evening", "hour", "18-24"],
    ["December to February", "month", "11-2"],
    ["in July", "month", "6-7"],
    ["it may be", "month", ""],
    ["in spring", "month", "2-5"],
  ] as const)
    is(`"${t}" is ${want || "no stretch"}`, Z(t, k) === want, Z(t, k));
  is("a street that runs north to south", Z("run north to south", "compass", true) === "337.5-22.5");
  is(
    "over the top of the round",
    inside(350, { a: 315, b: 45 }, "compass") &&
      !inside(180, { a: 315, b: 45 }, "compass") &&
      inside(23.5, { a: 22, b: 6 }, "hour") &&
      !inside(6, { a: 22, b: 6 }, "hour") &&
      inside(90, { a: 0, b: 90 }, "compass"),
  );
  is("either end of a line will do", inside(185, { a: 337.5, b: 22.5 }, "compass", true));
  is(
    "the number says which width was meant",
    settled(zones("40 face north-east", "compass")[0]!, (q) => ({ n: q.a === 0 && q.b === 90 ? 40 : 19, of: 61 }), "40 face north-east").b === 90,
  );

  /* each table, offered once, drawn under its own title, and kept whole */
  const made = Object.fromEntries(
    await Promise.all(
      Object.entries(TABLES).map(async ([k, v]) => {
        const m = await material(`${k}.csv`, v.rows, v.report ?? "");
        return [k, { m, v, g: drawn("clock", m, { strong: [], ...v }) }] as const;
      }),
    ),
  );
  for (const [k, { m, v, g }] of Object.entries(made)) {
    const o = m.tables.flatMap((t) => formOf("clock")!.offers(t, m));
    is(`${k}: offered in 14 words at most`, o.length > 0 && o.every((q) => q.says.split(/\s+/).length <= 14), o.map((q) => q.says).join(" | "));
    is(`${k}: the title given stands`, !!g && title(g) === v.title, g ? `${title(g)} | ${g.recipe.misses?.join()}` : "");
    const words = !/\d/.test(v.title.replace(/\d+ ?(?:am|pm|knots)/g, "")); /* a time or a speed is no count */
    keeps(k, g, words ? { /* "Two thirds" and "most" stay true when one case turns round, so the check below turns many */ spare: ["edit"] } : {});
    if (words && g) {
      let q = g;
      const [a = 0, b = 0] = (g.recipe.set?.ends ?? []) as number[],
        R = ({ compass: 360, hour: 24, month: 12 } as const)[(g.recipe.set?.kind ?? "compass") as Kind],
        few = /^(?:few|hardly)/i.test(v.title),
        many = !!g.data!.cols.find((c) => c.name === "n"),
        at = g.data!.cols.find((c) => c.name === "at")!,
        wide = (b - a + R) % R || R;
      at.v!.forEach((x, i) => {
        if (x !== null) {
          const hot = inside(x / 10 ** (at.dp ?? 0), { a, b }, (g.recipe.set?.kind ?? "compass") as Kind, !!g.recipe.set?.both);
          if (few ? !hot : hot || !g.recipe.set?.ends || !(g.recipe.set.ends as number[]).length)
            q = many
              ? edited(q, { part: "n", row: i, to: few ? 0 : 1 })
              : edited(q, { part: "at", row: i, to: few ? a + wide / 2 : (a + wide / 2 + R / (g.recipe.set?.both ? 4 : 2)) % R });
        }
      });
      const next = recounted(q);
      is(`${k}: turned round, its title gives way`, title(next) !== v.title, title(next));
    }
  }
  for (const [k, v] of Object.entries(NOT)) {
    const m = await material(`${k}.csv`, v.rows, v.report ?? "# A\n\nWords.");
    const o = m.tables.flatMap((t) => formOf("clock")!.offers(t, m));
    is(`${k}: no round is offered`, !o.length, o.map((q) => `${q.parts.at}: ${q.says}`).join());
  }

  /* planes and lines in rock, on a net */
  {
    const p = (t: number, d: number) =>
      project(t, d)
        .map((v) => Math.round(v * 1000) / 1000)
        .join();
    is(
      "a net: level at the rim, upright in the middle, equal areas between",
      p(0, 0) === "0,-1" && p(90, 0) === "1,0" && Math.abs(project(0, 90)[1]) < 1e-9 && near(-project(0, 45)[1], 0.541, 0.001),
      [p(0, 0), p(90, 0), p(0, 45)].join(" "),
    );
    const l = lineOf(vector(200, 35));
    is("a line there and back", near(l.trend, 200) && near(l.plunge, 35));
    const E = axes([vector(10, 20), vector(12, 21), vector(190, -20.5)]);
    is(
      "either end of a line is the same line",
      near(lineOf(E[0]!.v).trend, 10.7, 0.5) &&
        near(
          E.reduce((n, x) => n + x.share, 0),
          1,
          1e-6,
        ),
    );
  }
  const rock = Object.fromEntries(
      await Promise.all(
        Object.entries(ROCK).map(async ([k, v]) => {
          const m = await material(`${k}.csv`, v.rows, v.report ?? "");
          return [k, { m, v, g: drawn("clock", m, { strong: [], ...v }) }] as const;
        }),
      ),
    ),
    netted = (m: Awaited<ReturnType<typeof material>>) =>
      m.tables.flatMap((t) => formOf("clock")!.offers(t, m)).filter((o) => (o.set as { kind?: string }).kind === "net");
  for (const [k, { m, v, g }] of Object.entries(rock)) {
    const o = netted(m);
    is(`${k}: a net is offered first, in 14 words at most`, o.length === 1 && o[0]!.says.split(/\s+/).length <= 14, o.map((q) => q.says).join());
    is(
      `${k}: drawn on a net under its own title`,
      !!g && g.recipe.set?.kind === "net" && title(g) === v.title,
      g ? `${title(g)} | ${g.recipe.misses?.join()}` : "",
    );
    keeps(k, g, /^\d+ of/.test(v.title) ? {} : { /* no count in the title; a changed reading is tried below */ spare: ["edit"] });
  }
  for (const [k, v] of Object.entries(NOT_ROCK)) {
    const o = netted(await material(`${k}.csv`, v.rows, v.report ?? ""));
    is(`${k}: no net is offered`, !o.length, o.map((q) => q.says).join());
  }
  {
    const row = (k: string, i: number) => {
        const c = rock[k]!.g!.data!.cols;
        return ["at", "dip"].map((n) => {
          const q = c.find((x) => x.name === n)!;
          return q.v![i]! / 10 ** (q.dp ?? 0);
        });
      },
      raw = (k: string, i: number) => ROCK[k]!.rows[i]!;
    is(
      "the right-hand rule: a plane dips a quarter turn on from its strike",
      row("sets", 0)[0] === (Number(raw("sets", 1)[1]) + 90) % 360,
      `${row("sets", 0)} ${raw("sets", 1)}`,
    );
    is(
      "a letter says which side",
      [0, 1, 2, 3, 4, 5].every((i) => {
        const a = row("cleavage", i)[0]!;
        return a > 90 && a < 215;
      }),
      [0, 1, 2, 3].map((i) => `${raw("cleavage", i + 1)[1]} ${row("cleavage", i)}`).join(" | "),
    );
    is(
      "dip first, then the way it dips",
      `${row("shale", 0)[1]}/${String(row("shale", 0)[0]).padStart(3, "0")}` === raw("shale", 1)[1],
      `${row("shale", 0)} ${raw("shale", 1)}`,
    );
    const f = Object.fromEntries(
      formOf("clock")!
        .facts(new Graph({ ...rock.fold!.g!.recipe }, rock.fold!.g!.data!))
        .map((x) => [x.key, x.value]),
    );
    is("the fold's axis is found", near(f.trend!, AXIS.trend, 3) && near(f.plunge!, AXIS.plunge, 2), `${f.trend} ${f.plunge}`);
  }
  const rocky = (k: string, t: string) => {
    const g = drawn("clock", rock[k]!.m, { ...rock[k]!.v, title: t, strong: [] });
    return g ? title(g) : "";
  };
  for (const [k, t] of [
    ["fold", "The fold plunges steeply to the north-east"],
    ["fold", "The fold plunges gently to the south"],
    ["shale", "The shale dips 60\u00b0 to the south-east on average"],
    ["shale", "Most beds dip to the north"],
    ["shale", "The shale is folded about an axis plunging north"],
    ["sets", "Joint set 2 dips steeply to the north-west"],
    ["sets", "Joint set 3 is steeper than set 1"],
    ["rods", "Most lineations plunge steeply"],
    ["sets", "Joints are closer together near the road"],
    ["cutting", "Joints and bedding are at right angles"],
  ] as const)
    is(`a net can't bear "${t}"`, rocky(k, t) !== t && rocky(k, t).length > 0, rocky(k, t));
  for (const [k, t] of [
    ["fold", `The fold plunges 22\u00b0 towards the north-east`],
    ["sets", "Joint set 1 is flatter than set 2"],
    ["sets", "Joint sets 1 and 2 are at right angles"],
    ["sets", "Set 2 is nearly vertical"],
    ["rods", "Few lineations plunge at more than 30\u00b0"],
    ["faults", "Most faults strike roughly north"],
    ["shale", "The beds dip gently south-east"],
  ] as const)
    is(`a net bears "${t}"`, rocky(k, t) === t, rocky(k, t));
  {
    const g = rock.faults!.g!,
      i = g.data!.cols.find((c) => c.name === "at")!.v!.findIndex((v) => v! > 250 && v! < 280),
      next = recounted(edited(g, { part: "at", row: i, to: 90 }));
    is("a plane turned round changes the count", /^20 of 28/.test(title(next)), title(next));
  }

  /* a few things on the same several counts, as rows of dots and never as a radar */

  const wheel = Object.fromEntries(
      await Promise.all(
        Object.entries(WHEEL).map(async ([k, v]) => {
          const m = await material(`${k}.csv`, v.rows, v.report ?? "");
          return [k, { m, v, g: drawn("clock", m, { strong: [], ...v }) }] as const;
        }),
      ),
    ),
    rowed = (m: Awaited<ReturnType<typeof material>>) => m.tables.flatMap((t) => formOf("clock")!.offers(t, m));
  for (const [k, { m, v, g }] of Object.entries(wheel)) {
    const o = rowed(m);
    is(
      `${k}: rows of dots are offered in place of a radar, in 14 words at most`,
      o.length === 1 && (o[0]!.set as { kind?: string }).kind === "wheel" && o[0]!.says.split(/\s+/).length <= 14,
      o.map((q) => q.says).join(),
    );
    is(
      `${k}: drawn in rows under its own title`,
      !!g && g.recipe.set?.kind === "wheel" && title(g) === v.title,
      g ? `${title(g)} | ${g.recipe.misses?.join()}` : "",
    );
    keeps(k, g, k === "cities" ? {} : { /* no number in the title; changed scores are tried below */ spare: ["edit"] });
  }
  for (const [k, v] of Object.entries(NOT_WHEEL)) {
    const o = rowed(await material(`${k}.csv`, v.rows, v.report ?? ""));
    is(`${k}: no rows in place of a radar`, !o.length, o.map((q) => q.says).join());
  }
  const wheeled = (k: string, t: string) => {
    const g = drawn("clock", wheel[k]!.m, { ...wheel[k]!.v, title: t, strong: [] });
    return g ? title(g) : "";
  };
  for (const [k, t] of [
    ["players", "Hart is the strongest defender"],
    ["players", "Bell scores highest on five of six skills"],
    ["players", "Okoro has the lowest score for shooting"],
    ["players", "Hart beats Okoro on every skill"],
    ["players", "Hart is quickest but weakest at shooting"],
    ["course", "Writing rose most over the course"],
    ["course", "Every skill fell after the course"],
    ["cheeses", "Vegan cheddar is the creamiest"],
    ["cities", "Leeds is highest on most needs"],
    ["kitchens", "Design A beats design B on reach"],
    ["drinks", "Cola is the least sweet"],
  ] as const)
    is(`rows can't bear "${t}"`, wheeled(k, t) !== t && wheeled(k, t).length > 0, wheeled(k, t));
  for (const [k, t] of [
    ["players", "Bell scores highest on two of six skills"],
    ["players", "Hart is quickest but the weakest of the three on physical"],
    ["players", "Bell scored 84 for defending, 39 more than Hart"],
    ["course", "Every skill improved after the course"],
    ["cheeses", "Vegan is the sourest"],
    ["cities", "Cardiff beats Hull on every need"],
    ["cities", "Leeds leads on transport and jobs"],
    ["drinks", "Lemonade is the most refreshing drink"],
  ] as const)
    is(
      `rows bear "${t}"`,
      wheeled(k, t) === t,
      `${wheeled(k, t)} | ${drawn("clock", wheel[k]!.m, { ...wheel[k]!.v, title: t, strong: [] })?.recipe.misses?.join()}`,
    );
  {
    const g = wheel.players!.g!,
      V = g.data!.cols.find((c) => c.name === "v")!.v!,
      i = V.findIndex((v) => v === 84),
      next = recounted(edited(g, { part: "v", row: i, to: 30 }));
    is("a score changed takes the claim with it", title(next) !== WHEEL.players!.title && /^\S+ is highest on/.test(title(next)), title(next));
  }
  {
    const turn = async (order: number[]) => {
      const R = WHEEL.players!.rows,
        m = await material(
          "players.csv",
          R.map((r) => [r[0]!, ...order.map((k) => r[k + 1]!)]),
          WHEEL.players!.report,
        ),
        g = drawn("clock", m, { strong: [], ...WHEEL.players! })!;
      return JSON.stringify(formOf("clock")!.table(new Graph({ ...g.recipe }, g.data!)).rows);
    };
    is("the order the measures come in changes nothing", (await turn([0, 1, 2, 3, 4, 5])) === (await turn([4, 2, 0, 5, 3, 1])));
  }

  /* what is on them */
  const on = (k: string, w = 720) => seen(made[k]!.g!, w);
  is("calm hours stand in the middle", /32 calm/.test(on("wind")), on("wind"));
  is("the wind is where it came from", /came from/.test(on("wind")));
  is("the average only where the write-up speaks of one", /on average/.test(on("beds")) && !/on average/.test(on("gulls")));
  is("both ends of a street are said", /two dots/.test(on("streets")));
  is("a dot for so many", /Each dot is 10 calls/.test(on("hours")));
  is("the hours are named by what they hold", /5 pm to 10 pm/.test(on("calls")));

  /* a table in the write-up alone */
  {
    const m = await material(
      "notes.csv",
      [
        ["a", "b"],
        ["x", 1],
        ["y", 2],
      ],
      "# Where moss grows\n\nMost patches of moss faced north.\n\n| Side of the trunk facing | Patches |\n|---|---|\n| North | 21 |\n| North-east | 13 |\n| East | 6 |\n| South-east | 2 |\n| South | 1 |\n| South-west | 3 |\n| West | 7 |\n| North-west | 15 |\n",
    );
    const g = drawn("clock", m, {
      title: "49 of 68 patches of moss face between north-west and north-east",
      strong: [],
      rowIs: "patch",
      rowsAre: "patches",
    });
    is("a table in the write-up alone", !!g && title(g).startsWith("49 of 68"), g ? `${title(g)} | ${g.recipe.misses?.join()}` : "");
    keeps("moss", g);
  }

  /* words a picture can't bear */
  const say = (k: string, t: string, strong: string[] = []) => {
      const g = drawn("clock", made[k]!.m, { ...made[k]!.v, title: t, strong });
      return g ? title(g) : "";
    },
    no = (what: string, k: string, t: string) => is(what, say(k, t) !== t && say(k, t).length > 0, say(k, t)),
    yes = (what: string, k: string, t: string) => is(what, say(k, t) === t, say(k, t));
  no("most is more than half", "gulls", "Most gulls flew north");
  no("an average is worked out as a direction", "pigeons", "On average the pigeons headed 212°");
  no("few is few", "gulls", "Few gulls flew west");
  no("half is half", "calls", "Half of all calls came between 5pm and 10pm");
  no("a peak is the most", "hours", "Calls peak at 4 am");
  no("it says which way", "gulls", "Gulls fly in bigger flocks at dawn");
  no("and not that they went every way", "pigeons", "The pigeons went in no particular direction");
  no("none are none", "months", "Nobody drowned in winter");
  yes("the month with the most", "months", "Drownings peak in July");
  yes("a season", "months", "Nearly four times as many drowned in summer as in winter");
  yes("few", "gulls", "Hardly any gulls flew east");
  yes("the hour with the most", "hours", "7 pm is the busiest hour for ambulance calls");
  yes("without a number or a point", "beds", "Students went to bed late");

  /* an edit */
  {
    const g = made.few!.g!,
      next = recounted(edited(g, { part: "at", row: 0, to: 200 }));
    is("an edited direction changes the count in the title", /^8 of 12/.test(title(next)), title(next));
  }

  /* from an answer that names the offer, through graphOf, as a real one arrives */
  {
    const { file } = await import("./fixtures/graphs/cases/book"),
      { graphOf, planOf } = await import("../lib/graphs/graph5"),
      cell = (v: unknown) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v ?? ""));
    for (const [k, v] of Object.entries({ ...TABLES, ...ROCK, ...WHEEL })) {
      const { paper } = await planOf([file(`${k}.csv`, v.rows.map((r) => r.map(cell).join(",")).join("\n")), file("report.md", v.report)]),
        offer = (paper.offers ?? []).find((o) => o.form === "clock");
      const d = graphOf(paper.m, paper, {
          finding: v.title,
          kind: "picture",
          measure: "",
          across: [],
          acrossName: "",
          rows: [],
          rowIs: v.rowIs ?? "",
          rowsAre: v.rowsAre ?? "",
          strong: v.strong ?? [],
          limit: { value: "", name: "", on: "" },
          title: v.title,
          note: { text: "", on: "", at: "" },
          tested: "",
          file: { table: "", form: offer?.id ?? "", x: "", y: [], by: "" },
        }),
        g = d.show === "none" ? null : d[d.show];
      is(
        `${k}: offered, picked and drawn under its own title`,
        !!offer && g?.recipe.form === "clock" && title(g) === v.title,
        `${offer?.says} | ${d.show} ${g?.recipe.form} | ${g ? title(g) : JSON.stringify(d.misses)}`,
      );
    }
  }
  /* one kind of a file that holds several */
  {
    const v = TABLES.garden!,
      m = await material("garden.csv", v.rows, v.report),
      g = drawn("clock", m, { strong: [], ...v });
    is(
      "only the hedgehogs are drawn, and the page says so",
      !!g && g.data!.rows === 60 && /60 hedgehog visits are drawn, of 180/.test(seen(g, 720)) && /Each dot is a hedgehog visit/.test(seen(g, 720)),
      `${g?.data?.rows}`,
    );
    const two = drawn("clock", m, { ...v, strong: [], title: "Hedgehogs came earlier than foxes" });
    is("two kinds aren't put on one ring", !two);
    is(
      "foxes are not said to come early",
      (() => {
        const f = drawn("clock", m, { ...v, strong: [], title: "Most foxes came before midnight" });
        return !f || title(f) !== "Most foxes came before midnight";
      })(),
    );
  }
});
