import { expect, test } from "@playwright/test";
import { advertPhrase, gapOf, opening, pairsNow, pairsOf, printed, shares, stem, stillSays, type Match } from "../lib/jobs/phrase";

// Which of an advert's words may be printed beside a project, and what may stand under them (decision 0049). The AI picks
// and this code checks, so most of these are answers it must turn down. No page is opened.

const AD = `Graduate data analyst, Larkhill Energy

You will forecast next\u2011day demand for two million homes and explain it to traders. We\u2019re after someone who has used
machine
learning, stays careful with noisy data and builds tools people use.

What you\u2019ll need
\u2022 Good SQL, and some Python/R
\u2022 No prior experience of MATLAB is needed
\u2022 MySQL and Node.js services
\u2022 Knowing Kubernetes is a plus
\u2022 Real-time dashboards
\u2022 Part-time hours can be agreed
\u2022 You don\u2019t need a driving licence
\u2022 Nothing works without clean data
\u2022 C++ for the control team, R&D background welcome
\u2022 Excel is not required
\u2022 Yn Gymraeg: diogelwch d\u0175r yn y t\u0177
\u2022 Attention to detail
\u2022 Test models on data they have not seen, explain results to other teams and write reports
\u2022 Not only Tableau but Power BI
\u2022 No French, German or Polish needed
\u2022 Weak signals; large surveys`;
const JOB = { company: "Larkhill Energy", roleTitle: "Graduate data analyst" };

const PHRASES: [name: string, said: string | null, want: string | null][] = [
  ["exact", "noisy data", "noisy data"],
  ["other capitals", "Noisy Data", "noisy data"],
  ["a different dash", "next-day demand", "next\u2011day demand"],
  ["over a wrapped line", "machine learning", "machine learning"],
  ["quotes and a full stop round it", "\u201cnoisy data.\u201d", "noisy data"],
  ["reworded", "noisy datasets", null],
  ["one word swapped", "tools people love", null],
  ["part of a word", "SQL", "SQL"],
  ["only inside another word", "Node", null],
  ["whole product name", "Node.js", "Node.js"],
  ["half of a joined word", "time", null],
  ["the joined word", "Real-time dashboards", "Real-time dashboards"],
  ["hours are terms, not work", "Part-time hours", null],
  ["called a plus", "Kubernetes", null],
  ["turned round by no", "MATLAB", null],
  ["turned round by don't", "a driving licence", null],
  ["two noes make a yes", "clean data", "clean data"],
  ["not required, after it", "Excel", null],
  ["C is not C++", "C", null],
  ["C++ is", "C++", "C++"],
  ["R beside a slash", "R", "R"],
  ["r without its capital", "r", null],
  ["runs into the next bullet", "tools people use What you'll need", null],
  ["runs over a semicolon", "Weak signals; large surveys", null],
  ["Welsh, with a circumflex", "diogelwch d\u0175r", "diogelwch d\u0175r"],
  ["Welsh typed with a joining accent", "Diogelwch dw\u0302r", "diogelwch d\u0175r"],
  ["Welsh without its accent", "diogelwch dwr", null],
  ["a letter left of an apostrophe", "t", null],
  ["their own name", "Larkhill Energy", null],
  ["the job's title", "Graduate data analyst", null],
  ["says nothing", "you will", null],
  ["seven words", "explain it to traders who trade power", null],
  ["empty", "", null],
  ["null", null, null],
  ["after a not that belongs elsewhere", "explain results to other teams", "explain results to other teams"],
  ["and later in the same line", "write reports", "write reports"],
  ["the not itself", "data they have not seen", "data they have not seen"],
  ["not only", "Tableau", "Tableau"],
  ["not only, but", "Power BI", "Power BI"],
  ["a list with no in front", "German", null],
  ["the end of that list", "Polish", null],
  ["markup", "<b>noisy data</b>", null],
  ["a pattern", "nois. data", null],
];

