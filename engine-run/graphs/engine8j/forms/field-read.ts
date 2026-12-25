import { cellNumber, has, kept, squash } from "./kit";
import { headingUnit, isUnit, monthOf, normaliseUnit, parseDay, plainName } from "../num";
import { captionUnit } from "../units";
import { written } from "../written";
import { READ_LIMITS } from "../limits";
import { onlyNames } from "./one-mark";
import type { Col } from "../table";
import type { Material, Table } from "./types";

/**
 * Finds a value read at places, or along two scales at once: a square of numbers whose sides are numbers too, a list of x, y and value, a plate of wells, or
 * a list of arrows. The square is read from the file's own cells, since a table of numbers with numbers for headings has no headings a table reader knows.
 */
export type Side = {
  name: string;
  unit?: string;
  dp: number;
  /** What its numbers are: plain ones, months, days of the calendar, minutes of a clock, or the letters of a plate. */
  kind: "n" | "month" | "date" | "clock" | "letter";
  /** The names of its steps, where they have any. */
  names?: string[];
  /** What stands where it is nought: "window wall", from "distance from window wall". */
  from?: string;
};
export type Found = {
  way: "square" | "list" | "loose" | "arrows";
  x: Side;
  y: Side;
  v: { name: string; unit?: string; dp: number };
  /** One for each reading: across, down or up, the value, and for an arrow how far it goes each way. */
  cells: [number, number, number | null, (number | undefined)?, (number | undefined)?][];
  /** Both sides are lengths, or steps of one grid, so the picture is drawn to scale. */
  place: boolean;
  /** Nought is at the top, as in a file's own rows, a depth or a distance from a wall at the top. */
  down: boolean;
  wells?: boolean;
  /** The columns it came from, where it is a list. */
  parts: Record<string, string>;
};

const MAP =
  /\b(?:(?:laid|lay|set|put|marked|measured|sampled|took readings) (?:out )?(?:in |on |over |along )?(?:a|the) (?:regular |square )?grid|grid (?:over|across)|(?:direction|slope|vector|flow|velocity) fields?|heat ?maps?|contour\w*|iso(?:lines?|lux|therms?|bars?)|false[- ]colou?r|colou?r maps?|spectrogram|sonogram|response surface|surface plot|3d surface|floor ?plan|true to scale|noise map|intensity map|grid of (?:readings|points|measurements|sensors)|across the (?:floor|plan|plate|room|roof|slope|sheet|field|wall|panel|site)|(?:every|each) (?:half |quarter )?(?:\d+(?:\.\d+)? ?)?(?:m|cm|mm|metres?|centimetres?|millimetres?) (?:made|makes|giving|gave|in both|each way|on a grid)|\d+ (?:by|x|\u00d7) \d+ (?:grid|points|readings|matrix|squares))\b/i;
const TWO = /\b(?:both settings|combination|combinations|settings|optim\w+|best|highest yield|parameter sweep|grid search|factorial|response)\b/i;
const LENGTH = /^(?:\u00b5m|um|nm|mm|cm|m|km|in|ft|feet|metres?)$/i;
const PLACE =
  /^(?:x|y|z)$|^[xyz][ _-]?(?:pos\w*|coord\w*|loc\w*|\(.*\))|\b(?:along|across|depth|height|width|from (?:the )?\w+|position|easting|northing|chainage|offset|north|east|down|up the)\b/i;
/** Scales that things are read along. A person, a sample or a repeat is no place on one. */
const SCALE =
  /\b(?:depth|height|altitude|elevation|frequency|freq|hz|khz|temperature|temp|time|hours?|minutes?|seconds?|month|date|day|angle|speed|velocity|rpm|pressure|voltage|current|wavelength|distance|length|thickness|concentration|conc|dose|ph|age|latitude|longitude|power|rate|ratio|load|percent\w*|learning|size)\b/i;
const NOBODY =
  /\b(?:id|participants?|subjects?|persons?|people|pupils?|students?|patients?|respondents?|trials?|reps?|repeats?|replicates?|samples?|runs?|sessions?|questions?|items?|rounds?|blocks?|teams?|players?|no|number|rank|index)\b|_id$|^#$|^n$/i;

