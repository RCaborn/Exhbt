import { test } from "@playwright/test";
import { layout } from "../components/graphs/draw";
import { is } from "./graphs";
import { ask, withFile } from "./fixtures/graphs/cases/r15-asked-kit";

test("r42-how-long", async () => {
  /** "Fell in two hours" says how long a fall took, and not how far it went. Every project here is made up. */

  const kiln = async (title: string, v: number[], measure = "Kiln temperature, \u00b0C", said = "") => {
      const m = await withFile(
        "kiln.csv",
        [["hour", "reading"], ...v.map((q, i) => [i, q])],
        `I read one school kiln every hour while it stood open. ${said}`,
      );
      return ask(m, {
        kind: "lines",
        title,
        measure,
        acrossName: "Time since the lid was opened, hours",
        file: { table: "T1", y: "reading", x: "hour", how: "each", called: [{ value: "reading", name: "Kiln" }] },
      });
    },
    /** What the page says of how far the line went. */
    moved = (q: Awaited<ReturnType<typeof kiln>>): string => {
      const t = q.g ? [...layout(q.g, 720, { id: "q" }).svg.matchAll(/<text[^>]*>([^<]*)</g)].map((m) => m[1]!) : [];
      return t.filter((w) => /^(?:fell|rose|two)$|^(?:fell|rose) /.test(w)).join("|");
    };
  {
    const q = await kiln("The kiln cooled from 40.1 to 39.2 \u00b0C in two hours", [40.1, 39.6, 39.2, 38.6, 38.0]);
    is("two hours is no fall of two degrees", !!q.g && moved(q) === "", `${q.cant} ${moved(q)}`);
  }
  {
    const q = await kiln("The kiln cooled by two degrees after opening", [40.1, 39.6, 39.2, 38.6, 38.1], undefined, "It cooled by two degrees.");
    is("two degrees is", !!q.g && /fell/.test(moved(q)), `${q.cant} ${moved(q)}`);
  }
  {
    const q = await kiln("The wait for the kiln fell by two hours", [6, 5.5, 5, 4.4, 4], "Wait for the kiln, hours", "The wait fell by two hours.");
    is("and so is a wait that fell by two hours", !!q.g && /fell/.test(moved(q)), `${q.cant} ${moved(q)}`);
  }
});