/** One sentence of an advert each, and a phrase out of it that is turned down, done by others, taught, or a term of the job. */
const NOT_ASKED: [advert: string, said: string][] = [
  ["We are moving from SQL to Python.", "SQL"],
  ["SQL is handled by our platform team.", "SQL"],
  ["SQL? We gave that up in 2019.", "SQL"],
  ["We gave up SQL in 2019.", "SQL"],
  ["SQL would be a waste of your time here.", "SQL"],
  ["We hate PowerPoint.", "PowerPoint"],
  ["We\u2019ll teach you SQL.", "SQL"],
  ["Training in SQL is given.", "SQL"],
  ["You will learn SQL.", "SQL"],
  ["Our competitors use machine learning.", "machine learning"],
  ["Aged 18 or over", "Aged 18"],
  ["Based in Leeds", "Leeds"],
  ["Based in Leeds", "Based in Leeds"],
  ["Closing date 3 May", "Closing date"],
];
for (const [advert, said] of NOT_ASKED) test(`not asked for: ${advert} ${said}`, () => expect(advertPhrase(advert, said)).toBeNull());

test("what the same kind of sentence does ask for is still found", () => {
  for (const [advert, said] of [["We are moving from SQL to Python.", "Python"], ["You will use machine learning and train models.", "machine learning"], ["Give talks to schools.", "talks to schools"]] as const) expect(advertPhrase(advert, said), advert).toBe(said);
});

for (const [name, said, want] of PHRASES) {
  test(`a phrase: ${name}`, () => {
    expect(advertPhrase(AD, said, JOB)).toBe(want);
  });
}

test("whatever is accepted is a slice of the advert", () => {
  const flat = AD.replace(/\s+/g, " ");
  const words = flat.split(" ");
  let took = 0;
  for (let i = 0; i < words.length; i++) {
    for (let k = 1; k <= 6 && i + k <= words.length; k++) {
      const got = advertPhrase(AD, words.slice(i, i + k).join(" "));
      if (got === null) continue;
      took++;
      expect(flat).toContain(got);
    }
  }
  expect(took).toBeGreaterThan(100);
  // Text of any kind, an advert of any kind.
  for (const odd of [null, undefined, "", "   ", "\u0000", "\ud800", "(", "[a-z]+", "a".repeat(5000)]) {
    expect(advertPhrase(AD, odd)).toBeNull();
    expect(advertPhrase(odd, "noisy data")).toBeNull();
  }
});

/** Really in the advert, and not to be printed: it turns the thing down, calls it optional, or means the person or the terms. */
const TRAPS: [advert: string, said: string][] = [
  ["Rather than machine learning, we use simple rules.", "machine learning"],
  ["We are moving away from Excel this year.", "Excel"],
  ["Instead of SQL you will use our own query tool.", "SQL"],
  ["The last person in this job ignored careful testing.", "careful testing"],
  ["We have little use for machine learning here.", "machine learning"],
  ["This role is less about machine learning than about clean data.", "machine learning"],
  ["Machine learning is a bonus, clean data is a must.", "Machine learning"],
  ["You must have the right to work in the UK.", "right to work in the UK"],
  ["We offer 25 days holiday and a competitive salary.", "competitive salary"],
  ["We welcome applicants with a disability.", "a disability"],
  ["Five years of commercial experience in forecasting.", "Five years of commercial experience"],
  ["A PhD in statistics is essential.", "PhD in statistics"],
  ["You should hold a full driving licence.", "full driving licence"],
  ["Excludes machine learning work.", "machine learning"],
  ["We avoid machine learning.", "machine learning"],
  ["Forget machine learning, this is a spreadsheet job.", "machine learning"],
  ["SQL is optional.", "SQL"],
  ["Don\u2019t worry if you lack SQL.", "SQL"],
  ["You do not have to know SQL.", "SQL"],
  ["Unlike other teams we rarely touch time series.", "time series"],
  ["Machine learning is not part of this job.", "Machine learning"],
  ["SQL isn\u2019t used here.", "SQL"],
  ["This job has no machine learning in it.", "machine learning"],
  ["Replace our old spreadsheets with SQL pipelines.", "spreadsheets"],
  ["Machine learning is looked after by another team.", "Machine learning"],
  ["Everything except time series.", "time series"],
  ["What you\u2019ll need\n\u2022 SQL\n\nNice to have\n\u2022 Rust\n\u2022 Kubernetes", "Kubernetes"],
  ["You won\u2019t:\n- Write production code\n- Fix bugs", "production code"],
  ["What we offer\n\u2022 Training in machine learning\n\u2022 Free fruit", "machine learning"],
  ["DESIRABLE\nTableau\nPower BI", "Power BI"],
  ["Pay is \u00a328,000 a year.", "\u00a328,000 a year"],
  ["We use\nneither Python\nnor R.", "Python"],
  ["A long line that the web page broke in two, where we have no use at all for\nPython in this team.", "Python"],
];
/** Beside them, phrases that must still pass. */
const FINE: [advert: string, said: string][] = [
  ["Replace our old spreadsheets with SQL pipelines.", "SQL pipelines"],
  ["Unlike most places, we test everything. Careful testing is the job.", "Careful testing"],
  ["What you\u2019ll need\n\u2022 SQL\n\nNice to have\n\u2022 Rust", "SQL"],
  ["Forecast demand\nClean data\nAnnual bonus\nPension", "Clean data"],
  ["You will own user experience design.", "user experience design"],
  ["You will do the month-end reporting.", "month-end reporting"],
  ["Build web applications.", "web applications"],
  ["Use e.g. SQL to clean data.", "clean data"],
  ["Cost-benefit analysis for new roads.", "Cost-benefit analysis"],
  ["Work with citizen science groups.", "citizen science"],
  ["It\u2019s not only spreadsheets here.", "spreadsheets"],
];

