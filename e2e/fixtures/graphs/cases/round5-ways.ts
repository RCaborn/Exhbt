import type { Copied, Kind } from "@/lib/graphs/plan";
import type { InFile } from "@/lib/graphs/read";
import type { Rng } from "./round5-random";
/** Files with real readings and the numbers worked out from them the slow, plain way: one project for each way a write-up may split a file. None of them is one of the sample projects. */
const int = (r: Rng, a: number, b: number) => a + Math.floor(r() * (b - a + 1)),
  gauss = (r: Rng) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
export type Row = Record<string, string | number>;
export const csv = (rows: Row[]) => {
  const h = Object.keys(rows[0]!);
  return [h.join(","), ...rows.map((q) => h.map((k) => (/[",]/.test(String(q[k])) ? `"${q[k]}"` : q[k])).join(","))].join("\n");
};
export const file = (name: string, text: string): InFile => ({ name, bytes: new TextEncoder().encode(text) });
export const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length,
  place = (v: number[], p: number) => {
    const s = [...v].sort((a, b) => a - b),
      h = (s.length - 1) * p,
      i = Math.floor(h);
    return i + 1 < s.length ? s[i]! + (h - i) * (s[i + 1]! - s[i]!) : s[i]!;
  };
export type Way = { name: string; files: InFile[]; copied: Copied; /** What has to come back, as a test of the match. */ y: string; stat: string };
type Give = {
  kind: Exclude<Kind, "none" | "cloud" | "dates">;
  measure: string;
  unit?: string;
  rows: [string, number[]][];
  across?: string[];
  at?: number[];
  acrossName?: string;
  rowIs?: string;
  title?: string;
  dp?: number;
  tested?: string;
};
export const copy = (g: Give): Copied => ({
  kind: g.kind,
  measure: g.measure,
  ...(g.unit ? { unit: g.unit } : {}),
  across: (g.across ?? []).map((name, j) => ({ name, ...(g.at ? { at: g.at[j]! } : {}) })),
  ...(g.acrossName ? { acrossName: g.acrossName } : {}),
  rows: g.rows.map(([name, v]) => ({
    name,
    cells: v.map((x) => {
      const text = x.toFixed(g.dp ?? 0);
      return { v: Number(text), dp: g.dp ?? 0, text };
    }),
  })),
  rowIs: g.rowIs ?? "group",
  rowsAre: `${g.rowIs ?? "group"}s`,
  strong: [],
  title: g.title ?? "What I found",
  ...(g.tested ? { tested: g.tested } : {}),
  from: { kind: "typed", file: "report.md" },
  leftOut: [],
});
const way = (name: string, files: InFile[], y: string, stat: string, g: Give, text = "This is what I measured and what came of it."): Way => ({
  name,
  files: [...files, file("report.md", `# Report\n\n${text}\n`)],
  copied: copy(g),
  y,
  stat,
});

export const WAYS: Record<string, (r: Rng) => Way> = {
  "groups in other words": (r) => {
    const n = int(r, 40, 160),
      rows = Array.from({ length: n }, (_, i): Row => {
        const a = r() < 0.5;
        return { visitor: `V${i + 1}`, age_group: a ? "<18" : "18+", "stay (min)": Math.round((a ? 34 : 47) + 11 * gauss(r)) };
      });
    const of = (a: string) => mean(rows.filter((q) => q.age_group === a).map((q) => q["stay (min)"] as number));
    return way("groups in other words", [file("visits.csv", csv(rows))], "stay (min)", "mean", {
      kind: "dots",
      measure: "Average stay",
      unit: "min",
      rows: [
        ["Under 18s", [of("<18")]],
        ["18 and over", [of("18+")]],
      ],
      rowIs: "age group",
      dp: 1,
    });
  },
  "stretches of a number": (r) => {
    const rows = Array.from({ length: int(r, 60, 240) }, (_, i): Row => {
        const d = Math.round(r() * 180) / 10;
        return { parcel: i + 1, "distance km": d.toFixed(1), "days to arrive": Math.max(1, Math.round(1.4 + d / 6 + gauss(r))) };
      }),
      of = (a: number, b: number) =>
        mean(rows.filter((q) => Number(q["distance km"]) >= a && Number(q["distance km"]) < b).map((q) => q["days to arrive"] as number));
    return way("stretches of a number", [file("parcels.csv", csv(rows))], "days to arrive", "mean", {
      kind: "dots",
      measure: "Mean days to arrive",
      rows: [
        ["Under 5 km", [of(0, 5)]],
        ["5 to 10 km", [of(5, 10)]],
        ["Over 10 km", [of(10, 99)]],
      ],
      rowIs: "distance",
      dp: 2,
    });
  },
  "each name a column": (r) => {
    const rows = Array.from({ length: int(r, 18, 60) }, (_, i): Row => {
        const b = 40 + 9 * gauss(r);
        return {
          learner: `L${i + 1}`,
          "wk1 quiz": Math.round(b),
          "wk4 quiz": Math.round(b + 5 + 4 * gauss(r)),
          "wk8 quiz": Math.round(b + 9 + 5 * gauss(r)),
        };
      }),
      of = (k: string) => [mean(rows.map((q) => q[k] as number))];
    return way("each name a column", [file("quiz.csv", csv(rows))], "wk1 quiz", "mean", {
      kind: "lines",
      measure: "Mean quiz mark",
      rows: [["All learners", [...of("wk1 quiz"), ...of("wk4 quiz"), ...of("wk8 quiz")]]],
      across: ["Week 1", "Week 4", "Week 8"],
      acrossName: "Week",
      dp: 1,
    });
  },
  "each row a statistic": (r) => {
    const rows = Array.from({ length: int(r, 300, 1500) }, (_, i): Row => {
        const q = r() < 0.5;
        return { call: i + 1, queue: q ? "old" : "new", wait_s: Math.round(Math.exp(3.6 + (q ? 0.5 : 0) + 0.8 * gauss(r))) };
      }),
      v = (q: string) => rows.filter((x) => x.queue === q).map((x) => x.wait_s as number);
    return way("each row a statistic", [file("calls.csv", csv(rows))], "wait_s", "mean", {
      kind: "pairs",
      measure: "Wait",
      unit: "s",
      rows: [
        ["Median", [place(v("old"), 0.5), place(v("new"), 0.5)]],
        ["90th percentile", [place(v("old"), 0.9), place(v("new"), 0.9)]],
      ],
      across: ["Old queue", "New queue"],
      acrossName: "Queue",
      rowIs: "statistic",
      dp: 0,
    });
  },
  "groups by columns": (r) => {
    const rows = Array.from({ length: int(r, 40, 120) }, (_, i): Row => {
        const d = ["clay", "sand", "loam"][i % 3]!,
          b = 14 + 3 * gauss(r);
        return {
          pot: `P${i + 1}`,
          soil: d,
          "height wk2 (cm)": b.toFixed(1),
          "height wk5 (cm)": (b + 8 + (d === "loam" ? 4 : 0) + 2 * gauss(r)).toFixed(1),
        };
      }),
      of = (s: string, k: string) => mean(rows.filter((q) => q.soil === s).map((q) => Number(q[k])));
    return way("groups by columns", [file("pots.csv", csv(rows))], "height wk2 (cm)", "mean", {
      kind: "pairs",
      measure: "Mean height",
      unit: "cm",
      rows: ["clay", "sand", "loam"].map(
        (s) => [s[0]!.toUpperCase() + s.slice(1), [of(s, "height wk2 (cm)"), of(s, "height wk5 (cm)")]] as [string, number[]],
      ),
      across: ["Week 2", "Week 5"],
      rowIs: "soil",
      dp: 1,
    });
  },
  "one part of the file": (r) => {
    const rows = Array.from({ length: int(r, 90, 240) }, (_, i): Row => {
        const g = ["Foam", "Gel"][i % 2]!,
          d = 1 + (i % 5);
        return { test: i + 1, padding: g, day: d, "peak force N": Math.round((g === "Foam" ? 820 : 700) - 20 * d + 60 * gauss(r)) };
      }),
      of = (g: string) => mean(rows.filter((q) => q.padding === g && q.day === 5).map((q) => q["peak force N"] as number));
    return way(
      "one part of the file",
      [file("drops.csv", csv(rows))],
      "peak force N",
      "mean",
      {
        kind: "dots",
        measure: "Mean peak force on day 5",
        unit: "N",
        rows: [
          ["Foam", [of("Foam")]],
          ["Gel", [of("Gel")]],
        ],
        rowIs: "padding",
        dp: 1,
      },
      "The numbers here are from day 5 only, once the padding had settled.",
    );
  },
  "a part for each row": (r) => {
    const rows = Array.from({ length: int(r, 90, 260) }, (_, i): Row => {
        const s = r() < 0.5 ? "before" : "after",
          w = r() < 0.2 ? "yes" : "no";
        return { visit: i + 1, booking: s, interpreter: w, minutes: Math.round((s === "before" ? 26 : 21) + (w === "yes" ? 14 : 0) + 5 * gauss(r)) };
      }),
      of = (s: string, all: boolean) => mean(rows.filter((q) => q.booking === s && (all || q.interpreter === "no")).map((q) => q.minutes as number));
    return way("a part for each row", [file("clinic.csv", csv(rows))], "minutes", "mean", {
      kind: "pairs",
      measure: "Mean minutes",
      rows: [
        ["All visits", [of("before", true), of("after", true)]],
        ["Without an interpreter", [of("before", false), of("after", false)]],
      ],
      across: ["Before", "After"],
      acrossName: "New booking form",
      rowIs: "visits counted",
      dp: 2,
    });
  },
  "a row left out": (r) => {
    const rows = Array.from(
      { length: int(r, 20, 50) },
      (_, i): Row => ({
        person: `P${String(i + 1).padStart(2, "0")}`,
        seat: i % 2 ? "Window" : "Aisle",
        "noise dB": (62 + (i % 2 ? 0 : 3) + 3 * gauss(r)).toFixed(1),
      }),
    );
    rows[6]!["noise dB"] = "99.9";
    const of = (s: string) => mean(rows.filter((q) => q.seat === s && q.person !== "P07").map((q) => Number(q["noise dB"])));
    return way(
      "a row left out",
      [file("seats.csv", csv(rows))],
      "noise dB",
      "mean",
      {
        kind: "dots",
        measure: "Mean noise",
        unit: "dB",
        rows: [
          ["Window", [of("Window")]],
          ["Aisle", [of("Aisle")]],
        ],
        rowIs: "seat",
        dp: 2,
      },
      "I left P07 out because the meter was knocked over.",
    );
  },
  "a file for each class": (r) => {
    const one = (c: string, up: number) =>
        Array.from(
          { length: int(r, 20, 30) },
          (_, i): Row => ({ pupil: `${c}${i + 1}`, "reading age": (11 + up + 1.4 * gauss(r)).toFixed(1), "books read": int(r, 0, 9) }),
        ),
      a = one("A", 0),
      b = one("B", 0.8),
      all = [...a, ...b],
      of = (lo: number, hi: number) =>
        mean(all.filter((q) => Number(q["books read"]) >= lo && Number(q["books read"]) <= hi).map((q) => Number(q["reading age"])));
    return way("a file for each class", [file("class 8A.csv", csv(a)), file("class 8B.csv", csv(b))], "reading age", "mean", {
      kind: "dots",
      measure: "Mean reading age",
      rows: [
        ["0 to 3 books", [of(0, 3)]],
        ["4 or more books", [of(4, 99)]],
      ],
      rowIs: "books read",
      dp: 2,
    });
  },
  "the class is the file": (r) => {
    const one = (c: string, up: number) =>
        Array.from(
          { length: int(r, 20, 30) },
          (_, i): Row => ({ pupil: `${c}${i + 1}`, "jump cm": Math.round(151 + up + 14 * gauss(r)), age: int(r, 12, 14) }),
        ),
      a = one("A", 0),
      b = one("B", 9),
      of = (q: Row[]) => mean(q.map((x) => x["jump cm"] as number));
    return way("the class is the file", [file("class 9X.csv", csv(a)), file("class 9Y.csv", csv(b))], "jump cm", "mean", {
      kind: "dots",
      measure: "Mean jump",
      unit: "cm",
      rows: [
        ["9X", [of(a)]],
        ["9Y", [of(b)]],
      ],
      rowIs: "class",
      dp: 1,
    });
  },
  "seconds told in minutes": (r) => {
    const rows = Array.from(
        { length: int(r, 40, 120) },
        (_, i): Row => ({ trip: i + 1, route: ["Canal", "Main road"][i % 2]!, duration_s: Math.round(1500 + (i % 2 ? -160 : 90) + 170 * gauss(r)) }),
      ),
      of = (s: string) => mean(rows.filter((q) => q.route === s).map((q) => q.duration_s as number)) / 60;
    return way("seconds told in minutes", [file("rides.csv", csv(rows))], "duration_s", "mean", {
      kind: "dots",
      measure: "Mean journey",
      unit: "min",
      rows: [
        ["Canal path", [of("Canal")]],
        ["Main road", [of("Main road")]],
      ],
      rowIs: "route",
      dp: 2,
    });
  },
  "yes or no as a share": (r) => {
    const rows = Array.from({ length: int(r, 90, 400) }, (_, i): Row => {
        const s = ["Email", "Text", "Letter"][i % 3]!;
        return { patient: i + 1, reminder: s, attended: r() < (s === "Text" ? 0.86 : 0.7) ? "yes" : "no" };
      }),
      of = (s: string) => {
        const q = rows.filter((x) => x.reminder === s);
        return (100 * q.filter((x) => x.attended === "yes").length) / q.length;
      };
    return way("yes or no as a share", [file("appointments.csv", csv(rows))], "attended", "share", {
      kind: "dots",
      measure: "Attended",
      unit: "%",
      rows: ["Email", "Text", "Letter"].map((s) => [s, [of(s)]] as [string, number[]]),
      rowIs: "reminder",
      dp: 1,
    });
  },
  "part and whole counted": (r) => {
    const rows = Array.from({ length: int(r, 60, 200) }, (_, i): Row => {
        const s = ["North gate", "South gate"][i % 2]!;
        return { bike: i + 1, gate: s, locked: r() < (i % 2 ? 0.45 : 0.75) ? "Y" : "N" };
      }),
      of = (s: string) => {
        const q = rows.filter((x) => x.gate === s);
        return [q.filter((x) => x.locked === "Y").length, q.length];
      };
    return way("part and whole counted", [file("bikes.csv", csv(rows))], "locked", "share", {
      kind: "shares",
      measure: "Bikes locked",
      rows: [
        ["North gate", of("North gate")],
        ["South gate", of("South gate")],
      ],
      across: ["Locked", "Bikes"],
      rowIs: "gate",
    });
  },
  "a share of all the yeses": (r) => {
    const S = ["Kitchen", "Hall", "Lab"],
      rows = Array.from({ length: int(r, 160, 400) }, (_, i): Row => {
        const s = S[int(r, 0, 2)]!;
        return { alarm: i + 1, room: s, cause: r() < (s === "Kitchen" ? 0.6 : 0.2) ? "false alarm" : r() < 0.5 ? "smoke" : "test" };
      }),
      f = rows.filter((x) => x.cause === "false alarm");
    return way("a share of all the yeses", [file("alarms.csv", csv(rows))], "cause", "share", {
      kind: "shares",
      measure: "False alarms",
      rows: S.map((s) => [s, [f.filter((x) => x.room === s).length, f.length]] as [string, number[]]),
      across: ["False alarms here", "All false alarms"],
      rowIs: "room",
    });
  },
  "the upper bands": (r) => {
    const B = ["Never", "1 to 2 times", "3 to 4 times", "5 or more times"],
      rows = Array.from({ length: int(r, 120, 300) }, (_, i): Row => {
        const c = r() < 0.4;
        return {
          reply: i + 1,
          member: c ? "Yes" : "No",
          "How often do you exercise each week?": B[Math.min(3, Math.floor(r() * 4 + (c ? 0.8 : 0)))]!,
        };
      }),
      k = "How often do you exercise each week?",
      of = (c: string) => {
        const q = rows.filter((x) => x.member === c);
        return [q.filter((x) => B.indexOf(x[k] as string) >= 2).length, q.length];
      };
    return way("the upper bands", [file("survey.csv", csv(rows))], k, "share", {
      kind: "shares",
      measure: "Exercised 3 or more times a week",
      rows: [
        ["Members", of("Yes")],
        ["Not members", of("No")],
      ],
      across: ["3 or more times", "Answered"],
      rowIs: "group",
    });
  },
  "after less before": (r) => {
    const rows = Array.from({ length: int(r, 24, 70) }, (_, i): Row => {
        const b = 60 + 9 * gauss(r),
          g = ["App", "Paper"][i % 2]!;
        return { student: `S${i + 1}`, method: g, pre: Math.round(b), post: Math.round(b + (g === "App" ? 9 : 5) + 5 * gauss(r)) };
      }),
      of = (g: string) => mean(rows.filter((q) => q.method === g).map((q) => (q.post as number) - (q.pre as number)));
    return way(
      "after less before",
      [file("marks.csv", csv(rows))],
      "post minus pre",
      "mean",
      {
        kind: "dots",
        measure: "Mean gain",
        unit: "marks",
        rows: [
          ["App", [of("App")]],
          ["Paper", [of("Paper")]],
        ],
        rowIs: "method",
        dp: 1,
      },
      "The gain is the mark after minus the mark before.",
    );
  },
  "first to last in each run": (r) => {
    const rows: Row[] = [],
      tot = int(r, 14, 36);
    for (let i = 0; i < tot; i++) {
      const g = ["Warm", "Cold"][i % 2]!,
        b = 70 + 6 * gauss(r);
      for (let k = 1; k <= 6; k++)
        rows.push({
          battery: `B${i + 1}`,
          store: g,
          cycle: k,
          "capacity mAh": Math.round((b - k * (g === "Warm" ? 1.9 : 1.1)) * 30 + 20 * gauss(r)),
        });
    }
    const of = (g: string) => {
      const q = rows.filter((x) => x.store === g),
        a = q.filter((x) => x.cycle === 1).map((x) => x["capacity mAh"] as number),
        b = q.filter((x) => x.cycle === 6).map((x) => x["capacity mAh"] as number);
      return mean(a.map((v, i) => v - b[i]!));
    };
    return way("first to last in each run", [file("cycles.csv", csv(rows))], "capacity mah change", "mean", {
      kind: "dots",
      measure: "Mean capacity lost",
      unit: "mAh",
      rows: [
        ["Warm", [of("Warm")]],
        ["Cold", [of("Cold")]],
      ],
      rowIs: "store",
      dp: 1,
    });
  },
  "two rows a person": (r) => {
    const rows: Row[] = [];
    for (let i = 0; i < int(r, 20, 44); i++) {
      const b = 72 + 8 * gauss(r);
      for (const s of ["rest", "music"])
        rows.push({ who: `R${i + 1}`, state: s, team: ["Red", "Blue"][i % 2]!, "pulse bpm": Math.round(b + (s === "music" ? 6 : 0) + 3 * gauss(r)) });
    }
    const of = (t: string) => {
      const q = rows.filter((x) => x.team === t);
      return mean(
        q
          .filter((x) => x.state === "music")
          .map((x, i) => (x["pulse bpm"] as number) - (q.filter((y) => y.state === "rest")[i]!["pulse bpm"] as number)),
      );
    };
    return way("two rows a person", [file("pulse.csv", csv(rows))], "pulse change", "mean", {
      kind: "dots",
      measure: "Mean rise in pulse",
      unit: "bpm",
      rows: [
        ["Red team", [of("Red")]],
        ["Blue team", [of("Blue")]],
      ],
      rowIs: "team",
      dp: 2,
    });
  },
  "codes with no key": (r) => {
    const rows = Array.from(
        { length: int(r, 60, 200) },
        (_, i): Row => ({ leaf: i + 1, site: 1 + (i % 3), "width mm": (31 + (i % 3) * 3 + 5 * gauss(r)).toFixed(1) }),
      ),
      of = (k: number) => mean(rows.filter((q) => q.site === k).map((q) => Number(q["width mm"])));
    return way("codes with no key", [file("leaves.csv", csv(rows))], "width mm", "mean", {
      kind: "dots",
      measure: "Mean leaf width",
      unit: "mm",
      rows: [
        ["River bank", [of(1)]],
        ["Meadow", [of(2)]],
        ["Wood", [of(3)]],
      ],
      rowIs: "site",
      dp: 2,
    });
  },
  "months of a date": (r) => {
    const rows = Array.from(
        { length: 120 },
        (_, i): Row => ({ date: new Date(Date.UTC(2025, 2, 1 + i)).toISOString().slice(0, 10), visitors: Math.round(210 + i * 0.8 + 40 * gauss(r)) }),
      ),
      of = (m: string) => rows.filter((q) => String(q.date).slice(5, 7) === m).reduce((a, q) => a + (q.visitors as number), 0);
    return way("months of a date", [file("gate.csv", csv(rows))], "visitors", "total", {
      kind: "lines",
      measure: "Total visitors",
      rows: [["Museum", ["03", "04", "05", "06"].map(of)]],
      across: ["Mar", "Apr", "May", "Jun"],
      acrossName: "Month",
    });
  },
  "weekdays and weekends": (r) => {
    const rows = Array.from({ length: int(r, 60, 150) }, (_, i): Row => {
        const d = new Date(Date.UTC(2025, 0, 6 + i)),
          w = d.getUTCDay() % 6 === 0;
        return { date: d.toISOString().slice(0, 10), steps: Math.round((w ? 6100 : 8300) + 1500 * gauss(r)) };
      }),
      of = (w: boolean) => mean(rows.filter((q) => (new Date(String(q.date)).getUTCDay() % 6 === 0) === w).map((q) => q.steps as number));
    return way("weekdays and weekends", [file("steps.csv", csv(rows))], "steps", "mean", {
      kind: "dots",
      measure: "Average steps",
      rows: [
        ["Weekdays", [of(false)]],
        ["Weekends", [of(true)]],
      ],
      rowIs: "part of the week",
    });
  },
  "everything else together": (r) => {
    const T = ["Otter", "Heron", "Vole", "Kite", "Stoat"],
      rows = Array.from({ length: int(r, 100, 260) }, (_, i): Row => {
        const s = T[int(r, 0, 4)]!;
        return { sighting: i + 1, animal: s, "seconds seen": Math.max(1, Math.round((s === "Otter" ? 41 : 22) + 12 * gauss(r))) };
      }),
      of = (f: (s: string) => boolean) => mean(rows.filter((q) => f(q.animal as string)).map((q) => q["seconds seen"] as number));
    return way("everything else together", [file("camera.csv", csv(rows))], "seconds seen", "mean", {
      kind: "dots",
      measure: "Mean seconds seen",
      rows: [
        ["Otter", [of((s) => s === "Otter")]],
        ["Everything else", [of((s) => s !== "Otter")]],
      ],
      rowIs: "animal",
      dp: 2,
    });
  },
  "so many for every thousand": (r) => {
    const rows = Array.from({ length: int(r, 24, 60) }, (_, i): Row => {
        const p = int(r, 800, 9000),
          t = i % 2 ? "Town" : "Village";
        return { ward: `W${i + 1}`, kind: t, people: p, "falls reported": Math.round(p * (t === "Town" ? 0.009 : 0.013) + 4 * gauss(r) + 4) };
      }),
      of = (k: string) => {
        const q = rows.filter((x) => x.kind === k);
        return (1000 * q.reduce((a, x) => a + (x["falls reported"] as number), 0)) / q.reduce((a, x) => a + (x.people as number), 0);
      };
    return way("so many for every thousand", [file("wards.csv", csv(rows))], "falls reported", "rate", {
      kind: "dots",
      measure: "Falls per 1,000 people",
      rows: [
        ["Towns", [of("Town")]],
        ["Villages", [of("Village")]],
      ],
      rowIs: "kind of ward",
      dp: 2,
    });
  },
  "lettered samples": (r) => {
    const rows = ["G", "B", "C"].flatMap((k, a) =>
        Array.from({ length: 6 }, (_, i): Row => ({ sample: `${k}${i + 1}`, "load kN": (12 + a * 3 + 0.9 * gauss(r)).toFixed(2) })),
      ),
      of = (k: string) => mean(rows.filter((q) => String(q.sample).startsWith(k)).map((q) => Number(q["load kN"])));
    return way("lettered samples", [file("beams.csv", csv(rows))], "load kN", "mean", {
      kind: "dots",
      measure: "Mean load at failure",
      unit: "kN",
      rows: [
        ["Glued", [of("G")]],
        ["Bolted", [of("B")]],
        ["Clamped", [of("C")]],
      ],
      rowIs: "joint",
      dp: 2,
    });
  },
  "medians by group and size": (r) => {
    const rows: Row[] = [];
    for (const m of ["heap", "merge"])
      for (const n of [100, 1000, 10000])
        for (let k = 0; k < 9; k++)
          rows.push({ sort: m, items: n, run: k + 1, us: Math.round(n * (m === "heap" ? 0.21 : 0.16) * Math.exp(0.12 * gauss(r)) * 10) / 10 });
    const of = (m: string, n: number) =>
      place(
        rows.filter((q) => q.sort === m && q.items === n).map((q) => q.us as number),
        0.5,
      );
    return way("medians by group and size", [file("runs.csv", csv(rows))], "us", "median", {
      kind: "lines",
      measure: "Median time",
      unit: "µs",
      rows: ["heap", "merge"].map((m) => [`${m[0]!.toUpperCase()}${m.slice(1)} sort`, [100, 1000, 10000].map((n) => of(m, n))] as [string, number[]]),
      across: ["100", "1,000", "10,000"],
      acrossName: "Items",
      rowIs: "sort",
      dp: 1,
    });
  },
  "a column for each date": (r) => {
    const D = ["12 May", "19 May", "26 May", "2 June"],
      rows = Array.from({ length: int(r, 20, 48) }, (_, i): Row => {
        const g = ["Peat", "Coir"][i % 2]!,
          b = 3 + gauss(r);
        return {
          seedling: `S${i + 1}`,
          mix: g,
          ...Object.fromEntries(D.map((d, k) => [`${d} (cm)`, (b + k * (g === "Peat" ? 2.4 : 1.7) + 0.5 * gauss(r)).toFixed(1)])),
        };
      }),
      of = (g: string) => D.map((d) => mean(rows.filter((q) => q.mix === g).map((q) => Number(q[`${d} (cm)`]))));
    return way(
      "a column for each date",
      [file("seedlings.csv", csv(rows))],
      "(cm)",
      "mean",
      {
        kind: "lines",
        measure: "Mean height",
        unit: "cm",
        rows: [
          ["Peat mix", of("Peat")],
          ["Coir mix", of("Coir")],
        ],
        across: D,
        at: [132, 139, 146, 153].map((d) => d + 19723),
        acrossName: "Date",
        rowIs: "mix",
        dp: 1,
      },
      "I measured every seedling on four Sundays in 2024.",
    );
  },
  "months of a daily reading": (r) => {
    const M = ["January", "February", "March", "April", "May", "June"],
      rows = Array.from(
        { length: 181 },
        (_, i): Row => ({
          date: new Date(Date.UTC(2025, 0, 1 + i)).toISOString().slice(0, 10),
          "river level (m)": (1.9 - i * 0.005 + 0.22 * gauss(r)).toFixed(2),
        }),
      ),
      of = (k: number) => mean(rows.filter((q) => Number(String(q.date).slice(5, 7)) === k + 1).map((q) => Number(q["river level (m)"])));
    return way("months of a daily reading", [file("river.csv", csv(rows))], "river level", "mean", {
      kind: "lines",
      measure: "Mean river level",
      unit: "m",
      rows: [["Gauge", M.map((_, k) => of(k))]],
      across: M,
      acrossName: "Month",
      rowIs: "gauge",
      dp: 2,
    });
  },
  "years of a survey": (r) => {
    const Y = [2019, 2020, 2021, 2022, 2023],
      rows = Y.flatMap((y) =>
        Array.from(
          { length: 24 },
          (_, i): Row => ({
            year: y,
            plot: `${["N", "S"][i % 2]}${i + 1}`,
            slope: ["North", "South"][i % 2]!,
            "orchids counted": Math.max(0, Math.round((i % 2 ? 14 + 2.2 * (y - 2019) : 11) + 4 * gauss(r))),
          }),
        ),
      ),
      of = (s: string) => Y.map((y) => mean(rows.filter((q) => q.year === y && q.slope === s).map((q) => q["orchids counted"] as number)));
    return way("years of a survey", [file("orchids.csv", csv(rows))], "orchids counted", "mean", {
      kind: "lines",
      measure: "Mean orchids in a plot",
      rows: [
        ["North slope", of("North")],
        ["South slope", of("South")],
      ],
      across: Y.map(String),
      at: Y,
      acrossName: "Year",
      rowIs: "slope",
      dp: 1,
    });
  },
};
