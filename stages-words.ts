import { byForm } from "./stages-forms";
import { all, end, isNumber, sentences, size, type Lines, type Says, type Told } from "./stages-kit";

/**
 * The words of "How it was done" (graphs/STAGES.md): a line for each stage, true of this very graph, in its own numbers and names.
 *
 * What a mark is, and what its lines are, the engine has worked out already for the line under the title and for the drawing's own notes, so these lines are taken
 * from there. What stands out at the end comes from the marks that are drawn strong. A step with nothing true to say has no line, and comes in with the next.
 */
/** What one mark is and how many there are, with the rows left out where that fits. Sentences about lines and strong marks wait for the step that brings them. */
export function marksOf(w: Told, more?: RegExp): Lines {
  const later = /\b(?:lines?|curves?|bold|thick|large|rings?|arrows?|averages?|medians?|strongest|dashed|between)\b/i,
    [one = "", ...rest] = w.count,
    next = rest.filter((t) => (more ? more.test(t) : !later.test(t))),
    left = w.left(),
    /* "744 hours, each dot standing where the wind came from." */ stands = /^Each (\S+) is an? [^,]+, ([^;,]+)/.exec(next[0] ?? ""),
    /* "26 students, one line each: how much higher..." says enough before its colon. */ cut = end(one.split(/[:;]\s/)[0]!);
  return [
    left && `${one} ${left}`,
    left && `${cut} ${left}`,
    next[0] && `${one} ${next[0]}`,
    stands && !/ each\b/.test(one) && `${one.replace(/\.$/, "")}, each ${stands[1]} ${stands[2]!.replace(/\.$/, "")}.`,
    one,
    next[0] && `${cut} ${next[0]}`,
    next[0] && `${one} ${end(next[0].split(/, /)[0]!)}`,
    next[0] && `${cut} ${end(next[0].split(/[:;]\s/)[0]!)}`,
    cut,
    next[0],
  ];
}
/** The limit or the moment the graph draws a level line for. */
export const limitOf = (w: Told): string => (w.r.guide ? w.limit() : "");
export const dashed = (w: Told): string => {
  const t = limitOf(w);
  return t && end(`${w.rule("guides", true)} marks ${t}`);
};
const said = (t: string): string => end(t.replace(/^Lines join/, "The line joins").replace(/^The short black lines are/, "The short bold lines are"));
/** What two or more names share, where they differ in one half alone: "Two previous convictions" of "Employed, two previous convictions" and "Unemployed, two previous convictions". */
const shared = (l: readonly string[]): string => {
  const two = l.map((t) => t.split(/, /));
  if (l.length < 2 || two.some((q) => q.length !== 2)) return "";
  const same = (k: number) => new Set(two.map((q) => q[k]!.toLowerCase())).size === 1;
  return same(1) ? two[0]![1]!.charAt(0).toUpperCase() + two[0]![1]!.slice(1) : same(0) ? two[0]![0]! : "";
};
/** "Moss, at 36% and Rush, at 12%": the strong things with their numbers. */
const named = (w: Told): string[] =>
  w.bold().map((b) => {
    const name = b.rows.find((t) => !isNumber(t) && /\p{L}{2}/u.test(t) && !/ \d[\d.,]*$/.test(t));
    return isNumber(b.title.replace(/ ± .*$/, "")) || /^[−+-]?[£$€]?\d/.test(b.title)
      ? name
        ? `${name} at ${b.title.replace(/ ± .*$/, "")}`
        : b.rows[0]
          ? `${b.title.replace(/ ± .*$/, "")} at ${b.rows[0].replace(/^.*\D (?=[\d.,]+$)/, "")}`
          : ""
      : b.title;
  });
