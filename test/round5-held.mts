/** What the numbers are called, held to the source: the measure, the unit, the limit and the names. Made-up projects of our own. */
import { askAgain, graphOf, planOf } from "../graph5";
import { copied } from "../copied";
let ok = 0, bad = 0; const is = (what: string, v: boolean, saw?: unknown) => { if (v) ok++; else { bad++; console.log(`FAIL ${what}${saw === undefined ? "" : `: ${JSON.stringify(saw)?.slice(0, 300)}`}`); } };
const file = (name: string, text: string) => ({ name, bytes: new TextEncoder().encode(text) }) as any;
const none = { table: "", form: "", x: "", y: [], by: "", groups: [], mark: "" };
const answer = (a: any) => ({ kind: "dots", rowIs: "", rowsAre: "", across: [], acrossName: "", strong: [], limit: { value: "", name: "", on: "" }, note: { text: "", on: "", at: "" }, tested: "", file: none, ...a });

/* ---- compost heaps: a heading with its unit, a limit in words, another number that is no limit ---- */
const heaps = file("report.md", `# Which cover keeps a compost heap hottest?

I built three heaps in the allotment and took the core temperature on day 9 with a 40 cm probe. Weed seeds are killed at 55 °C or more, so that was my target. Each heap held 60 kg of cuttings.

| Cover | Core temperature on day 9 (°C) | Moisture (%) |
|---|---|---|
| Straw | 58.4 | 51 |
| Old carpet | 61.7 | 63 |
| No cover | 47.2 | 44 |

The carpet heap was the hottest at 61.7 °C. The bare heap never got to the target.
`);
const heap = (over: any = {}) => answer({ rowIs: "cover", rowsAre: "covers", measure: "Core temperature on day 9, °C", rows: [{ name: "Straw", values: ["58.4"] }, { name: "Old carpet", values: ["61.7"] }, { name: "No cover", values: ["47.2"] }], strong: ["Old carpet"], title: "The carpet heap was the hottest at 61.7 °C", limit: { value: "55", name: "Weed seeds are killed", on: "values" }, ...over });
{
  const { paper } = await planOf([heaps]), read = (a: any) => copied(a, paper), plan = (a: any) => read(a).plan as any;
  is("the heap: the right answer stands", askAgain(heap(), paper) === null && plan(heap()).limit?.v === 55 && plan(heap()).unit === "°C", plan(heap()));
  is("the heap: 60 kg is no limit on a scale in °C", !plan(heap({ limit: { value: "60", name: "Safe heap", on: "values" } })).limit);
  is("the heap: 40 cm is no limit on a scale in °C", !plan(heap({ limit: { value: "40", name: "Heat limit", on: "values" } })).limit);
  is("the heap: the source's unit is kept", plan(heap({ measure: "Core temperature on day 9, °F" })).unit === "°C", plan(heap({ measure: "Core temperature on day 9, °F" })).unit);
  const odd = read(heap({ measure: "Earthworm weight, g" })); is("the heap: a measure the source never names goes back", !!odd.ask?.measure && (odd.plan as any)?.measure === "Core temperature on day 9", [odd.ask, (odd.plan as any)?.measure]); is("the heap: and the message says so", /never says "earthworm"/i.test(askAgain(heap({ measure: "Earthworm weight, g" }), paper) ?? ""), askAgain(heap({ measure: "Earthworm weight, g" }), paper));
  const d = graphOf(paper.m, paper, heap({ measure: "Earthworm weight, g" }), heap({ measure: "Earthworm weight, g" })); is("the heap: twice, and the graph has the table's own heading", !/earthworm/i.test(JSON.stringify([d.plain, d.every])), d.plain?.recipe);
}
/* ---- a limit in two units ---- */
const pond = file("report.md", `# Phosphate in the school pond

The guideline is 0.31 mg/l of phosphate. My kit reads phosphate as P, and in those units the guideline is 0.10 mg/l. Everything below is mg/l as P.

| Place | Phosphate (mg/l as P) |
|---|---|
| Inlet | 0.14 |
| Middle | 0.09 |
| Outlet | 0.06 |

Only the inlet was over the guideline.
`);
{
  const { paper } = await planOf([pond]), a = (v: string) => answer({ rowIs: "place", rowsAre: "places", measure: "Phosphate, mg/l as P", rows: [{ name: "Inlet", values: ["0.14"] }, { name: "Middle", values: ["0.09"] }, { name: "Outlet", values: ["0.06"] }], title: "Only the inlet was over the guideline", limit: { value: v, name: "Guideline", on: "values" } });
  is("the pond: the guideline in the scale's own units is drawn", (copied(a("0.10"), paper).plan as any).limit?.v === 0.1); is("the pond: the one in the other units isn't", !(copied(a("0.31"), paper).plan as any).limit);
}
/* ---- a unit that stands only in the write-up ---- */
const crane = file("report.md", `# How long does the tower crane take to turn?

We timed a quarter turn ten times at each load. An empty hook took 18.6 seconds and a 2 tonne load took 27.3 seconds. The site manager wanted every turn done in 30 seconds or under.

| Load | Median |
|---|---|
| Empty hook | 18.6 |
| 1 tonne | 22.4 |
| 2 tonnes | 27.3 |

The heavier the load, the slower the turn.
`);
{
  const { paper } = await planOf([crane]), a = (o: any = {}) => answer({ rowIs: "load", rowsAre: "loads", measure: "Time for a quarter turn, minutes", rows: [{ name: "Empty hook", values: ["18.6"] }, { name: "1 tonne", values: ["22.4"] }, { name: "2 tonnes", values: ["27.3"] }], title: "A 2 tonne load took the longest to turn", ...o });
  const p = copied(a(), paper).plan as any; is("the crane: seconds in the write-up win over minutes in the answer", p.unit === "s", [p.unit, p.tail]); is("the crane: under 30 seconds is a limit", (copied(a({ measure: "Time for a quarter turn, seconds", limit: { value: "30", name: "Site manager's limit", on: "values" } }), paper).plan as any).limit?.v === 30);
  is("the crane: ten goes isn't", !(copied(a({ measure: "Time for a quarter turn, seconds", limit: { value: "10", name: "Fast turn", on: "values" } }), paper).plan as any).limit);
}
/* ---- where the measuring stopped ---- */
{
  const { paper } = await planOf([file("report.md", `# Which knot slips last?\n\nI hung a bucket from each knot and timed it. A knot still holding after five minutes was written as 300+.\n\n| Knot | Time held (s) |\n|---|---|\n| Reef | 42 |\n| Bowline | 300+ |\n| Sheet bend | 118 |\n\nThe bowline held for longest.\n`)]);
  const p = copied(answer({ rowIs: "knot", rowsAre: "knots", measure: "Time held, s", rows: [{ name: "Reef", values: ["42"] }, { name: "Bowline", values: ["300+"] }, { name: "Sheet bend", values: ["118"] }], title: "The bowline held for longest", limit: { value: "300", name: "Five-minute cut-off", on: "values" } }), paper).plan as any; is("the knots: 300+ is where the measuring stopped", p.limit?.v === 300, p.limit);
}
/* ---- names nobody wrote ---- */
{
  const { paper } = await planOf([heaps]), names = (a: any) => (copied(a, paper).plan as any).rows.map((r: any) => r.name), swap = heap({ rows: [{ name: "Straw", values: ["58.4"] }, { name: "Thrumwick", values: ["61.7"] }, { name: "No cover", values: ["47.2"] }], strong: ["Thrumwick"] });
  is("the heap: a made-up row takes the table's own name", names(swap).join() === "Straw,Old carpet,No cover", names(swap)); is("the heap: the right names stay as they are", names(heap()).join() === "Straw,Old carpet,No cover", names(heap()));
  const p = copied(heap({ rowIs: "submarine", rowsAre: "submarines" }), paper).plan as any; is("the heap: nothing is counted as submarines", !/submarine/i.test(JSON.stringify(p)), [p.rowIs, p.rowsAre]);
}
{
  const { paper } = await planOf([file("report.md", `# Does a longer soak make softer chickpeas?\n\nI pressed twenty chickpeas from each batch under a 1 kg weight and measured how flat they went.\n\n| Soak (hours) | Squash (mm) |\n|---|---|\n| 4 | 1.2 |\n| 8 | 2.6 |\n| 12 | 3.9 |\n| 24 | 4.1 |\n\nAfter 12 hours a longer soak made little difference.\n`)]);
  const p = copied(answer({ kind: "lines", rowIs: "", rowsAre: "", measure: "Squash, mm", across: ["4", "8", "12", "24"], acrossName: "Altitude, m", rows: [{ name: "Chickpeas", values: ["1.2", "2.6", "3.9", "4.1"] }], title: "After 12 hours a longer soak made little difference" }), paper); is("the chickpeas: the scale along the bottom has the table's own heading", (p.plan as any).acrossName === "Soak", [(p.plan as any).acrossName, (p.plan as any).acrossUnit]); is("the chickpeas: and the answer goes back", !!p.ask?.names.some((n) => n.name === "Altitude, m"), p.ask);
}
console.log(`${ok} passed, ${bad} failed`); if (bad) process.exit(1);
