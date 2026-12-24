import { rowsOf, table, type Case } from "./kit";
const md = (...l: string[]) => l.join("\n"), none = { text: "", on: "", at: "" };
export default [
  { id: "C1", rule: "rows: circles", why: "Pounds of a budget, the £ in the headings",
    files: { "README.md": md("# Can I stick to a food budget?", "", table("Week | Spent (£) | Budget (£)", "Week 1 | 38 | 50", "Week 2 | 47 | 50"), "", "I spent £38 of my £50 budget in week 1 and £47 in week 2.") },
    answer: { finding: "I stayed under budget", kind: "shares", measure: "Food budget spent", across: ["Spent (£)", "Budget (£)"], rows: rowsOf("Week 1 | 38 | 50", "Week 2 | 47 | 50"), rowIs: "week", rowsAre: "weeks", strong: ["Week 1"], title: "I spent least of my food budget in week 1", note: none, tested: "Receipts from two weeks" } },
  { id: "C2", rule: "rows: circles", why: "Millilitres of water, ml in the headings",
    files: { "README.md": md("# Which soil lets water through?", "", table("Soil | Drained (ml) | Poured (ml)", "Clay | 12 | 50", "Sand | 31 | 50"), "", "Sand let 31 ml of 50 ml through, and clay 12 ml.") },
    answer: { finding: "Sand drains faster", kind: "shares", measure: "Water that drained through", across: ["Drained (ml)", "Poured (ml)"], rows: rowsOf("Clay | 12 | 50", "Sand | 31 | 50"), rowIs: "soil", rowsAre: "soils", strong: ["Sand"], title: "Sand let through far more water than clay", note: none, tested: "50 ml poured through each" } },
  { id: "C3", rule: "rows: circles", why: "Kilograms of rubbish, kg in the headings",
    files: { "README.md": md("# Which block recycles more?", "", table("Block | Recycled (kg) | Collected (kg)", "Block A | 14 | 40", "Block B | 22 | 45"), "", "Block B recycled 22 kg of its 45 kg of rubbish, and Block A 14 of 40.") },
    answer: { finding: "Block B recycles more", kind: "shares", measure: "Rubbish recycled", across: ["Recycled (kg)", "Collected (kg)"], rows: rowsOf("Block A | 14 | 40", "Block B | 22 | 45"), rowIs: "block", rowsAre: "blocks", strong: ["Block B"], title: "Block B recycled more of its rubbish", note: none, tested: "One week of bins" } },
  { id: "C4", rule: "rows: circles", why: "Hours of sleep in bed, 41 against 18",
    files: { "README.md": md("# Do I sleep better at weekends?", "", table("Nights | Hours asleep | Hours in bed", "School nights | 34 | 41", "Weekends | 15 | 18"), "", "I was asleep for 34 of 41 hours in bed on school nights and 15 of 18 at weekends, so there was no real difference.") },
    answer: { finding: "Sleep was the same", kind: "shares", measure: "Hours asleep in bed", across: ["Hours asleep", "Hours in bed"], rows: rowsOf("School nights | 34 | 41", "Weekends | 15 | 18"), rowIs: "nights", rowsAre: "nights", strong: [], title: "I slept as well on school nights as at weekends", note: none, tested: "One week with a sleep tracker" } },
] satisfies Case[];