const words = (m: Material): string => m.wrote ?? m.text;
/** Heading or note as a side's name: the unit taken out, and what it is measured from. */
export function sideOf(raw: string): Omit<Side, "dp" | "kind"> {
  const u = headingUnit(squash(raw)),
    name = squash(plainName(u.short).replace(/[_]+/g, " ")),
    from = /\bfrom (?:the )?([a-z][a-z' -]{2,28}?)(?: end)?$/i.exec(name)?.[1],
    unit = u.unit ?? /\bin (metres|centimetres|millimetres|m|cm|mm|km)\b/i.exec(raw)?.[1];
  return {
    name,
    ...(unit
      ? {
          unit: normaliseUnit(unit)
            .replace(/^metres$/, "m")
            .replace(/^centimetres$/, "cm")
            .replace(/^millimetres$/, "mm"),
        }
      : {}),
    ...(from && !/^(?:start|zero|left|right|top|bottom)$/i.test(from) ? { from: /\bend$/i.test(name) ? `${from} end` : from } : {}),
  };
}

type Steps = { v: number[]; dp: number; kind: Side["kind"]; names?: string[]; unit?: string; stem?: string };
/** A row or a column of cells as the steps of one scale, always going one way: 0.25, 0.75, 1.25 or "0 m, 5 m", months, dates, times of day, A to H. */
export function stepsOf(cells: readonly string[]): Steps | null {
  const c = cells.map((q) => squash(q ?? ""));
  if (c.length < 4 || c.some((q) => !q)) return null;
  const one = (v: number[]) => v.every((x, i) => !i || x > v[i - 1]!) || v.every((x, i) => !i || x < v[i - 1]!);
  if (c.every((q) => /^[A-Pa-p]$/.test(q))) {
    const v = c.map((q) => q.toUpperCase().charCodeAt(0) - 64);
    return one(v) && Math.abs(v.at(-1)! - v[0]!) === v.length - 1 ? { v, dp: 0, kind: "letter", names: c.map((q) => q.toUpperCase()) } : null;
  }
  if (c.every((q) => /^[a-z]{3,9}\.?$/i.test(q) && monthOf(q) >= 0 && /^(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/i.test(q))) {
    const m = c.map(monthOf),
      v = m.map((x, i) => (i && m.slice(0, i + 1).some((y, k) => k && y < m[k - 1]!) ? x + 12 : x));
    return one(v) ? { v, dp: 0, kind: "month", names: c.map((q) => q.slice(0, 3)) } : null;
  }
  if (c.every((q) => /^\d{1,2}[:.]\d{2}$/.test(q) && Number(q.split(/[:.]/)[1]) < 60) && c.some((q) => q.includes(":"))) {
    const v = c.map((q) => {
      const [h, m] = q.split(/[:.]/).map(Number);
      return h! * 60 + m!;
    });
    return one(v) ? { v, dp: 0, kind: "clock" } : null;
  }
  if (c.every((q) => /[-/ ]/.test(q.slice(1)) && !!parseDay(q))) {
    const v = c.map((q) => parseDay(q)!.d);
    return one(v) && v.every((x) => x % 1 === 0) ? { v, dp: 0, kind: "date" } : null;
  }
  const got = c.map((q) => /^([a-z][a-z .]*?)?[ _=]{0,3}([-+\u2212]?\d[\d,]*(?:\.\d+)?(?:e[-+]?\d+)?)\s?([^\d\s]\S{0,6})?$/i.exec(q));
  if (
    got.some((g) => !g || (g[3] && !isUnit(g[3]))) ||
    new Set(got.map((g) => (g![1] ?? "").toLowerCase())).size > 1 ||
    new Set(got.map((g) => g![3] ?? "")).size > 2
  )
    return null;
  const v = got.map((g) => Number(g![2]!.replace(/,/g, "").replace("\u2212", "-"))),
    unit = got.find((g) => g![3])?.[3],
    stem = got[0]![1]?.trim();
  return one(v) && v.every(Number.isFinite)
    ? {
        v,
        dp: Math.min(4, Math.max(...got.map((g) => g![2]!.split(".")[1]?.length ?? 0))),
        kind: "n",
        ...(unit ? { unit: normaliseUnit(unit) } : {}),
        ...(stem ? { stem } : {}),
      }
    : null;
}
const filled = (r: readonly string[] | undefined): number => (r ?? []).filter((q) => (q ?? "").trim()).length;
const SIDES = /\b(rows?|down|columns?|cols?|across|x|y)\b\s*(?:=|:|\bare\b|\bis\b)\s*([^;,.]+(?:\([^)]*\))?)/gi;

/** What a caption says of both sides: "by distance from the back edge (cm) and from the left (cm)", "distance down the slope, by distance across". The rows come first. */
function bothIn(lines: readonly string[]): [string, string] | null {
  for (const l of lines) {
    const q = /\bby (?:the )?([^,;]*?) and (?:by )?(?:the )?([^,;]+?)\.?$/i.exec(l) ?? /^([^,;=:\d]{4,40}?),? by ([^,;=:\d]{4,40})$/i.exec(l);
    if (q && [q[1]!, q[2]!].every((w) => PLACE.test(w) || SCALE.test(w))) return [q[1]!, q[2]!];
  }
  return null;
}
/** The square of numbers in a file's cells, its sides, and what was typed round it. */
export function square(cells: readonly string[][], m: Material, comma = false, caption = ""): Found | null {
  for (let h = 0; h < Math.min(cells.length - 4, 24); h++) {
    const head = cells[h]!;
    let k = head.length; // A row of a list is no heading: once a full row of numbers has gone by, what follows is more of the same.
    if (
      h &&
      filled(cells[h - 1]) > 2 &&
      filled(cells[h - 1]) >= filled(head) - 1 &&
      cells[h - 1]!.filter((q) => cellNumber(squash(q ?? ""), comma)).length >= filled(cells[h - 1]) * 0.6
    )
      break;
    while (k > 1 && !(head[k - 1] ?? "").trim()) k--;
    if (k < 5) continue;
    const top = stepsOf(head.slice(1, k));
    if (!top) continue;
    const rows: string[][] = [];
    for (let i = h + 1; i < cells.length; i++) {
      const r = cells[i]!;
      if (!(r[0] ?? "").trim() || (filled(r.slice(1, k)) === 0 && filled(r) < 2)) {
        if (rows.length) break;
        else continue;
      }
      if (filled(r) > k + 1) break;
      rows.push(r);
    }
    while (rows.length > 4 && !stepsOf(rows.map((r) => r[0]!))) rows.pop();
    if (rows.length < 4) continue;
    const side = stepsOf(rows.map((r) => r[0]!));
    if (!side) continue;
    const at = rows.map((r) =>
        Array.from({ length: k - 1 }, (_, j) => {
          const q = squash(r[j + 1] ?? "");
          return q ? cellNumber(q, comma) : null;
        }),
      ),
      all = at.flat(),
      n = all.filter(Boolean).length,
      bad = rows.reduce((s, r, i) => s + r.slice(1, k).filter((q, j) => (q ?? "").trim() && !at[i]![j]).length, 0);
    if (n < all.length * 0.6 || bad > all.length * 0.12) continue;
    // Two sides of plain counting numbers and no word on what they are is a list of people by question as likely as a floor.
    const over = cells
        .slice(0, h)
        .map((r) => squash(r.filter((q) => (q ?? "").trim()).join(", ")))
        .filter(Boolean),
      corner = squash(head[0] ?? ""),
      cut = /^(.+?)\s*(?:\\+|\||\/(?!\s*(?:m|s|l|min|h|cm|mm|kg|g|ml|day)\b))\s*(.+)$/.exec(corner),
      said = new Map<string, string>();
    for (const o of over) for (const q of o.matchAll(SIDES)) said.set(/^(?:r|d|y)/i.test(q[1]!) ? "y" : "x", q[2]!.trim());
    const above = over.length ? squash(cells[h - 1]!.filter((q) => (q ?? "").trim()).join(" ")) : "",
      overTop = above && !(cells[h - 1]![0] ?? "").trim() && !/[=:]/.test(above) ? above : "";
    const put = (st: Steps, raw: string): Side => {
      const s = raw ? sideOf(raw) : { name: "" };
      return {
        ...s,
        name:
          s.name ||
          (st.stem ? plainName(st.stem) : st.kind === "month" ? "Month" : st.kind === "date" ? "Date" : st.kind === "clock" ? "Time of day" : ""),
        ...(st.unit ? { unit: st.unit } : {}),
        dp: st.dp,
        kind: st.kind,
        ...(st.names ? { names: st.names } : {}),
      };
    };
    const both = bothIn([caption, ...over]),
      x = put(top, said.get("x") ?? cut?.[2] ?? (overTop || (both?.[1] ?? ""))),
      y = put(side, said.get("y") ?? cut?.[1] ?? (corner && !/^[-.\s]*$/.test(corner) ? corner : (both?.[0] ?? "")));
    if (!x.unit && !x.name && x.kind === "n" && LENGTH.test(y.unit ?? "") && MAP.test(words(m))) x.unit = y.unit!;
    const wells =
      side.kind === "letter" &&
      top.kind === "n" &&
      [
        [8, 12],
        [6, 8],
        [4, 6],
        [16, 24],
        [3, 4],
        [2, 3],
      ].some(([a, b]) => side.v.length === a && top.v.length === b);
    const lines = [caption.replace(/^(?:table|figure)\s*\d+[.:]?\s*/i, ""), ...over].filter(
        (o) => o && ![...o.matchAll(SIDES)].length && o !== overTop,
      ),
      named = valueName(lines, m),
      dp = Math.min(4, Math.max(0, ...all.map((q) => q?.dp ?? 0))),
      unit = named.unit ?? all.find((q) => q?.unit)?.unit;
    const f: Found = {
      way: "square",
      x,
      y,
      v: { name: named.name, ...(unit ? { unit } : {}), dp },
      cells: at.flatMap((r, i) => r.map((q, j): [number, number, number | null] => [top.v[j]!, side.v[i]!, q ? q.v : null])),
      place: false,
      down: true,
      ...(wells ? { wells: true } : {}),
      parts: {},
    };
    return settled(f, m, side.v[0]! < side.v.at(-1)!);
  }
  return null;
}
/** What was read, from the lines over the numbers: "Daylight factor (%) at desk height 0.75 m". */
function valueName(lines: readonly string[], m: Material): { name: string; unit?: string } {
  for (const o of lines) {
    const c = /^(.*?)\s*[([]([^)\]]{1,12})[)\]]/.exec(o),
      u = c && (isUnit(c[2]!.trim()) || c[2] === "%") ? normaliseUnit(c[2]!.trim()) : undefined;
    if (u) return { name: squash(plainName(c![1]!)), unit: u };
    const k = captionUnit(o);
    if (k.unit) return { name: k.name, unit: k.unit };
  }
  void m;
  return { name: "" };
}

