import { test } from "@playwright/test";
import { speak, table } from "../components/graphs/draw";
import { formOf } from "../lib/graphs/forms/all";
import { fittedIn } from "../lib/graphs/forms/curve/findfit";
import { crossing, filter, fits, kelvin } from "../lib/graphs/forms/curve/model";
import { fill } from "../components/graphs/draw/text";
import { drawn, edited, keeps, seen } from "./fixtures/graphs/cases/forms-kit";
import { recounted } from "../lib/graphs/recount";
import { type Copied, type Material, type Paper } from "../lib/graphs/forms/types";
import { FITS, NEAR } from "./fixtures/graphs/cases/fitted-tables";
import { is } from "./graphs";

/** `curve`, the line a student fitted: worked out again from the readings, drawn with every one of them, and only where it gives the write-up's own numbers back. */
test("the fitted form: what it is offered for, what it draws and says, and what it won't draw", async () => {
  const f = formOf("curve")!,
    near = (a: number, b: number, by: number) => Math.abs(a - b) <= by;
  /* the fits themselves, on readings whose answer is known */
  {
    const e = fits(
      "exp",
      [0, 1, 2, 3, 4].map((x) => [x, 80 * 2 ** (-x / 1.5)] as [number, number]),
      false,
    )[0]!;
    is("a clean decay gives its own half-life", near(Math.LN2 / e.par.k!, 1.5, 1e-6), JSON.stringify(e.par));
    const q = fits(
      "quad",
      [0, 1, 2, 3, 4, 5].map((x) => [x, 7 - (x - 2) ** 2] as [number, number]),
      false,
    )[0]!;
    is("a clean arch gives its own peak", near(q.par.at!, 2, 1e-9) && near(q.par.top!, 7, 1e-9), JSON.stringify(q.par));
    is("a first-order filter is 3 dB down at its own cut-off", near(crossing(filter(500), -3.0103, 10, 9000)!, 500, 0.5));
    is("kelvins are left alone", kelvin(300, true) === 300 && near(kelvin(27, false), 300.15, 1e-9));
  }

  // These titles say which way it goes, or give a number that two dozen readings hold steady, so no single cell of dozens makes one untrue. A turned table does, further down.
  const WAYS = ["flats", "animals", "tweeter", "shrimp", "mugs"];
  const only = undefined as string | undefined;
  for (const o of FITS) {
    if (only && o.id !== only) continue;
    const m = await o.m(),
      offers = m.tables.flatMap((t) => f.offers(t, m)),
      first = offers.findIndex((q) => q.set?.kind === "fitted");
    is(
      `${o.id}: offered as the fit, first`,
      first === 0 && offers[0]?.set?.fam === o.fam,
      JSON.stringify(offers.length ? offers : fittedIn(m).map((q) => [q.fam, q.score])),
    );
    if (first < 0) continue;
    is(`${o.id}: the offer is short`, offers[0]!.says.split(/\s+/).length <= 15, offers[0]!.says);
    const g = drawn("curve", m, { title: o.title });
    keeps(o.id, g, WAYS.includes(o.id) ? { spare: ["edit"] } : {});
    if (!g) continue;
    is(`${o.id}: keeps its title`, fill(g.recipe.title, g.recipe) === o.title, fill(g.recipe.title, g.recipe));
    const all = `${seen(g)} ${speak(g)} ${table(g)} ${seen(g, 340)}`;
    for (const w of o.says) is(`${o.id}: says ${w}`, all.includes(w), all.slice(0, 900));
  }
  if (!only)
    for (const [n, m] of Object.entries(NEAR)) {
      const q = await m(),
        all = q.tables.flatMap((t) => f.offers(t, q)).filter((o) => o.set?.kind === "fitted");
      is(`${n}: no curve is offered`, !all.length, JSON.stringify(all));
    }
  /* a fit that can't be found again is owned up to where the misses are kept */
  if (!only) {
    const g = drawn("curve", await NEAR["a half-life the readings don't give"]!(), { title: "Caffeine fell through the day" });
    is("a fit not found again is among the misses", !!g && g.recipe.misses.some((q) => /^fit: /.test(q)), JSON.stringify(g?.recipe.misses));
  }
  /* a table turned upside down turns the line, one moved along a dose moves its middle, and a title that says otherwise gives way */
  if (!only)
    for (const id of ["flats", "shrimp"]) {
      const o = FITS.find((q) => q.id === id)!,
        g = drawn("curve", await o.m(), { title: o.title })!,
        y = g.data!.cols.find((c) => c.name === "y")!,
        top = Math.max(...y.v!.map((v) => v ?? 0)),
        k = 10 ** (y.dp ?? 0),
        t = recounted(
          y.v!.reduce(
            (q: typeof g, v, row) =>
              v === null ? q : edited(q, { part: "y", row, to: id === "flats" ? (top - v) / k + 5 : (y.v![Math.max(0, row - 3)] ?? 0) / k }),
            g,
          ),
        );
      is(`${id}: changed throughout, its title gives way`, fill(t.recipe.title, t.recipe) !== o.title, fill(t.recipe.title, t.recipe));
      keeps(`${id} turned`, t, { spare: ["edit"] });
    }
  /* an answer that copied the averages, or the numbers read off the fit, is drawn as the fit; one about something else is left alone */
  if (!only) {
    const paper = (m: Material): Paper => ({ m, hay: {} }) as unknown as Paper,
      rows = (kind: string, cells: [string, number, number][]): Copied =>
        ({
          kind,
          title: "",
          strong: [],
          unit: "",
          across: ["One"],
          rows: cells.map(([name, v, dp]) => ({ name, cells: [{ v, dp }] })),
        }) as unknown as Copied;
    const m = await FITS[0]!.m(),
      t = m.tables[0]!,
      x = t.cols[0]!.num!,
      y = t.cols[1]!.num!,
      a = f.fromCopied!(
        rows(
          "lines",
          [...x].map((v, i) => [String(v), y[i]!, 2] as [string, number, number]),
        ),
        paper(m),
      );
    is("the readings copied out are drawn as the fit", !!a && "g" in a && a.g.recipe.form === "curve", JSON.stringify(a)?.slice(0, 200));
    is(
      "four numbers of something else are not",
      !f.fromCopied!(
        rows("dots", [
          ["Tea", 41, 0],
          ["Cola", 32, 0],
          ["Water", 3, 0],
          ["Milk", 7, 0],
        ]),
        paper(m),
      ),
    );
    const l = await FITS.find((q) => q.id === "leaves")!.m(),
      b = f.fromCopied!(
        rows("dots", [
          ["Shade", 120, 0],
          ["Sun", 380, 0],
        ]),
        paper(l),
      );
    is("two numbers read off the fits are drawn as the fits", !!b && "g" in b, JSON.stringify(b)?.slice(0, 200));
    is(
      "two that are not the fits' are not",
      !f.fromCopied!(
        rows("dots", [
          ["Shade", 12, 0],
          ["Sun", 31, 0],
        ]),
        paper(l),
      ),
    );
    const h = await FITS.find((q) => q.id === "starch")!.m(),
      ht = h.tables[0]!,
      hx = ht.cols[0]!.num!,
      hc = ht.cols[1]!,
      warm = (title: string) =>
        f.fromCopied!(
          {
            ...rows(
              "lines",
              [...hx].map((v, i) => [String(v), hc.num![i]!, hc.dp] as [string, number, number]),
            ),
            title,
          },
          paper(h),
        );
    is("a title about the rise with warmth keeps its rising line", !warm("Starch broke down about twice as fast for each 10 \u00b0C rise"));
    const e = warm("Breaking down starch has an activation energy of 48 kJ/mol");
    is("one that names the energy gets the plot it came from", !!e && "g" in e, JSON.stringify(e)?.slice(0, 200));
  }
});
