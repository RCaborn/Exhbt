import { test } from "@playwright/test";
import { formOf, read } from "../lib/graphs/forms/all";
import { limitOf, stepsOf } from "../lib/graphs/forms/field-read";
import { lineAt } from "../lib/graphs/forms/lines-of";
import { fill } from "../components/graphs/draw/text";
import { layout, speak, table, type Checked } from "../components/graphs/draw";
import { sketch } from "../components/graphs/draw/sketch";
import { readAll } from "../lib/graphs/read-all";
import { recounted } from "../lib/graphs/recount";
import { file } from "./fixtures/graphs/cases/book";
import { drawn, edited, keeps, seen } from "./fixtures/graphs/cases/forms-kit";
import { MISSES, TABLES } from "./fixtures/graphs/cases/field-tables";
import { is } from "./graphs";

/** The form `field`: a value read at places or along two scales, in every shape a file keeps it, and the tables that are nothing of the kind. */
test("the field form: what it is offered for, what it draws and says, and what it won't draw", async () => {
  const form = formOf("field")!,
    title = (g: Checked | null) => (g ? fill(g.recipe.title, g.recipe) : ""),
    at = async (id: string, words?: string): Promise<Checked | null> => {
      const c = TABLES[id]!;
      return drawn("field", await c.of(), words ? { ...c.told, title: words } : c.told);
    };

  /* steps of a scale, and the line */
  is(
    "steps are read however they are written",
    stepsOf(["0 m", "5 m", "10 m", "15 m"])?.unit === "m" &&
      stepsOf(["Oct", "Nov", "Dec", "Jan"])?.v.join() === "9,10,11,12" &&
      stepsOf(["9:00", "9:30", "10:00", "10:30"])?.kind === "clock" &&
      stepsOf(["A", "B", "C", "D"])?.kind === "letter" &&
      stepsOf(["2024-05-01", "2024-05-02", "2024-05-03", "2024-05-04"])?.kind === "date",
  );
  is(
    "names, repeats and steps out of order are no scale",
    [
      ["Leeds", "Oslo", "Riga", "York"],
      ["1", "1", "2", "3"],
      ["1", "3", "2", "4"],
      ["1", "", "2", "3"],
    ].every((q) => stepsOf(q) === null),
  );
  const flat = lineAt(
    [0, 1, 2, 3],
    [0, 1, 2],
    [
      [4, 4, 4, 4],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ],
    2,
  );
  is(
    "the line runs halfway between two readings on either side of it",
    flat.length === 1 && !flat[0]!.closed && flat[0]!.pts.every(([, y]) => y === 0.5),
    JSON.stringify(flat),
  );
  is(
    "one reading that stands out is ringed by the line",
    lineAt(
      [0, 1, 2],
      [0, 1, 2],
      [
        [0, 0, 0],
        [0, 9, 0],
        [0, 0, 0],
      ],
      5,
    )[0]?.closed === true,
  );
  is(
    "no line where nothing passes",
    !lineAt(
      [0, 1, 2],
      [0, 1, 2],
      [
        [1, 1, 1],
        [1, 1, 1],
        [1, 1, 1],
      ],
      5,
    ).length,
  );
  is(
    "the line stops at a gap",
    lineAt(
      [0, 1, 2, 3, 4],
      [0, 1],
      [
        [4, 4, null, 4, 4],
        [0, 0, null, 0, 0],
      ],
      2,
    ).length === 2,
  );

  /* every table of our own keeps what a form must keep */
  const G: Record<string, Checked | null> = {};
  for (const id of Object.keys(TABLES)) {
    G[id] = await at(id);
    keeps(id, G[id], {
      ...(id === "heat" ? { edit: { part: "v", row: 42, to: -1 } } /* a frost one metre further in */ : {}),
      spare: ["lake", "yield", "heat"].includes(id) ? [] : ["edit"],
    }) /* the other titles hold no number of the picture's */;
    is(`${id}: the student's title stands`, title(G[id]!) === TABLES[id]!.told.title, title(G[id]!));
  }
  const cell = (g: Checked, x: number, y: number) => {
      const q = read(g),
        i = q.val("x").findIndex((v, k) => v === x && q.val("y")[k] === y);
      return i < 0 ? undefined : q.val("v")[i];
    },
    says = (g: Checked | null) => (g ? form.speak(read(g)) : "");
  is(
    "lake: months run across and depth runs down",
    G.lake?.recipe.set?.down === true && G.lake.recipe.set.xKind === "month" && /15 \u00b0C line/.test(seen(G.lake)),
  );
  is("lake: ice is no reading, and nothing is said of it", cell(G.lake!, 0, 20) === null && !/no reading/.test((G.lake!.recipe.notes ?? []).join()));
  is(
    "song: all of the song is read, past the sixtieth column",
    Math.max(
      ...read(G.song!)
        .val("x")
        .map((v) => v ?? 0),
    ) > 3.4 && /17,280 in all/.test(G.song!.recipe.notes!.join()),
  );
  is("song: low notes are at the bottom", G.song!.recipe.set?.down !== true);
  {
    const t = performance.now();
    for (const w of [340, 720]) layout(G.song!, w, { id: "a" });
    is("song: thousands of readings are drawn quickly", performance.now() - t < 800, `${Math.round(performance.now() - t)} ms`);
    is("song: and kept small", JSON.stringify(sketch(G.song!)).length < 4000);
  }
  is(
    "yield: the best is ringed and named with both its settings, and is no limit",
    G.yield!.recipe.set?.limit === undefined && /91% time 40 min, temperature 70 \u00b0C/.test(seen(G.yield!)),
    seen(G.yield!),
  );
  is(
    "noise: seats that stand anywhere are drawn where they stand, with no line between them",
    G.noise!.recipe.set?.way === "loose" && !/line/.test(seen(G.noise!)),
  );
  is("plate: a well is called by its letter and number", /\bA1\b/.test(table(G.plate!)) || /, [A-H]\d/.test(says(G.plate!)), says(G.plate!));
  is("stress: the hole stays a hole", cell(G.stress!, 0, 0) === undefined && /154/.test(seen(G.stress!)));
  is(
    "slope: the row of averages is no place",
    read(G.slope!)
      .val("y")
      .every((v) => v !== null && v <= 60),
  );
  is(
    "slope: two rocks are two gaps",
    read(G.slope!)
      .val("v")
      .filter((v) => v === null).length === 2,
  );
  is("bench: a table in the write-up alone is enough", /500 lux/.test(seen(G.bench!)) && G.bench!.recipe.set?.place === true);
  is("heat: commas and semicolons", cell(G.heat!, 0.5, 0.5)! < 0 && G.heat!.recipe.set?.limit === 0);
  is("heat: where the title is about the cold side, larger is lower", /Larger is lower|the lower the/.test(seen(G.heat!)), seen(G.heat!));
  is("flow: arrows have a speed and a path", /cm\/s/.test(seen(G.flow!)) && G.flow!.recipe.set?.way === "arrows");
  is("species: two kinds of animal have a direction and no speed", !/fastest/.test(seen(G.species!)) && /hares/i.test(says(G.species!)));
  /* true to scale */
  {
    const g = G.stress!,
      L = layout(g, 720, { id: "a" }),
      X = L.hits.x,
      Y = L.hits.y,
      w = Math.max(...X) - Math.min(...X),
      h = Math.max(...Y) - Math.min(...Y);
    is("a plate twice as wide as it is tall looks it", Math.abs(w / h - 2) < 0.02, `${w / h}`);
  }

  /* titles a student might write, and what is said when they are wrong */
  is(
    "a title that isn't true gives way",
    !/Most of the bench/.test(title(await at("bench", "Most of the bench was over 500 lux"))),
    title(await at("bench", "Most of the bench was over 500 lux")),
  );
  is("so does one with a number that is nowhere", !/77%/.test(title(await at("bench", "77% of the bench was bright enough"))));
  is(
    "its own title is the share worked out from the readings",
    /^33% of the bench reached 500 lux or more$/.test(title(await at("bench", "77% of the bench was bright enough"))),
    title(await at("bench", "77% of the bench was bright enough")),
  );
  {
    const g = (await at("bench", "33% of the bench reached 500 lux"))!,
      q = recounted(edited(g, { part: "v", row: 0, to: 900 }));
    is("an edited cell moves the share", /35%/.test(title(q)), title(q));
    is("a level the title names is on the picture", /8 m/.test(seen(G.lake!).replace(title(G.lake), "")));
    is(
      "the spoken line says both shares and the two ends",
      /33% of the bench is at 500 lux or more and 67% under it.*highest is.*lowest is/.test(says(g)),
      says(g),
    );
    void speak;
  }
  /* the title's words say which average is meant */
  {
    const shed = await readAll([
        file(
          "shed.csv",
          [
            "Heat in the shed (W/m2) at waist height",
            "Rows = distance from door (m); columns = distance along wall from left (m)",
            `d\\a,${[0, 1, 2, 3, 4, 5, 6].map((x) => x + 0.5).join(",")}`,
            ...[0, 1, 2, 3, 4, 5].map(
              (y) => `${y + 0.5},${[0, 1, 2, 3, 4, 5, 6].map((x) => (120 - 17 * y + 3 * Math.sin(x * 7 + y)).toFixed(1)).join(",")}`,
            ),
          ].join("\n"),
        ),
        file("report.md", "# A cold shed\n\nI walked a heat meter over the floor. The back two metres averaged much less than the rest."),
      ]),
      over = async (n: number) => drawn("field", shed, { title: `The back two metres of the shed got ${n} W/m2 on average` }),
      band = await over(44) /* 43.7 */,
      wrong = await over(60),
      cut = await over(43);
    is(
      "a band the write-up names has its own average",
      band?.recipe.facts.some((f) => f.key === "band") === true && /got 44 W\/m/.test(title(band)),
      `${title(band)} ${JSON.stringify(band?.recipe.facts)}`,
    );
    is(
      "and a wrong one is refused, one cut short instead of rounded too",
      !/60 W/.test(title(wrong)) && !/43 W/.test(title(cut)),
      `${title(wrong)} | ${title(cut)}`,
    );
    is("a side with a door is named and no glass is drawn", !!band && /Door/.test(seen(band)));
  }
  {
    const f = {
        v: { name: "Light", unit: "lux", dp: 0 },
        x: { name: "", dp: 0, kind: "n" as const },
        y: { name: "", dp: 0, kind: "n" as const },
        cells: Array.from({ length: 40 }, (_, i): [number, number, number] => [i, 0, i * 20]),
      },
      m = await readAll([file("report.md", "# Light\n\nWork at a desk needs at least 500 lux. I read 780 lux by the lamp.")]);
    is(
      "the limit is the one the write-up sets, and the highest reading is none",
      limitOf(f, 0, 780, "", m)?.v === 500 && limitOf(f, 0, 780, "The lamp gave 780 lux", m)?.v === 500,
    );
  }

  /* where the line is crossed moves with the readings, and so must a title that says where */
  {
    const rows = [0, 1, 2, 3, 4, 5, 6, 7],
      cols = [0, 1, 2, 3, 4, 5, 6, 7],
      m = await readAll([
        file(
          "hut.csv",
          [
            "Light in the hut (lux) at table height",
            "Rows = distance from window (m); columns = distance along wall from left (m)",
            `d\\a,${cols.map((x) => x + 0.5).join(",")}`,
            ...rows.map((y) => `${y + 0.5},${cols.map((x) => 900 - 110 * y + 5 * ((x * 3) % 4)).join(",")}`),
          ].join("\n"),
        ),
        file(
          "report.md",
          "# Light in a hut\n\nReading needs at least 500 lux. The hut passes that near the window and falls short of it further in.",
        ),
      ]),
      g = drawn("field", m, { title: "Light fell under 500 lux past 4.5 m from the window" });
    is(
      "where the title says the line is crossed is tied to the readings",
      g?.recipe.facts.some((f) => f.key === "cross:y" && f.text === "4.5 m") === true,
      JSON.stringify(g?.recipe.facts),
    );
    is(
      "and the number of the line is the line's, though a row has a reading near it",
      g?.recipe.facts.some((f) => f.key === "limit" && f.text === "500 lux") === true,
      JSON.stringify(g?.recipe.facts),
    );
    is("and stands", /past 4\.5 m from the window/.test(title(g)), title(g));
    const size = (w: string) =>
      Number(new RegExp(`font-size="([\\d.]+)"[^>]*>(?:<tspan[^>]*>)?${w}<`).exec(g ? layout(g, 720, { id: "a" }).svg : "")?.[1] ?? 0);
    is("and its number is the large one", size("4\\.5\\sm") > 20 && size("5\\d%") < 20, `${size("4\\.5\\sm")} ${size("5\\d%")}`);
  }

  /* near misses */
  for (const [id, of] of Object.entries(MISSES)) {
    const m = await of(),
      o = m.tables.flatMap((t) => form.offers(t, m));
    is(`${id}: is no field`, !o.length, o.map((q) => q.says).join("; "));
  }
});