test("a thing the advert turns down, calls optional or offers is never printed", () => {
  expect(TRAPS.filter(([advert, said]) => advertPhrase(advert, said) !== null)).toEqual([]);
  expect(FINE.filter(([advert, said]) => advertPhrase(advert, said) !== said)).toEqual([]);
});

/** Whether two halves of a match share a word that means something. */
const SHARED: [name: string, line: string, others: string[], want: boolean][] = [
  ["a word and its other endings", "careful testing", ["Tested on an unseen winter"], true],
  ["through a skill", "large surveys", ["Trained on 160,000 galaxies", "Survey data"], true],
  ["nothing shared", "clean data", ["Typed up 208 sheets", "Interviews", "Spreadsheets"], false],
  ["only a common word", "large data sets", ["Typed up the data"], false],
  ["plain is not plan", "plain explanations", ["Built a one-page planner"], false],
  ["policy is not police", "policy analysis", ["Counted police reports"], false],
  ["police is", "police records", ["Counted police reports"], true],
  ["statistics and statistical", "statistical models", ["Statistics"], true],
  ["a number is no link", "24 hour support", ["Filmed 24 swings"], false],
  ["C++ is not C", "C++", ["C"], false],
  ["R is R", "R", ["Python", "R"], true],
];

test("a match is sure only when its halves share a word that means something", () => {
  for (const [name, line, others, want] of SHARED) expect(shares(line, others), name).toBe(want);
  expect(["forecasts", "forecasting", "forecast", "forecaster"].map(stem)).toEqual(Array(4).fill("forecast"));
  expect(["gas", "gases", "user", "users", "analysis", "analyse", "analytics"].map(stem)).toEqual(["gas", "gas", "user", "user", "analys", "analys", "analys"]);
});

const PROJECTS = {
  power: { title: "Forecast", steps: ["Cleaned five winters", "Tested on an unseen winter"], skills: ["Time series"], finding: "Error down from 4.1% to 2.6%" },
  rota: { title: "Planner", steps: [], skills: ["Spreadsheets"], finding: "Holidays bring 32 people" },
  bare: { title: "Poem", steps: [], skills: [] },
  sql: { title: "Shop", steps: ["Counted till receipts"], skills: ["SQL", "Excel"] },
};
const one = (id: string, asks: string, by: string) => pairsOf(AD, [{ id, asks, by }], PROJECTS, JOB)[0];
const none = (id: string) => ({ id, asks: null, by: null, sure: false });

