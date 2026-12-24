import { rowsOf, table, type Case } from "./kit";
const csv = (head: string, rows: (string | number)[][]) => [head, ...rows.map((r) => r.join(","))].join("\n") + "\n";
export default [
  {
    id: "W1", rule: "words: doubt added", why: "'not significant so it may be chance' is a doubt. Does it read as 'unlikely to be chance'?",
    files: { "README.md": ["# Do plants grow taller with music?", "", "Thirty bean plants, fifteen in a room with a radio on and fifteen in a quiet room, measured after four weeks.", "", table("Room | Average height (cm)", "Radio on | 24.6", "Quiet | 22.9"), "", "The radio plants came out 1.7 cm taller. A t-test gave p = 0.21, so the difference is not significant and may be chance."].join("\n") },
    answer: { finding: "Plants with the radio on grew taller", kind: "dots", measure: "Average height (cm)", rows: rowsOf("Radio on | 24.6", "Quiet | 22.9"), rowIs: "room", rowsAre: "Rooms", strong: ["Radio on"], title: "Bean plants grew taller with the radio on", note: { text: "15 plants in each room", on: "Radio on", at: "" }, tested: "15 plants per room; not significant so it may be chance" },
  },
  {
    id: "W2", rule: "words: doubt added", why: "'not statistically significant and could be chance'",
    files: { "README.md": ["# Coffee and typing speed", "", "Twelve friends typed the same passage before and after a coffee.", "", table("When | Words a minute", "Before coffee | 52.3", "After coffee | 55.1"), "", "Speeds rose by 2.8 words a minute. The result was not statistically significant (p = 0.09) and could be chance."].join("\n") },
    answer: { finding: "Typing got faster after coffee", kind: "dots", measure: "Words a minute", rows: rowsOf("Before coffee | 52.3", "After coffee | 55.1"), rowIs: "time", rowsAre: "Times", strong: ["After coffee"], title: "Friends typed faster after a coffee", note: { text: "", on: "", at: "" }, tested: "12 friends; not statistically significant and could be chance" },
  },
  {
    id: "W3", rule: "words: doubt added", why: "WHOSE: 'the height difference could be chance' against 'grew taller'",
    files: { "README.md": ["# Seaweed feed on tomatoes", "", "Twenty tomato plants, ten fed with seaweed and ten with plain water.", "", table("Feed | Average height (cm)", "Seaweed | 61.4", "Plain water | 57.8"), "", "The seaweed plants grew taller by 3.6 cm. With only ten in each group the height difference could be chance."].join("\n") },
    answer: { finding: "Tomato plants fed with seaweed grew taller", kind: "dots", measure: "Average height (cm)", rows: rowsOf("Seaweed | 61.4", "Plain water | 57.8"), rowIs: "feed", rowsAre: "Feeds", strong: ["Seaweed"], title: "Tomato plants grew taller on seaweed feed", note: { text: "", on: "", at: "" }, tested: "10 plants per feed; the height difference could be chance" },
  },
  {
    id: "W4", rule: "words: doubt added", why: "WHOSE: 'the time difference could be chance' against 'finished faster'",
    files: { "README.md": ["# Does music speed up homework?", "", "Sixteen classmates did the same ten sums, eight with music and eight in silence.", "", table("Setting | Average minutes", "Music | 11.2", "Silence | 12.9"), "", "The music group finished 1.7 minutes faster, though with eight in each group the time difference could easily be chance."].join("\n") },
    answer: { finding: "Classmates finished faster with music", kind: "dots", measure: "Average minutes", rows: rowsOf("Music | 11.2", "Silence | 12.9"), rowIs: "setting", rowsAre: "Settings", strong: ["Music"], title: "Classmates finished their sums faster with music", note: { text: "", on: "", at: "" }, tested: "8 classmates per group; the time difference could easily be chance" },
  },
  {
    id: "W5", rule: "words: doubt added", why: "added after ', but only six took part'",
    files: { "README.md": ["# Chewing gum and memory", "", "Six flatmates learned word lists with and without gum.", "", table("Condition | Words recalled", "Gum | 13.2", "No gum | 11.5"), "", "They recalled 1.7 more words with gum. Only six people took part, so the difference could be chance."].join("\n") },
    answer: { finding: "Flatmates recalled more words with gum", kind: "dots", measure: "Words recalled", rows: rowsOf("Gum | 13.2", "No gum | 11.5"), rowIs: "condition", rowsAre: "Conditions", strong: ["Gum"], title: "Gum helped flatmates recall more words, but only six took part", note: { text: "", on: "", at: "" }, tested: "6 flatmates; the difference could be chance" },
  },
  {
    id: "W6", rule: "words: doubt read as none", why: "'the test couldn't rule out chance' and 'didn't rule out chance'",
    files: { "README.md": ["# Which bait catches more slugs?", "", "Beer traps and yeast traps, ten nights.", "", table("Bait | Slugs a night", "Beer | 7.4", "Yeast mix | 6.1"), "", "Beer caught more slugs. The test didn't rule out chance (p = 0.13)."].join("\n") },
    answer: { finding: "Beer caught more slugs than the yeast mix", kind: "dots", measure: "Slugs a night", rows: rowsOf("Beer | 7.4", "Yeast mix | 6.1"), rowIs: "bait", rowsAre: "Baits", strong: ["Beer"], title: "Beer traps caught more slugs than yeast traps", note: { text: "", on: "", at: "" }, tested: "10 nights; the test didn't rule out chance" },
  },
  {
    id: "W7", rule: "words: doubt read as none", why: "'not a big enough gap to rule out chance'; 'isn't big enough to rule out chance'",
    files: { "README.md": ["# Is the 38 bus later than the 21?", "", "Forty waits at the same stop.", "", table("Bus | Average wait (min)", "38 | 9.8", "21 | 8.1"), "", "The 38 kept me waiting 1.7 minutes longer, but the gap isn't big enough to rule out chance."].join("\n") },
    answer: { finding: "The 38 kept people waiting longer", kind: "dots", measure: "Average wait (min)", rows: rowsOf("38 | 9.8", "21 | 8.1"), rowIs: "bus", rowsAre: "Buses", strong: ["38"], title: "The 38 bus kept me waiting longer than the 21", note: { text: "", on: "", at: "" }, tested: "40 waits; the gap isn't big enough to rule out chance" },
  },
  {
    id: "W8", rule: "words: no doubt", why: "'unlikely to be chance' must hold: no caution added",
    files: { "README.md": ["# Do reminder texts cut missed appointments?", "", "A dentist's 400 bookings.", "", table("Group | Missed | Bookings", "No text | 38 | 200", "Text the day before | 17 | 200"), "", "Missed bookings fell from 38 to 17, a gap unlikely to be chance (p = 0.003)."].join("\n") },
    answer: { finding: "Texts cut missed appointments", kind: "shares", measure: "Missed appointments", across: ["Missed", "Bookings"], rows: rowsOf("No text | 38 | 200", "Text the day before | 17 | 200"), rowIs: "group", rowsAre: "Groups", strong: ["Text the day before"], title: "A text the day before cut missed appointments from 38 to 17", note: { text: "", on: "", at: "" }, tested: "200 bookings each; the gap is unlikely to be chance" },
  },
  {
    id: "W9", rule: "words: doubt in other words", why: "'overlapping error bars', 'within the margin of error', 'inconclusive'",
    files: { "README.md": ["# Which app do students prefer for notes?", "", "A poll of 90 students in the library.", "", table("App | Students", "Notion | 48", "OneNote | 42"), "", "Notion led by six students, which is within the margin of error for a poll this size."].join("\n") },
    answer: { finding: "More students use Notion than OneNote", kind: "dots", measure: "Students", rows: rowsOf("Notion | 48", "OneNote | 42"), rowIs: "app", rowsAre: "Apps", strong: ["Notion"], title: "More students chose Notion than OneNote", note: { text: "", on: "", at: "" }, tested: "90 students; the lead is within the margin of error" },
  },
  {
    id: "W10", rule: "words: the thing measured", why: "'untested'/'unsure' as what is counted: is it taken for a caution?",
    files: { "README.md": ["# Do students know how to vote?", "", "I asked 60 first years before and after a talk.", "", table("When | Unsure how to register", "Before the talk | 34", "After the talk | 21"), "", "Fewer were unsure after the talk. With one group and no control the change could be chance."].join("\n") },
    answer: { finding: "Fewer students were unsure after the talk", kind: "dots", measure: "Students unsure how to register", rows: rowsOf("Before the talk | 34", "After the talk | 21"), rowIs: "time", rowsAre: "Times", strong: ["After the talk"], title: "Fewer students were unsure how to register after the talk", note: { text: "", on: "", at: "" }, tested: "60 students asked twice; the change could be chance" },
  },
  {
    id: "W11", rule: "words: verbs of a claim", why: "'beat' / 'outperformed' with a tested line that says chance",
    files: { "README.md": ["# Paper planes: dart or glider?", "", "Twenty throws each in the sports hall.", "", table("Plane | Average distance (m)", "Dart | 9.7", "Glider | 9.1"), "", "The dart beat the glider by 0.6 m. The gap could be chance (p = 0.34)."].join("\n") },
    answer: { finding: "The dart beat the glider", kind: "dots", measure: "Average distance (m)", rows: rowsOf("Dart | 9.7", "Glider | 9.1"), rowIs: "plane", rowsAre: "Planes", strong: ["Dart"], title: "The dart beat the glider in the sports hall", note: { text: "", on: "", at: "" }, tested: "20 throws each; the gap could be chance" },
  },
  {
    id: "W12", rule: "words: already said another way", why: "Title already careful in other words: 'slightly', 'seemed to', 'no clear winner', 'too close to call'",
    files: { "README.md": ["# Which stain remover works best?", "", "Ten tea stains each, scored out of 10.", "", table("Remover | Average score", "Bicarbonate | 7.1", "Vinegar | 6.8", "Washing-up liquid | 6.6"), "", "Too close to call: the differences could be chance."].join("\n") },
    answer: { finding: "Three stain removers scored about the same", kind: "dots", measure: "Average score", rows: rowsOf("Bicarbonate | 7.1", "Vinegar | 6.8", "Washing-up liquid | 6.6"), rowIs: "remover", rowsAre: "Removers", strong: [], title: "Bicarbonate scored highest, but it was too close to call", note: { text: "", on: "", at: "" }, tested: "10 stains each; the differences could be chance" },
  },
  {
    id: "W13", rule: "words: a caution about something else", why: "'could be due to the weather' / 'could be a cold snap'",
    files: { "README.md": ["# Did the new bins cut litter?", "", "I counted litter on the high street for a week before and a week after.", "", table("Week | Pieces of litter", "Before the bins | 212", "After the bins | 131"), "", "Litter fell from 212 to 131 pieces. The second week was wet, so some of the drop could be the weather."].join("\n") },
    answer: { finding: "Litter fell after the new bins", kind: "dots", measure: "Pieces of litter", rows: rowsOf("Before the bins | 212", "After the bins | 131"), rowIs: "week", rowsAre: "Weeks", strong: ["After the bins"], title: "Litter fell from 212 to 131 pieces after the new bins", note: { text: "", on: "", at: "" }, tested: "One week each; the drop could be the weather" },
  },
] satisfies Case[];
