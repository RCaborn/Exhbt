import { cap, cellNumber, has, headed, kept, low, mean, median, numbers, plural, sayCol, squash } from "./kit";
import { dayText, parseDay, type Grain } from "../num";
import type { Col } from "../table";
import type { Material, Table } from "./types";

/** Finds readings of a process in a table, and works out the limits it keeps to. control.ts draws what comes out of here. */

/** What each point is: one reading, an average of a few, a share of so many, a count, or a count for each unit looked at. */
export type Kind = "x" | "xbar" | "p" | "c" | "u";
export type Found = {
  kind: Kind;
  parts: Record<string, string>;
  /** Each point's name, and its readings (or its count, with how many were looked at). */ pts: {
    name: string;
    v: number[];
    n?: number;
    r?: number;
  }[];
  dp: number;
  unit?: string;
  noun: string;
  /** What each reading in a sample is of: a loaf. */ item?: string;
  /** What stands along the foot. */ along: string;
  heading: string;
  /** Which points later phases start at, and what happened there. */ split: number[];
  change: string[];
  /** The limits come from the first so many. */ base?: number;
  /** The write-up's own limits, where the usual sums don't give them. */ given?: [number | null, number, number];
  way: "mr" | "sd";
  size?: number;
};
/** Only a project that speaks of a process and its limits gets one: a run of readings alone has other pictures. */
const TALK =
  /\b(?:control[- ](?:chart|limit)s?|(?:upper|lower) (?:control )?limits?|UCL|LCL|shewhart|statistical process|(?:special|common|assignable)[- ]cause|(?:three|3)[- ]sigma|moving[- ]range|individuals chart|[pcu]-chart|np-chart|x[- ]?bar|xmr|i-?mr|process (?:behaviou?r chart|limits?)|natural (?:process )?limits)\b/i;
const LIMIT = /^(?:ucl|lcl|cl|(?:upper|lower)(?: control)? limit|cent(?:re|er) ?line|target|nominal|usl|lsl|mean of all|grand mean|overall mean)\b/i,
  BAD =
    /\b(?:defect\w*|reject\w*|fail\w*|fault\w*|non-?conform\w*|errors?|late|returned|returns|scrap\w*|complaints?|missed|infections?|broken|cracked|bad|spoil\w*|wrong|incidents?|accidents?|falls?|flaws?|bugs?|leak\w*|damaged|absent|no-?shows?|misprints?|blemish\w*|dropped)\b/i;
const SIZE =
    /\b(?:inspected|checked|tested|sampled|sample size|made|produced|total|size|orders|audited|examined|units|n|number in|items|looked at|bookings|deliveries|metres|hours|rolls|patients|bed days)\b/i,
  PER = /\b(?:per|each|for every|metres?|hours?|rolls?|bed[- ]days|square)\b/i;