const upward = (s: Side): boolean =>
  /^(?:y|z)\b|\b(?:height|freq\w*|pitch|hz|khz|altitude|elevation|north\w*|above|up)\b/i.test(`${s.name} ${s.unit ?? ""}`) &&
  !/\bdepth|below|down|from\b/i.test(s.name);
/** What only both sides together can say: whether it is a place, and which way is up. Null where the sides aren't scales. */
function settled(f: Found, m: Material, rising = true): Found | null {
  const text = words(m),
    { x, y } = f,
    told = MAP.test(text),
    nx = new Set(f.cells.map((c) => c[0])).size,
    ny = new Set(f.cells.map((c) => c[1])).size,
    one = !!x.unit && x.unit === y.unit,
    len = (s: Side) => LENGTH.test(s.unit ?? ""),
    plain = (s: Side) => s.kind === "n" && !s.unit;
  if (!f.wells) {
    if (NOBODY.test(x.name) || NOBODY.test(y.name)) return null;
    if (
      [x, y].some((s) => s.kind === "month") &&
      [x, y].some((s) => (s.kind === "n" && /year/i.test(s.name)) || (s.kind === "n" && yearly(f, s === x ? 0 : 1)))
    )
      return null;
    const known = (s: Side) => s.kind !== "n" || !!s.unit || SCALE.test(s.name) || PLACE.test(s.name);
    if (!(known(x) && known(y)) && !told) return null;
    if ([x, y].every((s) => ["month", "date", "clock"].includes(s.kind)) && !told) return null;
    // Four doses read at four times are four lines. A field has steps enough both ways to be seen, or the write-up calls it one.
    if (!told && !(one && len(x)) && Math.min(nx, ny) < 6 && !(TWO.test(text) && nx * ny >= 16)) return null;
    if (nx < 3 || ny < 3) return null;
  }
  f.place =
    !!f.wells ||
    (one && len(x)) ||
    (told && plain(x) && plain(y) && !x.name && !y.name) ||
    (plain(x) && plain(y) && /^x\b/i.test(x.name) && /^y\b/i.test(y.name) && !TWO.test(text));
  f.down = f.wells || ((y.from ? true : f.way === "square" && !y.name ? rising : !upward(y)) && !(f.way !== "square" && /^y\b/i.test(y.name)));
  if (f.way !== "square" && !/depth|from|below|row|down/i.test(y.name)) f.down = false;
  return f;
}
const yearly = (f: Found, k: 0 | 1): boolean => f.cells.every((c) => c[k] >= 1700 && c[k] <= 2100 && c[k] % 1 === 0);