/** Two groups with how many are in each, or how many groups there are. */
function sorted(w: Told, part: string | undefined): Lines {
  const l = w.levels(part),
    what = part ? w.what(part) : "",
    many = w.many(),
    ns = l.map((q) => q.n),
    lo = Math.min(...ns),
    hi = Math.max(...ns);
  if (l.length < 2) return [];
  const each = l.map((q) => `${q.name} (${q.n.toLocaleString("en-GB")})`);
  return [
    /^(?:group|name|set|kind|type|condition|cond)$/i.test(what) ? false : `Sorted by ${what}: ${all(each)}.`,
    `Set side by side: ${all(each)}.`,
    `Set side by side in ${l.length} groups${lo === hi ? ` of ${lo}` : `, of ${lo} to ${hi}`}${many && size(many) < 3 ? ` ${many}` : ""}.`,
    `Set side by side in ${l.length} groups.`,
  ];
}
function strips(w: Told): Says {
  const r = w.r,
    y = r.y[0]!,
    word = w.centre() === "mean" ? "average" : "median",
    mids = w.numbers("guides"),
    strong = w.boldIn(r.by),
    groups = w.levels(r.by),
    value = (n: string) => {
      const q = groups.find((l) => l.name === n);
      return q ? w.middle(y, q.rows, w.centre(), r.y.length === 1 ? 1 : 0) : "";
    },
    printed = w.numbers("finding"),
    one = strong.length === 1 ? strong[0]! : "";
  return {
    marks: marksOf(w),
    groups: sorted(w, r.by),
    guides: [
      mids.length && mids.length < 4 && groups.length === mids.length ? `The tick is each group's ${word}: ${all(mids)}.` : false,
      w.has("guides", /gx-mean/) || mids.length ? `The tick is each group's ${word}.` : false,
      dashed(w),
    ],
    finding: [
      one && printed.length === 1 && `Bold: ${one}, with ${word === "average" ? "an average" : "a median"} of ${printed[0]}.`,
      printed.length > 1 &&
        printed.length === groups.length / 2 &&
        strong.length &&
        `Bold: ${one || shared(strong)}. The numbers are how far each ${word} moved.`,
      shared(strong) && `Bold: ${shared(strong)}, whose ${word}s are ${all(strong.map(value))}.`,
      strong.length > 1 && `Bold: ${all(strong)}, whose ${word}s are ${all(strong.map(value))}.`,
      strong.length > 0 && `Bold: ${all(strong)}.`,
      printed.length > 1 && printed.length === groups.length / 2 && `The numbers are how far each ${word} moved.`,
      printed.length === 1 && `The number set large is the ${word}, ${printed[0]}.`,
    ],
  };
}

