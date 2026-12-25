import { asked } from "./stages-asked";
import { all, end, isNumber, size, type Lines, type Says, type Told } from "./stages-kit";
import { marksOf } from "./stages-words";

/** The words of the newer kinds, a kind at a time (stages-words.ts has the rules). Each gives the lines its steps could have, best first; `marks` is left out where the shared rule for it holds. */
const big = (w: Told): string => w.at("finding").find((l) => l.big)?.text ?? "";
const join = (l: readonly (string | false | undefined)[]): string => l.filter(Boolean).join(" ");
/** A name without the unit or the note after its comma. */
const head = (t: string): string => t.replace(/,(?!\d).*$/, "").trim();
const cap = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);
const small = (t: string): string => (/^\p{Lu}\p{Ll}/u.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t);
/** "Harbour, 9th" from the strong things that are few. */
const few = (l: readonly string[], most = 3): string => (l.length > 0 && l.length <= most ? all(l) : "");
const strongs = (w: Told, part = "name"): string[] => w.boldIn(part);
/** The labels of a step two by two, a number and what it is of. */
const pairs = (w: Told): [string, string][] => {
  const t = w
      .raw("finding")
      .reduce<
        string[]
      >((l, q) => (l.length && !isNumber(q) && !/^\d/.test(q) && !isNumber(l.at(-1)!) ? [...l.slice(0, -1), `${l.at(-1)} ${q}`] : [...l, q]), []),
    out: [string, string][] = [];
  for (let i = 0; i < t.length; i++) {
    const m = /^([+−~<>≥≤]?[£$€]?[+−]?\d[\d.,]*(?:\s?[%°])?)\s+(.*)$/.exec(t[i]!);
    if (m && !isNumber(t[i]!)) out.push([m[1]!, m[2]!]);
    else if (isNumber(t[i]!) && t[i + 1] && !isNumber(t[i + 1]!)) out.push([t[i]!, t[++i]!]);
  }
  return out;
};