/* ---------------- lists ---------------- */

const numbersOf = (t: Table): Col[] => t.cols.filter((c) => !c.made && !!c.num && !c.errorOf && t.n - c.gaps >= Math.max(6, t.n * 0.5));
const sideFrom = (t: Table, c: Col): Side => {
  const s = sideOf(c.name),
    month = c.levels && !c.num;
  return {
    ...s,
    ...(c.unit ? { unit: c.unit } : {}),
    dp: c.dp,
    kind: c.type === "date" ? (c.grain === "time" ? "clock" : "date") : month ? "month" : "n",
  };
};
const valued = (c: Col): Found["v"] => ({ name: squash(plainName(headingUnit(c.name).short)), ...(c.unit ? { unit: c.unit } : {}), dp: c.dp });
/** "u_cm_s" is in cm/s, which a heading of underscores can't say. */
const speedOf = (c: Col): string | undefined => {
  const q = /[_ ](mm|cm|m|km)[_ ](?:per[_ ])?(s|min|h|hr)(?:[_^ ]?-?1)?$/i.exec(c.name.trim());
  return q ? `${q[1]!.toLowerCase()}/${q[2]!.toLowerCase().replace("hr", "h")}` : c.unit;
};
const letterOf = (n: string): string => /^d?\s?([a-z])\s?(?:\/\s?dt|dt|_?dot)?$/i.exec(n.trim())?.[1]?.toLowerCase() ?? "";
/** The column of how fast `x` itself changes: "dhares/dt" beside "hares", "change in hares". */
const changes = (cs: readonly Col[], x: Col): Col | undefined => {
  const n = (c: Col) => squash(headingUnit(c.name).short).toLowerCase().replace(/[_-]/g, " "),
    k = n(x).replace(/[^a-z\d ]/g, "");
  return k.length > 1
    ? cs.find(
        (c) =>
          c !== x && new RegExp(`^(?:d ?${k} ?/? ?dt|(?:change|rate of change|growth) (?:in|of) (?:the )?${k}|${k} (?:change|rate))$`).test(n(c)),
      )
    : undefined;
};
/** The column that says how far each arrow goes along `x`, and the one along `y`: "u" and "v", "vx" and "vy", "dx/dt" and "dy/dt". */
function pushes(cs: readonly Col[], x: Col, y: Col): [Col, Col] | null {
  const n = (c: Col) => squash(headingUnit(c.name).short).toLowerCase().replace(/[_-]/g, " "),
    of = (re: RegExp) => cs.find((c) => c !== x && c !== y && re.test(n(c))),
    lx = letterOf(n(x)) || "x",
    ly = letterOf(n(y)) || "y";
  for (const [a, b] of [
    [/^u(?:\s|$)|^u ?vel/, /^v(?:\s|$)|^v ?vel/],
    [
      /^(?:v|u|f|e|b|vel|velocity|speed|flow) ?x$|^x ?(?:vel\w*|speed|component|force)$/,
      /^(?:v|u|f|e|b|vel|velocity|speed|flow) ?y$|^y ?(?:vel\w*|speed|component|force)$/,
    ],
    [new RegExp(`^d ?${lx} ?(?:/ ?dt|dt)?$`), new RegExp(`^d ?${ly} ?(?:/ ?dt|dt)?$`)],
    [/^east(?:ward)?s? (?:vel|speed|flow|current)/, /^north(?:ward)?s? (?:vel|speed|flow|current)/],
  ] as const) {
    const p = of(a),
      q = of(b);
    if (p && q && p !== q) return [p, q];
  }
  const p = changes(cs, x),
    q = changes(cs, y);
  return p && q ? [p, q] : null;
}
/** A list of x, y and value, or of x, y and an arrow. */
export function listed(t: Table, m: Material): Found[] {
  const cs = numbersOf(t);
  if (cs.length < 3 || t.n < 9) return [];
  const text = words(m),
    rows = kept(t),
    H = (c: Col) => squash(c.name).replace(/_/g, " "),
    nameX = cs.find((c) => /^x\b/i.test(H(c))),
    nameY = cs.find((c) => /^y\b/i.test(H(c)));
  const lens = cs.filter((c) => LENGTH.test(c.unit ?? "") && PLACE.test(H(c))),
    pair: [Col, Col] | null =
      nameX && nameY
        ? [nameX, nameY]
        : lens.length === 2 && lens[0]!.unit === lens[1]!.unit
          ? /\b(?:depth|height|down|up|from|y)\b/i.test(H(lens[0]!)) && !/\b(?:depth|height|down|up|y)\b/i.test(H(lens[1]!))
            ? [lens[1]!, lens[0]!]
            : [lens[0]!, lens[1]!]
          : cs.find((c) => /^col(?:umn)?s?$/i.test(H(c))) && cs.find((c) => /^rows?$/i.test(H(c)))
            ? [cs.find((c) => /^col(?:umn)?s?$/i.test(H(c)))!, cs.find((c) => /^rows?$/i.test(H(c)))!]
            : null;
  const lv = (c: Col): number => new Set(rows.filter((i) => has(c, i)).map((i) => c.num![i]!)).size,
    make = (way: Found["way"], x: Col, y: Col, v: Col | null, uv?: [Col, Col]): Found => ({
      way,
      x: sideFrom(t, x),
      y: sideFrom(t, y),
      v: v ? valued(v) : { name: "Speed", ...(speedOf(uv![0]) ? { unit: speedOf(uv![0])! } : {}), dp: Math.max(uv![0].dp, uv![1].dp) },
      place: false,
      down: false,
      parts: { x: x.name, y: y.name, ...(v ? { v: v.name } : {}), ...(uv ? { u: uv[0].name, w: uv[1].name } : {}) },
      cells: rows.flatMap((i): Found["cells"] =>
        has(x, i) && has(y, i) && (!uv || (has(uv[0], i) && has(uv[1], i)))
          ? [
              [
                x.num![i]!,
                y.num![i]!,
                uv ? Math.hypot(uv[0].num![i]!, uv[1].num![i]!) : has(v!, i) ? v!.num![i]! : null,
                uv?.[0].num![i],
                uv?.[1].num![i],
              ],
            ]
          : [],
      ),
    });
  const once = (f: Found): boolean => new Set(f.cells.map((c) => `${c[0]}|${c[1]}`)).size === f.cells.length;
  const moved =
    !pair && cs.length > 3
      ? cs.flatMap((x, i) => cs.slice(i + 1).flatMap((y): [Col, Col][] => (changes(cs, x) && changes(cs, y) ? [[x, y]] : [])))[0]
      : undefined;
  if (pair ?? moved) {
    const [x, y] = (pair ?? moved)!,
      uv = pushes(cs, x, y);
    if (uv) {
      const f = make("arrows", x, y, null, uv);
      if (f.cells.length >= 12 && once(f) && lv(x) > 2 && lv(y) > 2) {
        f.place = LENGTH.test(f.x.unit ?? "") && f.x.unit === f.y.unit;
        f.down = /depth/i.test(f.y.name);
        return [f];
      }
    }
    const vs = cs.filter(
        (c) =>
          c !== x &&
          c !== y &&
          c.type !== "date" &&
          !NOBODY.test(H(c)) &&
          !onlyNames(t, c) &&
          !/^(?:row|col(?:umn)?|z)$/i.test(H(c)) &&
          !/^(?:minutes?|seconds?|hours?|time|date|day|frame|step|order)\b/i.test(H(c)) &&
          (!LENGTH.test(c.unit ?? "") || cs.length === 3),
      ),
      ranked = [...new Set(vs)].sort((a, b) => about(b, text) - about(a, text));
    const sited = (c: Col) => /^[xyz]\b|\b(?:along|across|from|easting|northing|chainage|offset|position)\b/i.test(H(c)),
      long = LENGTH.test(x.unit ?? "") && x.unit === y.unit,
      real = long || MAP.test(text) || TWO.test(text);
    if (real)
      for (const v of ranked.slice(0, 2)) {
        const f = make("list", x, y, v);
        if (!once(f) || f.cells.length < 12) continue;
        const nx = lv(x),
          ny = lv(y),
          even = f.cells.length >= nx * ny * 0.6 && nx > 2 && ny > 2;
        if (!even) f.way = "loose";
        if (!even && (!f.x.unit || f.x.unit !== f.y.unit || (!(sited(x) && sited(y)) && !MAP.test(text)))) continue;
        const s = settled(f, m) ?? (even ? null : f);
        if (s) {
          if (!even) {
            s.place = true;
            s.down = /depth|from/i.test(s.y.name);
          }
          return [s];
        }
      }
    return [];
  }
  // Two settings, each crossed with every step of the other, and one thing read at every crossing.
  const sides = t.cols
    .filter(
      (c) =>
        !c.made &&
        !c.errorOf &&
        c.gaps === 0 &&
        (!!c.num || (c.type === "group" && (c.levels ?? []).length > 3 && c.levels!.every((l) => /^[a-z]{3,9}$/i.test(l) && monthOf(l) >= 0))),
    )
    .filter((c) => !NOBODY.test(H(c)) && (c.type === "date" || !c.num || !!c.unit || SCALE.test(H(c))))
    .map((c) => ({ c, n: c.num ? lv(c) : c.levels!.length }))
    .filter((q) => q.n > 3 && q.n <= rows.length / 3);
  for (let i = 0; i < sides.length; i++)
    for (let j = i + 1; j < sides.length; j++) {
      const a = sides[i]!,
        b = sides[j]!;
      if (Math.abs(a.n * b.n - rows.length) > rows.length * 0.25 || rows.length > a.n * b.n) continue;
      const upright = (c: Col) => /\b(?:depth|height|frequency|freq|altitude)\b|\bhz\b/i.test(H(c)),
        across = (c: Col) => c.type === "date" || !c.num || /\b(?:time|month|date|day|hour)\b/i.test(H(c)),
        [x, y] = (upright(a.c) && !upright(b.c)) || (across(b.c) && !across(a.c)) ? [b.c, a.c] : [a.c, b.c];
      const vs = cs.filter((c) => c !== x && c !== y && !NOBODY.test(H(c)) && c.type !== "date").sort((p, q) => about(q, text) - about(p, text));
      for (const v of vs.slice(0, 1)) {
        const num = (c: Col, i: number) => (c.num ? c.num[i]! : monthOf(c.levels![c.lv![i]!]!)),
          f = make(
            "list",
            { ...x, num: x.num ?? Float64Array.from({ length: t.n }, (_, i) => num(x, i)) },
            { ...y, num: y.num ?? Float64Array.from({ length: t.n }, (_, i) => num(y, i)) },
            v,
          );
        for (const s of [f.x, f.y])
          if (s.kind === "month")
            s.names = Array.from({ length: 12 }, (_, i) => ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][i]!);
        if (!once(f)) continue;
        const s = settled(f, m);
        if (s && (MAP.test(text) || TWO.test(text) || upright(x) || upright(y))) return [s];
      }
    }
  return [];
}
const about = (c: Col, text: string): number => {
  const n = squash(plainName(headingUnit(c.name).short)).toLowerCase();
  return n.length > 2 && text.toLowerCase().includes(n) ? 1 : 0;
};