function small(w: Told): Says {
  const r = w.r,
    y = r.y[0]!,
    rows = w.levels(r.by),
    bold = named(w).filter(Boolean),
    names = w.boldIn(r.by),
    print = (i: number, part = y) => w.G.print(part, i).replace(/ ± .*$/, "");
  if (r.small === "pair") {
    const [a, b] = r.y.length > 1 ? r.y : [y, y],
      A = w.G.val(a!),
      B = w.G.val(b!),
      [na, nb] = [w.G.name(a), w.G.name(b)].map((t) => t.replace(/,(?!\d).*$/, "")),
      real = A.flatMap((v, i) => (v !== null && B[i] !== null ? [Math.sign(B[i]! - v)] : [])),
      up = real.filter((q) => q > 0).length,
      down = real.filter((q) => q < 0).length,
      n = Math.max(up, down),
      way = up > down ? "above" : "below",
      hot = names.map((t) => rows.find((l) => l.name === t)!.rows[0]!),
      many = w.many();
    return {
      marks: [
        ...(w.count[0] && w.left() ? [`${w.count[0]} ${w.left()}`] : []),
        ...(many ? [`${real.length} ${many}, each a line from ${all(w.ins([na!, nb!])).replace(" and ", " to ")}.`] : []),
        ...marksOf(w),
        many ? false : `One line for each row, from ${all(w.ins([na!, nb!])).replace(" and ", " to ")}.`,
      ],
      groups: [],
      guides: [dashed(w)],
      finding: [
        hot.length && hot.length < 3 && hot.length < rows.length
          ? `Bold: ${all(hot.map((i) => `${w.G.called(w.G.col(r.by)!.levels![w.G.col(r.by)!.v![i]!]!, r.by)}, from ${print(i, a)} to ${print(i, b)}`))}.`
          : false,
        n < real.length && many && `Bold: ${nb}, ${way} ${na} for ${n} of ${real.length} ${many}.`,
        n === real.length && many && `Bold: ${nb}, ${way} ${na} for all ${n} ${many}.`,
        `Bold: ${nb}, joined to ${na} by a line.`,
      ],
    };
  }
  if (r.small === "run") {
    const lines = rows.length > 1 ? rows : [],
      xs = w.G.val(r.x!),
      path = (l: { rows: number[] }) => {
        const at = l.rows.filter((i) => xs[i] !== null && w.G.val(y)[i] !== null).sort((p, q) => xs[p]! - xs[q]!);
        return at.length > 1 ? [print(at[0]!), print(at.at(-1)!)] : [];
      },
      f = w.G.fact(r.mark),
      dark = w
        .bold()
        .map((b) =>
          lines.find((l) =>
            [b.title, ...b.rows].some((t) => t.toLowerCase() === l.name.toLowerCase() || t.toLowerCase().startsWith(`${l.name.toLowerCase()}, `)),
          ),
        ),
      alone = dark.length && dark[0] && dark.every((l) => l === dark[0]) ? dark[0] : undefined,
      hot = alone ? [alone] : names.length ? lines.filter((l) => names.includes(l.name)) : [],
      large = w.texts("finding").filter((t) => /^\d[\d.,]* \p{Ll}/u.test(t) && lines.some((l) => t.toLowerCase().includes(l.name.toLowerCase()))),
      one = hot.length === 1 ? hot[0]! : undefined,
      ends = one ? path(one) : [];
    return {
      marks: [
        w.many() === "lines" && `${lines.length} lines: ${all(lines.map((l) => l.name))}.`,
        ...marksOf(w).filter((t) => (w.many() !== "lines" && !/^1 /.test(String(t))) || !/one line each/.test(String(t))),
        lines.length === 2 && !w.many() ? `One line for ${lines[0]!.name}, one for ${lines[1]!.name}.` : false,
        lines.length > 1 && `${lines.length} lines: ${all(lines.map((l) => l.name))}.`,
        r.y.length === 2 && lines.length < 2 && `One line for ${w.in(w.G.name(r.y[0]))}, one for ${w.in(w.G.name(r.y[1]))}.`,
        lines.length < 2 && "Each dot is one reading, joined to the next.",
      ],
      groups: [],
      guides: [dashed(w)],
      finding: [
        one && f?.kind === "max" && f.where?.includes(one.name) ? `Bold: ${one.name}, which reached ${w.G.value(f.id)!.text}.` : false,
        one &&
          large.length === 2 &&
          !large.some((q) => q.toLowerCase().includes(one.name.toLowerCase()) && ends.some((t) => q.startsWith(t))) &&
          `Bold: ${one.name}. The large numbers are ${all(large)}.`,
        one && ends.length === 2 && `Bold: ${one.name}, from ${ends[0]} to ${ends[1]}.`,
        large.length === 2 && `The two numbers set large are ${all(large)}.`,
        hot.length > 1 && hot.length < lines.length && `Bold: ${all(hot.map((l) => l.name))}.`,
        bold.length > 0 && bold.length < 3 && `Bold: ${all(bold)}.`,
      ],
    };
  }
  const val = (t: string) => {
    const l = rows.find((q) => q.name === t);
    return l ? `${t} at ${print(l.rows[0]!)}` : t;
  };
  if (r.small === "sides") {
    const [a, b] = r.y.map((c) => w.in(w.G.name(c).replace(/,(?!\d).*$/, ""))),
      /* "Ease of parking, performance" is a row and which of its two marks. */ pairs = w.bold().flatMap((q) => {
        const m = /^(.+), ([^,]+)$/.exec(q.rows[0] ?? "");
        return m ? [[q.title.replace(/ ± .*$/, ""), m[1]!, m[2]!] as const] : [];
      });
    return {
      marks: [w.count[0], ...marksOf(w), b && "Each row has two marks, for two things measured."],
      groups: [],
      guides: [dashed(w)],
      finding: [
        names.length === 1 &&
          b &&
          `Bold: ${names[0]}, with ${print(rows.find((l) => l.name === names[0])!.rows[0]!)} for ${a} and ${print(rows.find((l) => l.name === names[0])!.rows[0]!, r.y[1])} for ${b}.`,
        pairs.length > 0 &&
          pairs.length < 3 &&
          pairs.every((q) => q[2] === pairs[0]![2]) &&
          `Bold: ${all(pairs.map((q) => `${q[1]} at ${q[0]}`))} for ${pairs[0]![2]}.`,
        pairs.length > 0 && pairs.length < 3 && `Bold: ${all(pairs.map((q) => `${q[1]} at ${q[0]}`))}.`,
        names.length > 0 && `Bold: ${all(names)}.`,
        b && `The two marks in each row are ${all(w.ins([w.G.name(r.y[0]), w.G.name(r.y[1])]))}.`,
      ],
    };
  }
  return {
    marks: marksOf(w),
    groups: [],
    guides: [dashed(w)],
    finding: [
      bold.length > 0 && bold.length < 3 && `Bold: ${all(bold)}.`,
      names.length > 0 && `Bold: ${all(names.map(val))}.`,
      names.length > 0 && `Bold: ${all(names)}.`,
    ],
  };
}

