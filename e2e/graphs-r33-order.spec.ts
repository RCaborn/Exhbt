import { test } from "@playwright/test";
import { inTime } from "../lib/graphs/in-time";
import { is } from "./graphs";

/** Round 33: names that are steps in time stand in the order they came in, and names that aren't are left alone. Every project here is made up. */
test("round 33: names that are steps in time stand in the order they came in, and names that aren't are left alone", async () => {
  const put = (names: string[]): string => {
    const t = inTime(names);
    return t ? `${t.order.map((k) => names[k]).join(", ")}${t.story ? "" : " (round)"}` : "no time";
  };
  const same = (names: string[], want: string): void => is(`${names.join(", ")}`, put(names) === want, put(names));
  same(["1790–99", "1780–89", "1620–29", "1640–43"], "1620–29, 1640–43, 1780–89, 1790–99");
  same(["1790s", "1660s", "1700s"], "1660s, 1700s, 1790s");
  same(["1670-1799", "1600-1669"], "1600-1669, 1670-1799");
  same(["Census 1911", "Census 1851", "Census 1881"], "Census 1851, Census 1881, Census 1911");
  same(["From 1670", "Before 1644", "1644 to 1669"], "Before 1644, 1644 to 1669, From 1670");
  same(["2021/22", "2019/20", "2020/21"], "2019/20, 2020/21, 2021/22");
  same(["Audit 2 (Nov)", "Audit 1 (Sept)"], "Audit 1 (Sept), Audit 2 (Nov)");
  same(["Week 10", "Week 2", "Week 6"], "Week 2, Week 6, Week 10");
  same(["Weeks 5–10", "Weeks 1–4"], "Weeks 1–4, Weeks 5–10");
  same(["Week 12", "Baseline", "Week 6"], "Baseline, Week 6, Week 12");
  same(["Second half", "First half"], "First half, Second half");
  same(["After the opening", "Before the opening"], "Before the opening, After the opening");
  same(["Explicit waits (new)", "Fixed sleeps (old)"], "Fixed sleeps (old), Explicit waits (new)");
  same(["Post-test", "Pre-test"], "Pre-test, Post-test");
  same(["Re-audit", "Baseline audit"], "Baseline audit, Re-audit");
  same(["Retest", "Before training"], "Before training, Retest");
  same(["12 March 2024", "3 January 2024", "1 June 2023"], "1 June 2023, 3 January 2024, 12 March 2024");
  same(["Oct 2025", "Sept 2025", "Jan 2026"], "Sept 2025, Oct 2025, Jan 2026");
  same(["March", "January", "February"], "January, February, March (round)");
  same(["November", "December", "January", "February"], "November, December, January, February (round)");
  same(["Summer term", "Autumn term", "Spring term"], "Autumn term, Spring term, Summer term (round)");
  same(["Autumn", "Spring"], "Autumn, Spring (round)");
  same(["November", "January"], "November, January (round)");
  same(["March", "January"], "March, January (round)");
  same(["Autumn", "Summer"], "Autumn, Summer (round)");
  same(["Summer term", "Autumn term"], "Summer term, Autumn term (round)");
  same(["Friday", "Monday"], "Friday, Monday (round)");
  same(["May 2025", "January 2025"], "January 2025, May 2025");
  same(["September", "October", "November", "December", "January", "June"], "September, October, November, December, January, June (round)");
  same(["Friday", "Monday", "Wednesday"], "Monday, Wednesday, Friday (round)");
  same(["Evening", "Morning", "Afternoon"], "Morning, Afternoon, Evening (round)");
  /* What only tells things apart is no time. */
  for (const q of [
    ["Site 3", "Site 1", "Site 2"],
    ["Participant 6", "Participant 11"],
    ["House 12", "House 4"],
    ["Group 1", "Group 2"],
    ["First class", "Second class"],
    ["First floor", "Second floor"],
    ["Hotel A", "Hotel B"],
    ["Chat", "No chat"],
    ["2,000 kcal", "1,500 kcal"],
    ["2000 kcal", "1500 kcal"],
    ["2 mm", "10 mm"],
    ["18–24", "25–34"],
    ["Week 1", "Site 2"],
    ["Week 1", "Day 2"],
    ["Week 1", "Week 1 (repeat)"],
    ["May", "June Thompson"],
    ["Mark", "April"],
    ["1984 (Orwell)", "Emma"],
    ["Weekday", "Weekend"],
    ["New Town", "Leith"],
    ["Repeated words", "Nouns"],
    ["Re-audit", "Ward 4"],
    ["Time to first byte", "Time to load"],
    ["Peugeot 2008", "Fiat 500"],
    ["Route 1066", "Route 7"],
  ])
    is(`${q.join(", ")}: no time`, put(q) === "no time", put(q));
});
