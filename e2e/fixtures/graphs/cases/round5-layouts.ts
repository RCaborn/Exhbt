import type { Copied } from "@/lib/graphs/plan";
import type { InFile } from "@/lib/graphs/read";
import { book, type Put, type Sheet } from "./book";
import { rng, type Rng } from "./round5-random";
import { copy, file, mean } from "./round5-ways";
/**
 * Tables the way students lay them out by hand. Every file here is made up for the test and none is a sample project. Each layout is
 * filled with new numbers again and again: the search has to find them, draw every person or month, and turn down each decoy.
 */
export const int = (r: Rng, a: number, b: number) => a + Math.floor(r() * (b - a + 1)),
  sd = (v: number[]) => {
    const m = mean(v);
    return Math.sqrt(v.reduce((s, x) => s + (x - m) ** 2, 0) / (v.length - 1));
  },
  middle = (v: number[]) => {
    const s = [...v].sort((a, b) => a - b),
      n = s.length;
    return n % 2 ? s[n >> 1]! : (s[n / 2 - 1]! + s[n / 2]!) / 2;
  },
  sum = (v: number[]) => v.reduce((a, b) => a + b, 0);
export const text = (name: string, rows: Put[][], by = ","): InFile =>
  file(
    name,
    rows
      .map((r) =>
        r
          .map((c) => {
            const s = c === null ? "" : typeof c === "object" ? String(c.v) : String(c);
            return s.includes(by) || /["\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
          })
          .join(by),
      )
      .join("\n"),
  );
/** So many people over so many answers, leaning to one that is told. */
export function lean(r: Rng, n: number, k: number, mid: number, wide: number): number[] {
  const out = new Array<number>(k).fill(0);
  for (let i = 0; i < n; i++) {
    let v = Math.round(mid + wide * Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r()));
    if (v < 0 || v >= k) v = int(r, 0, k - 1);
    out[v]!++;
  }
  return out;
}
export const spread = (n: number[], v: number[]) => n.flatMap((q, i) => new Array<number>(q).fill(v[i]!));
export type Case = {
  files: InFile[] | Promise<InFile[]>;
  copied: Copied;
  /** Readings there have to be. */ n: number;
  say: string;
  /** The write-up is among the files, with the table typed into it. */ typed?: boolean;
};
export const paper = (say: string) => file("write-up.md", `# My project\n\n${say}\n`);
/** The same layouts with the table typed into the write-up and no file beside it: those that are one plain CSV. */
export function typedIn(list: Record<string, (r: Rng) => Case>): Record<string, (r: Rng) => Case> {
  const rowsOf = (f: InFile) =>
      new TextDecoder()
        .decode(f.bytes)
        .split("\n")
        .map((l) => l.split(",")),
    plain = (q: Case): q is Case & { files: InFile[] } =>
      Array.isArray(q.files) && q.files.length === 1 && /\.csv$/.test(q.files[0]!.name) && !/[";]/.test(new TextDecoder().decode(q.files[0]!.bytes));
  return Object.fromEntries(
    Object.entries(list)
      .filter(([, make]) => plain(make(rng(3))))
      .map(([name, make]) => [
        `${name}, typed into the write-up`,
        (r: Rng): Case => {
          const q = make(r) as Case & { files: InFile[] },
            rows = rowsOf(q.files[0]!).filter((v) => v.some((c) => c.trim())),
            i = rows.findIndex((v) => v.filter((c) => c.trim()).length > 1),
            W = Math.max(...rows.map((v) => v.length)),
            line = (v: string[]) => `| ${Array.from({ length: W }, (_, k) => v[k] ?? "").join(" | ")} |`;
          return {
            ...q,
            typed: true,
            files: [
              paper(
                [
                  q.say,
                  ...rows.slice(0, i).map((v) => v.join(" ").trim()),
                  [line(rows[i]!), line(Array.from({ length: W }, () => "---")), ...rows.slice(i + 1).map(line)].join("\n"),
                ].join("\n\n"),
              ),
            ],
          };
        },
      ]),
  );
}
export const f2 = (v: number) => v.toFixed(2),
  f1 = (v: number) => v.toFixed(1);

/* ---------------- how many gave each answer ---------------- */

export const TALLIES: Record<string, (r: Rng) => Case> = {
  "answers down the side, with n and mean under them": (r) => {
    const V = [1, 2, 3, 4, 5],
      a = lean(r, int(r, 26, 60), 5, 2, 1.1),
      b = lean(r, int(r, 26, 60), 5, 2.8, 1),
      A = spread(a, V),
      B = spread(b, V);
    return {
      files: [
        text("confidence.csv", [
          ["Confidence (1-5)", "Before workshop", "After workshop"],
          ...V.map((v, i) => [v, a[i]!, b[i]!]),
          ["n", A.length, B.length],
          ["Mean", f2(mean(A)), f2(mean(B))],
        ]),
      ],
      copied: copy({
        kind: "pairs",
        measure: "Mean confidence",
        rows: [["All students", [mean(A), mean(B)]]],
        across: ["Before workshop", "After workshop"],
        dp: 2,
      }),
      n: A.length + B.length,
      say: `Mean confidence went from ${f2(mean(A))} to ${f2(mean(B))}.`,
    };
  },
  "a title, sizes, blanks for none, totals both ways": (r) => {
    const V = [3, 4, 5, 6, 7, 8],
      a = lean(r, int(r, 30, 70), 6, 1.6, 1.2),
      b = lean(r, int(r, 30, 70), 6, 3.2, 1.2),
      A = spread(a, V),
      B = spread(b, V);
    return {
      files: book("shoes.xlsx", [
        {
          name: "Survey",
          merged: ["A1:D1"],
          rows: [
            ["Shoe sizes in our school", null, null, null],
            [null],
            ["Shoe size", "Year 7", "Year 10", "Total"],
            ...V.map((v, i): Put[] => [v, a[i] || null, b[i] || null, a[i]! + b[i]!]),
            ["Total", A.length, B.length, A.length + B.length],
          ],
        },
      ]).then((q) => [q]),
      copied: copy({
        kind: "dots",
        measure: "Average shoe size",
        rows: [
          ["Year 7", [mean(A)]],
          ["Year 10", [mean(B)]],
        ],
        rowIs: "year group",
        dp: 2,
      }),
      n: A.length + B.length,
      say: "I asked two year groups for their shoe size.",
    };
  },
  "answers across the top with words at the ends": (r) => {
    const V = [1, 2, 3, 4, 5],
      G = ["Quiet room", "Music", "Café noise"],
      c = G.map((_, i) => lean(r, int(r, 24, 50), 5, 1.4 + i * 0.7, 1)),
      L = c.map((q) => spread(q, V));
    return {
      files: [
        text("focus ratings.csv", [
          ["How well could you focus?"],
          ["Condition", "1 (not at all)", "2", "3", "4", "5 (completely)", "n", "Mean", "SD"],
          ...G.map((g, i): Put[] => [g, ...c[i]!, L[i]!.length, f2(mean(L[i]!)), f2(sd(L[i]!))]),
        ]),
      ],
      copied: copy({
        kind: "dots",
        measure: "Mean focus rating",
        rows: G.map((g, i) => [g, [mean(L[i]!)]] as [string, number[]]),
        rowIs: "condition",
        dp: 2,
      }),
      n: sum(L.map((q) => q.length)),
      say: "Each person rated one condition.",
    };
  },
  "answers in words, where the mean proves 1 to 5": (r) => {
    const W = ["Strongly disagree", "Disagree", "Neutral", "Agree", "Strongly agree"],
      V = [1, 2, 3, 4, 5],
      a = lean(r, int(r, 34, 70), 5, 1.8, 1.1),
      b = lean(r, int(r, 34, 70), 5, 2.9, 1),
      A = spread(a, V),
      B = spread(b, V);
    return {
      files: book("opinions.xlsx", [
        {
          name: "Q4",
          rows: [
            ["Q4. The library feels safe", null, null],
            ["Answer", "Before the refit", "After the refit"],
            ...W.map((w, i): Put[] => [w, a[i]!, b[i]!]),
            ["Total", A.length, B.length],
          ],
        },
      ]).then((q) => [q]),
      copied: copy({
        kind: "pairs",
        measure: "Mean agreement",
        rows: [["The library feels safe", [mean(A), mean(B)]]],
        across: ["Before the refit", "After the refit"],
        dp: 2,
      }),
      n: A.length + B.length,
      say: `Agreement rose from ${f2(mean(A))} (SD = ${f2(sd(A))}) to ${f2(mean(B))} (SD = ${f2(sd(B))}).`,
    };
  },
  "a sheet for each group": (r) => {
    const V = [0, 1, 2, 3, 4, 5, 6],
      a = lean(r, int(r, 28, 60), 7, 2.4, 1.5),
      b = lean(r, int(r, 28, 60), 7, 3.9, 1.4),
      A = spread(a, V),
      B = spread(b, V),
      one = (name: string, c: number[]): Sheet => ({
        name,
        rows: [["Quiz score", "Pupils"], ...V.map((v, i): Put[] => [v, c[i]!]), ["Total", sum(c)]],
      });
    return {
      files: book("quiz.xlsx", [one("Autumn", a), one("Spring", b)]).then((q) => [q]),
      copied: copy({
        kind: "dots",
        measure: "Mean quiz score",
        rows: [
          ["Autumn", [mean(A)]],
          ["Spring", [mean(B)]],
        ],
        rowIs: "term",
        dp: 2,
      }),
      n: A.length + B.length,
      say: "The same quiz was set twice.",
    };
  },
  "two rows of headings, merged": (r) => {
    const V = [1, 2, 3, 4, 5, 6, 7],
      c = [2.2, 3.4, 2.6, 4.2].map((m) => lean(r, int(r, 18, 36), 7, m, 1.4)),
      L = c.map((q) => spread(q, V));
    return {
      files: book("mood.xlsx", [
        {
          name: "Tally",
          merged: ["B1:C1", "D1:E1"],
          rows: [
            [null, "Morning walk", null, "No walk", null],
            ["Mood score", "Start", "End", "Start", "End"],
            ...V.map((v, i): Put[] => [v, ...c.map((q) => q[i]!)]),
          ],
        },
      ]).then((q) => [q]),
      copied: copy({
        kind: "pairs",
        measure: "Mean mood score",
        rows: [
          ["Morning walk", [mean(L[0]!), mean(L[1]!)]],
          ["No walk", [mean(L[2]!), mean(L[3]!)]],
        ],
        across: ["Start", "End"],
        dp: 2,
      }),
      n: sum(L.map((q) => q.length)),
      say: "Everyone gave a score from 1 to 7 twice.",
    };
  },
  "a frequency table with its working columns": (r) => {
    const V = [0, 1, 2, 3, 4, 5],
      a = lean(r, int(r, 34, 60), 6, 1.6, 1.1),
      b = lean(r, int(r, 34, 60), 6, 2.7, 1.2),
      A = spread(a, V),
      B = spread(b, V),
      part = (name: string, c: number[]): Put[][] => {
        let run = 0;
        return [
          [name],
          ["Goals (x)", "Matches (f)", "fx", "Cumulative frequency"],
          ...V.map((v, i): Put[] => [v, c[i]!, v * c[i]!, (run += c[i]!)]),
          ["Total", sum(c), sum(c.map((q, i) => q * V[i]!)), null],
          [null],
        ];
      };
    return {
      files: book("goals.xlsx", [{ name: "Goals", rows: [...part("Home", a), ...part("Away", b)] }]).then((q) => [q]),
      copied: copy({
        kind: "dots",
        measure: "Mean goals a match",
        rows: [
          ["Home", [mean(A)]],
          ["Away", [mean(B)]],
        ],
        rowIs: "ground",
        dp: 2,
      }),
      n: A.length + B.length,
      say: "I counted the goals in every match of the season.",
    };
  },
  "two tallies side by side under their own titles": (r) => {
    const V = [1, 2, 3, 4, 5],
      a = lean(r, int(r, 34, 70), 5, 1.7, 1),
      b = lean(r, int(r, 34, 70), 5, 2.6, 1.1),
      A = spread(a, V),
      B = spread(b, V);
    return {
      files: book("cafe.xlsx", [
        {
          name: "Ratings",
          rows: [
            ["Old menu", null, null, "New menu", null],
            ["Rating", "Customers", null, "Rating", "Customers"],
            ...V.map((v, i): Put[] => [v, a[i]!, null, v, b[i]!]),
          ],
        },
      ]).then((q) => [q]),
      copied: copy({ kind: "pairs", measure: "Average rating", rows: [["Customers", [mean(A), mean(B)]]], across: ["Old menu", "New menu"], dp: 2 }),
      n: A.length + B.length,
      say: "Customers put a token in one of five jars.",
    };
  },
  "a share of three groups, agree and strongly agree": (r) => {
    const W = ["Strongly agree", "Agree", "Neither agree nor disagree", "Disagree", "Strongly disagree"],
      G = ["Year 1", "Year 2", "Year 3"],
      c = [1.2, 1.9, 2.6].map((m) => lean(r, int(r, 40, 65), 5, m, 1.1)),
      p = c.map((q) => (100 * (q[0]! + q[1]!)) / sum(q));
    return {
      files: [
        text("timetable survey.csv", [
          ["The new timetable suits me"],
          [],
          ["", ...G],
          ...W.map((w, i): Put[] => [w, ...c.map((q) => q[i]!)]),
          ["Total", ...c.map(sum)],
        ]),
      ],
      copied: copy({
        kind: "dots",
        measure: "Agree or strongly agree",
        unit: "%",
        rows: G.map((g, i) => [g, [p[i]!]] as [string, number[]]),
        rowIs: "year",
        dp: 0,
      }),
      n: sum(c.map(sum)),
      say: `Out of ${sum(c[0]!)} first years, ${c[0]![0]! + c[0]![1]!} agreed or strongly agreed.`,
    };
  },
  "a share of numbers: 4 or 5 out of 5": (r) => {
    const G = ["Bus", "Bike", "Walk", "Car"],
      c = [1.6, 2.6, 2.9, 2].map((m) => lean(r, int(r, 34, 49), 5, m, 1)),
      p = c.map((q) => (100 * (q[3]! + q[4]!)) / sum(q));
    return {
      files: [
        text("commute.csv", [["How do you travel?", "1", "2", "3", "4", "5", "Replies"], ...G.map((g, i): Put[] => [g, ...c[i]!, sum(c[i]!)])]),
      ],
      copied: copy({
        kind: "dots",
        measure: "Rated their journey 4 or 5",
        unit: "%",
        rows: G.map((g, i) => [g, [p[i]!]] as [string, number[]]),
        rowIs: "travel",
        dp: 0,
      }),
      n: sum(c.map(sum)),
      say: "People rated their journey from 1 to 5.",
    };
  },
  "parts named in the first column": (r) => {
    const V = [1, 2, 3, 4, 5],
      a = lean(r, int(r, 30, 60), 5, 2.9, 1),
      b = lean(r, int(r, 30, 60), 5, 1.8, 1.1),
      A = spread(a, V),
      B = spread(b, V);
    return {
      files: [
        text("sleep.csv", [
          ["Sleep quality", "Number of people"],
          ["Weeknights"],
          ...V.map((v, i): Put[] => [v, a[i]!]),
          ["Weekends"],
          ...V.map((v, i): Put[] => [v, b[i]!]),
        ]),
      ],
      copied: copy({
        kind: "dots",
        measure: "Mean sleep quality",
        rows: [
          ["Weeknights", [mean(B) * 0 + mean(A)]],
          ["Weekends", [mean(B)]],
        ],
        rowIs: "night",
        dp: 2,
      }),
      n: A.length + B.length,
      say: "People rated their sleep from 1 to 5.",
    };
  },
  "semicolons, and halves for answers": (r) => {
    const V = [0, 0.5, 1, 1.5, 2, 2.5, 3],
      a = lean(r, int(r, 30, 60), 7, 2.4, 1.3),
      b = lean(r, int(r, 30, 60), 7, 3.6, 1.3),
      A = spread(a, V),
      B = spread(b, V);
    return {
      files: [text("wait.csv", [["Minutes late", "Bus", "Tram"], ...V.map((v, i): Put[] => [String(v).replace(".", ","), a[i]!, b[i]!])], ";")],
      copied: copy({
        kind: "dots",
        measure: "Mean minutes late",
        unit: "min",
        rows: [
          ["Bus", [mean(A)]],
          ["Tram", [mean(B)]],
        ],
        rowIs: "transport",
        dp: 2,
      }),
      n: A.length + B.length,
      say: "I stood at the stop with a stopwatch.",
    };
  },
  "notes over the table, no answer left out, a second question under it": (r) => {
    const V = [1, 2, 3, 4, 5, 6, 7],
      a = lean(r, int(r, 26, 50), 7, 4.4, 1.2),
      b = lean(r, int(r, 26, 50), 7, 3.1, 1.4),
      A = spread(a, V),
      B = spread(b, V),
      na = int(r, 1, 4),
      nb = int(r, 1, 4);
    return {
      files: book("trust.xlsx", [
        {
          name: "Results",
          rows: [
            ["Typed up from the paper forms on 3 March"],
            ["One form had no page 2"],
            [null],
            ["How far do you trust this advert? (1-7)", "Named author", "No author"],
            ...V.map((v, i): Put[] => [i === 0 ? "1 (not at all)" : i === 6 ? "7 (completely)" : v, a[i]!, b[i]!]),
            ["No answer", na, nb],
            ["N", A.length + na, B.length + nb],
            ["Mean", f2(mean(A)), f2(mean(B))],
            ["SD", f2(sd(A)), f2(sd(B))],
            [null],
            ["Noticed the author", 21, 2],
          ],
        },
      ]).then((q) => [q]),
      copied: copy({
        kind: "dots",
        measure: "Mean trust",
        rows: [
          ["Named author", [mean(A)]],
          ["No author", [mean(B)]],
        ],
        rowIs: "advert",
        dp: 2,
      }),
      n: A.length + B.length,
      say: `Trust was higher with a name (M = ${f2(mean(A))}, SD = ${f2(sd(A))}) than without (M = ${f2(mean(B))}, SD = ${f2(sd(B))}).`,
    };
  },
};

/* ---------------- months, trials or people across the top ---------------- */

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  FROM_APR = [...MON.slice(3), ...MON.slice(0, 3)];
export const g1 = (r: Rng) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
const rate = (a: number[], b: number[], k: number) => (k * sum(a)) / sum(b);
export const SIDE: Record<string, (r: Rng) => Case> = {
  "months under two headings, totals across and down, a second row of headings": (r) => {
    const loans = MON.map(() => int(r, 700, 1400)),
      late = loans.map((v, i) => Math.round(v * (i < 6 ? 0.061 : 0.038) + 7 * g1(r))),
      half = (v: number[], k: number) => v.slice(k * 6, k * 6 + 6);
    return {
      files: [
        text("library.csv", [
          ["Library loans 2025"],
          ["", "Desk only", "", "", "", "", "", "Self-service", "", "", "", "", "", ""],
          ["", ...MON, "Year"],
          ["Loans", ...loans, sum(loans)],
          ["Late returns", ...late.map((v, i) => (i === 2 ? `${v}*` : v)), sum(late)],
          ["Late per 100 loans", ...late.map((v, i) => f1((100 * v) / loans[i]!)), f1(rate(late, loans, 100))],
          [],
          ["* one book went missing"],
        ]),
      ],
      copied: copy({
        kind: "pairs",
        measure: "Late returns per 100 loans",
        rows: [["Late returns", [rate(half(late, 0), half(loans, 0), 100), rate(half(late, 1), half(loans, 1), 100)]]],
        across: ["Desk only", "Self-service"],
        dp: 2,
      }),
      n: 12,
      say: "The self-service desk opened in July.",
    };
  },
  "weeks across, what was measured down the side, merged headings": (r) => {
    const W = Array.from({ length: 10 }, (_, i) => `Week ${i + 1}`),
      v = W.map(() => int(r, 180, 320)),
      t = v.map((q, i) => Math.round((q * (i < 5 ? 3.1 : 3.9) + 40 * g1(r)) * 100) / 100);
    return {
      files: book("tuck shop.xlsx", [
        {
          name: "Takings",
          merged: ["B2:F2", "G2:K2"],
          rows: [
            ["Tuck shop, spring term"],
            ["", "Old layout", null, null, null, null, "New layout", null, null, null, null, null],
            ["", ...W, "Total"],
            ["Customers", ...v, sum(v)],
            ["Takings (£)", ...t, Math.round(sum(t) * 100) / 100],
            ["Weather", ...W.map((_, i) => (i % 3 ? "dry" : "wet")), null],
          ],
        },
      ]).then((q) => [q]),
      copied: copy({
        kind: "pairs",
        measure: "Mean weekly takings",
        unit: "£",
        rows: [["Tuck shop", [mean(t.slice(0, 5)), mean(t.slice(5))]]],
        across: ["Old layout", "New layout"],
        dp: 2,
      }),
      n: 10,
      say: "We moved the shelves after half term.",
    };
  },
  "goes across, things down the side, a mean at the end": (r) => {
    const T = ["Newspaper", "Bubble wrap", "Foam", "Egg box"],
      v = T.map((_, i) => Array.from({ length: 6 }, () => Math.round((34 + i * 9 + 4 * g1(r)) * 10) / 10));
    return {
      files: [
        text("egg drop.csv", [
          ["Packaging", ...[1, 2, 3, 4, 5, 6].map((k) => `Drop ${k}`), "Average"],
          ...T.map((t, i): Put[] => [t, ...v[i]!, f1(mean(v[i]!))]),
        ]),
      ],
      copied: copy({
        kind: "dots",
        measure: "Average height it survived",
        unit: "cm",
        rows: T.map((t, i) => [t, [mean(v[i]!)]] as [string, number[]]),
        rowIs: "packaging",
        dp: 1,
      }),
      n: 24,
      say: "Each packaging was dropped six times.",
    };
  },
  "people across, before and after down the side": (r) => {
    const P = Array.from({ length: 12 }, (_, i) => `P${i + 1}`),
      a = P.map(() => Math.round(70 + 8 * g1(r))),
      b = a.map((q) => Math.round(q + 31 + 9 * g1(r)));
    return {
      files: book("pulse.xlsx", [
        {
          name: "Sheet1",
          rows: [
            ["", ...P, "Mean", "SD"],
            ["Resting pulse (bpm)", ...a, f1(mean(a)), f1(sd(a))],
            ["After stairs (bpm)", ...b, f1(mean(b)), f1(sd(b))],
          ],
        },
      ]).then((q) => [q]),
      copied: copy({
        kind: "dots",
        measure: "Mean pulse",
        unit: "bpm",
        rows: [
          ["Resting", [mean(a)]],
          ["After stairs", [mean(b)]],
        ],
        rowIs: "state",
        dp: 1,
      }),
      n: 24,
      say: "Twelve people climbed four flights.",
    };
  },
  "people across in two groups": (r) => {
    const P = Array.from({ length: 20 }, (_, i) => `S${i + 1}`),
      v = P.map((_, i) => Math.round((i < 10 ? 11 : 14) + 2.6 * g1(r))),
      t = P.map(() => int(r, 40, 95));
    return {
      files: [
        text("words.csv", [
          ["", "Silence", ...new Array<string>(9).fill(""), "Music", ...new Array<string>(9).fill("")],
          ["Person", ...P],
          ["Words recalled", ...v],
          ["Seconds taken", ...t],
        ]),
      ],
      copied: copy({
        kind: "dots",
        measure: "Mean words recalled",
        rows: [
          ["Silence", [mean(v.slice(0, 10))]],
          ["Music", [mean(v.slice(10))]],
        ],
        rowIs: "condition",
        dp: 1,
      }),
      n: 20,
      say: `People in silence recalled ${f1(mean(v.slice(0, 10)))} words (SD ${f1(sd(v.slice(0, 10)))}) and people with music ${f1(mean(v.slice(10)))} (SD ${f1(sd(v.slice(10)))}).`,
    };
  },
  "years across, a rate for each stretch of years": (r) => {
    const Y = Array.from({ length: 10 }, (_, i) => 2015 + i),
      cars = Y.map((_, i) => 21000 + i * 400 + int(r, 0, 900)),
      hits = cars.map((v, i) => Math.round(v * (i < 5 ? 0.0052 : 0.0034) + 6 * g1(r)));
    return {
      files: [text("crossing.csv", [["Oak Road crossing"], [], ["", ...Y], ["Cars counted", ...cars], ["Near misses", ...hits]])],
      copied: copy({
        kind: "pairs",
        measure: "Near misses per 1,000 cars",
        rows: [["Oak Road", [rate(hits.slice(0, 5), cars.slice(0, 5), 1000), rate(hits.slice(5), cars.slice(5), 1000)]]],
        across: ["2015 to 2019", "2020 to 2024"],
        dp: 2,
      }),
      n: 10,
      say: "The crossing got its lights in 2020.",
    };
  },
  "a part of the page for each site, the same rows in both": (r) => {
    const S = ["Hill Road", "Quayside"],
      v = S.map(() => MON.slice(0, 8).map(() => int(r, 300, 900))),
      c = v.map((q, k) => q.map((x) => Math.max(2, Math.round(x * (k ? 0.03 : 0.052) + 3 * g1(r)))));
    return {
      files: book("clinic.xlsx", [
        {
          name: "Jan-Aug",
          rows: [
            ["", ...MON.slice(0, 8), "Total"],
            ...S.flatMap((s, k): Put[][] => [[s.toUpperCase()], ["Appointments", ...v[k]!, sum(v[k]!)], ["Missed", ...c[k]!, sum(c[k]!)]]),
          ],
        },
      ]).then((q) => [q]),
      copied: copy({
        kind: "dots",
        measure: "Missed appointments",
        unit: "%",
        rows: S.map((s, k) => [s, [rate(c[k]!, v[k]!, 100)]] as [string, number[]]),
        rowIs: "clinic",
        dp: 2,
      }),
      n: 16,
      say: "Both clinics send the same reminder.",
    };
  },
  "two columns of names, months across": (r) => {
    const S = ["North gate", "South gate"],
      M = MON.slice(2, 11),
      v = S.map((_, k) => M.map(() => Math.round((k ? 41 : 52) + 7 * g1(r)))),
      q2 = S.map(() => M.map(() => int(r, 2, 9)));
    return {
      files: [
        text("gates.csv", [
          ["Gate", "Measure", ...M, "Average"],
          ...S.flatMap((s, k): Put[][] => [
            [s, "Queue (people)", ...v[k]!, f1(mean(v[k]!))],
            ["", "Staff on", ...q2[k]!, f1(mean(q2[k]!))],
          ]),
        ]),
      ],
      copied: copy({ kind: "dots", measure: "Average queue", rows: S.map((s, k) => [s, [mean(v[k]!)]] as [string, number[]]), rowIs: "gate", dp: 1 }),
      n: 18,
      say: "Queues were counted at noon on the first Saturday of the month.",
    };
  },
  "halves named only in the write-up": (r) => {
    const v = FROM_APR.map((_, i) => Math.round(((i < 6 ? 4.4 : 2.9) + 0.7 * g1(r)) * 10) / 10),
      h = FROM_APR.map(() => int(r, 80, 200));
    return {
      files: [
        text("waiting.csv", [
          ["2024-25", ...FROM_APR],
          ["Mean wait (days)", ...v],
          ["Referrals", ...h],
        ]),
      ],
      copied: copy({
        kind: "pairs",
        measure: "Average wait",
        unit: "days",
        rows: [["Clinic", [mean(v.slice(0, 6)), mean(v.slice(6))]]],
        across: ["April to September", "October to March"],
        dp: 2,
      }),
      n: 12,
      say: "Phone triage began in October.",
    };
  },
  "goes under two headings, people down the side": (r) => {
    const P = ["Ana", "Ben", "Cal", "Dee", "Eli", "Fay"],
      v = P.map(() => {
        const b = 0.31 + 0.02 * g1(r);
        return [0, 1, 2, 3, 4, 5].map((k) => Math.round((b - (k > 2 ? 0.035 : 0) + 0.012 * g1(r)) * 1000) / 1000);
      }),
      of = (a: number) => v.flatMap((q) => q.slice(a, a + 3));
    return {
      files: book("reaction.xlsx", [
        {
          name: "Times",
          merged: ["B1:D1", "E1:G1"],
          rows: [["", "Before coffee", null, null, "After coffee", null, null], ["Name", 1, 2, 3, 1, 2, 3], ...P.map((p, i): Put[] => [p, ...v[i]!])],
        },
      ]).then((q) => [q]),
      copied: copy({
        kind: "pairs",
        measure: "Mean reaction time",
        unit: "s",
        rows: [["All six", [mean(of(0)), mean(of(3))]]],
        across: ["Before coffee", "After coffee"],
        dp: 3,
      }),
      n: 36,
      say: "Six friends each took three goes before and after coffee.",
    };
  },
};

/* ---------------- several tables on one sheet ---------------- */

export const some = (r: Rng, n: number, mid: number, wide: number, dp = 0) =>
    Array.from({ length: n }, () => Number((mid + wide * g1(r)).toFixed(dp))),
  blank: Put[] = [null];
/** Rows of one table beside another's, the shorter one ending in empty cells. */
export const besides = (a: Put[][], b: Put[][], gap = 1): Put[][] => {
  const w = Math.max(...a.map((q) => q.length)),
    v = Math.max(...b.map((q) => q.length));
  return Array.from({ length: Math.max(a.length, b.length) }, (_, i) => [
    ...Array.from({ length: w }, (_, c) => a[i]?.[c] ?? null),
    ...new Array<Put>(gap).fill(null),
    ...Array.from({ length: v }, (_, c) => b[i]?.[c] ?? null),
  ]);
};
export const BLOCKS: Record<string, (r: Rng) => Case> = {
  "two tables beside each other, a title over each": (r) => {
    const a = some(r, 14, 21, 3),
      b = some(r, 14, 27, 3),
      t = (name: string, v: number[]): Put[][] => [[name], ["Sheet no.", "Drops held"], ...v.map((q, i): Put[] => [i + 1, q])];
    return {
      files: book("kitchen roll.xlsx", [{ name: "Results", rows: besides(t("Own brand", a), t("Big brand", b)) }]).then((q) => [q]),
      copied: copy({
        kind: "dots",
        measure: "Mean drops held",
        rows: [
          ["Own brand", [mean(a)]],
          ["Big brand", [mean(b)]],
        ],
        rowIs: "brand",
        dp: 2,
      }),
      n: 28,
      say: "Drops were added one at a time until the sheet dripped.",
    };
  },
  "one under the other with a blank row between": (r) => {
    const a = some(r, 12, 14, 2.4, 1),
      b = some(r, 15, 19, 2.4, 1),
      t = (name: string, v: number[]): Put[][] => [[name], ["Plant", "Height (cm)"], ...v.map((q, i): Put[] => [`${name[0]}${i + 1}`, q])];
    return {
      files: [text("beans.csv", [...t("Shaded bed", a), [], ...t("Sunny bed", b)])],
      copied: copy({
        kind: "dots",
        measure: "Mean height",
        unit: "cm",
        rows: [
          ["Shaded bed", [mean(a)]],
          ["Sunny bed", [mean(b)]],
        ],
        rowIs: "bed",
        dp: 2,
      }),
      n: 27,
      say: "All the beans were sown on the same day.",
    };
  },
  "a kit list first, the results under it": (r) => {
    const a = some(r, 11, 31.4, 1.6, 2),
      b = some(r, 12, 29.2, 1.6, 2),
      all = [...a.map((v): [string, number] => ["Trainers", v]), ...b.map((v): [string, number] => ["Spikes", v])].sort(() => r() - 0.5);
    return {
      files: book("sprint.xlsx", [
        {
          name: "Sheet1",
          rows: [
            ["Kit"],
            ["Item", "Cost (£)"],
            ["Stopwatch", 6.5],
            ["Cones", 4],
            ["Tape measure", 9.99],
            blank,
            ["Results"],
            ["Run", "Shoes", "Time (s)"],
            ...all.map(([s, v], i): Put[] => [i + 1, s, v]),
          ],
        },
      ]).then((q) => [q]),
      copied: copy({
        kind: "dots",
        measure: "Average time",
        unit: "s",
        rows: [
          ["Trainers", [mean(a)]],
          ["Spikes", [mean(b)]],
        ],
        rowIs: "shoes",
        dp: 2,
      }),
      n: 23,
      say: "Each run was 200 m on the same track.",
    };
  },
  "readings beside their own means": (r) => {
    const a = some(r, 12, 62, 7),
      b = some(r, 12, 70, 7),
      rows: Put[][] = [["Group", "Score"], ...a.map((v): Put[] => ["Notes by hand", v]), ...b.map((v): Put[] => ["Notes typed", v])];
    return {
      files: book("notes.xlsx", [
        {
          name: "Data",
          rows: besides(
            rows,
            [
              ["", "Mean", "SD"],
              ["Notes by hand", f2(mean(a)), f2(sd(a))],
              ["Notes typed", f2(mean(b)), f2(sd(b))],
            ],
            2,
          ),
        },
      ]).then((q) => [q]),
      copied: copy({
        kind: "dots",
        measure: "Mean score",
        rows: [
          ["Notes by hand", [mean(a)]],
          ["Notes typed", [mean(b)]],
        ],
        rowIs: "group",
        dp: 2,
      }),
      n: 24,
      say: "Everyone sat the same quiz a week later.",
    };
  },
  "three tables with the headings said again and no blank rows": (r) => {
    const R = ["Canal path", "High Street", "Ring road"],
      v = R.map((_, i) => some(r, 9, 17 + i * 4, 1.8));
    return {
      files: [
        text(
          "cycling.csv",
          R.flatMap((n, i): Put[][] => [[n, ""], ["Day", "Minutes"], ...v[i]!.map((q, k): Put[] => [k + 1, q])]),
        ),
      ],
      copied: copy({
        kind: "dots",
        measure: "Average ride",
        unit: "minutes",
        rows: R.map((n, i) => [n, [mean(v[i]!)]] as [string, number[]]),
        rowIs: "route",
        dp: 1,
      }),
      n: 27,
      say: "I rode each way for nine school days.",
    };
  },
  "means on top, readings below, a note between": (r) => {
    const a = some(r, 13, 41, 6),
      b = some(r, 13, 55, 6),
      n = [...a.map((v): Put[] => ["Paper", v]), ...b.map((v): Put[] => ["Pasta", v])];
    return {
      files: [
        text("straws.csv", [
          ["", "Mean", "SD"],
          ["Paper", f1(mean(a)), f1(sd(a))],
          ["Pasta", f1(mean(b)), f1(sd(b))],
          [],
          ["Every straw stood in water at 20 degrees until it bent.", ""],
          [],
          ["Straw", "Minutes until it bent"],
          ...n,
        ]),
      ],
      copied: copy({
        kind: "dots",
        measure: "Mean time until it bent",
        unit: "minutes",
        rows: [
          ["Paper", [mean(a)]],
          ["Pasta", [mean(b)]],
        ],
        rowIs: "straw",
        dp: 1,
      }),
      n: 26,
      say: "Paper straws were the cheapest.",
    };
  },
  "beside each other, one longer, names of their own": (r) => {
    const a = some(r, 11, 7.1, 1.1, 1),
      b = some(r, 17, 8.3, 1.1, 1),
      t = (name: string, v: number[], id: string): Put[][] => [
        [name, null],
        ["Pupil", "Hours slept"],
        ...v.map((q, i): Put[] => [`${id}${i + 1}`, q]),
        [null, null],
        ["Mean", f2(mean(v))],
      ];
    return {
      files: book("sleep diary.xlsx", [
        {
          name: "Diary",
          rows: [["Sleep diary, one night each"], blank, ...besides(t("Phone in the bedroom", a, "A"), t("Phone left downstairs", b, "B"))],
        },
      ]).then((q) => [q]),
      copied: copy({
        kind: "dots",
        measure: "Mean hours slept",
        rows: [
          ["Phone in the bedroom", [mean(a)]],
          ["Phone left downstairs", [mean(b)]],
        ],
        rowIs: "where the phone was",
        dp: 2,
      }),
      n: 28,
      say: "Everyone filled the diary in the next morning.",
    };
  },
  "two tables on each of two sheets": (r) => {
    const v = [
        [52, 6],
        [51, 6],
        [54, 6],
        [63, 6],
      ].map(([m, s]) => some(r, 12, m!, s!)),
      t = (name: string, q: number[]): Put[][] => [[name], ["Name", "Score"], ...q.map((x, i): Put[] => [`${name[0]}${i + 1}`, x])],
      sheet = (name: string, a: number[], b: number[]): Sheet => ({ name, rows: besides(t("Control", a), t("Practice", b)) });
    return {
      files: book("spelling.xlsx", [sheet("Week 1", v[0]!, v[1]!), sheet("Week 6", v[2]!, v[3]!)]).then((q) => [q]),
      copied: copy({
        kind: "pairs",
        measure: "Mean score",
        rows: [
          ["Control", [mean(v[0]!), mean(v[2]!)]],
          ["Practice", [mean(v[1]!), mean(v[3]!)]],
        ],
        across: ["Week 1", "Week 6"],
        dp: 1,
      }),
      n: 48,
      say: "Half the class practised for ten minutes a day.",
    };
  },
  "a second table under the first with other headings and no title": (r) => {
    const a = some(r, 10, 18, 2.2, 1),
      b = some(r, 10, 24, 2.2, 1);
    return {
      files: [
        text("magnets.csv", [
          ["Magnet", "Mass (g)", "Cost (p)"],
          ["Bar", 21, 40],
          ["Ring", 34, 55],
          ["Horseshoe", 48, 90],
          ["Button", 9, 25],
          [],
          ["Magnet", "Go", "Distance (mm)"],
          ...a.map((v, i): Put[] => ["Bar", i + 1, v]),
          ...b.map((v, i): Put[] => ["Ring", i + 1, v]),
        ]),
      ],
      copied: copy({
        kind: "dots",
        measure: "Mean distance",
        unit: "mm",
        rows: [
          ["Bar", [mean(a)]],
          ["Ring", [mean(b)]],
        ],
        rowIs: "magnet",
        dp: 2,
      }),
      n: 20,
      say: "A paper clip was moved closer until it jumped.",
    };
  },
};
