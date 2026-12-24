/** Round seven's gate: what a line may join, and what a finished picture has to say. */
import { twice } from "../twice";
import type { Copied } from "../plan";

let ok = 0, bad = 0; const is = (what: string, got: unknown, want: unknown) => { if (JSON.stringify(got) === JSON.stringify(want)) ok++; else { bad++; console.log(`FAIL ${what}: ${JSON.stringify(got)}, not ${JSON.stringify(want)}`); } };
const cell = (v: number) => ({ v, dp: 0, text: String(v) });
const pair = (a: string, b: string, rowIs = "thing", n = 6): Copied => ({ kind: "pairs", measure: "Amount", across: [{ name: a }, { name: b }], rows: Array.from({ length: n }, (_, i) => ({ name: `R${i + 1}`, cells: [cell(3 + i), cell(5 + i)] })), rowIs, rowsAre: `${rowIs}s`, strong: [], title: "T", from: { kind: "typed", file: "" }, leftOut: [] });

/* ---------------- M1: a line joins one thing measured twice ---------------- */
const YES: [string, string][] = [["Before", "After"], ["Before the lids", "After the lids"], ["No radio", "Radio on"], ["Without mulch", "With mulch"], ["Kettle off", "Kettle on"], ["January", "March"], ["Cycle 1 (Jan)", "Cycle 2 (Mar)"], ["2019", "2024"], ["FY2020", "FY2024"], ["Model A", "Model B"], ["Version 1", "Version 2"], ["First draft", "Final draft"], ["First design", "Final design"], ["Week 1", "Week 12"], ["10 °C", "20 °C"], ["Baseline", "Follow-up"], ["Pre-test", "Post-test"], ["Audit 1 (Sept)", "Audit 2 (Nov)"], ["12 Jan", "16 March"], ["No cache", "Cache"], ["Standard mix", "Lime added"], ["Morning", "Evening"], ["Old timetable", "New timetable"].map((s) => s.replace("timetable", "version")) as [string, string], ["Start", "End"], ["09:00", "17:00"], ["Pupils before", "Pupils after"]];
for (const [a, b] of YES) is(`${a} / ${b}`, twice(pair(a, b)), true);
const NO: [string, string][] = [["Politics and world", "Crime and courts"], ["16 to 30 (44 people)", "55 and over (42 people)"], ["Men", "Women"], ["Whole contract", "Cancellation clause"], ["Work done, J", "Energy given back, J"], ["Share of children", "Share of yard"], ["School A", "School B"], ["Year 7", "Year 11"], ["Class 1", "Class 2"], ["Smokers", "Non-smokers"], ["Under 25s", "Over 65s"], ["Early risers", "Late risers"], ["Old houses", "New houses"], ["Rent", "Food"], ["Rain", "Wind"], ["Slow", "Fast"], ["London", "Leeds"], ["Students with a job", "Students without a job"], ["Group 1", "Group 2"], ["Hours asleep", "Hours at work"], ["Urban", "Rural"], ["1 bedroom", "3 bedrooms"], ["Hands up", "Name sticks"], ["Goniometer", "Phone app"], ["Protein", "Fat"]];
for (const [a, b] of NO) is(`${a} / ${b}`, twice(pair(a, b)), false);
is("two groups' answers", twice(pair("With a degree (30 people)", "Without a degree (41 people)", "question")), false);
/* What the write-up says was done to each row settles names that don't. */
is("each rower did both", twice(pair("Fast start", "Even pace", "rower", 12), "Each rower did two tests, seven days apart."), true);
is("the same knee", twice(pair("Goniometer", "Phone app", "knee", 30), "What matters is how far apart the two readings are for the same knee."), true);
is("twice, once and once", twice(pair("Neutral word", "Swear word", "participant", 16), "16 students put one hand in ice water twice, once while repeating a word."), true);
is("nobody said so", twice(pair("Fast start", "Even pace", "rower", 12), "Six rowers started fast and six kept an even pace."), false);
is("a contract and a clause of it", twice(pair("Whole contract", "Cancellation clause", "contract", 12), "For each contract I counted both and used a paired test."), false);
is("three columns aren't two", twice({ ...pair("Before", "After"), across: [{ name: "Before" }, { name: "During" }, { name: "After" }] }), false);

console.log(`${ok} right, ${bad} wrong`); if (bad) process.exit(1);