/* ---------------- both ---------------- */

const FOUND = new WeakMap<Material, Map<string, Found[]>>(),
  same = (a: object, b: object): boolean => JSON.stringify(a) === JSON.stringify(b);
export function fieldsIn(t: Table, m: Material): Found[] {
  const had = FOUND.get(m) ?? new Map<string, Found[]>(),
    one = had.get(t.id) ?? found(t, m);
  had.set(t.id, one);
  FOUND.set(m, had);
  return one;
}
/** All of a file's cells, with what stands past the sixtieth of a row. A row that was cut and has nothing kept past it would show a part as the whole. */
const whole = (g: NonNullable<Material["grids"]>[number]): string[][] => {
  const all = g.rest ? [...g.cells, ...g.rest.cells] : g.cells;
  return g.wide
    ? all.map((r, i) => (g.wide![i]?.length ? [...r, ...g.wide![i]!] : r))
    : g.from.kind !== "csv" && all.some((r) => r.length >= READ_LIMITS.columns)
      ? []
      : all;
};
function found(t: Table, m: Material): Found[] {
  const g = (m.grids ?? []).find((q) => same(q.from, t.from)),
    s = g && g.cells.length > 4 ? square(whole(g), m, g.comma, g.caption) : null;
  if (s) return [s];
  return t.turned || t.made ? [] : listed(t, m);
}