export const byForm: Partial<Record<string, (w: Told) => Says>> = {
  asked,
  people(w) {
    const mid = w.set<string>("mid") === "median" ? "median" : "average",
      at = w.levels("at"),
      by = w.levels("by"),
      strong = [...strongs(w, "at"), ...strongs(w, "by")],
      one = by.find((l) => l.name === strong[0]),
      col = at.find((l) => l.name === strong[0]),
      mids = at.map((l) => ({ ...l, v: w.middle("v", l.rows, mid === "median" ? "median" : "mean") })),
      nums = w.numbers("finding");
    if (w.set("as") === "dots")
      return {
        groups: [`Set side by side by ${w.in(head(w.G.name("at")))}: ${all(at.map((l) => l.name))}.`],
        guides: [`The line across each column is its ${mid}.`],
        finding: [
          one &&
            at.length === 2 &&
            `Bold: ${one.name}, whose ${mid}s are ${all(
              at.map((l) =>
                w.middle(
                  "v",
                  l.rows.filter((i) => one.rows.includes(i)),
                  mid === "median" ? "median" : "mean",
                ),
              ),
            )}.`,
          col &&
            by.length === 2 &&
            `Bold: ${col.name}, averaging ${by
              .map(
                (l) =>
                  `${w.middle(
                    "v",
                    l.rows.filter((i) => col.rows.includes(i)),
                    mid === "median" ? "median" : "mean",
                  )} for the ${w.in(l.name)}`,
              )
              .join(" and ")}.`,
          col &&
            by.length === 2 &&
            `Bold: ${col.name}, averaging ${by
              .map((l) =>
                w.middle(
                  "v",
                  l.rows.filter((i) => col.rows.includes(i)),
                  mid === "median" ? "median" : "mean",
                ),
              )
              .join(" and ")}.`,
          col && by.length < 2 && `Bold: ${col.name}, whose ${mid} is ${w.middle("v", col.rows, mid === "median" ? "median" : "mean")}.`,
          strong.length > 0 && `Bold: ${all(strong)}.`,
        ],
      };
    const grey =
        nums.length === 2 && val(nums[0]!) !== val(nums[1]!) && w.has("marks", /\bgx-(?:s-)?quiet\b/)
          ? `Grey didn’t ${val(nums[1]!) > val(nums[0]!) ? "rise" : "fall"}.`
          : "",
      gone = /^\d+(?= .*left out)/.exec(w.left())?.[0];
    return {
      marks: [
        grey && w.count[0] && `${w.count[0].replace(/\.$/, "")}${gone ? `, ${gone} left out` : ""}. ${grey}`,
        grey && !gone && `${w.count[0]?.split(/, /)[0]}, one line each. ${grey}`,
        ...marksOf(w),
      ],
      finding: [
        nums.length === 2 && `The bold line is their ${mid}, from ${nums[0]} to ${nums[1]}.`,
        nums.length > 2 && nums.length < 7 && mids.length === nums.length && `The bold line is the ${mid} of them all, highest at ${top(nums)}.`,
        `The bold line is the ${mid} of them all.`,
      ],
    };
  },

  build(w) {
    const view = w.set<string>("view");
    if (view === "way") {
      const m = pairs(w)[0],
        b = w.bold().map((q) => ({ t: q.title, v: q.rows.find((t) => /\d/.test(t)) }));
      return {
        finding: [
          m && `Bold: ${small(m[1])}, ${m[0]} between them.`,
          b.length === 1 &&
            b[0]!.v &&
            /^(?:Took away|Added|Added on|Put on|Brought in) /.test(b[0]!.v) &&
            `Bold: ${small(b[0]!.t)}, ${/[£$€]?\d[\d.,]*(?:\s?(?!to\b|from\b)\S+)?/.exec(b[0]!.v)![0]} ${/^Took/.test(b[0]!.v) ? "taken away" : "added"}.`,
          b.length === 1 && b[0]!.v && b[0]!.v.length < 20 && !/ of | to /.test(b[0]!.v) && `Bold: ${small(b[0]!.t)}, ${b[0]!.v}.`,
          b.length > 0 && b.length < 4 && `Bold: ${all(b.map((q) => small(q.t)))}.`,
        ],
      };
    }
    if (view === "cross") {
      const a = small(head(w.G.name("a"))),
        b = small(head(w.G.name("b"))),
        n = pairs(w)[0]?.[0],
        one = w.set<string>("one") ?? "",
        gain = w.set("kind") === "gain";
      return {
        marks: [w.count[0], gain && `Each thin line is the loss or gain at that many ${one}.`, "Each thin line is the gap between the two."],
        groups: [
          a !== b && `The two lines are ${a} and ${b}.`,
          w.texts("groups").length === 2 &&
            `The two lines are ${all(w.at("groups").map((l) => l.lines.filter((t) => !/^[£$€\d]/.test(t)).join(" ")))}.`,
          "The two lines are what each one costs.",
        ],
        finding: [
          n && gain && `Bold: the gain past ${n} ${one}, where the two lines cross.`,
          n && `Bold: the gap after ${n} ${one}, where the two lines cross.`,
        ],
      };
    }
    return { finding: [w.own && w.bold().length < 3 && `Bold: ${few(w.bold().map((q) => q.title))}.`] };
  },

  ranked(w) {
    const kind = (w.set<string>("kind") ?? "row").replace(/^specy$/, "species").replace(/^(?:what|how|why|who|where|when|which)\b.*$/i, "row"),
      hot = [
        ...new Set(
          w
            .bold()
            .map((q) => (w.levels("name").some((l) => l.name === q.title) ? q.title : w.levels("name").find((l) => q.rows.includes(l.name))?.name)),
        ),
      ].filter((t): t is string => !!t),
      seen = hot.length ? hot : strongs(w).slice(0, 1),
      names = seen.length ? seen : (w.set<string[]>("hot") ?? []),
      pct = w
        .texts("finding")
        .find((t) => /^\d[\d.]*%/.test(t))
        ?.split(" ")[0],
      many = w.set("people") ? "" : w.many(),
      nums = w.numbers("finding");
    return {
      marks: marksOf(w, /Coloured/),
      groups: [
        kind === w.many(1) && `The number beside each ${kind} is how many times it came up.`,
        many && `The number beside each ${kind} is how many ${many} it had.`,
        `The number beside each ${kind} is how many had it.`,
        `The number beside each row is how many it has.`,
      ],
      finding: [
        names.length > 1 && pct && `Bold: ${all(names)}, ${pct} of ${many ? `all ${many}` : "them all"}.`,
        names.length > 1 && pct && `Bold: the ${names.length} largest, ${pct} of ${many ? `all ${many}` : "them all"}.`,
        names.length === 1 && pct && `Bold: ${names[0]}, in ${pct} of them.`,
        names.length === 1 && nums[0] && `Bold: ${names[0]}, with ${nums[0]}.`,
        names.length > 0 && `Bold: ${all(names)}.`,
      ],
    };
  },

  quarters(w) {
    const m = pairs(w)[0] ?? [],
      f = w.texts("finding").find((t) => /^\d+ of \d+/.test(t)),
      q = /^(\d+ of \d+)\s*(.*)$/.exec(f ?? ""),
      rest =
        q?.[2] ||
        w
          .texts("finding")
          .filter((t) => t !== f)
          .at(0) ||
        m[1];
    return {
      guides: [
        w.set("cut") === "mean" && `The two lines are the average ${/two figures/.test(w.count.join(" ")) ? "figures" : "scores"}.`,
        w.of(/^Lines? mark/) && end(w.of(/^Lines? mark/)),
      ],
      finding: [
        q && rest && `Bold: ${q[1]}, ${small(rest)}.`,
        q && `Bold: ${q[1]}.`,
        w.bold().length > 0 && w.bold().length < 4 && `Bold: ${all(w.bold().map((b) => b.title))}.`,
      ],
    };
  },

  agree(w) {
    const a = w.set<string>("a"),
      b = w.set<string>("b"),
      ends = w.numbers("guides"),
      f = w.texts("finding"),
      mean1 = f.find((t) => /on average/.test(t))?.replace(/ on average.*$/, ""),
      past = f.find((t) => /^\d+ of \d+/.test(t)),
      past1 = /\b(?:beyond|within|past|inside|over) (?:the )?([\d.,]+\S*(?: [a-z]+)?)/.exec(past ?? "")?.[1]?.replace(/ allowed$/, "");
    return {
      marks: [
        b && a && `${w.count[0]?.split(",")[0]}. Each line is how far ${b} read from ${a}.`,
        b && a && `${w.count[0]?.split(",")[0]}. The longer the line, the further apart the two read.`,
        ...marksOf(w),
      ],
      guides: [
        ends.length > 1 && !w.has("guides", /gx-dots/) && `19 in 20 fall between the two lines, ${ends[1]} and ${ends[0]}.`,
        w.has("guides", /gx-dots/) && past1 && `The bracket holds 19 in 20. The rows of dots are ${past1} either way.`,
        w.has("guides", /gx-dots/) && ends.length > 1 && `The bracket holds 19 in 20, from ${ends[1]} to ${ends[0]}.`,
        w.has("guides", /gx-dots/) ? "The bracket holds 19 in 20." : "19 in 20 fall between the two lines.",
      ],
      finding: [
        past && mean1 && `Bold: ${past}. The line is the average, ${mean1}.`,
        past && `Bold: ${past}.`,
        mean1 && `The bold line is the average, ${mean1}.`,
      ],
    };
  },

  curve: curve,

  ranges(w) {
    const n = w.levels("name").length,
      hot =
        few(
          w.bold().map((q) => q.title),
          2,
        ) || few(strongs(w), 2),
      f = w.texts("finding"),
      v = w.numbers("finding")[0],
      to = w.raw("finding").find((t) => /\d to [−+]?\d/.test(t)),
      ways = w.texts("guides").filter((t) => /[←→]/.test(t));
    return {
      marks: [
        !w.set("all") && w.many() && !/^(?:rows|things)$/.test(w.many()) && `${n} ${w.many()}. The dot is the best estimate, the line its range.`,
        "The dot is the best estimate, the line the range it could be.",
      ],
      groups: ["The number beside each is its best estimate."],
      guides: [
        ways.length === 2 && `The upright line is no difference, with ${ways[0]!.replace(/[←→]\s*|\s*[←→]/g, "")} to its left.`,
        "The upright line is no difference.",
      ],
      finding: [hot && v && to && `Bold: ${hot}, ${v}, and somewhere from ${to}.`, hot && v && `Bold: ${hot}, ${v}.`, hot && `Bold: ${hot}.`],
    };
  },

  control(w) {
    const raw = w.raw("finding"),
      duo =
        raw.length > 1 && raw.length < 7 && raw.length % 2 === 0 && raw.every((t, i) => i % 2 || isNumber(t))
          ? raw.filter((_, i) => i % 2).map((n, i) => `${n} at ${raw[i * 2]}`)
          : [],
      lim = w.at("guides"),
      num = (re: RegExp) => lim.find((l) => re.test(l.text))?.text.match(/[\d.,]+%?/)?.[0],
      hi = num(/upper/),
      lo = num(/lower/),
      p = pairs(w),
      f = w.texts("finding");
    return {
      guides: [
        hi && lo && `The dashed lines are the limits of the usual variation, ${lo} and ${hi}.`,
        hi && `The dashed line is the upper limit, ${hi}. The other is the middle.`,
        "Between the dashed lines is the usual variation.",
      ],
      finding: [
        /in a row/.test(f[0] ?? "") && `Bold: ${f[0]}.`,
        duo.length === 1 &&
          w.set<number[]>("split")?.length &&
          /^(?:after|before|with|since)\b/i.test(duo[0]!) &&
          w.bold().length > 2 &&
          `Bold: ${small(duo[0]!.split(" at ")[0]!)}${/^after/i.test(duo[0]!) ? " the change" : ""}, with a middle of ${duo[0]!.split(" at ")[1]}.`,
        duo.length === 1 && /, /.test(duo[0]!) && `Bold: ${duo[0]!.replace(/^(.+?), (.+) at (\S+)$/, "$1 at $3, which is $2")}.`,
        duo.length > 0 && `Bold: ${all(duo)}.`,
        p.length > 0 && p.length < 3 && `Bold: ${all(p.map(([v, n]) => `${n} at ${v}`))}.`,
        f.length === 2 && isNumber(f[0]!) && `Bold: ${f[1]}, at ${f[0]}.`,
        f.length === 1 && `Bold: ${f[0]}.`,
        w.bold().length > 0 && w.bold().length < 4 && `Bold: ${all(w.bold().map((b) => b.title))}.`,
      ],
    };
  },

  scale(w) {
    const l = w.set<string>("left"),
      r = w.set<string>("right"),
      name = strongs(w)[0],
      n = w.numbers("finding");
    return {
      groups: [l && r && `The numbers are the shares: ${l} on the left, ${r} on the right.`, "The numbers are the share on each side."],
      finding: [
        name && n.length === 2 && size(name) < 8 && l && r && `Bold: “${name}”: ${n[1]} ${r}, ${n[0]} ${l}.`,
        n.length === 2 && l && r && `Bold: the row where ${n[1]} ${r} and ${n[0]} ${l}.`,
        name && `Bold: “${name}”.`,
      ],
    };
  },

  boxes(w) {
    const way = w.set<string>("way"),
      hot = few(strongs(w), 2),
      n = w.numbers("finding"),
      two = w.levels("set"),
      cut = two.length === 2 ? w.boldIn("set")[0] : undefined,
      told = (w.r.strongs ?? []).map((t) => w.G.called(t, "name")),
      across = w.levels("across");
    if (way === "quarters" || way === "sd")
      return {
        marks:
          way === "sd"
            ? ["The dot is each one's average, the line one standard deviation either way.", ...marksOf(w)]
            : [
                w.of(/least and the most/) !== "" ||
                w.lines(/thin line runs on to the least and the most/) !== "" ||
                w.texts("finding").some((t) => /^least /.test(t))
                  ? "Dot: the middle value. Thick line: the middle half. Thin line: least to most."
                  : false,
                "The dot is the middle value, and the thick line holds the middle half.",
              ],
        groups: [`The number beside each is its ${way === "sd" ? "average" : "middle value"}.`],
        guides: [],
        finding: [
          hot && n[0] && !/ and /.test(hot) && `Bold: ${hot}, ${way === "sd" ? "averaging" : "whose middle value is"} ${n[0]}.`,
          hot && `Bold: ${hot}.`,
        ],
      };
    const parts = w.count[0]?.split(/; /) ?? [];
    return {
      marks: w.has("groups", /gx-s-ink|gx-s-quiet/) ? [end(parts[0]!)] : [w.count[0], end(parts[0]!)],
      groups: [
        two.length === 2 && `Each upright line is an average: the ${w.in(two[0]!.name)} above, the ${w.in(two[1]!.name)} below.`,
        across.length > 1 &&
          `Sorted by ${w.what("across")}: ${all(
            w.asSeen(
              across.map((l) => l.name),
              "groups",
            ),
          )}.`,
        w.set("per") && `The upright line is the rate for all their ${w.set<string>("many") ?? "counts"} together.`,
        parts[1] && `The upright line is each one's average.`,
        w.count[1],
        `The upright line is each one's average.`,
      ],
      finding: [
        w.bold().length === 1 &&
          across.length > 1 &&
          n.length === 1 &&
          `Bold: ${w.bold()[0]!.title.replace(/, (\p{L})/u, (_m, c: string) => ` with ${c}`)}, at ${n[0]}.`,
        cut &&
          told.length === 2 &&
          n.length === 4 &&
          `Bold: the ${w.in(cut)}, ${val(n[1]!) < val(n[0]!) ? "lower" : "higher"} for ${told[0]} and ${val(n[3]!) < val(n[2]!) ? "lower" : "higher"} for ${told[1]}.`,
        cut && `Bold: the ${w.in(cut)}.`,
        hot && !/ and /.test(hot) && n.length === 1 && `Bold: ${hot}, at ${n[0]}.`,
        strongs(w).length === 2 && n.length === 2 && `Bold: ${strongs(w)[0]} at ${n[0]} and ${strongs(w)[1]} at ${n[1]}.`,
        few(
          w.bold().map((b) => b.title),
          2,
        ) &&
          n.length === 1 &&
          `Bold: ${few(
            w.bold().map((b) => b.title),
            2,
          )}, at ${n[0]}.`,
        hot && `Bold: ${hot}.`,
      ],
    };
  },

  stay(w) {
    const when = w
        .texts("guides")
        .map((t) => /^([A-Z]\w+) (\d[\d,.]*)$/.exec(t))
        .find(Boolean),
      unit = w.set<string>("unit") ?? (when ? small(when[1]!) : ""),
      at = w.set<number>("at") ?? when?.[2],
      big1 = w.steps.finding.filter((p) => p.tag === "text" && /\bgx-f\b/.test(p.cls) && /^\d/.test(p.text ?? "")),
      f = (big1.find((p) => !/\bgx-mute\b/.test(p.cls)) ?? big1[0])?.text ?? w.numbers("finding")[0],
      other = big1.length === 2 && w.levels("name").length === 2 ? big1.find((p) => p.text !== f)?.text : undefined,
      hot = strongs(w).at(-1),
      dark = w.bold()[0]?.title.split(",")[0] ?? hot,
      c = w.count,
      did = w.set<string>("did") ?? "",
      /* "2 cancelled": more than one of them went at the same time. */ several = !!did && w.says(new RegExp(`^(?:[2-9]|\\d\\d+) ${did}`)).length > 0,
      step = end((c.find((t) => /^Each step down/.test(t)) ?? "").split(";")[0]!).replace(
        / is one (?=who|that)/,
        several ? " is one or more " : "$&",
      );
    return {
      marks: [
        step && `${c[0]} ${step}`,
        step,
        w.levels("name").length > 1 && "Each line falls as fewer are still there.",
        "The line falls as fewer are still there.",
      ],
      guides: [
        at !== undefined &&
          `The dotted line is ${unit} ${at}, where the ${w.levels("name").length === 2 ? "two" : "lines"} are set against each other.`,
        at !== undefined && `The dotted line is ${unit} ${at}.`,
        "The number is the share still there.",
      ],
      finding: [
        dark && f && other && at !== undefined && `Bold: ${dark}, with ${f} left at ${unit} ${at} against ${other}.`,
        dark && f && at !== undefined && `Bold: ${dark}, with ${f} left at ${unit} ${at}.`,
        dark && `Bold: ${dark}.`,
      ],
    };
  },

  grid(w) {
    const kind = w.set<string>("kind"),
      own = w.own.replace(/^[“]/, "“"),
      ends = new Set(w.bold().map((b) => b.title.split(", ").at(-1)!)),
      /* Every strong cell is in one column. */ last1 = kind === "count" && w.bold().length > 2 && ends.size === 1 ? [...ends][0] : "";
    return {
      marks:
        kind !== "count"
          ? [
              kind === "link" &&
                w.numbers("groups").some((t) => /^−/.test(t)) &&
                /dot, the closer/.test(w.count[0] ?? "") &&
                `${w.count[0]} Open dots are below zero.`,
              w.count.join(" "),
              w.count[0],
              ...marksOf(w),
            ]
          : marksOf(w, /diagonal|one goes up/),
      groups: [
        kind === "count" && w.set("same") && "The number at the end of each row is the share it got right.",
        kind === "tick" && `The number at the end of each row is how many ${w.set<string>("cols") ?? ""} had it.`,
        kind === "link" && /came together/.test(w.count[0] ?? "") && "Each number is how often the two came together.",
        kind === "link" && "Each number is how closely the two are linked, from −1 to 1.",
        kind === "link" && "Each number is how closely the two are linked.",
        kind === "value" && "Each number is the value its dot stands for.",
        "The number at the end of each row is its total.",
      ],
      finding: [
        /was taken for/.test(own) && `Bold: ${end(own.replace(" was taken for ", " taken for ").replace(/(\d+%)/, "$1"))}`,
        kind === "tick" &&
          strongs(w)[0] &&
          w.texts("finding")[0] &&
          `Bold: ${strongs(w)[0]}, in ${w.texts("finding")[0]} ${w.set<string>("cols") ?? ""}.`,
        kind === "link" &&
          /came together/.test(w.count[0] ?? "") &&
          strongs(w).length === 2 &&
          w.numbers("finding")[0] &&
          `Bold: ${all(strongs(w))}, together ${w.numbers("finding")[0]} times.`,
        kind === "link" && strongs(w).length === 2 && w.numbers("finding")[0] && `Bold: ${all(strongs(w))}, linked at ${w.numbers("finding")[0]}.`,
        kind === "value" && strongs(w)[0] && `Bold: ${strongs(w)[0]}, with its own ${w.numbers("finding").length} values.`,
        strongs(w).length > 0 && `Bold: ${all(strongs(w).slice(0, 2))}.`,
        w.bold().length > 0 && w.bold().length < 3 && `Bold: ${all(w.bold().map((b) => b.title))}.`,
        last1 && w.numbers("finding").length === 1 && `Bold: ${last1}, ${w.numbers("finding")[0]} in all.`,
      ],
    };
  },

  places(w) {
    const p = pairs(w),
      f = w.raw("finding"),
      about = w.set<string[]>("about")?.[0],
      away = f.map((t) => /^Typical distance from (.+)$/.exec(t)?.[1]).find(Boolean);
    if (w.set("map") === "squares") {
      const nums = f.filter(isNumber),
        i = f.findIndex((t) => t === about),
        mine = i > 0 ? f[i - 1] : p.find(([, n]) => n === about)?.[0],
        other = p.find(([v]) => v !== mine) ?? [nums.find((t) => t !== mine), w.levels("group").find((l) => l.name !== about)?.name];
      return {
        marks: [w.count.at(-1), w.count[0]],
        groups: [`Each square has its ${w.many(1)}'s name.`],
        finding: [
          about && mine && other[0] && `Bold: ${about} ${w.many()}, ${mine} against ${other[0]}${other[1] ? ` for ${other[1]} ones` : ""}.`,
          about && `Bold: ${about} ${w.many()}.`,
        ],
      };
    }
    return {
      marks: [w.levels("group").length > 1 && w.many() && `${w.n} ${w.many()}, one dot each, where it was found.`, ...marksOf(w)],
      guides: [
        w.texts("guides").some((t) => /^[\d.,]+ (?:m|km|miles?|yards?|ft)$/.test(t)) &&
          `The bar is ${w.texts("guides").find((t) => /^[\d.,]+ (?:m|km|miles?|yards?|ft)$/.test(t))} on the ground.`,
      ],
      finding: [
        p.length > 1 && away && `Bold: ${p[0]![1]!.split(", ")[0]}, typically ${p[0]![0]} from ${away}.`,
        p.length > 1 && `Bold: ${p[0]![1]}, ${p[0]![0]}.`,
        p.length === 1 &&
          /^\p{Lu}|^(?:the )?(?:high|low)est$/u.test(p[0]![1]!) &&
          strongs(w, "group").length < 2 &&
          `Bold: ${/^(?:high|low)/.test(p[0]![1]!) ? "the " : ""}${p[0]![1]}, ${p[0]![0]}.`,
        few(strongs(w, "group")) && `Bold: ${few(strongs(w, "group"))}.`,
        few(w.bold().map((b) => b.title)) && `Bold: ${few(w.bold().map((b) => b.title))}.`,
      ],
    };
  },

  sift(w) {
    const last = w.set<string[]>("steps")?.at(-1),
      n = big(w).match(/^[\d,]+/)?.[0] ?? w.texts("finding")[0]?.match(/^[\d,]+/)?.[0],
      rest = w
        .texts("finding")
        .join(" ")
        .replace(/^[\d,]+\s*/, "");
    return {
      marks: [w.count.slice(0, 2).join(" "), w.count[0]],
      groups: ["The numbers on top are how many were left, the others how many went.", "The numbers are how many were left at each step."],
      finding: [
        n &&
          (rest || last) &&
          `Bold: ${/^(?:in|at|on|left|still|for|with) /.test(rest || last || "") ? `the ${n} ` : /^\p{Lu}/u.test(rest || last || "") ? `${n}, ` : `${n} `}${rest || last}.`,
      ],
    };
  },

  net(w) {
    const n = big(w).match(/^[\d,]+/)?.[0],
      hot = few(strongs(w).length ? strongs(w) : w.bold().map((b) => b.title), 1),
      f = w.texts("finding").filter((t) => !isNumber(t) && t !== n);
    return {
      marks: [w.count.join(" "), w.count[0]],
      groups: ["The names are the ones with the most links."],
      finding: [
        / is on \d/.test(w.own) && `Bold: ${end(w.own.replace(/ is on /, ", on "))}`,
        / is linked to /.test(w.own) && `Bold: ${end(w.own.replace(/ is linked to /, ", linked to "))}`,
        hot && `Bold: ${hot}, with its own links.`,
        / links? (?:are|is) /.test(f[0] ?? "") && `Bold: the ${f[0]!.replace(/ (?:are|is) /, " ")}.`,
        f.length > 0 && `Bold: ${small(f[0]!)}.`,
      ],
    };
  },

  tree(w) {
    const m = /^(\d+ \S+) meet the other (\d+) at (.+)$/.exec(w.own),
      met = /^(\S+) where (.+) meets (.+)$/.exec(w.texts("finding").slice(0, 2).join(" ")),
      far = /differ/.test(w.count[1] ?? "") && !/^A line runs/.test(w.count[0] ?? "");
    return {
      marks: [far && "Each fork joins two groups. The further right, the less alike they are.", w.count[0], ...marksOf(w)],
      groups: [
        !/^A line runs/.test(w.count[0] ?? "") &&
          `${w.numbers("groups").length === 1 ? "The" : "Each"} number is how far apart the two groups it joins are.`,
      ],
      finding: [
        m && far && `Bold: ${m[1]}, ${m[3]} apart from the other ${m[2]}.`,
        m && `Bold: ${m[1]}, which meet the other ${m[2]} at ${m[3]}.`,
        met && `Bold: ${met[2]} and ${met[3]}, ${met[1]} apart.`,
        few(strongs(w)) && `Bold: ${few(strongs(w))}.`,
      ],
    };
  },

  field(w) {
    const lim = w.set<number>("limit"),
      line = w
        .texts("guides")
        .find((t) => /line$/.test(t))
        ?.replace(/ line$/, ""),
      f = w.texts("finding"),
      at = f.find((t) => /^\d[\d.]*%/.test(t) && lim !== undefined && /or more|over|above/.test(t)),
      m = at && /^(\d[\d.]*%)\s+of (.+?),\s+(\S+(?: \S+)?) or more$/.exec(at),
      list1 = w.set("way") === "list";
    return {
      marks: marksOf(w, /larger the dot/),
      groups: ["The number beside each dot is its own reading."],
      guides: [line && `The line runs where it reaches ${line}.`],
      finding: [
        m && `Bold: the ${m[1]} of ${m[2]} at ${m[3]} or more.`,
        lim !== undefined && w.numbers("finding")[0] && `Bold: every reading of ${lim} or more.`,
        !list1 &&
          w.has("finding", /gx-ring/) &&
          /^The highest (.+?) was (.+?), (.*)$/.test(w.own) &&
          `Bold: the highest readings. The ring is the top one, ${/^The highest (.+?) was (.+?), (.*)$/.exec(w.own)![2]}.`,
        list1 &&
          /^The highest (.+) was (.+?), (.*)$/.test(w.own) &&
          `Bold: the five highest. The ring is ${w.own.replace(/^The highest (.+) was (.+?), (.*)$/, "$2, at $3")}.`,
        list1 &&
          /^The highest (.+) was (.+?), (.*)$/.test(w.own) &&
          end(w.own.replace(/^The highest (.+) was (.+?), (.*)$/, "The ring is the highest $1, $2, at $3")),
      ],
    };
  },

  clock(w) {
    const kind = w.set<string>("kind"),
      f = w.texts("finding"),
      g = w.texts("guides"),
      a = f.find((t) => /^\d[\d,]* of [\d,]+/.test(t)) ?? "",
      rest = f.filter((t) => t !== a && !/^\d[\d,]* of/.test(t));
    if (kind === "wheel") {
      const me = w.set<string>("me") ?? "",
        others = w.levels("name").filter((l) => l.name !== me).length;
      return {
        marks: [w.count[0]],
        guides: [`The number beside each ${w.set<string>("what") ?? "row"} is ${me}'s own.`],
        finding: [
          big(w) && isNumber(big(w)) && w.bold()[0] && `Bold: ${me}. The line runs to the next highest.`,
          others > 0 && `Bold: ${me}, against ${others === 1 ? "the other" : `the other ${others}`}.`,
        ],
      };
    }
    const mean1 = g.find((t) => /°/.test(t));
    const sets = w
      .at("groups")
      .filter((l) => /°/.test(l.text) && !/°/.test(l.lines[0]!))
      .map((l) => l.lines[0]!);
    return {
      marks: [/ is two dots, one at each end/.test(w.count[1] ?? "") && `${w.count[0]} Each is two dots, one at each end.`, ...marksOf(w)],
      groups: [
        sets.length > 0 && sets.length < 5 && `${all(sets)}, ${sets.length > 1 ? "each " : ""}with ${sets.length > 1 ? "its" : "the"} average slope.`,
        g.length || w.texts("groups").length ? `The numbers are the average slope of the other sets.` : false,
      ],
      guides: [
        mean1 && /on average/.test(mean1) && `The pointer is the average direction, ${mean1.match(/^\S+/)![0]}.`,
        g.some((t) => /calm/.test(t)) && `In the middle, the ${g.join(" ").match(/^\d+/)?.[0]} calm hours, with no direction.`,
        w.has("guides", /gx-ink/) && `The pointer is the average ${kind === "compass" ? "direction" : "time"}.`,
      ],
      finding: [
        kind === "net" &&
          /^(.+?) dips (\S+) (.*) on average$/.test(w.own) &&
          `Bold: ${small(end(w.own.replace(/^(.+?) dips (\S+) (.*) on average$/, "$1, dipping $2 $3 on average")))}`,
        kind === "net" && /^The fold plunges/.test(w.own) && `Bold: the axis of the fold, plunging ${w.own.replace(/^The fold plunges /, "")}.`,
        a && `Bold: ${a.replace(/^(\d[\d,]* of [\d,]+) (?=\d|\S+ to |from )/, "$1, ")}${rest.length ? ` ${rest.join(" ")}` : ""}.`,
        a && `Bold: ${a}.`,
        /^none of \d/i.test(f[0] ?? "") && end(cap(f[0]!.replace(/^none of /i, "none of the "))),
        f.length === 1 && `Bold: ${small(f[0]!)}.`,
        f.length > 1 && f.length < 4 && `Bold: ${f.join(", ")}.`,
      ],
    };
  },

  thirds(w) {
    const names = w.levels("by").map((l) => l.name),
      hot = strongs(w, "by"),
      it =
        w
          .bold()
          .flatMap((b) => [b.title, ...b.rows])
          .find((t) => names.includes(t)) ?? (hot.length === 1 ? hot[0] : ""),
      parts = ["a", "b", "c"].map((p) => w.G.name(p)),
      row = w.levels("by").find((l) => l.name === it),
      rest = w.levels("by").filter((l) => l.name !== it),
      /* The one ring that isn't the finding's, and which of the three numbers it is read at. */ sided = w
        .numbers("guides")
        .map((t) => parseFloat(t)),
      read1 =
        rest.length === 1 && sided.length === 1
          ? ["a", "b", "c"]
              .filter((p) => parseFloat(w.middle(p, rest[0]!.rows, "mean", -0)) === sided[0])
              .map((p) => `, ${sided[0]}% ${parts["abc".indexOf(p)]}`)
          : [],
      ringed =
        w.has("guides", /gx-ring/) && w.set("mean")
          ? rest.length === 1 && it
            ? `The ring is the average for ${rest[0]!.name}${read1.length === 1 ? read1[0] : ""}`
            : "The rings are the averages"
          : "",
      /* The class of soil the title speaks of, which is drawn round. */ drawn1 = w.has("guides", /gx-arrow/)
        ? w
            .says(/^\p{Lu}[\p{Ll} ]+$/u)
            .map((t) => t.toLowerCase())
            .filter((t) => /\b(?:clay|loam|sand|silt|peat)$/.test(t) && w.r.title.toLowerCase().includes(t))
            .sort((p, q) => q.length - p.length)[0]
        : undefined,
      v = row ? ["a", "b", "c"].map((p) => `${w.middle(p, row.rows, "mean", -0).replace(/\s?%$/, "")}% ${parts["abc".indexOf(p)]}`) : [];
    return {
      marks: [
        `${w.n} ${w.many()}, one dot each. The nearer a corner, the more of it.`,
        `${w.n} ${w.many()}, each nearer the corners it has more of.`,
      ],
      guides: [ringed && drawn1 && `${ringed}. The outline is ${drawn1}.`, ringed && `${ringed}.`, drawn1 && `The outline is ${drawn1}.`],
      finding: [it && v.length > 0 && `Bold: ${it}, averaging ${all(v)}.`, it && `Bold: ${it}. The three lines read its average off each side.`],
    };
  },

  spans(w) {
    const plan = w.set("plan"),
      n = w.levels("name").length,
      hot = strongs(w),
      p = pairs(w),
      f = w.texts("finding");
    return {
      marks: [
        plan && `${n} ${w.many()}. The thin line is the plan, the dashes what happened.`,
        plan && "The thin line is the plan, the dashes what happened.",
        !w.count[0]?.startsWith(`${n} `) && `${n} ${w.many()}. ${w.count[0]}`,
        w.count.slice(0, 2).join(" "),
        w.count[0],
      ],
      groups: [
        plan && w.texts("groups").length < 3 && "The words mark which line is which.",
        / to /.test(w.texts("groups")[0] ?? "")
          ? `The ${w.set("kind") === "month" ? "months" : "numbers"} beside each line are where it starts and ends.`
          : "The number beside each line is how long it lasted.",
      ],
      finding: [
        hot.length > 1 && p.length === hot.length && `Bold: ${hot.map((h, i) => `${h}, ${join(p[i]!)}`).join(", and ")}.`,
        hot.length === 1 && f.length > 0 && `Bold: ${hot[0]}, ${f.join(" ")}.`,
        hot.length > 0 && hot.length < 3 && `Bold: ${all(hot)}.`,
        few(
          w.bold().map((b) => b.title),
          4,
        ) &&
          `Bold: ${few(
            w.bold().map((b) => b.title),
            4,
          )}.`,
      ],
    };
  },

  events(w) {
    const gap = w.texts("finding")[0],
      sides = w.set<string[]>("sides"),
      hot = few(
        w.bold().map((b) => b.title),
        2,
      );
    return {
      marks: [sides?.length === 2 && `${w.n} ${w.many()} in order, ${sides[0]} to one side and ${sides[1]} to the other.`, ...marksOf(w)],
      groups: ["Each has its date beside it."],
      finding: [
        /^none since /.test(gap ?? "") &&
          sides?.length === 2 &&
          !/^All \S+ .+ since \d{4} /.test(w.own) &&
          `Bold: ${w.bold().length} ${gap!.replace(/^none /, "")}, all ${sides.find((t) => t === w.bold()[0]?.rows[0]?.split(", ").at(-1)) ?? "the same way"}.`,
        /^All \S+ (.+) since (\d{4}) (.*)$/.test(w.own) &&
          `Bold: ${small(end(w.own.replace(/^All (\S+) (.+) since (\d+) .*$/, "the $1 $2 since $3")))}`,
        gap && /^\d/.test(gap) && hot && `Bold: ${hot}, with ${gap.replace(/^([\d,]+ years) with (.*)$/, "$1 between them")}.`,
        gap && /^\d/.test(gap) && `Bold: the ${gap}.`,
        hot && `Bold: ${hot}.`,
      ],
    };
  },

  placed(w) {
    const way = w.set("way"),
      m = pairs(w)[0],
      f = w.texts("finding").find((t) => /^\d+ of \d+/.test(t)),
      own1 = w.r.names.by ? w.in(w.r.names.by) : "group",
      near = w
        .bold()[0]
        ?.rows.find((t) => /^Nearest the middle of /.test(t))
        ?.slice(22),
      hot = few(way === "vowel" ? w.bold().map((b) => b.title) : strongs(w, "by"), 2);
    void m;
    return {
      marks: [
        way === "vowel" &&
          /^Each line joins one vowel, (.+) to (.+)\.$/.test(w.count[0] ?? "") &&
          `Each line is one vowel, from ${/^Each line joins one vowel, (.+) to (.+)\.$/.exec(w.count[0]!)!.slice(1).map(small).join(" to ")}.`,
        way === "vowel" && w.count[0],
        w.has("marks", /gx-s-/) && w.levels("by").length > 1 && `Each line runs from a ${w.many(1)} to the middle of its ${small(own1)}.`,
        ...marksOf(w, /closer/),
      ],
      groups: [`Each dot is a ${w.many(1)}: the closer two are, the more alike.`, `Each dot is a ${w.many(1)}.`],
      finding: [
        near && w.bold().length === 1 && `Bold: ${w.bold()[0]!.title}, one of the ${w.bold()[0]!.rows[0]}, but nearer the ${near} ones.`,
        f && `Bold: ${hot && !/ and /.test(hot) ? `${hot}. ` : ""}${f}.`.replace(/^Bold: (\d)/, "In all, $1"),
        way === "vowel" && hot && `Bold: ${hot}, the nearest together.`,
        few(
          w.texts("finding").filter((t) => !isNumber(t) && !/\d of \d/.test(t)),
          2,
        ) &&
          `Bold: ${few(
            w.texts("finding").filter((t) => !isNumber(t) && !/\d of \d/.test(t)),
            2,
          )}.`,
        hot && `Bold: ${hot}.`,
      ],
    };
  },

  pyramid(w) {
    const extra = w.of(/^Bold ones are/).replace(/^Bold ones are /, ""),
      p = pairs(w),
      n = w.numbers("finding");
    const lead = w.set<string[]>("lead") ?? [],
      more = /^how many more (.+) than (.+)$/.exec(extra),
      hi = more && p.find(([, t]) => t.toLowerCase() === more[1]!.toLowerCase()),
      lo = more && p.find(([, t]) => t.toLowerCase() === more[2]!.toLowerCase()),
      aged = / are (aged .+)$/.exec(w.own)?.[1];
    return {
      finding: [
        hi && lo && lead.length > 0 && lead.length < 4 && `Bold: the extra ${more[1]} in ${all(lead)}, ${hi[0]} against ${lo[0]}.`,
        hi && lo && lead.length > 0 && `Bold: the extra ${more[1]}, ${hi[0]} against ${lo[0]} from ${lead[0]} to ${lead.at(-1)}.`,
        hi && lo && aged && `Bold: the extra ${more[1]}. ${cap(aged)}, ${hi.join(" ")} against ${lo.join(" ")}.`,
        /over the other/.test(extra) &&
          n.length === 2 &&
          n.every((t) => /%$/.test(t)) &&
          `Bold: ${extra}. ${w.set<string>("left")} ${n[0]}, ${small(w.set<string>("right") ?? "")} ${n[1]}.`,
        p.length === 2 && extra && /women|men/.test(extra) && `Bold: ${extra}, ${p[0]!.join(" ")} against ${p[1]!.join(" ")}.`,
        p.length === 2 && extra && `Bold: ${extra}, ${p[0]!.join(" ")} against ${p[1]!.join(" ")}.`,
        extra && `Bold: ${extra}.`,
        p.length === 1 &&
          w.bold().length === 1 &&
          /%$/.test(w.raw("finding")[0] ?? "") &&
          `Bold: ${small(w.bold()[0]!.title)}, ${w.raw("finding")[0]} of all ${/^[\d,]+ ([^,]+?)(?:,|\.$)/.exec(w.count[0] ?? "")?.[1] ?? w.many()}.`,
      ],
    };
  },

  orbit(w) {
    const kind = w.set<string>("kind"),
      x = small(head(w.G.name("x"))),
      y = small(head(w.G.name("y"))),
      f = w.texts("finding"),
      space = w.set("areaIs")
        ? w.count
            .find((q) => /^The lined space/.test(q))
            ?.replace(" between", "")
            .replace(/\.$/, "")
        : undefined,
      lost = w
        .at("finding")
        .map((q) => q.lines)
        .filter((q) => / lost$/.test(q[1] ?? "") && w.bold().some((b) => b.title.startsWith(q[0]!))),
      /* Which way round is strong, by its own name on the picture: "Potential coming down". */ way1 =
        w.loud("marks").length === 1 ? w.loud("marks")[0] : undefined,
      joined1 = !/^A dot every/.test(w.count[0] ?? ""),
      titles = w.bold().map((b) => b.title),
      n = w.n,
      t = small(head(w.G.name("t") || "reading")),
      ends = f.find((q) => / of [\d,]+ starts/.test(q));
    if (kind === "runs")
      return {
        marks: [
          /^\d+ runs, each from/.test(w.count[0] ?? "") && /^The arrows/.test(w.count[1] ?? "") && `${w.count[0]} Arrows show the rest.`,
          /^Each small dot is a start/.test(w.count[0] ?? "") &&
            /^\d+ are followed/.test(w.count[1] ?? "") &&
            `Each small dot is a start, and ${/^\d+/.exec(w.count[1]!)![0]} are followed from an open dot.`,
          /^\d+ runs/.test(w.count[0] ?? "") && w.count[0],
          `Each line is one run, ${x} across and ${y} up.`,
          "Each line is one run.",
        ],
        groups: ["The small marks show which way it goes from anywhere else.", "Each small line shows which way things go from there."],
        guides: ["The dotted line divides starts that end one way from those ending another."],
        finding: [
          /^\d[\d,]* of [\d,]+ (?!starts)/.test(big(w)) && ends && `Bold: ${big(w).replace(/^(\S+ of \S+) /, "$1 starts ")}.`,
          /^\d[\d,]* of [\d,]+ /.test(big(w)) && !/ starts$/.test(big(w)) && `Bold: ${big(w)}.`,
          ends &&
            `Bold: the starts that end with ${ends.replace(/^(.*?) (\d+) of (\d+) starts$/, (_m, a: string, b: string, c: string) => `${small(a)}, ${b} of ${c}`)}.`,
          / run by run$/.test(w.own) &&
            w.levels("name").length > 1 &&
            w.levels("name").every((l) => w.isBold(l.name) !== false) &&
            `Bold: all ${w.levels("name").length} runs, each from its open dot to its end.`,
          w.own && end(w.own),
        ],
      };
    if (kind === "loop")
      return {
        marks: [`The loop follows ${y} as ${x} changes.`],
        finding: [
          lost[0] && `Bold: ${lost[0][0]}, with ${lost[0][1]}.`,
          space && way1 && w.numbers("finding")[0] && `Bold: ${small(way1)}. ${space}, ${w.numbers("finding")[0]}.`,
          space && w.numbers("finding")[0] && `${space}, ${w.numbers("finding")[0]}.`,
          way1 &&
            w.numbers("finding").length === 2 &&
            w.steps.finding.some((q) => /gx-ring/.test(q.cls)) &&
            `Bold: ${small(way1)}. The rings are at ${all(w.numbers("finding"))}.`,
          way1 && `Bold: ${small(way1)}.`,
        ],
      };
    if (kind === "path")
      return {
        marks: [
          w.count[0],
          `Each dot is one ${t}, joined in order. Further right is more ${x}.`,
          joined1 && `Each dot is one ${t}, joined to the next.`,
        ],
        finding: [
          titles.length > 1 && titles.every((q) => q.split(", ")[0] === titles[0]!.split(", ")[0]) && `Bold: ${titles[0]!.split(", ")[0]}.`,
          titles.length > 1 && titles.length < 12 && `Bold: ${titles[0]} to ${titles.at(-1)}.`,
        ],
      };
    if (kind === "round")
      return {
        marks: [`Each dot is one ${t}, further right for more ${x}, higher for more ${y}.`, `Each dot is one ${t}, joined to the next.`],
        finding: ["Bold: the first time round. The words say what is changing on each side."],
      };
    return {
      marks: [`${n} readings, joined in order as they were taken.`, `The track from above, true to scale.`, w.count[0]],
      finding: [
        f.find((q) => /^\d/.test(q)) && `Bold: the track, ${f.find((q) => /^\d/.test(q))}, from the open dot to the full one.`,
        w.own && end(w.own),
      ],
    };
  },

  path(w) {
    const hot = w.levels("via")[0]?.name,
      f = w.texts("finding").find((t) => /goes through/.test(t));
    const n = f?.replace(/ goes through.*$/, "").replace(/ of the (?=[−\d])/, " of the whole ");
    return {
      marks: [
        ...marksOf(w)
          .filter((t): t is string => typeof t === "string")
          .map((t) => t.replace(/The more there are, the stronger that way is\.$/, "The more lines, the stronger the link.")),
      ],
      finding: [n && `Bold: the way through ${hot ? w.in(hot) : "the middle"}, ${n}.`, hot && `Bold: the way through ${w.in(hot)}.`],
    };
  },

  tracks: tracks,

  levels(w) {
    const names = w.levels("name").map((l) => l.name),
      hot = strongs(w)[0],
      n = [...w.numbers("guides"), ...w.numbers("finding").slice(0, 1)],
      unit1 = w.G.col("y")?.unit ? ` ${w.G.col("y")!.unit}` : "",
      f = w.texts("finding"),
      m = f.length ? /^([\d.,]+)\s*(.*)$/.exec(f.join(" ")) : null;
    return {
      marks: ["Each level is a stage, at its energy.", w.count[0]],
      groups: ["Each level is a stage, at its energy."],
      guides: [
        n.length === 2 && names.length === 2 && `What each has to climb to its peak: ${n[0]} and ${n[1]}${unit1}.`,
        n.length === 1 && names.length < 2 && `What there is to climb to the peak: ${n[0]}${unit1}.`,
        "The numbers beside them are what there is to climb.",
      ],
      finding: [m && hot && `Bold: ${w.in(hot)}, ${m[1]}${unit1} to climb.`, hot && `Bold: ${w.in(hot)}.`],
    };
  },

  sets(w) {
    const sets = w.set<string[]>("sets") ?? [],
      m = pairs(w)[0],
      n = big(w).match(/^[\d,]+/)?.[0] ?? w.texts("finding")[0]?.match(/^[\d,]+/)?.[0],
      lines = /^(\S+) of (\S+) (\S+) were in all three (.+)$/.exec(w.own),
      pct1 = w.raw("finding").find((t) => /^[\d.]+% of them$/.test(t));
    void m;
    return {
      /* On a phone the rows say their sets in words, so no line speaks of the circles. */
      marks: [
        `${w.count[0]
          ?.split(",")
          .slice(0, w.count[0]!.startsWith("1,") || /^\d,/.test(w.count[0]!) ? 2 : 1)
          .join(",")}, a dot each. Each row is one mix of ${w.set<string>("each") ?? "sets"}.`,
        w.count[0],
      ],
      groups: [`The number beside each row is how many ${w.many() || "it has"}${w.many() ? " it has" : ""}.`],
      finding: [
        n && lines && pct1 && `Bold: the ${n} in all ${sets.length} ${lines[4]}, ${pct1}.`,
        n && lines && `Bold: the ${n} in all ${sets.length} ${lines[4]}.`,
        n &&
          `Bold: the ${n}${
            w
              .texts("finding")
              .join(" ")
              .replace(/^[\d,]+/, "")
              ? `, ${w
                  .texts("finding")
                  .join(" ")
                  .replace(/^[\d,]+\s*/, "")}`
              : ""
          }.`,
      ],
    };
  },

  family(w) {
    return family(w);
  },

  skyline(w) {
    const line = w.texts("guides")[0],
      p = pairs(w),
      m = w.count.at(-1)?.match(/^([\d,]+) of ([\d,]+) passed the line/);
    return {
      marks: [w.count[0], "One dot for each marker, higher the less it could be chance."],
      guides: [
        line && /in [\d,]+$/.test(line) && `${w.rule("guides", true)} is a chance of ${line.replace(/^.*?(\d+ in [\d,]+)$/, "$1")}.`,
        line && "The dashed line is the limit they had to pass.",
      ],
      finding: [m && p[0] && `Bold: the ${m[1]} that passed, ${p[0]![0]} of them ${p[0]![1]}.`, m && `Bold: the ${m[1]} that passed the line.`],
    };
  },

  round(w) {
    const hot = strongs(w, "by")[0] ?? w.bold()[0]?.rows.find((t) => w.levels("by").some((l) => l.name === t)),
      f = w.at("finding").find((l) => /^\d/.test(l.text))?.text,
      dark = w.levels("by").find((l) => w.bold().some((b) => b.title.includes(l.name) || b.rows.some((t) => t.includes(l.name))))?.name;
    return {
      marks: [w.count[0], ...marksOf(w)],
      finding: [(hot || dark) && f && `Bold: ${hot ?? dark}, ${f.replace(/, at .*$/, "")}.`, (hot || dark) && `Bold: ${hot ?? dark}.`],
    };
  },

  spots(w) {
    const hit = w.set<string>("did") ?? "",
      f = w.texts("finding");
    return {
      marks: [w.count[0]],
      finding: [
        hit &&
          f.length > 1 &&
          f.every((t) => /^\d+ of \d+/.test(t)) &&
          `Bold: ${/^\d+ of \d+/.exec(f[0]!)![0]} ${hit} from inside the area, ${/^\d+ of \d+/.exec(f[1]!)![0]} from outside.`,
        hit &&
          f.length > 1 &&
          `Bold: those that ${hit}, ${f[0]!.match(/^\d+ of \d+/)?.[0]} inside the area and ${f[1]!.match(/^\d+ of \d+/)?.[0]} outside.`,
        hit && `Bold: those that ${hit}.`,
      ],
    };
  },

  vowels(w) {
    const hot = strongs(w, "vowel"),
      f = w.texts("finding").filter((t) => /apart/.test(t));
    return {
      marks: [w.count[0]?.replace(/, placed .*$/, ", placed by its first two resonances."), w.count[0], ...marksOf(w)],
      finding: [
        /^(\S+) and (\S+) are (\S+) (Hz) apart in the (.+?) (\S+), (\S+) in the (.+?) \6$/.test(w.own) &&
          `Bold: ${w.own.replace(/^(\S+) and (\S+) are (\S+) (Hz) apart in the (.+?) (\S+), (\S+) in the (.+?) \6$/, "$1, $3 $4 from $2 in the $5 $6, $7 in the $8")}.`,
        hot.length === 2 && f.length === 2 && `Bold: ${hot[0]}, ${f.map((t) => /(\d\S* \S+) apart/.exec(t)?.[1]).join(" and ")} from ${hot[1]}.`,
        hot.length === 2 && `Bold: ${hot[0]}, with ${hot[1]} beside it.`,
      ],
    };
  },

  course(w) {
    const hot = strongs(w),
      mid = w.set<string>("mid") === "average" ? "average" : "median",
      part = w.set<string>("part"),
      /* "14.3 s" from "Roof 14.3 s" */ pairOf = (h: string) =>
        w
          .texts("groups")
          .find((t) => t.startsWith(`${h} `))
          ?.slice(h.length + 1),
      p = big(w).match(/^[\d.]+%/)?.[0] ?? w.texts("finding")[0]?.match(/^[\d.]+%/)?.[0];
    return {
      marks: [
        part &&
          w.said.some((t) => /^An open ring is a .+ with no number/.test(t)) &&
          w.has("marks", /gx-/) &&
          `${w.count[0]?.replace(/, the .+? bracketed\.$/, ".")} An open ring has no number in the file.`,
        part && w.count[0]?.replace(/, the .+? bracketed\.$/, "."),
        w.count[0],
        ...marksOf(w),
      ],
      groups: [
        part && `The brackets mark the ${part} of each, with its share of the total.`,
        part && `The brackets mark the ${part} of each.`,
        `The line across each ${w.r.names.by ?? "group"} is its ${mid}.`,
      ],
      guides: [`The line across each ${w.r.names.by ?? "group"} is its ${mid}.`],
      finding: [
        hot.length === 1 && p && part && `Bold: the ${part} of ${hot[0]}, with ${p} of its total.`,
        hot.length === 2 && hot.every((h) => pairOf(h)) && `Bold: ${hot.map((h) => `${h}, ${pairOf(h)}`).join(", and ")}.`,
        few(hot, 2) && `Bold: ${few(hot, 2)}.`,
      ],
    };
  },

  funnel(w) {
    const g = /^([+−]?[\d.]+) average, (.*)$/.exec(w.texts("guides").join(" ")),
      f = /^([+−]?[\d.]+) average, (.*)$/.exec(w.texts("finding").join(" "));
    return {
      marks: [`${w.n} ${w.many()}, one dot each. Further right is a larger effect.`, ...marksOf(w)],
      guides: [g && `The upright line is the average of the ${g[2]}, ${g[1]}.`],
      finding: [f && `Bold: the ${f[2]}, averaging ${f[1]}.`],
    };
  },

  stars(w) {
    const turn = w.set<number[]>("turn"),
      f = w.texts("finding").find((t) => /\d/.test(t)),
      m = /^(\d+) belong/.exec(w.count.find((t) => / belong/.test(t)) ?? "");
    return {
      marks: [w.count[0], ...marksOf(w)],
      groups: [m && `${m[1]} belong to the cluster. The paler ones are other stars.`, "The names are two stages in the life of a star."],
      finding: [
        turn && f && `The ring is where the cluster turns off, at ${f.replace(/^Turn-off\s*/, "")}.`,
        "The ring is where the cluster turns off.",
      ],
    };
  },

  band(w) {
    const half = w.set<string>("half") ?? w.set<string>("range"),
      hot = strongs(w)[0],
      rows = w.levels("name").find((l) => l.name === hot)?.rows,
      p = pairs(w),
      pr = (i: number) => w.G.print("mid", i);
    return {
      marks: [
        /^Each dot is (?:the|a) .+?’s .+?, its line the [^,]+?\.$/.test(w.count[0] ?? "") &&
          w.count[0]!.replace(/^Each dot is (?:the|a) (.+?)’s (.+?), its line the ([^,]+?)\.$/, "Each upright line is the $3 of one $1’s $2."),
        w.count[0]?.replace(/^Each dot is (.+?), its line (.+?)\.$/, "Each line is $2 of $1."),
        half && `Each upright line is ${/^\d/.test(half) ? `the ${half}` : `one ${half} either side`} of an estimate.`,
      ],
      groups: [
        w.set("event") && /estimate/.test(w.count[0] ?? "") && w.has("groups", /gx-run|gx-s-/) && "Each dot is an estimate, and the line joins them.",
        w.levels("name").length === 2 && `The dots are the averages of ${all(w.levels("name").map((l) => l.name))}, joined up.`,
        w.has("groups", /gx-(?:soft|strong)\b/) && /^Each dot is .+?, its line/.test(w.count[0] ?? "") && end(w.count[0]!.split(", its line")[0]!),
        w.has("groups", /gx-(?:soft|strong)\b/) && "Each dot is the estimate itself.",
      ],
      guides: [
        /* Each estimate has an upright line of its own. */ w.set("event") &&
          w.rule("guides", true) === "The upright line" &&
          `The full-height line is the ${small(w.texts("guides")[0] ?? w.set<string>("event")!)}.`,
        w.r.guide || w.set("event") ? `${w.rule("guides", true)} is the ${small(w.texts("guides")[0] ?? w.set<string>("event") ?? "start")}.` : false,
      ],
      finding: [
        hot && rows && rows.length > 1 && `Bold: ${hot}, from ${w.even([pr(rows[0]!), pr(rows.at(-1)!)]).join(" to ")}.`,
        p.length === 2 && w.bold().length > 2 && w.set("event") && `Bold: the estimates, ${p[0]![0]} in the ${p[0]![1]} and ${p[1]![0]} ${p[1]![1]}.`,
        p.length === 2 && `Bold: what came after, ${p[0]![0]} in the ${p[0]![1]} and ${p[1]![0]} ${p[1]![1]}.`,
        hot && `Bold: ${hot}.`,
        p.length > 0 && p.length < 3 && p.every(([, t]) => !/ /.test(t)) && `Bold: ${all(p.map(([v, t]) => `${v} in ${t}`))}.`,
      ],
    };
  },

  within(w) {
    const l = w.levels("name"),
      hot = strongs(w)[0] ?? w.r.strongs?.[0],
      n = w.numbers("finding")[0],
      names = w.texts("finding").filter((t) => !isNumber(t));
    void l;
    const said1 = names.find((t) => t.toLowerCase() !== (hot ?? "").toLowerCase());
    return {
      marks: [
        /as wide as its whole/.test(w.count[1] ?? "") && `${w.count[0]} Every row is full width, however many it has.`,
        w.count.join(" "),
        w.count[0],
      ],
      groups: ["Each number is the share under its bracket."],
      guides: [],
      finding: [
        hot && n && said1 && `Bold: ${small(said1)}, ${n} for ${w.in(hot)}.`,
        hot && n && names[1] && `Bold: ${small(names[1])}. For ${w.in(hot)} it is ${n}.`,
        hot && n && `Bold: ${hot}, at ${n}.`,
        hot && `Bold: ${hot}.`,
      ],
    };
  },

  panels(w) {
    const hot =
        few(strongs(w), 2) ||
        few(
          w.bold().map((b) => b.title),
          1,
        ) ||
        (w.r.strongs?.length === 1 && w.set<string[]>("called") ? w.r.strongs[0]! : ""),
      n = big(w) || w.numbers("finding")[0],
      l = w.levels("name").length;
    return {
      marks: [`One picture for each of the ${l}, all on the same scales.`],
      groups: [
        w.set("as") === "run" &&
          [...w.raw("groups"), ...w.raw("finding")].filter((t) => /^[−+£$€]?\d/.test(t)).length >= l &&
          "The number in each is where it ended.",
        w.set("as") === "steps" &&
          w.texts("groups").some((t) => /^in /.test(t)) &&
          `The number in each is where it stood ${w.texts("groups").find((t) => /^in /.test(t))}.`,
        "The number in each is its own.",
      ],
      guides: [],
      finding: [
        hot &&
          !/ and /.test(hot) &&
          n &&
          isNumber(n) &&
          w.set("as") === "steps" &&
          w.texts("groups").some((t) => /^in /.test(t)) &&
          `Bold: ${hot}, at ${n} ${w.texts("groups").find((t) => /^in /.test(t))}.`,
        hot && !/ and /.test(hot) && n && isNumber(n) && `Bold: ${hot}, at ${n}.`,
        hot && `Bold: ${hot}.`,
        / ended (?:highest|lowest), /.test(w.own) && end(w.own),
        w.set("as") === "run" && w.numbers("finding").length === l && "The number in each is where it ended.",
      ],
    };
  },

  piles(w) {
    const g = w.numbers("guides"),
      as = w.set<string>("as"),
      mid = w.set<string>("mid") === "median" ? "median" : "average",
      hot = few(strongs(w), 1),
      f = w.texts("finding"),
      at = f.find((t) => /^\d[\d,]* at /.test(t)),
      l = w.levels("name").map((q) => q.name),
      /* "Benefits stop £150" */ ruled = w
        .texts("guides")
        .find((t) => t.startsWith(`${w.set<string>("lineName") ?? "~"} `))
        ?.slice((w.set<string>("lineName") ?? "").length + 1),
      less = f.length === 2 && l.length === 2 && at ? f.find((t) => t !== at && /^\d[\d,]*$/.test(t)) : undefined;
    return {
      marks: marksOf(w),
      groups: [as === "alike" && "Two groups laid over each other, a dot for each.", l.length === 2 && `Two groups: ${all(l)}.`],
      guides: [
        g.length === 2 && ruled && `The upright lines are the two ${mid}s and “${w.set<string>("lineName")}”, ${ruled}.`,
        g.length === 2 && w.set("lineName") && `The upright lines are the averages, ${all(g)}. The other is ${w.set<string>("lineName")}.`,
        g.length === 2 && `The upright lines are the ${mid}s, ${all(g)}.`,
        `The upright line in each group is its ${mid}.`,
      ],
      finding: [
        less && `Bold: the ${at}. The other group has ${less}.`,
        at && `Bold: the ${at.replace(/^(\d[\d,]*) (at .*)$/, "$1 $2")}${hot ? ` for ${w.in(hot)}` : ""}.`,
        as === "alike" && f[0] && end(cap(f.join(" "))),
        hot && `Bold: ${hot}.`,
        f.length === 1 && `Bold: ${small(f[0]!)}.`,
      ],
    };
  },

  prices(w) {
    const f = w.texts("finding"),
      down = f.find((t) => /^(?:Down|Up) /.test(t)),
      m = /^(Down|Up) (\S+)(?: (.*))?$/.exec(down ?? ""),
      to = m?.[3] ?? f.find((t) => / to /.test(t));
    return {
      marks: [
        w.count[0]?.replace(
          /^Each line is (.+?)['’]s lowest to highest price, with ticks for open and close\.$/,
          "Each line is $1’s range of prices, with ticks for open and close.",
        ),
        "Each line runs from the lowest price to the highest.",
      ],
      finding: [
        m && to && `Bold: from ${to.replace(" to ", " to ")}, ${small(m[1]!)} ${m[2]}.`,
        m && `Bold: ${small(m[1]!)} ${m[2]}.`,
        w.own && end(w.own),
      ],
    };
  },

  evens(w) {
    const held = w.set("as") === "held",
      who = w.r.names.who ? w.in(w.r.names.who) : "",
      m = /^(\S+%) (.*)$/.exec(
        big(w) +
          " " +
          w
            .texts("finding")
            .filter((t) => t !== big(w))
            .join(" "),
      );
    return {
      marks: [
        held && "Each dot is the share so far, its line how far short of equal.",
        held ? w.count[0] : `${w.count[0]?.split(",")[0]}, its line how far off it was.`,
        w.count[0]?.split(",")[0] + ".",
      ],
      groups: [
        held && who && `The line joins the dots, adding ${who} from the least to the most.`,
        held && "The line joins them up, from the least to the most.",
        "The line joins them up.",
      ],
      guides: [
        held
          ? `On the straight line, ${who ? `all ${who}` : "everybody"} would have equal shares.`
          : "On the straight line, it happens as often as it says.",
      ],
      finding: [m && `Bold: ${m[1]} ${m[2]!.replace(/\s+/g, " ").trim()}.`, w.own && end(w.own)],
    };
  },

  cases(w) {
    const yes = w.set<string>("yes") ?? "yes",
      hot = few(strongs(w), 2),
      f = w.texts("finding"),
      pct = f.join(" ").match(/[\d.]+%/)?.[0];
    const a = w.set<string>("a"),
      b = w.set<string>("b"),
      of1 = (t: string) => `${t}${/s$/.test(t) ? "’" : "’s"}`;
    if (w.set("as") === "twice")
      return {
        marks: [
          a && b && w.count[0]?.replace(/, in the same place for both\.$/, `, placed the same for ${w.ins([a, b]).join(" and ")}.`),
          w.count[0],
        ],
        guides: [
          a && b && !/^before$/i.test(a) && `Above a row is ${of1(a)} share, and below it ${of1(b)}.`,
          "Over a row is its share before, and under it the share after.",
        ],
        finding: [
          f.filter((t) => /newly|no longer/.test(t)).length === 2 &&
            `Bold: ${all(f.filter((t) => /newly|no longer/.test(t)))}${hot ? `, ${w.in(hot)}` : ""}.`,
          hot && `Bold: ${hot}.`,
        ],
      };
    return {
      marks: [w.count[0]],
      groups: [
        /ed$/.test(yes) && `The percentage is the share ${yes}, with the count under it.`,
        "The percentage is each group’s share, with the count under it.",
      ],
      finding: [
        hot && pct && `Bold: ${hot}, with ${pct} ${yes}.`,
        hot && `Bold: ${hot}.`,
        pct && `Bold: the ${pct} ${yes}.`,
        w.levels("name").length > 1 && `Bold: every “${yes}”.`,
      ],
    };
  },

  classes(w) {
    const f = w.at("finding"),
      label = f.find((l) => / of [\d,]+ /.test(l.text)),
      m = /^([\d,]+) of ([\d,]+) (.*)$/.exec(label?.text ?? "");
    return {
      marks: [w.count[0]],
      groups: ["The number over each column is how many are in it."],
      finding: [m && `Bold: ${m[1]} of ${m[2]}, ${m[3]}.`, label && `Bold: ${label.text}.`],
    };
  },

  volcano(w) {
    const p = pairs(w).filter(([, t]) => /^[A-Z][a-z]+(?: |$)/.test(t)),
      m = w.of(/passed both/).match(/([\d,]+) of ([\d,]+)/),
      ways = w.set<string[]>("ways") ?? p.map(([, t]) => small(t));
    return {
      marks: [w.count[0]?.replace(/^One dot an? (.+)\.$/, "One dot for each $1."), w.count[0]],
      guides: ["The dashed lines are the limits a change has to pass."],
      finding: [
        p.length === 2 && ways?.length === 2 && `Bold: past both dashed limits, ${p[0]![0]} ${ways[0]} and ${p[1]![0]} ${ways[1]}.`,
        m && `Bold: the ${m[1]} of ${m[2]} past both dashed limits.`,
      ],
    };
  },
};

/** Two readings of one thing, the unit said with both or with neither. */
const fromTo = (a: string, b: string): string =>
  /^[£$€]/.test(b) && !/^[£$€]/.test(a)
    ? `${b[0]}${a} to ${b}`
    : /\s\S+$/.test(a) === /\s\S+$/.test(b)
      ? `${a} to ${b}`
      : `${a.split(" ")[0]} to ${b.split(" ")[0]}`;
const nth = (n: number): string => `${n}${n % 100 > 10 && n % 100 < 14 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
const val = (t: string): number => Number(t.replace(/−/g, "-").replace(/[^\d.-]/g, ""));
const top = (l: readonly string[]): string => [...l].sort((a, b) => val(b) - val(a))[0] ?? "";

function curve(w: Told): Says {
  const kind = w.set<string>("kind"),
    x = small(head(w.G.name("x"))),
    f = w.texts("finding"),
    g = w.texts("guides"),
    joined = w.of(/^(?:Lines|The line) joins? /),
    names = w.levels("name").map((l) => l.name),
    hot = strongs(w);
  if (kind === "fitted") {
    const fam = w.set<string>("fam"),
      yard = w.set<string>("yard") ?? head(w.G.name("y")),
      fit = end(
        w
          .of(/^The lines? (?:is|are)|project’s own fit/)
          .split(/: /)[0]!
          .replace(/ is the project’s own fit$/, " is the one the project fitted")
          .replace(/ are the project’s own fits$/, " are the ones the project fitted"),
      ),
      per = /^([£$€]?[\d.,]+(?: ?\S+)?) (higher|lower) for every (.+?)\.?(?: r = .*)?$/.exec(f.join(" ")),
      num = w.numbers("finding")[0] ?? "";
    return {
      groups: [fit, "The line is the one the project fitted."],
      guides: [
        fam === "sat" && /^Top rate/.test(g[0] ?? "") && `The lines across are the top rate each one nears, ${g[0]!.replace(/^Top rate, /, "")}.`,
        fam === "sat" &&
          g.length > 1 &&
          /^Top \S/.test(g[0]!) &&
          `The lines across are the ${small(g[0]!.split(", ")[0]!)} each one nears, ${all(g.map((t) => t.split(", ").at(-1)!))}.`,
        g[0] && `${w.rule("guides", true)} is ${fam === "sat" ? "the " : ""}${small(g[0])}.`,
      ],
      finding: [
        per && `The line ${per[2] === "higher" ? "rises" : "falls"} ${per[1]} for every ${per[3]!.replace(/\.$/, "")}.`,
        fam === "quad" &&
          /peak at/.test(f.join(" ")) &&
          `The rings are the ${f.join(" ").replace(/^(\S+ \S+) (.*?) peak at (.*)$/, "$2, $1, and the peak, $3")}.`,
        fam === "filt" &&
          /measured (\S+) calculated/.test(f.join(" ")) &&
          `The ring is the measured cut-off, ${f.join(" ").match(/^(\S+ \S+) measured/)?.[1]}, against ${f.join(" ").match(/measured (\S+) calculated/)?.[1]} calculated.`,
        fam === "exp" && num && `Each ring is one more halving, ${num} after the last.`,
        fam === "sat" &&
          strongs(w, "by").length === 1 &&
          w.numbers("finding").length === 2 &&
          w.levels("by").length === 2 &&
          `Bold: ${strongs(w, "by")[0]}, half way to its top rate at ${w.numbers("finding")[w.levels("by").findIndex((l) => l.name === strongs(w, "by")[0])]}.`,
        fam === "quad" &&
          num &&
          /^the (?:lowest|highest) point$/.test(f.join(" ").replace(num, "").trim()) &&
          `${num} is ${f.join(" ").replace(num, "").trim()} of the line.`,
        fam === "sat" &&
          [...w.numbers("marks"), ...w.numbers("finding")].length === 2 &&
          `The rings mark half the top rate, at ${all(w.numbers("finding").length === 2 ? w.numbers("finding") : w.numbers("marks"))}.`,
        fam === "arr" &&
          num &&
          `${num} is the ${f
            .join(" ")
            .replace(num, "")
            .trim()
            .replace(/,? from the slope.*$/, "")}, from the slope of the line.`,
        num && `The number set large is read off the line for ${small(yard)}.`,
      ],
    };
  }
  if (kind === "roc") {
    const p = pairs(w).filter(([, t]) => /^(?:at|caught)/.test(t)),
      best = /^(.+), (0?\.\d+|\d\.\d+)$/.exec(f.find((t) => hot.some((h) => t.startsWith(h))) ?? "");
    return {
      marks: [
        w.count[0]?.replace(
          /^(.+?), tried at every cut-off\.$/,
          names.length > 1 ? "Each curve is every cut-off, tried on $1." : "The curve is every cut-off, tried on $1.",
        ),
        w.count[0],
        ...marksOf(w),
      ],
      guides: [`The straight line from corner to corner is what a coin toss would do.`],
      finding: [
        best && `Bold: ${best[1]}, with ${best[2]} of the square under its line.`,
        p.length === 2 && `The rings are two cut-offs, catching ${p[0]![0]} and ${p[1]![0]} of ${w.set<string>("whom") ?? "them"}.`,
        `The rings are the cut-offs the report speaks of.`,
      ].slice(0, best ? 1 : 2) as Lines,
    };
  }
  if (kind === "tracks") {
    const bands = w.set<string[]>("bandNames") ?? [],
      p = pairs(w);
    void p;
    return {
      marks: [
        w.count
          .slice(0, 2)
          .filter((t) => !/thick lines/.test(t))
          .join(" "),
        w.count[0],
        ...marksOf(w),
      ],
      finding: [
        bands.length === 2 &&
          !/^the rest$/.test(bands[1]!) &&
          /^\d/.test(bands[0]!) &&
          `The thick lines are averages, over ${bands[0]} and ${/^the /.test(bands[1]!) ? "" : "the "}${bands[1]!.replace(/(\d+) (\w+)$/, (m, a: string, b: string) => (bands[0]!.includes(b) ? a : m))}.`,
        bands.length === 2 &&
          !/^the rest$/.test(bands[1]!) &&
          `The thick lines average the ${bands[0]!.replace("after the ", "after ")} and ${/^the /.test(bands[1]!) ? "" : "the "}${bands[1]!.replace(/(\d+) (\w+)$/, (m, a: string, b: string) => (bands[0]!.includes(b) ? a : m))}.`,
        bands.length === 2 && !/^the rest$/.test(bands[1]!) && `The numbers are the averages of two stretches: the start and the end.`,
        bands.length === 2 &&
          w.has("finding", /gx-ring/) &&
          `The bracket is ${bands[0]}, the ${w.steps.finding.filter((q) => /gx-ring/.test(q.cls)).length > 1 ? "rings the lowest and highest readings" : `ring the ${/min/.test(String(w.set<string[]>("tips"))) ? "lowest" : "highest"} reading`}.`,
        bands.length === 2 && `The bracket is ${bands[0]}.`,
        w.has("finding", /gx-ring/) && "The ring is the highest reading.",
      ],
    };
  }
  if (kind === "fit") {
    const p = f.filter(isNumber);
    return {
      marks: ["The small dots are amounts known beforehand. Each named row is a sample.", w.count[0]],
      groups: ["The line is fitted through the known amounts."],
      finding: [
        hot[0] && p[0] && hot.length === 1 && `Bold: ${hot[0]}, the highest, read off the line at ${p[0]}.`,
        hot[0] && `Bold: ${hot[0]}, read off the line.`,
      ],
    };
  }
  if (kind === "plane")
    return {
      marks: [w.count[0], w.count[0]?.replace(/ from their open dots\.$/, ".")],
      finding: [
        /^All end/.test(f[0] ?? "") && `Bold: the ${names.length} runs, and the place where all of them end.`,
        "Bold: the runs, and the place where they end.",
      ],
    };
  // A line through readings, with whatever is pinned on it.
  const pin = w.raw("finding"),
    dotted = w.set<string>("spotSaid"),
    bar = w.set("bar"),
    rings = w.steps.finding.filter((q) => /gx-ring/.test(q.cls)).length,
    one = hot.length === 1 ? hot[0]! : w.bold()[0]?.title && names.includes(w.bold()[0]!.title) && w.bold().length === 1 ? w.bold()[0]!.title : "",
    at = one ? w.levels("name").find((l) => l.name === one)!.rows : [],
    X = w.G.val("x"),
    ends = one
      ? [Math.min(...at.map((i) => X[i]!)), Math.max(...at.map((i) => X[i]!))].map((q) =>
          w.middle(
            "y",
            at.filter((i) => X[i] === q),
            w.set("mid") ? "median" : /median/.test(joined) ? "median" : "mean",
          ),
        )
      : [],
    said = w.own.startsWith(one) && one ? w.printed(w.own.slice(one.length).trim()) : "",
    /* Both lines read off at one place, or at two and then the last: the picked-out line's number, the other's, and where. */
    both = (() => {
      const pins = (w.set<string[]>("pins") ?? []).map((t) => /^at\|([^|]+)\|y\|1\|(\d+)\|(at [^|]+)$/.exec(t)),
        here = [...new Set((w.set<string[]>("pins") ?? []).map((t) => /\|(at [^|]+)$/.exec(t)?.[1]))],
        nums = pin.filter(isNumber),
        mine = w.offers.find((q) => one && q.key.startsWith("at:") && q.key.endsWith(`:y:${one}`)),
        i = mine ? nums.findIndex((t) => parseFloat(t.replace(/,/g, "")) === mine.value) : -1;
      if (names.length === 2 && here.length === 1 && here[0] && nums.length === 2 && i >= 0)
        return [nums[i]! + (mine!.unit && !nums[i]!.includes(mine!.unit) ? ` ${mine!.unit}` : ""), nums[1 - i]!, here[0]];
      // Printed in the pins' own order, each with its place under it.
      const said1 = w.texts("finding").map((t) => /^(\S+(?: \S+)?) (at .+)$/.exec(t)),
        k = w.levels("name").findIndex((l) => l.name === one),
        n = pins.findLastIndex((q) => Number(q?.[2]) === k),
        o = pins.findLastIndex((q) => q?.[2] !== undefined && Number(q[2]) !== k && q[1] === pins[n]?.[1]);
      return names.length === 2 && k >= 0 && n >= 0 && o >= 0 && pins.length === said1.length && said1.every((q, h) => q && q[2] === pins[h]?.[3])
        ? [said1[n]![1]!, said1[o]![1]!, said1[n]![2]!]
        : undefined;
    })();
  void x;
  return {
    marks: [
      // A dose read at its half way has an S curve fitted, and its line runs past the averages.
      w.set("dose") && f.some((q) => /half way/.test(q)) && `${w.count[0]} The lines are S curves.`,
      joined && w.has("marks", /gx-s-/) && `${w.count[0]} ${end(joined)}`,
      ...marksOf(w),
    ],
    groups: [joined && end(joined)],
    guides: [
      bar &&
        w.set("limit") !== undefined &&
        g.some((t) => /needed/.test(t)) &&
        /^The first \S+$/.test(g.find((t) => /^The first /.test(t)) ?? "") &&
        `The dotted line is the ${w.r.stated.concat(w.r.facts as never[])[0]?.text ?? ""} needed. The box magnifies ${small(g.find((t) => /^The first /.test(t))!)}.`,
      bar &&
        w.set("limit") !== undefined &&
        g.some((t) => /needed/.test(t)) &&
        `The dotted line is the ${w.r.stated.concat(w.r.facts as never[])[0]?.text ?? ""} it needed.`,
      dotted && w.said.some((t) => /^Average before and after/.test(t)) && `The dotted line divides before from after, at ${dotted}.`,
      dotted && `The dotted line is ${dotted}.`,
      g.some((t) => /averages at/.test(t)) &&
        `The dotted line is ${g.find((t) => /averages at/.test(t))!.replace(/averages at /, "")}, with the averages there.`,
      g[0] && `The dotted line is ${small(g[0])}.`,
    ],
    finding: [
      bar && rings > 1 && "The rings are where it gives, where it is strongest and where it breaks.",
      !names.length || names.length < 2
        ? rings === 1 &&
          pin.length === 2 &&
          (/ (?:was|were|is|are) /.test(pin[1]!)
            ? `The ring is ${pin[0]}, where ${pin[1]}.`
            : /^(?:a|an|the) /.test(pin[1]!)
              ? `The ring is ${pin[1]}, ${pin[0]}.`
              : `The ring is ${pin[0]}, ${pin[1]}.`)
        : false,
      rings === 1 && f.length > 0 && `The ring is ${f.join(", ")}.`,
      both && `Bold: ${one}, ${both[0]} ${both[2]} against ${both[1]} for ${names.find((t) => t !== one)}.`,
      said && at.length > 0 && `Bold: ${one}, which ${small(said)}.`,
      ends.length === 2 && ends[0] !== ends[1] && `Bold: ${one}, from ${fromTo(...(w.even(ends) as [string, string]))}.`,
      one && `Bold: ${one}.`,
      hot.length === 2 && names.length > 2 && `Bold: ${all(hot)}.`,
      w.bold().length === 1 && `Bold: ${w.bold()[0]!.title}.`,
    ],
  };
}

function tracks(w: Told): Says {
  const as = w.set<string>("as"),
    f = w.texts("finding"),
    lv = w.set<string[]>("lvName"),
    lim = w.set<number[]>("lv"),
    g = w.texts("guides"),
    own1 = w.own;
  if (as === "beds") {
    const m = /^(.*?) (\d+) times in (\d+) beds$/.exec(own1);
    return {
      marks: [w.count.join(" "), w.count[0], "Each bed is drawn at its true thickness. Further right means coarser grains."],
      finding: [m && `The bold wedges are ${m[2]} runs of beds where grains get coarser upwards.`, f.length > 0 && `Bold: ${f.length} runs of beds.`],
    };
  }
  if (as === "kite")
    return {
      marks: [`${w.count[0]} The wider the shape, the more there was.`, w.count[0]],
      finding: [w.bold().length > 1 && "Bold: the widest place in each shape, where there was most.", own1 && end(own1)],
    };
  if (as === "core") {
    const s = w.set<string>("sumName"),
      /* The other plant drawn dark: the one whose share at the top is the third number. */ next1 = w
        .bold()[0]
        ?.rows.find((t) => t.endsWith(`: ${f[2]}`))
        ?.split(": ")[0];
    return {
      marks: [`${w.count[0]} The longer the stroke, the more of it.`, w.count[0], ...marksOf(w)],
      finding: [
        s && f.length === 4 && next1 && `Bold: ${small(s)}, ${f[0]} at the top, and ${small(next1)}, ${f[2]}.`,
        s && f.length > 1 && `Bold: ${s} together, ${f[0]} at the top and ${f[1]} lowest down.`,
        s && `Bold: ${small(s)} together.`,
        own1 && end(own1),
      ],
    };
  }
  const strips = ["m0", "m1", "m2", "m3", "m4", "m5"].filter((c) => w.G.col(c)),
    over = w.set<number[]>("lvOn")?.[0],
    past1 = over === undefined ? "" : small(head(w.G.name(`m${over}`))),
    unit2 = over === undefined || !w.G.col(`m${over}`)?.unit ? "" : ` ${w.G.col(`m${over}`)!.unit}`,
    topped = strips
      .filter((c) => c !== `m${over}` && w.G.col(c)?.unit && w.texts("groups").some((t) => t.split(" at ")[0]!.endsWith(` ${w.G.col(c)!.unit}`)))
      .map((c) => small(head(w.G.name(c)))),
    top1 = f.find((t) => /^[\d.,−-]+/.test(t)),
    lag = f.find((t) => /^\d+ (?:hours?|days?|minutes?|months?)$/.test(t));
  return {
    marks: [
      lag &&
        w.count[1]?.startsWith("Each stroke") &&
        `${w.count[0]} ${w.count[1].replace(/ is one (\S+)['’]s /, " is an $1’s ").replace(/ an (?=[bcdfgj-np-tv-z])(?!hour)/, " a ")}`,
      ...marksOf(w, /Each stroke/),
    ],
    groups: [
      w.texts("groups").length < strips.length && topped.length > 0 && `The numbers are the furthest from zero in ${all(topped)}.`,
      w.texts("groups").length > 0 && "The numbers are the largest reading in each strip.",
    ],
    guides: [
      lv?.length === 1 && g[0] && lim && `The line is the ${small(lv[0]!)}, ${g[0]!.replace(/^[^,]*, ?/, "")}.`,
      lv?.length === 2 && lim && `The two lines across are ${small(lv[0]!)}, ${lim[0]}, and ${small(lv[1]!)}, ${lim[1]}.`,
      w.has("guides", /gx-guide/) && "The upright lines mark the two highest readings.",
    ],
    finding: [
      lag && f.length > 2 && `Bold: the ${lag} between the most rain and the highest flow.`,
      lv?.length &&
        top1 &&
        lim &&
        past1 &&
        `Bold: ${past1} past ${lim[0]}${unit2}, ${(w.set<string[]>("ways") ?? [])[over!] === "down" ? "as much as" : "as high as"} ${top(f.map((t) => t.split(" at ")[0]!))}.`,
      lv?.length && top1 && `Bold: past the ${small(lv[0]!)}, up to ${top(f.map((t) => t.split(" at ")[0]!))}.`,
      own1 && end(own1),
    ],
  };
}

function family(w: Told): Says {
  const kind = w.set<string>("kind"),
    hot = strongs(w),
    f = w.texts("finding"),
    p = pairs(w);
  if (kind === "standings") {
    const x = w.G.val("x"),
      y = w.G.val("y"),
      places = (w.levels("name").find((l) => l.name === hot[0])?.rows ?? [])
        .filter((i) => y[i] !== null)
        .sort((a, b) => x[a]! - x[b]!)
        .map((i) => y[i]!);
    return {
      marks: [`${w.levels("name").length} ${w.many()}, one line each, first place at the top.`, ...marksOf(w)],
      finding: [
        places.length > 1 && places[0] !== places.at(-1) && `Bold: ${hot[0]}, from ${nth(places[0]!)} to ${nth(places.at(-1)!)}.`,
        hot[0] && f[0] && `Bold: ${hot[0]}, which finished ${f[0]}.`,
        hot[0] && `Bold: ${hot[0]}.`,
      ],
    };
  }
  if (kind === "parts") {
    const s = w.set<string>("sumName");
    return {
      marks: [w.count[0]],
      groups: [],
      finding: [s && f.length > 1 && `Bold: ${small(s)}, ${f[0]} at the start and ${f[1]} at the end.`, s && `Bold: ${small(s)}.`],
    };
  }
  if (kind === "halving")
    return {
      marks: [w.count[0], ...marksOf(w)],
      finding: [
        p[0] && `Bold: the stretch where each falls steadily, by half every ${w.numbers("finding")[0] ?? p[0]![0]} on average.`,
        f[0] && `Bold: the stretch where each falls steadily.`,
      ],
    };
  if (kind === "pattern")
    return {
      marks: [w.count[0]?.split(",")[0] && `${w.count[0]!.split(",")[0]}, a dot each.`],
      groups: ["The curve is the one fitted for two slits."],
      guides: ["Under it is what the curve missed."],
      finding: [f[0] && `Bold: the fitted curve, which puts the slits ${f[0]!.replace(/^Slits /, "").replace(/ labelled.*$/, "")}.`],
    };
  if (kind === "between")
    return {
      marks: [
        `Each stroke is how much the ${small(head(w.G.name("y")))} changed between the two ${small(w.G.name("name"))}s.`,
        w.count[0],
        ...marksOf(w),
      ],
      groups: [`The two lines are ${all(w.levels("name").map((l) => l.name))}.`],
      finding: [
        p.length === 2 && `Bold: where it went down, by up to ${p[0]![0]}${/\d$/.test(p[0]![0]) ? " m" : ""}.`,
        "Bold: where it went down. Faint: where it built up.",
      ],
    };
  if (kind === "powers")
    return {
      marks: [w.count[0], ...marksOf(w)],
      guides: ["The dashed lines are the slopes the theory gives."],
      finding: [f.length > 0 && w.own && end(w.own)],
    };
  return { finding: [few(hot, 2) && `Bold: ${few(hot, 2)}.`, w.own && end(w.own)] };
}
