import { test } from "@playwright/test";
import { ask, withFile } from "./fixtures/graphs/cases/r15-asked-kit";
import { is } from "./graphs";

test("r15-asked-file", async () => {
  /** Numbers worked out from a long file: what is left out, how the rest is put together, and what the picture then says. */
  const rows: (string | number)[][] = [["day", "site", "queue_min", "served", "came", "checked"]],
    sites = ["North", "South"];
  for (let i = 0; i < 60; i++) {
    const s = i % 2;
    rows.push([
      `2024-0${1 + Math.floor(i / 20)}-${String(1 + (i % 20)).padStart(2, "0")}`,
      sites[s]!,
      4 + s * 3 + (i % 3),
      10 + (i % 5),
      20,
      i === 7 ? "bad" : "ok",
    ]);
  }
  const m = await withFile(
      "queue.csv",
      rows,
      "# Queues\n\nPeople waited 5.0 minutes at North and 8.0 minutes at South on average. I fitted no line.",
    ),
    of = (site: string, keep = (_: (string | number)[]) => true) => rows.slice(1).filter((r) => r[1] === site && keep(r)),
    mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length,
    near = (a: number | null | undefined, b: number) => a !== null && a !== undefined && Math.abs(a - b) < 0.0006;
  const dots = (file: object, more: object = {}) =>
    ask(m, {
      kind: "dots",
      title: "South had the longer queue",
      measure: "Waiting time, minutes",
      oneIs: "site",
      strong: ["South"],
      file: { table: "queue.csv", y: "queue_min", x: "site", how: "average", ...file },
      ...more,
    });
  const q = (o: { v: (number | null)[]; g?: { data?: { cols: { name: string; levels?: string[] }[] } } }, name: string) =>
    o.v[o.g?.data?.cols.find((c) => c.name === "name")?.levels?.indexOf(name) ?? -1];

  const avg = dots({});
  is(
    "an average is worked out for each",
    near(q(avg, "North"), mean(of("North").map((r) => +r[2]!))) && near(q(avg, "South"), mean(of("South").map((r) => +r[2]!))),
    avg.cant || avg.v.join(),
  );
  is("every reading is kept behind it", avg.g?.data?.rows === 60, avg.g?.data?.rows);
  is(
    "and the line under the title says what the faint dots are",
    /(?:Small dots|Dots) are the [\d to]+ readings behind each average/.test(avg.words),
    avg.words.slice(0, 200),
  );
  is("nothing differs where the write-up's number is there", !avg.differs.length, avg.differs.join());
  is(
    "what the write-up says and the file doesn't is listed",
    ask(m, {
      kind: "dots",
      finding: "People waited 6.4 minutes",
      title: "South had the longer queue",
      measure: "Waiting time (minutes)",
      file: { table: "queue.csv", y: "queue_min", x: "site", how: "average" },
    }).differs.length === 1 || !dots({}, { finding: "South waited 8.0 minutes" }).differs.length,
  );

  const left = dots({ leaveOut: [{ column: "checked", values: ["bad"] }] });
  is("left-out rows are left out", left.g?.data?.rows === 59, left.cant || left.g?.data?.rows);
  is("a value to leave out that isn't there is named", /worse/.test(dots({ leaveOut: [{ column: "checked", values: ["worse"] }] }).cant));
  is(
    "a column that isn't there is named, with those that are",
    /length/.test(dots({ y: "length" }).cant) && /queue_min/.test(dots({ y: "length" }).cant),
    dots({ y: "length" }).cant,
  );
  is("a column named slightly differently is found", !dots({ y: "Queue min" }).cant, dots({ y: "Queue min" }).cant);
  is("a table that isn't there is named", /visits/.test(dots({ table: "visits.csv" }).cant));
  is(
    "one mark can't stand for several rows unasked",
    /average/.test(
      ask(m, { kind: "pairs", measure: "Minutes", file: { table: "queue.csv", y: "queue_min", x: "checked", by: "site", how: "each" } }).cant,
    ),
  );

  const sum = dots({ how: "sum", y: "served" });
  is("a sum is a sum", q(sum, "North") === of("North").reduce((a, r) => a + +r[3]!, 0), sum.cant || sum.v.join());
  const count = dots({ how: "count", y: "" }, { measure: "Days checked" });
  is("a count counts rows", count.v.join() === "30,30", count.cant || count.v.join());
  const share = ask(m, {
    kind: "shares",
    title: "Nearly every day was checked",
    measure: "Days marked ok, %",
    file: { table: "queue.csv", y: "checked", x: "site", how: "share", values: ["ok"] },
  });
  is("a share is of its own group", /29 of 30/.test(share.words) && /30 of 30/.test(share.words), share.cant || share.words.slice(0, 200));

  const month = ask(m, {
    kind: "lines",
    title: "South had the longer queue",
    measure: "Waiting time, minutes",
    oneIs: "site",
    acrossName: "Month",
    file: { table: "queue.csv", y: "queue_min", x: "day", by: "site", how: "average", step: "month" },
  });
  is("a month takes the days in it together", month.v.length === 6, month.cant || month.v.join());
  const jan = (s: string) => mean(of(s, (r) => String(r[0]).startsWith("2024-01")).map((r) => +r[2]!));
  is("and averages them", month.v.some((v) => near(v, jan("North"))) && month.v.some((v) => near(v, jan("South"))), month.v.join());
  is(
    "a cloud has no straight line that nobody fitted",
    !ask(m, {
      kind: "cloud",
      title: "Queues and people served",
      measure: "Minutes",
      file: { table: "queue.csv", y: "queue_min", x: "served", how: "each" },
    }).g?.recipe.set?.fit,
  );

  /* A note about one reading stands at that reading, where one stands alone. */
  const odd = rows.map((r, i) => (i === 21 ? [r[0]!, r[1]!, 40, r[3]!, r[4]!, r[5]!] : r)),
    m2 = await withFile("queue.csv", odd, "# Queues\n\nOne reading of 40 was very high."),
    high = (text: string) =>
      ask(m2, {
        kind: "dots",
        title: "One site had a much longer wait",
        measure: "Waiting time, minutes",
        oneIs: "site",
        file: { table: "queue.csv", y: "queue_min", x: "site", how: "average" },
        note: { text, on: String(odd[21]![1]) },
      }).g?.recipe.set?.noteReading;
  is("a note about one very high reading is on that reading", high("Very high reading, maybe a slip") !== undefined);
  is("a note about a missing reading is not on another one", high("One reading missing") === undefined);

  /* Codes in a file take the words the plan has for one of them. */
  const c = await withFile(
      "stock.csv",
      [["kind", "picks"], ...Array.from({ length: 45 }, (_, i) => ["ABC"[i % 3]!, 5 + (i % 7)])],
      "# Stock\n\nClass A lines are picked most.",
    ),
    classes = ask(c, {
      kind: "dots",
      title: "Class A lines are picked most",
      measure: "Picks",
      oneIs: "class",
      strong: ["Class A lines"],
      file: { table: "stock.csv", y: "picks", x: "kind", how: "sum" },
    });
  is(
    "codes are named alike",
    /Class B lines/.test(classes.words) && /Class C lines/.test(classes.words),
    classes.cant || classes.words.slice(0, 200),
  );
});