/* ---------------- the line the write-up draws ---------------- */

export type Limit = { v: number; dp: number };
const LIMIT =
    /\b(?:limits?|thresholds?|guid(?:ance|elines?)|minimum|at least|the least|maximum|no more than|must|should|needs?|needed|recommend\w*|standards?|regulations?|safe|critical|target|comfort\w*|allow\w*|legal|action level|hypoxi\w*|lethal|yield(?:s|ed)?|fails?|dies?|kill\w*|frost|freez\w*|harm\w*|damag\w*|spoil\w*|unsafe|count(?:s|ed)? as|enough|too (?:dark|loud|hot|cold|low|high|weak|dim))\b/i,
  CROSS =
    /\b(?:under|below|over|above|past|beyond|reach(?:es|ed|ing)?|pass(?:es|ed|ing)?|at least|less than|more than|exceed\w*|get(?:s)?|hit(?:s)?|the|or more|or less)\s+(?:the |a |an )?$/i;
/** The value readings are held to: one the title sets them against, or one the write-up calls a limit, in the same unit and among the readings. */
export function limitOf(f: Pick<Found, "v" | "x" | "y" | "cells">, lo: number, hi: number, title: string, m: Material): Limit | null {
  const u = (w?: string) => (w ? normaliseUnit(w) : undefined),
    all0 = f.cells.flatMap((c) => (c[2] === null ? [] : [c[2]])),
    least = Math.max(2, all0.length * 0.015),
    fits = (w: ReturnType<typeof written>[number]) =>
      w.v > lo &&
      w.v < hi &&
      all0.filter((v) => v >= w.v).length >= least &&
      all0.filter((v) => v < w.v).length >= least /* the best reading is no limit */ &&
      u(w.unit) === u(f.v.unit) &&
      !(f.v.unit === undefined && !f.v.name),
    T = written(title).filter((w) => fits(w) && /\d/.test(w.text) && CROSS.test(title.slice(0, w.at)));
  const all = m.sentences.flatMap((s) =>
      written(s.text)
        .filter((w) => fits(w) && /\d/.test(w.text))
        .map((w) => ({
          w,
          s: s.text,
          k:
            (LIMIT.test(s.text) ? 2 : 0) +
            (CROSS.test(s.text.slice(0, w.at)) || /^\s?(?:\S+ )?is (?:the|a|what|too)/.test(s.text.slice(w.end)) ? 1 : 0),
        })),
    ),
    tally = (v: number) => all.filter((q) => q.w.v === v).reduce((n, q) => n + q.k, 0);
  if (T.length) {
    const w = T.sort((a, b) => tally(b.v) - tally(a.v))[0]!;
    if (tally(w.v) > 0 || /\b(?:under|below|over|above|at least|less than|more than|reach\w*|exceed\w*)\s*$/i.test(title.slice(0, w.at)))
      return { v: w.v, dp: w.dp };
  }
  const best = all.filter((q) => q.k >= 2).sort((a, b) => tally(b.w.v) + b.k - tally(a.w.v) - a.k)[0];
  return best ? { v: best.w.v, dp: best.w.dp } : null;
}
