import { rowsOf, table, type Case } from "./kit";
const md = (...l: string[]) => l.join("\n"), none = { text: "", on: "", at: "" };
export default [
  { id: "V6b", rule: "words: units", why: "A runner's splits, km1 to km5, as a line",
    files: { "README.md": md("# Do I go off too fast?", "", table("Split | Time (s)", "km1 | 268", "km2 | 281", "km3 | 290", "km4 | 296", "km5 | 279"), "", "My first kilometre was the fastest and km4 the slowest.") },
    answer: { finding: "I start too fast", kind: "lines", measure: "Time for the kilometre (s)", across: ["km1", "km2", "km3", "km4", "km5"], rows: rowsOf("Time | 268 | 281 | 290 | 296 | 279"), rowIs: "line", rowsAre: "lines", strong: [], title: "I ran the first kilometre fastest", note: none, tested: "One 5 km run" } },
  { id: "V6c", rule: "words: units", why: "The same in two runs, pairs, with km2 in the title",
    files: { "README.md": md("# Do I go off too fast?", "", table("Split | Race (s) | Training (s)", "km1 | 268 | 291", "km2 | 281 | 289", "km3 | 290 | 288", "km4 | 296 | 287", "km5 | 279 | 286"), "", "In the race I had slowed by km2, and km4 was the slowest.") },
    answer: { finding: "I start too fast in races", kind: "lines", measure: "Time for the kilometre (s)", across: ["km1", "km2", "km3", "km4", "km5"], rows: rowsOf("Race | 268 | 281 | 290 | 296 | 279", "Training | 291 | 289 | 288 | 287 | 286"), rowIs: "run", rowsAre: "runs", strong: ["Race"], title: "I had already slowed down by km2 of the race", note: none, tested: "One 5 km race and one run" } },
  { id: "V7b", rule: "words: units", why: "An A-level rate, cm3 s-1, as a line",
    files: { "README.md": md("# How does temperature change the rate?", "", table("Temperature (°C) | Rate (cm3 s-1)", "20 | 0.42", "30 | 0.81", "40 | 1.55", "50 | 2.96"), "", "The rate roughly doubled for every 10 °C.") },
    answer: { finding: "The rate doubled every 10 degrees", kind: "lines", measure: "Rate (cm3 s-1)", across: ["20", "30", "40", "50"], rows: rowsOf("Rate | 0.42 | 0.81 | 1.55 | 2.96"), rowIs: "line", rowsAre: "lines", strong: [], title: "The rate roughly doubled for every 10 °C", note: none, tested: "Three runs at each temperature" } },
  { id: "V7c", rule: "words: units", why: "Speed in m s-1 and energy in kJ mol-1",
    files: { "README.md": md("# Which fuel gives most energy?", "", table("Alcohol | Energy (kJ mol-1)", "Methanol | -412", "Ethanol | -736", "Propanol | -1089", "Butanol | -1366"), "", "Butanol released the most energy, 1,366 kJ mol-1.") },
    answer: { finding: "Butanol released the most energy", kind: "dots", measure: "Energy change (kJ mol-1)", across: [], rows: rowsOf("Methanol | -412", "Ethanol | -736", "Propanol | -1089", "Butanol | -1366"), rowIs: "alcohol", rowsAre: "alcohols", strong: ["Butanol"], title: "Butanol released the most energy when burned", note: none, tested: "Three burns of each alcohol" } },
  { id: "V9b", rule: "words: units", why: "Litres for every 100 km as a line",
    files: { "README.md": md("# Does driving slower save fuel?", "", table("Speed (mph) | Fuel (litres per 100 km)", "50 | 4.8", "60 | 5.4", "70 | 6.7"), "", "At 70 mph the car used 6.7 litres per 100 km, against 4.8 at 50 mph.") },
    answer: { finding: "Driving slower saves fuel", kind: "lines", measure: "Fuel used (litres per 100 km)", across: ["50", "60", "70"], rows: rowsOf("Fuel | 4.8 | 5.4 | 6.7"), rowIs: "line", rowsAre: "lines", strong: [], title: "The car used 40% more fuel at 70 mph than at 50", note: none, tested: "Same car, same stretch of road" } },
  { id: "V16", rule: "words: units", why: "People per km2, in the title",
    files: { "README.md": md("# How crowded is each borough?", "", table("Borough | People per km2", "Ashby | 4210", "Brent Green | 7640", "Carrow | 11980"), "", "Carrow has 11,980 people per km2.") },
    answer: { finding: "Carrow is the most crowded", kind: "dots", measure: "People per km2", across: [], rows: rowsOf("Ashby | 4210", "Brent Green | 7640", "Carrow | 11980"), rowIs: "borough", rowsAre: "boroughs", strong: ["Carrow"], title: "Carrow packs in 11,980 people per km2", note: none, tested: "2021 census" } },
] satisfies Case[];
