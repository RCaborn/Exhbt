import { rowsOf, table, type Case } from "./kit";
const doc = (...l: string[]) => ({ "README.md": l.join("\n") });
export default [
  {
    id: "L1", rule: "lines: which is dark", why: "'The lid' against rows 'Without lid' and 'With lid': the lid's own line should be the dark one",
    files: doc("# Does a lid keep tea hot?", "", "Same mug, same tea, a thermometer every ten minutes.", "", table("Mug | 0 min | 10 min | 20 min | 30 min | 40 min", "Without lid | 88 | 71 | 60 | 52 | 46", "With lid | 88 | 79 | 72 | 66 | 61"), "", "With the lid on, the tea was still 61 °C after 40 minutes, against 46 °C without."),
    answer: { finding: "The lid kept the tea hot longer", kind: "lines", measure: "Tea temperature (°C)", across: ["0", "10", "20", "30", "40"], acrossName: "Minutes after pouring", rows: rowsOf("Without lid | 88 | 71 | 60 | 52 | 46", "With lid | 88 | 79 | 72 | 66 | 61"), rowIs: "mug", rowsAre: "Mugs", strong: [], title: "The lid kept tea hot for longer", note: { text: "", on: "", at: "" }, tested: "One mug of each, every ten minutes" },
  },
  {
    id: "L2", rule: "lines: which is dark", why: "'Tea in the open mug cooled faster' names neither row by its own word",
    files: doc("# Does a lid keep tea hot?", "", table("Mug | 0 min | 10 min | 20 min | 30 min | 40 min", "With lid | 88 | 79 | 72 | 66 | 61", "No lid | 88 | 71 | 60 | 52 | 46"), "", "The open mug cooled much faster, to 46 °C."),
    answer: { finding: "The open mug cooled faster", kind: "lines", measure: "Tea temperature (°C)", across: ["0", "10", "20", "30", "40"], acrossName: "Minutes after pouring", rows: rowsOf("With lid | 88 | 79 | 72 | 66 | 61", "No lid | 88 | 71 | 60 | 52 | 46"), rowIs: "mug", rowsAre: "Mugs", strong: ["No lid"], title: "Tea in the open mug cooled much faster", note: { text: "", on: "", at: "" }, tested: "One mug of each, every ten minutes" },
  },
  {
    id: "L3", rule: "lines: both ends printed", why: "Two lines that start at the same number: does it print once, clearly?",
    files: doc("# Which flask is best?", "", table("Flask | 0 h | 2 h | 4 h | 6 h", "Steel flask | 91.2 | 83.5 | 76.9 | 71.0", "Glass flask | 90.8 | 74.1 | 61.3 | 51.2"), "", "Soup in the glass flask cooled faster than soup in the steel one."),
    answer: { finding: "Glass cooled faster", kind: "lines", measure: "Soup temperature (°C)", across: ["0", "2", "4", "6"], acrossName: "Hours", rows: rowsOf("Steel flask | 91.2 | 83.5 | 76.9 | 71.0", "Glass flask | 90.8 | 74.1 | 61.3 | 51.2"), rowIs: "flask", rowsAre: "Flasks", strong: [], title: "Soup cooled faster in the glass flask than in the steel one", note: { text: "", on: "", at: "" }, tested: "One flask of each, same soup" },
  },
  {
    id: "L4", rule: "lines: both ends printed", why: "Three price lines that all start at 100, and one that crosses",
    files: doc("# Which supermarket basket went up most?", "", "Prices as an index, January 2022 = 100.", "", table("Shop | Jan 2022 | Jul 2022 | Jan 2023 | Jul 2023 | Jan 2024", "Aldi | 100 | 109 | 121 | 124 | 122", "Tesco | 100 | 106 | 114 | 119 | 118", "Waitrose | 100 | 104 | 111 | 116 | 119"), "", "Aldi's basket rose the most, to 122, though it was still the cheapest."),
    answer: { finding: "Aldi's basket rose most", kind: "lines", measure: "Basket price, January 2022 = 100", across: ["Jan 2022", "Jul 2022", "Jan 2023", "Jul 2023", "Jan 2024"], acrossName: "Month", rows: rowsOf("Aldi | 100 | 109 | 121 | 124 | 122", "Tesco | 100 | 106 | 114 | 119 | 118", "Waitrose | 100 | 104 | 111 | 116 | 119"), rowIs: "shop", rowsAre: "Shops", strong: ["Aldi"], title: "Aldi's basket rose the most, by 22%", note: { text: "Still the cheapest of the three", on: "Aldi", at: "Jan 2024" }, tested: "The same 20 items in three shops" },
  },
  {
    id: "L5", rule: "lines: missing time", why: "Half terms as date ranges: school was shut in between, so nothing is missing",
    files: doc("# Does a reading club help?", "", table("Half term | Average books read", "4 Sep to 20 Oct | 2.1", "30 Oct to 15 Dec | 2.6", "2 Jan to 9 Feb | 3.4", "19 Feb to 28 Mar | 3.9", "15 Apr to 24 May | 4.3"), "", "Pupils read more each half term, from 2.1 books to 4.3."),
    answer: { finding: "Pupils read more books each half term", kind: "lines", measure: "Average books read", across: ["4 Sep to 20 Oct", "30 Oct to 15 Dec", "2 Jan to 9 Feb", "19 Feb to 28 Mar", "15 Apr to 24 May"], acrossName: "Half term", rows: rowsOf("Books read | 2.1 | 2.6 | 3.4 | 3.9 | 4.3"), rowIs: "", rowsAre: "", strong: [], title: "Pupils read more books each half term", note: { text: "", on: "", at: "" }, tested: "24 pupils in one club" },
  },
  {
    id: "L6", rule: "lines: missing time", why: "'1900-10, 1911-20, 1920-30': decades typed unevenly. Is a gap made up?",
    files: doc("# When were the terraces built?", "", table("Years | Houses", "1890-1900 | 34", "1901-1910 | 58", "1910-1920 | 21", "1921-1930 | 47"), "", "Building fell away in the war decade, from 58 to 21."),
    answer: { finding: "Building fell in the war decade", kind: "lines", measure: "Houses built", across: ["1890-1900", "1901-1910", "1910-1920", "1921-1930"], acrossName: "Years", rows: rowsOf("Houses | 34 | 58 | 21 | 47"), rowIs: "", rowsAre: "", strong: [], title: "House building fell from 58 to 21 in the war decade", note: { text: "", on: "", at: "" }, tested: "160 terraced houses on four streets" },
  },
  {
    id: "L7", rule: "lines: missing time", why: "Age groups picked on purpose: 10-14, 20-24, 30-34",
    files: doc("# Does reaction time slow with age?", "", "I tested three age groups on purpose, ten years apart.", "", table("Age | Average reaction (ms)", "10-14 | 312", "20-24 | 264", "30-34 | 271", "40-44 | 289"), "", "Reactions were quickest at 20 to 24 and slowed after that."),
    answer: { finding: "Reactions were quickest at 20 to 24", kind: "lines", measure: "Average reaction (ms)", across: ["10-14", "20-24", "30-34", "40-44"], acrossName: "Age", rows: rowsOf("Reaction | 312 | 264 | 271 | 289"), rowIs: "", rowsAre: "", strong: [], title: "Reactions were quickest at ages 20 to 24", note: { text: "", on: "", at: "" }, tested: "12 people in each age group" },
  },
  {
    id: "L8", rule: "lines: missing time", why: "Weeks 1, 3, 5 measured on purpose, and 'Week 1-2, Week 5-6' tested every other fortnight",
    files: doc("# Couch to 5K heart rate", "", "I tested every other fortnight.", "", table("Weeks | Average pulse after 1 km", "Weeks 1-2 | 168", "Weeks 5-6 | 159", "Weeks 9-10 | 148"), "", "My pulse after a kilometre fell from 168 to 148."),
    answer: { finding: "Pulse fell", kind: "lines", measure: "Average pulse after 1 km (beats a minute)", across: ["Weeks 1-2", "Weeks 5-6", "Weeks 9-10"], acrossName: "Weeks", rows: rowsOf("Pulse | 168 | 159 | 148"), rowIs: "", rowsAre: "", strong: [], title: "My pulse after a kilometre fell from 168 to 148", note: { text: "", on: "", at: "" }, tested: "Six runs in each fortnight" },
  },
  {
    id: "L9", rule: "lines: missing time", why: "School years with one missing (the lockdown year): should be dashed and said",
    files: doc("# School attendance", "", table("School year | Attendance (%)", "2017/18 | 95.2", "2018/19 | 95.3", "2020/21 | 91.8", "2021/22 | 92.4", "2022/23 | 92.5"), "", "Attendance fell after lockdown and hasn't come back. 2019/20 wasn't published."),
    answer: { finding: "Attendance fell after lockdown", kind: "lines", measure: "Attendance (%)", across: ["2017/18", "2018/19", "2020/21", "2021/22", "2022/23"], acrossName: "School year", rows: rowsOf("Attendance | 95.2 | 95.3 | 91.8 | 92.4 | 92.5"), rowIs: "", rowsAre: "", strong: [], title: "School attendance fell after lockdown and has not recovered", note: { text: "", on: "", at: "" }, tested: "One school's yearly figures" },
  },
  {
    id: "L10", rule: "lines: scale from zero", why: "'lost 4% of their weight': from zero the line is flat",
    files: doc("# How much weight do marathon runners lose?", "", table("Distance (km) | Average weight (kg)", "0 | 70.2", "10 | 69.6", "20 | 68.9", "30 | 68.1", "42 | 67.4"), "", "Runners lost 4% of their weight by the finish."),
    answer: { finding: "Runners lost 4% of their weight", kind: "lines", measure: "Average weight (kg)", across: ["0", "10", "20", "30", "42"], acrossName: "Distance run (km)", rows: rowsOf("Weight | 70.2 | 69.6 | 68.9 | 68.1 | 67.4"), rowIs: "", rowsAre: "", strong: [], title: "Marathon runners lost 4% of their weight by the finish", note: { text: "", on: "", at: "" }, tested: "Nine club runners weighed at five points" },
  },
  {
    id: "L11", rule: "lines: event in the title", why: "One line and an event: 'The heatwave doubled ice cream sales' should mark the heatwave",
    files: doc("# Did the heatwave sell more ice cream?", "", table("Week | Ice creams sold", "Week 1 | 210", "Week 2 | 198", "Week 3 | 421", "Week 4 | 405", "Week 5 | 224", "Week 6 | 206"), "", "Sales doubled in the heatwave of weeks 3 and 4, then went back to normal."),
    answer: { finding: "The heatwave doubled ice cream sales", kind: "lines", measure: "Ice creams sold", across: ["1", "2", "3", "4", "5", "6"], acrossName: "Week", rows: rowsOf("Ice creams | 210 | 198 | 421 | 405 | 224 | 206"), rowIs: "", rowsAre: "", strong: [], title: "The heatwave doubled ice cream sales", note: { text: "Heatwave starts", on: "Ice creams", at: "3" }, tested: "One kiosk over six weeks" },
  },
  {
    id: "L12", rule: "lines: which is dark", why: "Two lines, title about the gap: 'Girls and boys drifted apart in maths'",
    files: doc("# Maths by gender", "", table("Year | Girls | Boys", "2019 | 68 | 67", "2020 | 67 | 68", "2021 | 66 | 69", "2022 | 64 | 70", "2023 | 63 | 71"), "", "Girls and boys were level in 2019 and 8 points apart by 2023."),
    answer: { finding: "Boys and girls drifted apart in maths", kind: "lines", measure: "Average maths mark (%)", across: ["2019", "2020", "2021", "2022", "2023"], acrossName: "Year", rows: rowsOf("Girls | 68 | 67 | 66 | 64 | 63", "Boys | 67 | 68 | 69 | 70 | 71"), rowIs: "group", rowsAre: "Groups", strong: [], title: "Boys and girls drifted 8 points apart in maths", note: { text: "", on: "", at: "" }, tested: "One school, five year groups" },
  },
  {
    id: "L13", rule: "lines: which is dark", why: "'less than the rest' and a line named second is the finding: 'Compared with buses, trams stayed on time'",
    files: doc("# Trams or buses?", "", table("Month | Trams | Buses", "Sep | 96 | 91", "Oct | 95 | 88", "Nov | 96 | 82", "Dec | 95 | 74", "Jan | 96 | 71"), "", "Compared with buses, trams stayed on time all winter."),
    answer: { finding: "Trams stayed on time while buses slipped", kind: "lines", measure: "On time (%)", across: ["Sep", "Oct", "Nov", "Dec", "Jan"], acrossName: "Month", rows: rowsOf("Trams | 96 | 95 | 96 | 95 | 96", "Buses | 91 | 88 | 82 | 74 | 71"), rowIs: "service", rowsAre: "Services", strong: [], title: "While buses slipped, trams stayed on time all winter", note: { text: "", on: "", at: "" }, tested: "200 departures a month" },
  },
  {
    id: "L14", rule: "lines: missing time", why: "Day-by-day dates with the weekends left out, one at a time",
    files: doc("# Canteen queue", "", table("Date | Longest queue", "4 March | 31", "5 March | 28", "6 March | 35", "7 March | 33", "8 March | 22", "11 March | 30", "12 March | 27", "13 March | 36"), "", "Wednesdays had the longest queues."),
    answer: { finding: "Queues were longest on Wednesdays", kind: "lines", measure: "Longest queue (people)", across: ["4 March", "5 March", "6 March", "7 March", "8 March", "11 March", "12 March", "13 March"], acrossName: "Date", rows: rowsOf("Queue | 31 | 28 | 35 | 33 | 22 | 30 | 27 | 36"), rowIs: "", rowsAre: "", strong: [], title: "The canteen queue was longest on Wednesdays", note: { text: "", on: "", at: "" }, tested: "Eight school days" },
  },
] satisfies Case[];