function time(w: Told): Says {
  const r = w.r,
    join = w.lines(/^Lines join/),
    short = w.lines(/^The short black lines/),
    strong = w.boldIn(r.by),
    mid = w.centre() === "mean" ? "average" : "median",
    printed = w.numbers("finding"),
    path = w
      .texts("groups")
      .flatMap((t) => (strong[0] && t.toLowerCase().startsWith(strong[0].toLowerCase()) ? [t.slice(strong[0].length).trim()] : []))
      .find((t) => /\d.* to /.test(t));
  return {
    marks: marksOf(w),
    groups: [
      join && w.levels(r.by).length > 1 ? `Each line joins one group's ${mid}s: ${all(w.levels(r.by).map((l) => l.name))}.` : false,
      join && w.levels(r.by).length > 1 ? `Each line joins one group's ${mid}s.` : false,
      join && said(join),
      `The line follows the ${mid}.`,
    ],
    guides: [dashed(w)],
    finding: [
      short && printed.length > 1 && printed.length < 5 && `${short.replace("short black", "short bold")}: ${all(printed)}.`,
      short && said(short),
      strong.length === 1 && path && `Bold: ${strong[0]}, from ${path}.`,
      strong.length > 0 && `Bold: ${all(strong)}.`,
      printed.length > 1 && printed.length < 5 && `The short lines are averages: ${all(printed)}.`,
    ],
  };
}

function cloud(w: Told): Says {
  const r = w.r,
    join = w.lines(/line joins|Lines join/),
    bars = /\bbars their (\w+)/.exec(w.lines(/\bbars their\b/))?.[1],
    f = w.G.fact(r.mark),
    x = w.what(r.x),
    u = w.G.col(r.x)?.unit ?? /, (\S{1,5})$/.exec(w.G.name(r.x))?.[1] ?? "",
    seen = w
      .bold()
      .filter((b) => w.numbers("finding").includes(b.title))
      .map((b) => `${b.title} at ${/([\d.,]+)[^\d]*$/.exec(b.rows.at(-1) ?? "")?.[1] ?? ""}${/^[%°]/.test(u) || !u ? u : ` ${u}`}`),
    two = w.levels(r.by).length > 1,
    strong = w.boldIn(r.by),
    v = w.G.value(r.mark)?.text ?? w.numbers("finding").find(Boolean) ?? "",
    slope = /^([+−]?)(\d.*(?:for each|for every).*)$/.exec(
      w
        .texts("guides")
        .concat(w.texts("finding"))
        .find((t) => /for each|for every/.test(t)) ?? "",
    ),
    at0 = f?.where ? new RegExp(`${(r.x ?? "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} = ([^=]+?)(?: and |$)`).exec(f.where)?.[1] : undefined,
    at = at0 && u && !at0.includes(u) ? `${at0}${/^[%°]/.test(u) ? "" : " "}${u}` : at0,
    kind = f?.kind === "mean" ? "average" : f?.kind === "median" ? "median" : "",
    lines: Lines = [
      join && (two ? `The lines join each group's ${/median/.test(join) ? "medians" : "averages"}.` : said(join)),
      bars && !/^\S*s\b/.test(x) && `The bars are the ${bars} at each ${x}, joined by a line.`,
      bars && `The bars are the ${bars} of each column, joined by a line.`,
      w.numbers("guides").length > 1 && `The numbers are the ${bars ?? (/median/.test(join) ? "medians" : "averages")}: ${all(w.numbers("guides"))}.`,
    ];
  return {
    marks: [...(two && w.at("marks").length ? [`${w.count[0]?.replace(/\.$/, "")}: ${all(w.levels(r.by).map((l) => l.name))}.`] : []), ...marksOf(w)],
    groups: lines,
    guides: [
      r.guide &&
        w.has("guides", /gx-guide/) &&
        join &&
        !w.has("groups", /./) &&
        `The lines join the ${/median/.test(join) ? "medians" : "averages"}, and the dashed one is ${limitOf(w)}.`,
      r.guide ? dashed(w) : false,
      ...lines,
      slope && `The line ${slope[1] === "−" ? "falls" : "rises"} ${slope[2]}.`,
    ],
    finding: [
      seen.length > 1 && seen.length < 4 && seen.every((t) => /at \d/.test(t)) && `Bold: ${all(seen)}.`,
      strong.length === 1 && v && at && w.has("finding", /gx-ring/) && `Bold: ${strong[0]}. The ring is its ${kind || "reading"} at ${at}, ${v}.`,
      strong.length === 1 &&
        w.numbers("finding").length === 2 &&
        kind &&
        `Bold: ${strong[0]}, whose ${kind}s go from ${w.numbers("finding").join(" to ")}.`,
      v && at && kind && w.has("finding", /gx-ring/) && `Bold: the readings at ${at}, whose ${kind} is ${v}.`,
      v && at && `Bold: ${v}, at ${at}.`,
      w.bold().length > 0 && w.bold().length < 4 && `Bold: ${all(w.bold().map((b) => b.title))}.`,
      strong.length > 0 && `Bold: ${all(strong)}.`,
      v && `Bold: ${v}.`,
    ],
  };
}

