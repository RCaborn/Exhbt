import { test } from "@playwright/test";
import { gainsaid } from "../lib/graphs/gainsaid";
import { graph, hump, marked, needs, range, read, round, type File } from "./fixtures/graphs/cases/r13-a-kit";
import { drawn } from "./fixtures/graphs/cases/forms-kit";
import { stripsOf } from "../lib/graphs/forms/tracks-say";
import { is } from "./graphs";

/** A level the write-up holds a thing against is a line across that thing's strip, and the reading marked is the first past it or the furthest past it. */
test("a level the write-up holds a thing against is a line across that thing's strip, and the reading marked is the first past it or the furthest past it", async () => {
  const noise: File = {
      name: "noise",
      head: ["Hour", "Noise (dB)", "Lorries", "Wind (m/s)"],
      rows: range(20, (i) => [i, Math.round(52 + 24 * hump(i, 12, 4)), Math.round(4 + 30 * hump(i, 12, 4)), 2 + (i % 5)]),
      text: "# Noise by the depot\n\nI logged noise and lorries every hour. The planning limit is 70 dB. Noise passed the limit in the middle of the day.",
    },
    pond: File = {
      name: "pond",
      head: ["Day", "Oxygen (mg/L)", "Temperature (C)"],
      rows: range(18, (i) => [i + 1, round(9 - 5.6 * hump(i, 12, 3)), round(14 + 9 * hump(i, 11, 5))]),
      text: "# A pond in a heatwave\n\nOxygen and temperature were read each day. The minimum allowed oxygen is 5 mg/L, and the fish need it.",
    },
    score: File = {
      name: "frailty",
      head: ["Date", "Time", "Pain score", "Pulse (bpm)", "Systolic BP (mmHg)", "Diastolic BP (mmHg)"],
      rows: range(16, (i) => [
        i < 6 ? "2025-01-08" : i < 12 ? "2025-01-09" : "2025-01-10",
        `${String(2 + (i % 6) * 4).padStart(2, "0")}:15`,
        Math.round(9 * hump(i, 7, 3)),
        Math.round(70 + 40 * hump(i, 7, 3)),
        128 - i,
        80 - (i % 5),
      ]),
      text: "# After an operation\n\nPain score, pulse and blood pressure on a ward. A pain score of 4 or more calls for a nurse and one of 7 or more for a doctor. The pain score reached the nurse level on the first day.",
    },
    bridge: File = {
      name: "footbridge",
      head: ["Distance (m)", "Bending moment (kNm)", "Settlement (mm)"],
      rows: range(21, (i) => [i / 2, round(90 * hump(i, 10, 6)), round(28 * hump(i, 9, 5))]),
      text: "# A footbridge\n\nBending moment and settlement along the deck. The settlement limit is 25 mm and the deck went past it.",
    };
  const a = await needs(noise, "strips", "Noise passed the 70 dB limit by day", { spare: ["edit"] }),
    b = await needs(pond, "strips", "Oxygen fell below the minimum in the heatwave", { spare: ["edit"] }),
    c = await needs(score, "strips", "The pain score first reached the nurse level on day one", { spare: ["edit"] }),
    d = await needs(bridge, "strips", "Settlement went past its limit", { spare: ["edit"] });
  if (a) {
    const m = marked(a),
      l = m.S.find((s) => s.name === "Noise")!.levels;
    is(
      "noise: one level, on the noise",
      l.length === 1 && l[0]!.v === 70 && m.S.every((s) => s.name === "Noise" || !s.levels.length),
      JSON.stringify(l),
    );
    is(
      "noise: the loudest hour is marked",
      m.marks.some((q) => q.i === 12),
      JSON.stringify(m.marks.map((q) => q.i)),
    );
    is("noise: a title that it stayed under is caught", !!gainsaid(a, "Noise stayed under the limit all day"));
  }
  if (b) {
    const m = marked(b);
    is("pond: the level is passed downwards", m.S[0]!.levels[0]?.side === -1, JSON.stringify(m.S[0]!.levels));
    is(
      "pond: the lowest day is marked",
      m.marks.some((q) => q.i === 12),
      JSON.stringify(m.marks.map((q) => q.i)),
    );
  }
  if (c) {
    const m = marked(c),
      s = m.S.find((q) => q.name === "Pain score")!;
    is(
      "frailty: both levels, by their own names",
      s.levels.map((l) => `${l.name} ${l.v}`).join() === "Nurse 4,Doctor 7",
      s.levels.map((l) => `${l.name} ${l.v}`).join(),
    );
    is(
      "frailty: marked where it first got there",
      m.marks[0]!.i === s.v.findIndex((v) => v !== null && v >= 4),
      JSON.stringify(m.marks.map((q) => q.i)),
    );
    is(
      "frailty: the two ends of a blood pressure are one strip",
      m.S.filter((q) => /blood pressure|\bBP\b/i.test(q.name)).length === 1 && m.S.some((q) => q.end),
      m.S.map((q) => q.name).join(),
    );
    is("frailty: day and time make one line", graph(c).col("x")?.type === "date" && new Set(graph(c).col("x")?.v).size === 16);
  }
  if (d) {
    const m = marked(d);
    is("footbridge: what sags hangs down", m.S.find((s) => s.name === "Settlement")?.way === "down");
    is("footbridge: marked at its deepest", m.marks[0]!.i === 9, JSON.stringify(m.marks.map((q) => q.i)));
  }
  /* near misses: a number that is no level, or is somebody else's */
  const none = async (f: File, text: string, why: string) => {
    const g = drawn("tracks", await read({ ...f, text }), { title: "Noise was loudest at noon" });
    is(why, !!g && stripsOf(graph(g)).every((s) => !s.levels.length), g ? JSON.stringify(stripsOf(graph(g)).map((s) => s.levels)) : "not drawn");
  };
  await none(noise, "# Noise\n\nNoise and lorries every hour. Noise fell by 12 dB after the limit on lorries.", "a change of so much is no level");
  await none(noise, "# Noise\n\nNoise and lorries every hour. The loudest hour was 76 dB, at noon.", "the highest reading is no level");
  await none(noise, "# Noise\n\nNoise and lorries every hour. The speed limit is 30 mph on the road.", "a limit in another unit is another thing's");
  await none(
    noise,
    "# Noise\n\nNoise and lorries every hour. The limit for a rock concert is 150 dB.",
    "a limit far off the scale would flatten the readings",
  );
});