const ORDER =
    /\b(?:batch|sample|subgroup|sub-group|run|lot|day|date|week|month|hour|shift|time|order|no|number|index|reading|test|observation|roll|sheet|obs|#)\b/i,
  REPS = /^(?:x|r|obs|reading|item|unit|part|piece|bottle|bag|[a-z]+)[\s_.-]*\d{1,2}$/i,
  STAGE = /\b(?:phase|period|stage|before|after|nozzle|machine|setting|process)\b/i;
const COUNTED: Record<string, number> = {
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  twelve: 12,
  fifteen: 15,
  twenty: 20,
  thirty: 30,
};
const said = (s: string) => COUNTED[s.toLowerCase()] ?? Number(s);
/** For averages of so many: how wide the limits stand, in average ranges of a group. */
export const A2 = [0, 0, 1.88, 1.023, 0.729, 0.577, 0.483, 0.419, 0.373, 0.337, 0.308];

/** How a point is called: "batch 17", "12 March", "B17". */
const singular = (w: string) =>
  /(?:species|series)$/.test(w)
    ? w
    : /ies$/.test(w)
      ? w.replace(/ies$/, "y")
      : /(?:ch|sh|x|ss)es$/.test(w)
        ? w.slice(0, -2)
        : /[^s]s$/.test(w)
          ? w.slice(0, -1)
          : w;
function calls(t: Table, at: Col | undefined, rows: readonly number[]): { name: (i: number, k: number) => string; noun: string; along: string } {
  const own =
      at &&
      low(sayCol(t, at.name))
        .replace(/\b(?:number|no\.?|id|index|#|starting|beginning|ending|commencing|of|from)\b/g, "")
        .trim(),
    row = !/^(?:row|name|reading|number)$/i.test(t.rowName) && t.rowName.split(" ").length < 3 ? low(t.rowName) : "",
    noun = singular(
      own && /^[a-z][a-z -]{2,18}$/.test(own) && !/^(?:date|time|order|run order)$/.test(own)
        ? own
        : row && !/^(?:date|time)$/.test(row)
          ? row
          : /\bdate|\bday/.test(own ?? "")
            ? "day"
            : "reading",
    );
  if (!at) return { name: (_, k) => `${noun} ${k + 1}`, noun, along: `${cap(plural(noun, 2))}, in order` };
  if (at.type === "date") {
    const year = new Set(rows.map((i) => new Date(at.num![i]! * 864e5).getUTCFullYear())).size === 1;
    return {
      name: (i) => (at.grain === "time" ? at.raw[i]! : dayText(at.num![i]!, (at.grain ?? "day") as Grain, year)),
      noun,
      along: cap(sayCol(t, at.name)),
    };
  }
  return {
    name: (i, k) => {
      const r = squash(at.raw[i] ?? "") || String(k + 1);
      return /^\d+$/.test(r) ? `${noun} ${r}` : r;
    },
    noun,
    along: cap(noun),
  };
}

/** The limits a run of points keeps to. */
export function limitsOf(kind: Kind, way: "mr" | "sd", pts: Found["pts"]): { mid: number; at: (n?: number) => [number | null, number] } {
  const v = pts.map((p) => p.v[0]!),
    floor = (lo: number, none: boolean): number | null => (none && lo <= 0 ? null : lo);
  if (kind === "p" || kind === "u") {
    const all = pts.reduce((a, p) => a + p.v[0]!, 0) / pts.reduce((a, p) => a + (p.n ?? 0), 0);
    return {
      mid: all,
      at: (n = 1) => {
        const e = 3 * Math.sqrt((kind === "p" ? all * (1 - all) : all) / n);
        return [floor(all - e, true), kind === "p" ? Math.min(1, all + e) : all + e];
      },
    };
  }
  if (kind === "c") {
    const c = mean(v),
      e = 3 * Math.sqrt(c);
    return { mid: c, at: () => [floor(c - e, true), c + e] };
  }
  if (kind === "xbar") {
    const m = pts.map((p) => mean(p.v)),
      g = mean(m),
      R = mean(pts.map((p) => p.r ?? Math.max(...p.v) - Math.min(...p.v))),
      n = Math.round(median(pts.map((p) => p.n ?? p.v.length))),
      e = (A2[Math.min(10, n)] ?? 0.308) * R;
    return {
      mid: g,
      at: () => [
        floor(
          g - e,
          m.every((q) => q >= 0),
        ),
        g + e,
      ],
    };
  }
  const c = mean(v),
    e =
      way === "sd"
        ? 3 * Math.sqrt(v.reduce((a, q) => a + (q - c) ** 2, 0) / Math.max(1, v.length - 1))
        : 2.66 * mean(v.slice(1).map((q, k) => Math.abs(q - v[k]!)));
  return {
    mid: c,
    at: () => [
      floor(
        c - e,
        v.every((q) => q >= 0),
      ),
      c + e,
    ],
  };
}

/** The limits as the write-up gives them, wherever it does. */
function stated(m: Pick<Material, "text">): { lo?: number; hi?: number; mid?: number } {
  const one = (re: RegExp) => {
      const q = re.exec(m.text);
      return q ? cellNumber(q[1]!)?.v : undefined;
    },
    N = "[^\\d.\\n]{0,40}?(-?\\d[\\d,]*(?:\\.\\d+)?)",
    U = one(new RegExp(`\\b(?:UCL|upper (?:control |process )?limit)\\b${N}`, "i")),
    L = one(new RegExp(`\\b(?:LCL|lower (?:control |process )?limit)\\b${N}`, "i")),
    C = one(new RegExp(`\\b(?:cent(?:re|er) line|grand mean|process mean|process average|overall mean)\\b${N}`, "i")),
    both = /\blimits?\b[^.\d]{0,40}?(-?\d[\d,]*(?:\.\d+)?)(?: ?[a-z%\u00b0]+)? (?:and|to) (-?\d[\d,]*(?:\.\d+)?)/i.exec(m.text);
  const lo = L ?? (both && U === undefined ? cellNumber(both[1]!)?.v : undefined),
    hi = U ?? (both && L === undefined ? cellNumber(both[2]!)?.v : undefined);
  return { ...(lo !== undefined ? { lo } : {}), ...(hi !== undefined ? { hi } : {}), ...(C !== undefined ? { mid: C } : {}) };
}
const CHANGE =
  /\b(?:chang\w*|replac\w*|fitted|install\w*|switch\w*|introduc\w*|adjust\w*|recalibrat\w*|repair\w*|servic\w*|retrain\w*|train(?:ed|ing)|swap\w*|upgrad\w*|new|cleaned|brought in|set up)\b/i;
/** Where the write-up says the process was changed: the first point after it, and what the change was. */
function changed(m: Pick<Material, "sentences">, pts: Found["pts"], noun: string): { at: number; what: string } | null {
  const names = pts.map((p) => p.name.toLowerCase()),
    least = (k: number) => k >= 6 && pts.length - k >= 6;
  for (const s of m.sentences) {
    if (!CHANGE.test(s.text)) continue;
    const what =
      /\b((?:new|replacement|second|recalibrated|retrained) [a-z]+(?: (?:head|valve|supplier|setting|guide|tip|plate|routine|form|rota|procedure|machine|belt|blade|checklist))?)\b/i.exec(
        s.text,
      )?.[1] ??
      /\b(?:fitted|installed|introduced|replaced|swapped|adjusted|changed|serviced|cleaned|repaired|recalibrated) (?:a |an |the )?([a-z]+(?: [a-z]+)?)/i.exec(
        s.text,
      )?.[1] ??
      "";
    const q = new RegExp(
      `\\b(after|from|since|before|at|on|in|until|between)\\s+(?:the\\s+)?(?:${noun}|sample|batch|day|week|reading|shift|lot|subgroup|month|order)s?\\s+(?:number\\s+)?(\\d+)`,
      "i",
    ).exec(s.text);
    if (q) {
      const k = names.findIndex((n) => new RegExp(`(?:^|\\D)${q[2]}$`).test(n)),
        at = k < 0 ? -1 : /^(?:after|until|between)$/i.test(q[1]!) ? k + 1 : k;
      if (least(at)) return { at, what: low(what) };
    }
    const d = /\b(\d{1,2})(?:st|nd|rd|th)? (?:of )?([A-Z][a-z]{2,8})\b/.exec(s.text);
    if (d) {
      const want = `${d[1]} ${d[2]!.slice(0, 3)}`.toLowerCase(),
        k = names.findIndex((n) => n.startsWith(want));
      if (least(k)) return { at: k, what: low(what) };
    }
  }
  return null;
}

export function find(t: Table, m: Material): Found[] {
  const heads = t.cols.map((c) => `${c.name} ${c.code ?? ""}`).join(" | ");
  if (!TALK.test(`${m.text} ${heads}`) || t.n < 10) return [];
  const rows = kept(t),
    nums = numbers(t).filter((c) => !LIMIT.test(c.name.trim())),
    at =
      t.cols.find((c) => !c.made && c.type === "date") ??
      t.cols.find(
        (c) =>
          !c.made &&
          ORDER.test(`${c.name} ${sayCol(t, c.name)}`) &&
          !(c.type === "number" && c.dp > 0) &&
          !BAD.test(c.name) &&
          !SIZE.test(c.name.replace(/\b(?:n|number)\b/i, "")) &&
          new Set(c.raw).size > 5,
      ),
    meas = nums.filter((c) => c !== at && !(c.type === "order"));
  const order = at?.num && at.type !== "group" && rows.every((i) => has(at, i)) ? [...rows].sort((a, b) => at.num![a]! - at.num![b]! || a - b) : rows,
    near = (c: Col) => {
      const w = low(sayCol(t, c.name))
          .split(/[^a-z]+/)
          .filter((q) => q.length > 2),
        T = m.text.toLowerCase();
      return w.reduce((n, q) => n + T.split(q.slice(0, 7)).length - 1, 0);
    };
  const out: Found[] = [],
    names = calls(t, at, order),
    phase = t.cols.find(
      (c) =>
        c !== at &&
        !c.made &&
        !!c.levels &&
        c.levels.length === 2 &&
        STAGE.test(`${c.name} ${c.levels.join(" ")}`) &&
        order.filter((i, k) => k && c.lv![i] !== c.lv![order[k - 1]!]).length === 1,
    );
  const put = (f: Omit<Found, "split" | "change" | "way" | "noun" | "along"> & { noun?: string; along?: string }, first: (k: number) => number) => {
    if (f.pts.length < 10 && !(f.kind === "xbar" && f.pts.length >= 6)) return;
    const noun = f.noun ?? names.noun,
      s = stated(m),
      b = /\bfirst (\w+) (?:\w+ )?(?:batches|samples|subgroups|readings|days|points|weeks|lots|runs|observations)\b/i.exec(
        m.sentences
          .filter((q) => /\blimits?\b|\bbaseline\b/i.test(q.text))
          .map((q) => q.text)
          .join(" "),
      ),
      base = b && said(b[1]!) >= 6 && said(b[1]!) < f.pts.length - 3 ? said(b[1]!) : undefined,
      scale = f.kind === "p" && (s.hi ?? 0) > 1 ? 100 : 1;
    const agree = (L: ReturnType<typeof limitsOf>) => {
        const [lo, hi] = L.at(median(f.pts.map((p) => p.n ?? 1))),
          ok = (a: number | null | undefined, w: number | undefined) =>
            w === undefined ||
            (a !== null && a !== undefined && Math.abs(a * scale - w) <= Math.max(Math.abs(w) * 0.004, 0.06 * Math.abs(hi - L.mid) * scale));
        return (s.lo !== undefined || s.hi !== undefined) && ok(hi, s.hi) && (ok(lo, s.lo) || (lo === null && (s.lo ?? 0) <= 0));
      },
      from = f.pts.slice(0, base ?? f.pts.length);
    let split: number[] = [],
      change: string[] = [];
    const one = agree(limitsOf(f.kind, "mr", from)),
      sd = !one && f.kind === "x" && agree(limitsOf("x", "sd", from)),
      p1 = phase ? f.pts.findIndex((_, k) => k > 0 && phase.lv![order[first(k)]!] !== phase.lv![order[first(k - 1)]!]) : -1;
    if (p1 >= 5 && f.pts.length - p1 >= 5 && !one && !sd) {
      split = [p1];
      change = [phase!.levels![phase!.lv![order[first(p1 - 1)]!]!]!, phase!.levels![phase!.lv![order[first(p1)]!]!]!];
    } else if (!one && !sd && !base) {
      const c = changed(m, f.pts, noun);
      if (c) {
        split = [c.at];
        change = ["", c.what];
      }
    }
    const given =
        !one && !sd && !split.length && s.hi !== undefined && s.lo !== undefined && s.hi > s.lo
          ? ([s.lo / scale, (s.mid !== undefined && s.mid > s.lo && s.mid < s.hi ? s.mid : (s.lo + s.hi) / 2) / scale, s.hi / scale] as [
              number,
              number,
              number,
            ])
          : undefined,
      all = f.pts.map((p) => (f.kind === "p" || f.kind === "u" ? p.v[0]! / p.n! : mean(p.v))).sort((a, b) => a - b),
      sane = !given || (given[2] > all[Math.floor(all.length * 0.25)]! && (given[0] ?? 0) < all[Math.floor(all.length * 0.75)]!);
    out.push({
      ...f,
      noun,
      along: f.along ?? names.along,
      split,
      change,
      way: sd ? "sd" : "mr",
      ...(base ? { base } : {}),
      ...(given && sane ? { given } : {}),
    });
  };
  // So many bad out of so many looked at.
  const bad = headed(meas, BAD),
    size = bad && headed(meas, SIZE, [bad]),
    whole = (c: Col) => rows.every((i) => !has(c, i) || (Number.isInteger(c.num![i]!) && c.num![i]! >= 0));
  if (bad && size && whole(bad) && rows.every((i) => !has(size, i) || size.num![i]! > 0)) {
    const is = order.filter((i) => has(bad, i) && has(size, i)),
      fits = is.every((i) => bad.num![i]! <= size.num![i]!) && !(PER.test(size.name) && /\bper\b/i.test(m.text));
    put(
      {
        kind: fits ? "p" : "u",
        parts: { ...(at ? { at: at.name } : {}), v: bad.name, n: size.name },
        pts: is.map((i, k) => ({ name: names.name(i, k), v: [bad.num![i]!], n: size.num![i]! })),
        dp: 0,
        heading: sayCol(t, bad.name),
      },
      (k) => order.indexOf(is[k]!),
    );
    return out;
  }
  if (bad && whole(bad) && !(meas.length > 1 && near(meas[0]!) > near(bad) * 2)) {
    const is = order.filter((i) => has(bad, i));
    put(
      {
        kind: "c",
        parts: { ...(at ? { at: at.name } : {}), v: bad.name },
        pts: is.map((i, k) => ({ name: names.name(i, k), v: [bad.num![i]!] })),
        dp: 0,
        heading: sayCol(t, bad.name),
      },
      (k) => order.indexOf(is[k]!),
    );
    return out;
  }
  // Each sample's readings side by side.
  const reps = meas.filter((c) => REPS.test(c.name.trim())),
    stem = (c: Col) =>
      c.name
        .trim()
        .replace(/[\s_.-]*\d{1,2}$/, "")
        .toLowerCase(),
    wide = reps.filter((c) => stem(c) === stem(reps[0]!));
  if (wide.length >= 2 && wide.length <= 10) {
    const is = order.filter((i) => wide.filter((c) => has(c, i)).length >= 2),
      item = stem(wide[0]!),
      heading = headingIn(m, t);
    put(
      {
        kind: "xbar",
        parts: { ...(at ? { at: at.name } : {}), v: wide.map((c) => c.name).join(" | ") },
        pts: is.map((i, k) => ({ name: names.name(i, k), v: wide.flatMap((c) => (has(c, i) ? [c.num![i]!] : [])) })),
        dp: Math.max(...wide.map((c) => c.dp)),
        ...(wide[0]!.unit ? { unit: wide[0]!.unit } : {}),
        heading,
        size: wide.length,
        ...(item.length > 2 && !/^(?:obs|observation|reading|item|unit|sample|value|x)$/i.test(item) ? { item: item.toLowerCase() } : {}),
      },
      (k) => order.indexOf(is[k]!),
    );
    return out;
  }
  // Each sample known by its average and its range.
  const avg = headed(meas, /^(?:sample |subgroup )?(?:mean|average|x[- ]?bar)\b/i),
    rng = headed(meas, /\brange\b|^r$/i, [avg]);
  if (avg && rng) {
    const q =
        /\b(?:samples|subgroups|groups|sets) of (\w+)|\bn ?= ?(\d+)|\b(\w+) (?:[a-z]+ )?(?:in|from|per|a|each) (?:each |every )?(?:sample|subgroup|hour)/i.exec(
          m.text,
        ),
      n = said(q?.[1] ?? q?.[2] ?? q?.[3] ?? ""),
      is = order.filter((i) => has(avg, i) && has(rng, i));
    if (n >= 2 && n <= 10) {
      put(
        {
          kind: "xbar",
          parts: { ...(at ? { at: at.name } : {}), v: avg.name, r: rng.name },
          pts: is.map((i, k) => ({ name: names.name(i, k), v: [avg.num![i]!], r: rng.num![i]!, n })),
          dp: avg.dp,
          ...(avg.unit ? { unit: avg.unit } : {}),
          heading: /^(?:sample |subgroup )?(?:mean|average|x[- ]?bar)$/i.test(avg.name.trim()) ? headingIn(m, t) : sayCol(t, avg.name),
          size: n,
        },
        (k) => order.indexOf(is[k]!),
      );
      return out;
    }
  }
  // The most spoken of among the measured columns.
  const best = [...meas.filter((c) => c.type === "number")].sort((a, b) => near(b) - near(a))[0];
  if (!best) return out;
  // Several rows to each sample, one under another.
  const group = t.cols.find(
    (c) =>
      c !== best &&
      !c.made &&
      ORDER.test(c.name) &&
      (() => {
        const k = order.map((i) => c.raw[i]!.toLowerCase()),
          runs = k.filter((w, i) => !i || w !== k[i - 1]).length,
          n = new Set(k).size;
        return n >= 6 && runs === n && k.length / n >= 2 && k.length / n <= 10;
      })(),
  );
  if (group) {
    const by = new Map<string, number[]>();
    for (const i of order) if (has(best, i)) by.set(group.raw[i]!, [...(by.get(group.raw[i]!) ?? []), i]);
    const G = calls(t, group, order),
      keys = [...by.keys()];
    put(
      {
        kind: "xbar",
        parts: { at: group.name, v: best.name },
        pts: keys.map((q, k) => ({ name: G.name(by.get(q)![0]!, k), v: by.get(q)!.map((i) => best.num![i]!) })),
        dp: best.dp,
        ...(best.unit ? { unit: best.unit } : {}),
        noun: G.noun,
        along: G.along,
        heading: sayCol(t, best.name),
        size: Math.round(median([...by.values()].map((l) => l.length))),
      },
      (k) => order.indexOf(by.get(keys[k]!)![0]!),
    );
    return out;
  }
  const is = order.filter((i) => has(best, i));
  put(
    {
      kind: "x",
      parts: { ...(at ? { at: at.name } : {}), v: best.name },
      pts: is.map((i, k) => ({ name: names.name(i, k), v: [best.num![i]!] })),
      dp: best.dp,
      ...(best.unit ? { unit: best.unit } : {}),
      heading: sayCol(t, best.name),
    },
    (k) => order.indexOf(is[k]!),
  );
  return out;
}
/** What readings headed x1 to x5 are of: the measure the write-up speaks of beside its limits. */
function headingIn(m: Material, t: Table): string {
  const q =
    /\b(?:fill )?(?:weight|volume|length|diameter|width|thickness|temperature|height|time|strength|hardness|depth|pressure|mass|wait\w*|pH|viscosity|moisture|density)\b/i.exec(
      `${t.caption ?? ""} ${(t.over ?? []).join(" ")} ${m.text}`,
    );
  return q ? cap(q[0].toLowerCase().replace(/^ph$/, "pH")) : "";
}