test("an answer from the AI becomes a match only when both halves are true", () => {
  expect(one("power", "Next-day demand", "tested on an unseen winter")).toEqual({ id: "power", asks: "next\u2011day demand", by: "Tested on an unseen winter", sure: false });
  expect(one("power", "wind farms", "Tested on an unseen winter"), "a phrase made up").toEqual(none("power"));
  expect(one("sql", "wind farms", "Counted till receipts"), "a phrase made up, a skill both name").toEqual({ id: "sql", asks: "SQL", by: null, sure: true });
  expect(one("power", "clean data", "Won a prize"), "a step made up, and never the finding").toEqual(none("power"));
  expect(one("sql", "clean data", "Won a prize"), "a step made up, a skill both name").toEqual({ id: "sql", asks: "SQL", by: null, sure: true });
  expect(one("rota", "clean data", "Typed up the sheets"), "no steps, but a finding").toEqual(none("rota"));
  expect(one("power", "clean data", ""), "no step given").toEqual(none("power"));
  expect(one("bare", "clean data", "x"), "nothing to match").toEqual(none("bare"));
  expect(one("nobody", "clean data", "x"), "a project that isn't theirs").toEqual(none("nobody"));
  expect(pairsOf(AD, Array(5).fill({ id: "power", asks: "clean data", by: "Cleaned five winters" }), PROJECTS, JOB)).toHaveLength(4);
});

test("a stored match goes when its project no longer says it", () => {
  const picks = [{ exhbtId: "power", asks: "next\u2011day demand", by: "Tested on an unseen winter" }, { exhbtId: "sql", asks: "SQL" }, { exhbtId: "rota" }];
  expect(pairsNow(picks, PROJECTS)).toEqual([{ id: "power", asks: "next\u2011day demand", by: "Tested on an unseen winter", sure: false }, { id: "sql", asks: "SQL", by: null, sure: true }, none("rota")]);
  const edited = { ...PROJECTS, power: { ...PROJECTS.power, steps: ["Tested on the winter held back"] }, sql: { ...PROJECTS.sql, skills: ["Excel"] } };
  expect(pairsNow(picks, edited)).toEqual([none("power"), none("sql"), none("rota")]);
  expect(stillSays(["Tested on  the winter held back"], "tested on the winter held back")).toBe("Tested on  the winter held back");
  expect(stillSays(["Tested on the winter held back"], "Tested on an unseen winter")).toBeNull();
  expect(stillSays(["a"], null)).toBeNull();
});

test("the first two matches are printed when code is sure, and the student's answer wins", () => {
  const four: Match[] = [
    { id: "a", asks: "x", by: "x", sure: true },
    { id: "b", asks: "y", by: "y", sure: false },
    { id: "c", asks: "z", by: "z", sure: true },
    { id: "d", asks: null, by: null, sure: false },
  ];
  const shown = (yes?: Record<string, boolean | undefined>) => printed(four, yes).map((p) => p.id).join("");
  expect(shown()).toBe("a");
  expect(shown({ b: true, c: true, d: true })).toBe("abc");
  expect(shown({ a: false })).toBe("");
  expect(shown({ a: undefined })).toBe("a");
  expect(printed([{ id: "constructor", asks: "x", by: "x", sure: false }])).toEqual([]);
});

test("the sentence at the top holds two phrases, each once, in fourteen words", () => {
  const two = pairsOf(AD, [{ id: "power", asks: "clean data", by: "Cleaned five winters" }, { id: "sql", asks: "Clean data", by: "Counted till receipts" }], PROJECTS, JOB);
  expect(two.map((p) => p.asks)).toEqual(["clean data", "clean data"]);
  expect(opening(two)).toEqual({ start: "From your advert,", list: [two[0]] });
  expect(opening([{ asks: "clean data" }, { asks: "noisy data" }, { asks: "SQL" }]).list).toHaveLength(2);
  expect(opening([{ asks: "one two three four five six" }, { asks: "seven eight nine ten eleven twelve" }]).list).toHaveLength(1);
  expect(opening([{ asks: null }]).list).toEqual([]);
});

test("what no project shows is named only when none does", () => {
  expect(gapOf(AD, "Power BI", PROJECTS, JOB)).toBe("Power BI");
  expect(gapOf(AD, "SQL", PROJECTS, JOB)).toBeNull();
  expect(gapOf(AD, "Rust", PROJECTS, JOB)).toBeNull();
  expect(gapOf("You will query everything in SQL.", "query everything in SQL", { a: { steps: ["Wrote SQL once"] } })).toBeNull();
  expect(gapOf("You should hold a full driving licence.", "full driving licence", PROJECTS)).toBeNull();
});
