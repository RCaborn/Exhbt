/** Small made-up files whose finding is a sum the write-up describes, the average it uses, and numbers that only name their rows. Used by worked.mts. */
export type Cells = (string | number)[][];
/** The same "random" numbers every time. */
export const chance = (seed: number) => {
  let s = seed;
  return (): number => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
};
export const mean = (v: number[]): number => v.reduce((a, b) => a + b, 0) / v.length;
export const median = (v: number[]): number => {
  const s = [...v].sort((a, b) => a - b),
    k = s.length >> 1;
  return s.length % 2 ? s[k]! : (s[k - 1]! + s[k]!) / 2;
};
export type Case = {
  name: string;
  file: string;
  rows: Cells;
  report: string;
  /** The worked column's name, as a pattern. */ want?: RegExp;
  /** Which average its numbers are. */ centre?: "mean" | "median";
  /** One row's sum, worked out here. */ first?: number;
  sum?: RegExp;
};

/** Loaves left over, as a share of loaves baked, at two bakeries. */
function loaves(): Case {
  const r = chance(3),
    rows: Cells = [["Bakery", "Baked", "Unsold"]];
  for (let i = 0; i < 40; i++) {
    const a = i % 2 === 0,
      baked = 120 + Math.round(r() * 80),
      un = Math.round(baked * ((a ? 0.06 : 0.14) + r() * 0.05));
    rows.push([a ? "Mill Lane" : "Quayside", baked, un]);
  }
  const of = (n: string) =>
    rows
      .slice(1)
      .filter((q) => q[0] === n)
      .map((q) => (100 * Number(q[2])) / Number(q[1]));
  return {
    name: "loaves",
    file: "loaves.csv",
    rows,
    want: /waste|unsold/i,
    centre: "mean",
    first: of("Mill Lane")[0]!,
    report: `# Bread left at closing\n\nI counted loaves baked and unsold at two bakeries over 20 days. Waste was unsold loaves as a percentage of baked loaves.\n\nMean waste was ${mean(of("Mill Lane")).toFixed(1)}% at Mill Lane and ${mean(of("Quayside")).toFixed(1)}% at Quayside.\n`,
  };
}
/** Fuel burned over distance driven, two kinds of van. */
function vans(): Case {
  const r = chance(11),
    rows: Cells = [["Van", "Fuel (l)", "Distance (km)"]];
  for (let i = 0; i < 36; i++) {
    const old = i % 3 === 0,
      km = 60 + Math.round(r() * 140);
    rows.push([old ? "Old" : "New", Math.round(km * ((old ? 0.112 : 0.081) + r() * 0.02) * 10) / 10, km]);
  }
  const of = (n: string) =>
    rows
      .slice(1)
      .filter((q) => q[0] === n)
      .map((q) => Number(q[1]) / Number(q[2]));
  return {
    name: "vans",
    file: "vans.csv",
    rows,
    want: /fuel|rate|consumption/i,
    centre: "median",
    first: of("Old")[0]!,
    report: `# Which vans burn more\n\nEach round was logged with the fuel used and the distance driven. Fuel rate was fuel divided by distance.\n\nThe median fuel rate was ${median(of("Old")).toFixed(3)} for old vans and ${median(of("New")).toFixed(3)} for new ones.\n`,
  };
}
/** Leaf width over leaf length, in sun and in shade. */
function leaves(): Case {
  const r = chance(29),
    rows: Cells = [["Leaf", "Light", "Width (mm)", "Length (mm)"]];
  for (let i = 0; i < 48; i++) {
    const sun = i % 2 === 0,
      len = 40 + Math.round(r() * 300) / 10;
    rows.push([`L${i + 1}`, sun ? "Sun" : "Shade", Math.round(len * ((sun ? 0.42 : 0.55) + r() * 0.08) * 10) / 10, len]);
  }
  const of = (n: string) =>
    rows
      .slice(1)
      .filter((q) => q[1] === n)
      .map((q) => Number(q[2]) / Number(q[3]));
  return {
    name: "leaves",
    file: "leaves.csv",
    rows,
    want: /ratio/i,
    centre: "median",
    first: of("Sun")[0]!,
    report: `# Do shade leaves grow wider?\n\nI measured 48 ivy leaves and worked out the width to length ratio of each leaf.\n\nThe median ratio was ${median(of("Sun")).toFixed(2)} in sun and ${median(of("Shade")).toFixed(2)} in shade.\n`,
  };
}
/** Six answers from 1 to 5 added up, the second and fifth turned round. */
function worry(): Case {
  const r = chance(41),
    rows: Cells = [["Year", "W1", "W2", "W3", "W4", "W5", "W6"]],
    tot: Record<string, number[]> = { First: [], Final: [] };
  for (let i = 0; i < 60; i++) {
    const y = i % 2 ? "Final" : "First",
      lean = y === "Final" ? 3.6 : 2.4,
      a = Array.from({ length: 6 }, (_, k) => {
        const v = Math.min(5, Math.max(1, Math.round(lean + (r() - 0.5) * 3)));
        return k === 1 || k === 4 ? 6 - v : v;
      });
    rows.push([y, ...a]);
    tot[y]!.push(a.reduce((s, v, k) => s + (k === 1 || k === 4 ? 6 - v : v), 0));
  }
  return {
    name: "worry",
    file: "worry.csv",
    rows,
    want: /worry|score/i,
    centre: "mean",
    first: tot.First![0]!,
    report: `# Exam worry\n\n60 students answered six statements (W1 to W6) from 1 to 5. Items 2 and 5 were reverse scored, and the six were added to give a worry score.\n\nThe mean worry score was ${mean(tot.First!).toFixed(1)} in first year and ${mean(tot.Final!).toFixed(1)} in final year.\n`,
  };
}
export const WORKED: Case[] = [loaves(), vans(), leaves(), worry()];

const off = (c: Case, from: RegExp, to: string, name: string): Case => ({ ...c, name, report: c.report.replace(from, to) });
/** Files that look alike and must gain no such column. */
export const NOT_WORKED: Case[] = [
  // The sum is described, and it doesn't give the write-up's numbers.
  {
    ...loaves(),
    name: "loaves, with other numbers",
    report: loaves().report.replace(/was [\d.]+% at Mill Lane and [\d.]+%/, "was 31.4% at Mill Lane and 44.9%"),
  },
  // The same two columns, and nobody says one was divided by the other.
  off(vans(), /Fuel rate was fuel divided by distance\.[\s\S]*$/, "Old vans went on the longer rounds.\n", "vans, and no sum"),
  // The file has it already.
  {
    ...leaves(),
    name: "leaves, with the ratio in the file",
    rows: leaves().rows.map((q, i) => [...q, i ? (Number(q[2]) / Number(q[3])).toFixed(3) : "Width to length ratio"]),
  },
  // Six answers that were never added up.
  {
    ...worry(),
    name: "worry, answer by answer",
    report:
      "# Exam worry\n\n60 students answered six statements (W1 to W6) from 1 to 5. Each was read on its own. Most final years agreed with W1.\n",
  },
];
