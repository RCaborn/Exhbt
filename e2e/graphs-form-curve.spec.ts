import { test } from "@playwright/test";
import { speak } from "../components/graphs/draw";
import { fill } from "../components/graphs/draw/text";
import { formOf } from "../lib/graphs/forms/all";
import { recounted } from "../lib/graphs/recount";
import { NOT, OWN } from "./fixtures/graphs/cases/curve-tables";
import { drawn, edited, keeps, material, seen } from "./fixtures/graphs/cases/forms-kit";
import { is } from "./graphs";

/** `curve`: one reading along another, up to four on one clock or depth, a calibration line, who a test catches, and paths of two things that change together. */
test("the curve form: what it is offered for, what it draws and says, and what it won't draw", async () => {
  const f = formOf("curve")!,
    G = new Map<string, NonNullable<ReturnType<typeof drawn>>>(),
    title = (g: NonNullable<ReturnType<typeof drawn>>) => fill(g.recipe.title, g.recipe);
  // These titles say what kind of curve it is and give no reading, so no single cell of thousands makes one untrue. What does is tried further down, a run of cells at a time.
  const UNMOVED = ["spectrum", "doses", "sweep", "rates", "counts", "lake", "iron", "swing", "yeast"];
  const cell = (g: ReturnType<typeof drawn>) => {
    const c = g!.data!.cols.find((q) => q.type === "number" && q.v?.some((v) => v !== null))!,
      row = c.v!.findIndex((v) => v !== null);
    return { part: c.name, row, to: c.v![row]! / 10 ** (c.dp ?? 0) };
  };
  for (const o of OWN) {
    const m = await o.m(),
      first = m.tables.flatMap((t) => f.offers(t, m))[0];
    is(`${o.id}: read as ${o.kind}`, first?.set?.kind === o.kind, JSON.stringify(first));
    const t0 = performance.now(),
      g = drawn("curve", m, o.told, o.which);
    if (g) {
      G.set(o.id, g);
      is(`${o.id}: keeps its title`, title(g) === o.told.title, title(g));
    }
    keeps(o.id, g, UNMOVED.includes(o.id) ? { spare: ["edit"], /* or the kit tries four thousand cells in turn */ edit: cell(g) } : {});
  }
  for (const [n, m] of Object.entries(NOT)) {
    const q = await m(),
      all = q.tables.flatMap((t) => f.offers(t, q));
    is(`${n}: no curve is offered`, !all.length, JSON.stringify(all));
  }

  /* what each one found, from the readings and never from the write-up */
  const says = (id: string, ...words: string[]) => {
    const g = G.get(id),
      s = g ? `${speak(g)} ${seen(g)}` : "";
    for (const w of words) is(`${id}: says ${w}`, s.includes(w), s);
  };
  says("spectrum", "1,740 cm\u207b\u00b9", "C=O stretch", "Wavenumber");
  says("titration", "24.7 ml");
  says("doses", "0.8 \u00b5M", "14 \u00b5M");
  says("cells", "58", "12", "at 0 V");
  says("sweep", "5,001 of 7,000 readings");
  says("rates", "0.84", "0.74", "0.58");
  says("counts", "0.87", "78%", "31 of 40", "93 of 119");
  says("lake", "1.2", "7.3", "16.3");
  says("room", "1,685", "617", "21.8", "19.4");
  says("iron", "6.6", "0.4");
  says("yeast", "225 of 225");
  {
    const g = G.get("counts");
    is(
      "people with a gap are said to be left out of the count",
      !!g && /1 person has something missing/.test(JSON.stringify(g.recipe.notes)),
      JSON.stringify(g?.recipe.notes),
    );
  }

  /* an average follows its cells, and so does the title */
  {
    const g = G.get("room")!,
      a = Array.from({ length: 20 }, (_, k) => 220 + k).reduce((q, row) => edited(q, { part: "a", row, to: 900 }), g),
      t = title(recounted(a));
    is("a changed stretch changes the title's average", t.includes("900") && !t.includes("617"), t);
  }

  {
    const g = G.get("iron")!,
      col = g.data!.cols.find((c) => c.name === "y")!,
      who = g.data!.cols.find((c) => c.name === "name")!,
      bean = Array.from({ length: g.data!.rows }, (_, k) => k).filter((k) => who.levels?.[who.v?.[k] ?? -1] === "Bean water"),
      t = title(recounted(bean.reduce((q, row) => edited(q, { part: "y", row, to: 0.7 }), g)));
    is(
      "a title that names the wrong water as holding most gives way",
      bean.length > 0 && !!col && !/Lentil water held the most/.test(t),
      `${bean.length} ${t} ${JSON.stringify(who).slice(0, 200)}`,
    );
  }

  /* a pull on a bar with a clock beside it is stress against stretch, and a false reading goes only where the write-up says it was one */
  const pull = (glitch: boolean) => {
    const rows: (string | number)[][] = [["Time (s)", "Extension (mm)", "Load (kN)"]];
    for (let k = 0; k <= 300; k++) {
      const e = k * 0.02,
        strain = e / 50,
        s = strain < 0.004 ? strain * 70000 : 280 + 60 * (1 - Math.exp(-(strain - 0.004) / 0.03));
      rows.push([k, Number(e.toFixed(3)), glitch && k === 150 ? 95 : Number(((s * 40) / 1000).toFixed(3))]);
    }
    return rows;
  };
  const words =
    "# Is this bar strong enough?\n\nThe test piece had a gauge length of 50 mm and was 10 mm wide and 4 mm thick. I drew stress against strain. The tensile strength was 339 MPa.";
  {
    const m = await material("bar.csv", pull(false), words),
      all = m.tables.flatMap((t) => f.offers(t, m));
    is(
      "a pulled bar is stress against stretch, clock or no clock",
      all[0]?.set?.kind === "line" && /^Extension/.test(all[0].parts.x!),
      JSON.stringify(all),
    );
    const g = drawn("curve", m, { title: "The bar held 339 MPa" });
    keeps("bar", g);
    is("its strongest is worked out from the load and the bar", !!g && speak(g).includes("339 MPa"), g ? speak(g) : "");
  }
  {
    const a = drawn("curve", await material("bar.csv", pull(true), words), { title: "The bar pulled" }),
      b = drawn("curve", await material("bar.csv", pull(true), `${words} One reading of 95 kN was a glitch, so I left it out.`), {
        title: "The bar pulled",
      });
    is(
      "a leap stays in where the write-up says nothing of it",
      !!a && !/left out/.test(JSON.stringify(a.recipe.notes ?? [])),
      JSON.stringify(a?.recipe.notes),
    );
    is("and goes, and is said to, where it calls it false", !!b && /left out/.test(JSON.stringify(b.recipe.notes)), JSON.stringify(b?.recipe.notes));
  }
  /* two measures set against each other come before the same two along the clock */
  {
    const m = await material(
        "diode.csv",
        [
          ["Time (s)", "Voltage (V)", "Current (mA)"],
          ...Array.from({ length: 80 }, (_, k) => [k, Number((k * 0.01).toFixed(2)), Number((0.01 * Math.exp(k * 0.085)).toFixed(3))]),
        ],
        "# A diode\n\nI plotted current against voltage. The current climbs steeply above 0.6 V.",
      ),
      o = m.tables.flatMap((t) => f.offers(t, m))[0];
    is("current against voltage comes before both along time", o?.set?.kind === "line" && /Voltage/.test(o.parts.x!), JSON.stringify(o));
  }
  /* no dose at all has its place on a scale that goes by times */
  {
    const m = await material(
        "zero.csv",
        [
          ["Dose (\u00b5M)", "Response (%)"],
          ...[0, 0.01, 0.1, 1, 10, 100].flatMap((d) => [1, 2].map((n) => [d, Number((100 / (1 + d / 2) + n * 0.4).toFixed(1))])),
        ],
        "# Dose\n\nThe IC50 was 2 \u00b5M.",
      ),
      g = drawn("curve", m, { title: "Half the response had gone at 2 \u00b5M" });
    keeps("zero dose", g);
    is("the control wells are kept", !!g && speak(g).includes("12 readings"), g ? speak(g) : "");
  }
});
