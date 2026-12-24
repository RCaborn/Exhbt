import { rowsOf, table, type Case } from "./kit";
const md = (...l: string[]) => l.join("\n"), none = { text: "", on: "", at: "" };
const marks = { finding: "Flashcards gave 18/20", kind: "dots", measure: "Mark out of 20", across: [], rows: rowsOf("Rereading | 12/20 (60%)", "Notes | 15/20 (75%)", "Flashcards | 18/20 (90%)"), rowIs: "method", rowsAre: "methods", strong: ["Flashcards"], title: "Flashcards gave the best mark", note: none, tested: "One test after each" };
/** Numbers typed the ways people type them. */
export default [
  { id: "S1", rule: "numbers as people type them", why: "Views in thousands one year and millions the next",
    files: { "README.md": md("# Growing our film club's channel", "", table("Series | 2023 | 2024", "Reviews | 860K | 1.9M", "Interviews | 410K | 920K", "Trailers | 1.2M | 2.4M"), "", "Every series at least doubled its views in a year.") },
    answer: { finding: "Reviews went from 860K views to 1.9M", kind: "pairs", measure: "Views", across: ["2023", "2024"], rows: rowsOf("Reviews | 860K | 1.9M", "Interviews | 410K | 920K", "Trailers | 1.2M | 2.4M"), rowIs: "series", rowsAre: "series", strong: ["Reviews"], title: "Reviews more than doubled their views in a year", note: none, tested: "Three series on one channel" } },
  { id: "S2", rule: "numbers as people type them", why: "Streams in millions and billions",
    files: { "README.md": md("# What makes a song last?", "", table("Song | Streams", "Slow song | 860M", "Dance song | 2.4B", "Film song | 1.1B"), "", "The dance song has been streamed most, 2.4B times.") },
    answer: { finding: "The dance song has 2.4B streams", kind: "dots", measure: "Streams", across: [], rows: rowsOf("Dance song | 2.4B", "Film song | 1.1B", "Slow song | 860M"), rowIs: "song", rowsAre: "songs", strong: ["Dance song"], title: "The dance song was streamed most", note: none, tested: "Three songs from 2019" } },
  { id: "S3", rule: "numbers as people type them", why: "A change typed with an arrow, so its sign is the arrow's",
    files: { "README.md": md("# Which pages gained readers?", "", table("Page | Change in visits", "Recipes | ▲12%", "News | ▼5%", "Sport | ▲3%", "Letters | ▼18%"), "", "Letters lost almost a fifth of its visits.") },
    answer: { finding: "Letters lost 18% of its visits", kind: "dots", measure: "Change in visits, %", across: [], rows: rowsOf("Recipes | ▲12%", "Sport | ▲3%", "News | ▼5%", "Letters | ▼18%"), rowIs: "page", rowsAre: "pages", strong: ["Letters"], title: "Letters lost almost a fifth of its visits", note: none, tested: "One month against the last" } },
  { id: "S4", rule: "numbers as people type them", why: "An average with its spread, typed with +/-",
    files: { "README.md": md("# Which bridge is strongest?", "", table("Design | Load at failure (N)", "Truss | 182 +/- 9", "Arch | 134 +/- 12", "Beam | 71 +/- 6"), "", "The truss held most.") },
    answer: { finding: "The truss held 182 N", kind: "dots", measure: "Load at failure, N", across: [], rows: rowsOf("Truss | 182 +/- 9", "Arch | 134 +/- 12", "Beam | 71 +/- 6"), rowIs: "design", rowsAre: "designs", strong: ["Truss"], title: "The truss bridge held more than the arch or the beam", note: none, tested: "Five bridges of each" } },
  { id: "S5", rule: "numbers as people type them", why: "Averages with ± along a line",
    files: { "README.md": md("# Does the concrete get stronger?", "", table("Days | Strength (MPa)", "1 | 8.1 ± 0.9", "7 | 21.4 ± 1.2", "14 | 27.0 ± 1.0", "28 | 31.6 ± 1.4"), "", "The concrete was almost four times as strong after 28 days.") },
    answer: { finding: "Strength rose from 8.1 to 31.6 MPa", kind: "lines", measure: "Strength, MPa", across: ["1", "7", "14", "28"], acrossName: "Days", rows: rowsOf("Concrete | 8.1 ± 0.9 | 21.4 ± 1.2 | 27.0 ± 1.0 | 31.6 ± 1.4"), rowIs: "", rowsAre: "", strong: [], title: "The concrete kept getting stronger for four weeks", note: none, tested: "Three cubes crushed each time" } },
  { id: "S6", rule: "numbers as people type them", why: "Screen time as a phone shows it",
    files: { "README.md": md("# Does a grey screen cut phone use?", "", table("Flatmate | Screen time a day", "Ana | 5h 12m", "Ben | 3h 40m", "Caz | 6h 05m"), "", "Caz used their phone most.") },
    answer: { finding: "Caz used their phone 6h 05m a day", kind: "dots", measure: "Screen time a day", across: [], rows: rowsOf("Caz | 6h 05m", "Ana | 5h 12m", "Ben | 3h 40m"), rowIs: "flatmate", rowsAre: "flatmates", strong: ["Caz"], title: "Caz used their phone for more than six hours a day", note: none, tested: "One week each" } },
  { id: "S7", rule: "numbers as people type them", why: "Finish times with hours, minutes and seconds",
    files: { "README.md": md("# Who ran the half marathon fastest?", "", table("Runner | Finish time", "Amy | 1:48:20", "Bola | 1:39:05", "Cass | 2:02:41"), "", "Bola finished first.") },
    answer: { finding: "Bola finished in 1:39:05", kind: "dots", measure: "Finish time, hours, minutes and seconds", across: [], rows: rowsOf("Bola | 1:39:05", "Amy | 1:48:20", "Cass | 2:02:41"), rowIs: "runner", rowsAre: "runners", strong: ["Bola"], title: "Bola finished the half marathon first", note: none, tested: "Three runners in one race" } },
  { id: "S8", rule: "numbers as people type them", why: "Marks as 18/20 (90%): asked again, the model sends the same right rows, and there is still no graph",
    files: { "README.md": md("# Which revision method works?", "", table("Method | Mark", "Rereading | 12/20 (60%)", "Notes | 15/20 (75%)", "Flashcards | 18/20 (90%)"), "", "I gave myself one test after each method.") },
    answer: marks, second: marks },
  { id: "S9", rule: "numbers as people type them", why: "Race times typed 6m 12s come back as decimals of a minute",
    files: { "README.md": md("# Did intervals make us faster?", "", table("Runner | Week 1 | Week 8", "Amy | 6m 12s | 5m 41s", "Bola | 5m 58s | 5m 50s", "Cass | 6m 45s | 6m 02s"), "", "Cass got 43 seconds faster.") },
    answer: { finding: "Cass went from 6m 45s to 6m 02s", kind: "pairs", measure: "1,500 m time", across: ["Week 1", "Week 8"], rows: rowsOf("Amy | 6m 12s | 5m 41s", "Bola | 5m 58s | 5m 50s", "Cass | 6m 45s | 6m 02s"), rowIs: "runner", rowsAre: "runners", strong: ["Cass"], title: "Cass got fastest quickest", note: none, tested: "One timed race each" } },
] satisfies Case[];