function shares(w: Told): Says {
  const strong = w.bold().flatMap((q) => (q.rows[0] ? [[q.rows[0], q.title.replace(/, .*$/, "")] as const] : [])),
    rest = w.numbers("finding").filter((t) => !strong.some((q) => q[1] === t));
  return {
    marks: [
      w.texts("marks").some((t) => /^[\d.]+%$/.test(t))
        ? "Each line is as long as its share, set beside it."
        : "Each line is as long as its share, with the count beside it.",
    ],
    finding: [
      strong.length === 1 && rest.length === 1 && `Bold: ${strong[0]![0]}, ${strong[0]![1]} against ${rest[0]}.`,
      strong.length > 0 && strong.length < 3 && `Bold: ${all(strong.map((q) => `${q[0]} (${q[1]})`))}.`,
      strong.length > 0 && `Bold: ${strong[0]![0]}, ${strong[0]![1]}.`,
    ],
  };
}

function whole(w: Told): Says {
  const r = w.r,
    lead = r.lead?.length ? r.lead : (r.strongs ?? (r.strong ? [r.strong] : [])),
    big = w
      .at("finding")
      .filter((l) => l.big)
      .map((l) => l.text.split(" ")[0]!),
    nums = big.length > 1 ? big : w.numbers("finding");
  return {
    marks: [w.count.join(" "), w.count[0], ...marksOf(w, /./)],
    finding: [
      lead.length > 0 && nums.length > 1 && nums.length < 5 && `Bold: ${all(lead)}, ${all(nums)} from the top row down.`,
      lead.length > 0 && nums.length === 1 && `Bold: ${all(lead)}, ${nums[0]} of the whole.`,
      lead.length > 0 && `Bold: ${all(lead)}.`,
    ],
  };
}

/** The words of a graph, whatever its kind: the lines each step could have, best first. */
/** The number printed largest at the finding and what is printed with it: "6 of 10 sandy silt loam". The last thing left to say, and true of every graph. */
const large = (w: Told): string[] => {
  const l1 = w
    .at("finding")
    .map((l) => l.lines)
    .reduce<string[][]>(
      (o, l) =>
        o.length && o.at(-1)!.length === 1 && isNumber(o.at(-1)![0]!) && !isNumber(l[0] ?? "") && !/^\d/.test(l[0] ?? "")
          ? [...o.slice(0, -1), [...o.at(-1)!, ...l]]
          : [...o, [...l]],
      [],
    );
  const all1 = l1.flatMap((l) => {
    const [n, ...more] = l,
      t = more.join(" ");
    return n && /^[+−~<>]?[£$€]?\d/.test(n) && t && !/[.;:]/.test(t.replace(/\d\.\d/g, ""))
      ? [
          /^\d{4}$/.test(t)
            ? `Bold: ${n} in ${t}.`
            : /^\p{Ll}[^\d]* \d/u.test(t) &&
                !/^(?:as|at|in|of|by|for|on|to|under|over|past|from|with|since|after|before|aged|between)\b|\b(?:at|in|since|from|by|over|under) /.test(
                  t,
                )
              ? `Bold: ${n} at ${t}.`
              : /^\p{Ll}|^\d/u.test(t)
                ? `Bold: ${n} ${t}.`
                : `Bold: ${t}, ${n}.`,
        ]
      : [];
  });
  return all1.length === 2
    ? [`${all1[0]!.slice(0, -1)}${all1.join("").includes(", ") ? "," : ""} and ${all1[1]!.replace("Bold: ", "")}`, ...all1]
    : all1;
};
export function wordsFor(w: Told): Says {
  const r = w.r,
    own = byForm[r.form]?.(w);
  if (own) return { marks: marksOf(w), ...own, finding: [...(own.finding ?? []), ...large(w)] };
  if (r.small && r.small !== "points") return small(w);
  if (r.form === "shares") return shares(w);
  if (r.form === "whole") return whole(w);
  if (r.form === "time") return time(w);
  if (r.form === "cloud" || r.small === "points") return cloud(w);
  if (r.form === "marks" || r.form === "spreads" || r.form === "nothing" || r.form === "tail") return strips(w);
  return {
    marks: marksOf(w),
    guides: [dashed(w)],
    finding: [w.bold().length > 0 && w.bold().length < 4 && `Bold: ${all(named(w).filter(Boolean))}.`],
  };
}
void sentences;
