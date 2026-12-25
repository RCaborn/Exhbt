import { answers, cap, EDGE, fine, finish, fitRows, groups, LEAD, list, low, number, r1, say, set, titleOf, under } from "./kit";
import { timesOff } from "../gates";
import { findShares, plainLevel, type Parted } from "./within-read";
import type { Fault, Form, Graph, Mark, Offer, Scene, Shade, Told, Vouched } from "./types";

/**
 * Answers in steps from people in groups, everybody a dot. Every group is as wide as every other, since what is compared is a share, and as deep as it has people for,
 * so that forty-four answers never look like two hundred. The steps the finding is about come first and dark, so that their ends can be read off against each other, and
 * each group's share stands at that end. A group too small to say anything keeps its place at the foot, and has no share printed.
 *
 * On the recipe: `set.take` is how many steps are picked out, counted from the first level of `step`.
 */
const SMALL = 15;
type Group = { k: number; name: string; n: number; on: number; at: number[][]; share: number; small: boolean };
const takeOf = (g: Graph) => set(g, "take", 1),
  steps = (g: Graph) => g.col("step")?.levels ?? [],
  things = (g: Graph) => g.name("rows");
function groupsOf(g: Graph): Group[] {
  const B = g.col("name"),
    S = g.col("step"),
    K = steps(g).length,
    out = (B?.levels ?? []).map((name, k) => ({ k, name, at: Array.from({ length: K }, () => [] as number[]) }));
  for (let i = 0; i < g.n; i++) {
    const b = B?.v?.[i],
      s = S?.v?.[i];
    if (b === null || b === undefined || s === null || s === undefined) continue;
    out[b]?.at[s]?.push(i);
  }
  return out.flatMap((q) => {
    const n = q.at.reduce((a, r) => a + r.length, 0),
      on = q.at.slice(0, takeOf(g)).reduce((a, r) => a + r.length, 0);
    return n ? [{ ...q, n, on, share: (100 * on) / n, small: n < SMALL }] : [];
  });
}
const words1 = (s: string) => s.toLowerCase().match(/\b(?!(?:the|and|for|not|who|own|was|are|per|all|any|out|off|one|two)\b)[a-z]{3,}/g) ?? [],
  near1 = (a: string, b: string) => a.slice(0, 5) === b.slice(0, 5);
/** Where a title names each group, by the words no other group has: "living with family" is the family home. -1 where it doesn't. */
function namedAt(t: string, G: readonly Group[]): number[] {
  const T = [...t.toLowerCase().matchAll(/[a-z]{3,}/g)].map((q) => ({ w: q[0], at: q.index }));
  return G.map((q) => {
    const own = words1(q.name).filter((w) => !G.some((o) => o !== q && words1(o.name).some((v) => near1(v, w)))),
      at = T.filter((x) => own.some((w) => near1(x.w, w))).map((x) => x.at);
    return at.length ? Math.min(...at) : -1;
  });
}
/** The group the title is about: the one it names first. */
function leadOf(g: Graph, G = groupsOf(g)): number {
  const big = G.filter((q) => !q.small),
    at = namedAt(titleOf(g), big),
    named = big
      .map((q, j) => ({ q, at: at[j]! }))
      .filter((x) => x.at >= 0)
      .sort((a, b) => a.at - b.at)[0],
    strong = big.filter((q) => (g.r.strongs ?? []).includes(q.name));
  return named?.q.k ?? (strong.length === 1 ? strong[0]!.k : -1);
}
/** Steps in a row, by commas where one of them has an "or" of its own. */
const joined = (L: string[]) =>
  L.length < 2 ? (L[0] ?? "") : L.some((l) => /\bor\b/.test(l)) ? L.join(", ") : `${L.slice(0, -1).join(", ")} or ${L.at(-1)!}`;
/** The steps picked out, in words: "often or always, or some of the time". */
const pickedSay = (g: Graph) => {
  const L = steps(g)
    .slice(0, takeOf(g))
    .map((l) => low(l).replace("/", " or "));
  return joined(L);
};
function build(t: Parameters<Form["offers"]>[0], f: Parted, told: Told, text: string) {
  const G = [...f.groups].sort((a, b) => Number(a.n < SMALL) - Number(b.n < SMALL) || b.n - a.n),
    names = G.map((q) => plainLevel(f.by.levels![q.k]!)),
    steps1 = f.order.map((k) => plainLevel(f.step.levels![k]!)),
    lost = t.n - f.rows.length - (f.unsaid?.n ?? 0),
    many = f.thing;
  return finish(
    within,
    {
      t,
      data: {
        rows: f.rows.length,
        cols: [
          groups(
            "name",
            f.rows.map((i) => plainLevel(f.by.levels![f.by.lv![i]!]!)),
            names,
          ),
          groups(
            "step",
            f.rows.map((i) => plainLevel(f.step.levels![f.step.lv![i]!]!)),
            steps1,
          ),
        ],
      },
      names: {
        name: cap(f.by.say ?? "Group"),
        step: cap(f.step.say ?? f.step.name),
        rows: many,
        row: many
          .replace(/^people$/, "person")
          .replace(/^children$/, "child")
          .replace(/men$/, "man")
          .replace(/s$/, ""),
      },
      y: ["step"],
      set: { take: f.take },
      notes: [
        ...(f.unsaid ? [`${number(f.unsaid.n, 0)} answered ${f.unsaid.as}, and ${f.unsaid.n === 1 ? "isn" : "aren"}\u2019t counted.`] : []),
        ...(lost > 0 ? [`${number(lost, 0)} of ${number(t.n, 0)} left one of the two questions unanswered, and aren\u2019t counted.`] : []),
      ],
    },
    told,
    text,
  );
}

/* ---------------- drawing ---------------- */

function draw(s: Scene, g: Graph): void {
  const G = groupsOf(g),
    lead = leadOf(g, G),
    take = takeOf(g);
  if (!G.length) {
    s.h = 60;
    return;
  }
  const heads = G.map((q) => (s.phone ? [q.name] : fitRows(s, q.name, 150, q.k === lead ? "b" : "r", 3))),
    x0 = s.phone
      ? 2
      : Math.min(
          166,
          Math.ceil(
            Math.max(
              ...heads.map((h, j) =>
                Math.max(...h.map((w) => s.m(w, s.tag, G[j]!.k === lead ? "b" : "r")), s.m(`${number(G[j]!.n, 0)} ${things(g)}`, s.tag, "r")),
              ),
            ),
          ) + 18,
        ),
    W = s.w - EDGE - x0 - 2,
    gap = s.phone ? 5 : 7,
    /* The people in one line across: as many as leaves the largest group about five or six lines, and nobody nearer than their own dot. */
    most = Math.max(...G.map((q) => q.n)),
    line = Math.max(1, Math.min(Math.floor(W / (s.phone ? 5 : 6.4)), Math.ceil(most / 4))),
    pitch = W / line,
    rad = Math.max(1.3, Math.min(3.6, pitch * 0.33)),
    marks: Mark[] = [];
  let y = s.phone ? 0 : s.tag * LEAD * 1.6;
  /* The names of the steps, over the first group and its own dots: what is dark, and what isn't. */
  const key = (top: number) => {
    const q = G[0]!,
      cut = x0 + (W * q.on) / q.n,
      dark1 = fitRows(s, cap(pickedSay(g)), Math.max(120, cut - x0 + 30), "b", 3),
      rest = steps(g)
        .slice(take)
        .map((l, i) => (i ? low(l) : l)),
      other = fitRows(
        s,
        joined(rest),
        x0 + W - Math.max(cut + gap, x0 + s.size(dark1.map((text) => ({ text, weight: "b" as const }))).w + 16),
        "r",
        3,
      ),
      h = Math.max(dark1.length, other.length) * s.tag * LEAD;
    s.write(
      "finding>groups",
      dark1.map((text) => ({ text, weight: "b" as const })),
      x0,
      top + h - dark1.length * s.tag * LEAD,
    );
    s.write(
      "groups",
      other.map((text) => ({ text })),
      x0 + W,
      top + h - other.length * s.tag * LEAD,
      "end",
    );
    return h;
  };
  y = key(0) + (s.phone ? 14 : 10);
  G.forEach((q, j) => {
    const on = q.k === lead,
      sub = `${q.small ? "only " : ""}${number(q.n, 0)}${j ? "" : ` ${things(g)}`}`,
      deep = Math.max(1, Math.round(q.n / line)),
      cols = Math.ceil(q.n / deep),
      num = q.small ? "" : `${number(Math.round(q.share), 0)}%`,
      zn = on ? (s.phone ? 21 : 25) : s.tag + 1;
    if (q.small && !G[j - 1]?.small && j) {
      y += 4;
      s.line("ground", `M${r1(0)} ${r1(y)}H${r1(s.w - EDGE)}`, "gx-grid");
      y += 16;
    }
    if (s.phone) {
      s.write(on ? "finding" : "groups", [{ text: q.name, weight: on ? "b" : "r", row: true }], 0, y);
      s.write("groups>marks", [{ text: sub, tone: "muted" }], s.w - EDGE, y, "end");
      y += s.tag * LEAD + (q.small ? 5 : 2);
    }
    // The share, over the end of the dark part, and the rule under it that says how far it runs.
    const cut = x0 + (W * q.on) / q.n,
      h1 = q.small ? 0 : zn * LEAD;
    if (num) {
      const w = s.size([{ text: num, size: zn, weight: on ? "f" : "b" }]).w,
        px = Math.max(x0, cut - w);
      s.write(on ? "finding>groups" : "groups", [{ text: num, size: zn, weight: on ? "f" : "b" }], px, y);
      y += h1 + 1;
      fine(s, on ? "finding>groups" : "groups>groups", "strong", `M${r1(x0)} ${r1(y + 5)}V${r1(y)}H${r1(cut - 1)}V${r1(y + 5)}`, on ? 1.8 : 1.2);
      y += 9;
    }
    if (q.small && !s.phone) y += Math.max(0, (heads[j]!.length + 1) * s.tag * LEAD - deep * pitch) / 2;
    // Everybody in order of their step, down each column and then along: the columns stand the same distance apart all the way.
    const order = q.at.flatMap((r, k) => r.map((i) => ({ i, k }))),
      step = W / cols,
      dots: Record<"strong" | "soft", [number, number][]> = { strong: [], soft: [] };
    order.forEach(({ i, k }, n) => {
      const c = Math.floor(n / deep),
        here = k < take ? "strong" : "soft",
        px = x0 + (c + 0.5) * step,
        py = y + ((n % deep) + 0.5) * pitch;
      dots[here].push([px, py]);
      marks.push({ x: px, y: py, k: i, shade: here });
    });
    // Where one step ends and the next begins, on either side of the bracket's own end.
    let past = 0;
    if (!q.small)
      fine(
        s,
        "guides",
        "quiet",
        q.at
          .map((r, k) => {
            past += r.length;
            return k + 1 === take || past === q.n || !past ? "" : `M${r1(x0 + (W * past) / q.n)} ${r1(y - 5)}V${r1(y + deep * pitch + 3)}`;
          })
          .join(""),
        1,
      );
    s.marks("marks", "soft", dots.soft, rad, {});
    s.marks(on ? "finding" : "marks", "strong", dots.strong, rad, {});
    const H = deep * pitch;
    s.room.hold({ x: x0, y, w: W, h: H }, "mark");
    if (!s.phone) {
      const L = [
          ...heads[j]!.map((text) => ({ text, weight: on ? ("b" as const) : ("r" as const), row: true })),
          { text: sub, tone: "muted" as const },
        ],
        hh = s.size(L).h,
        top = y + H / 2 - hh / 2;
      s.write(on ? "finding" : "groups", L, 0, top);
      y = Math.max(y + H, top + hh);
    } else y += H;
    y += s.phone ? 14 : 12;
  });
  s.h = y - 6;
  if (G.some((q) => q.small)) under(s, `Under ${SMALL} ${things(g)} are too few for a share.`, true);
  answers(
    s,
    within,
    g,
    marks,
    marks.filter((m) => m.shade === "strong").map((m) => m.k),
  );
}

/* ---------------- words ---------------- */

const MORE =
    /\b(?:more|higher|most|highest|greater|likelier|oftener|(?!(?:fewer|lower|other|never|either|whether|after|over|under|number|member|rather|together|weather|quarter|smaller|summer|winter|september|october|november|december|computer|paper|partner)\b)[a-z]{3,}(?:ier|iest))\b/i,
  LESS = /\b(?:less|lower|fewer|least|lowest|fewest|smaller|rarer)\b/i,
  SAME = /\b(?:same|equal|alike|no (?:difference|more|less)|as (?:likely|often|many))\b/i,
  NOT = /\b(?:not|never|no|n[o'\u2019]t)\b|n['\u2019]t\b/i;
export const within: Form = {
  id: "within",
  offers(t, m) {
    const f = findShares(t, m);
    return f
      ? [
          {
            form: "within",
            table: t.id,
            parts: { by: f.by.name, y: f.step.name },
            says: `every one of the ${f.thing} a dot, each group\u2019s answers as shares of that group`,
          } satisfies Offer,
        ]
      : [];
  },
  fromFile(o, told, m) {
    const t = m.tables.find((q) => q.id === o.table),
      f = t && findShares(t, m);
    return t && f ? build(t, f, told, m.wrote ?? m.text) : { miss: "no answers in steps from people in groups" };
  },
  /** Each group's share was copied out, and the rows give every one of them back. */
  fromCopied(p, paper) {
    const cells = p.rows.flatMap((r) => r.cells.flatMap((c) => (c ? [c.v] : [])));
    if (
      ["cloud", "dates", "lines"].includes(p.kind) ||
      cells.length < 2 ||
      cells.length > 8 ||
      p.across.length > 1 ||
      cells.some((v) => v < 0 || v > 100)
    )
      return null;
    for (const t of paper.m.tables) {
      const f = findShares(t, paper.m, cells);
      if (!f) continue;
      // Each name has to be the group its number is of.
      const S = f.groups.map((q) => ({ name: plainLevel(f.by.levels![q.k]!), k: q.k })),
        ok = p.rows.every((r) => S.filter((s) => words1(s.name).some((w) => words1(r.name).some((v) => near1(v, w)))).length > 0);
      if (!ok) continue;
      const g = build(
        t,
        f,
        { title: p.title, strong: p.strong, ...(p.note ? { note: p.note } : {}), ...(p.tested ? { tested: p.tested } : {}) },
        paper.m.wrote ?? paper.m.text,
      );
      if ("g" in g && g.g.recipe.origin !== "code") return g;
    }
    return null;
  },
  facts(g) {
    const G = groupsOf(g),
      lead = leadOf(g, G),
      out: Vouched[] = [],
      O = [...G].sort((a, b) => Number(b.k === lead) - Number(a.k === lead)),
      N = G.reduce((a, q) => a + q.n, 0);
    for (const q of O.filter((q) => !q.small)) {
      out.push({ key: `share:${q.name}`, value: q.share, dp: 0, unit: "%", says: `${q.name} share ${pickedSay(g)}` });
      out.push({ key: `on:${q.name}`, value: q.on, dp: 0, says: `${q.name} ${things(g)} ${pickedSay(g)}`, of: q.n, whole: `n:${q.name}` });
    }
    for (const q of O) out.push({ key: `n:${q.name}`, value: q.n, dp: 0, says: `${q.name} ${things(g)} in the group` });
    for (const q of O.filter((q) => !q.small))
      steps(g).forEach((l, k) =>
        out.push({ key: `step:${q.name}, ${l}`, value: (100 * q.at[k]!.length) / q.n, dp: 0, unit: "%", says: `${q.name} share ${l}` }),
      );
    const [a, b] = O.filter((q) => !q.small);
    if (a && b && lead >= 0)
      out.push({ key: "gap", value: Math.abs(a.share - b.share), dp: 0, unit: "points", says: "points more less than difference" });
    out.push({ key: "all", value: N, dp: 0, says: `${things(g)} in all` });
    return out;
  },
  draw,
  tile(s, g) {
    const G = groupsOf(g).filter((q) => !q.small),
      H = s.tall ?? s.w * 0.75,
      take = takeOf(g),
      marks: Mark[] = [];
    s.h = H;
    if (!G.length) return;
    const N = G.reduce((a, q) => a + q.n, 0),
      W = s.w - 16,
      room = H - 16 - 8 * (G.length - 1),
      pitch = Math.max(4.4, Math.sqrt((W * room) / N) * 0.82);
    let y = 8;
    for (const q of G) {
      const h = (room * q.n) / N,
        deep = Math.max(1, Math.floor(h / pitch)),
        cols = Math.max(4, Math.min(Math.ceil(q.n / deep), Math.floor(W / pitch))),
        n = cols * deep,
        flat = q.at.flatMap((r, k) => r.map((i) => ({ i, k }))),
        dots: Record<"strong" | "soft", [number, number][]> = { strong: [], soft: [] };
      for (let j = 0; j < n; j++) {
        const m = flat[Math.min(flat.length - 1, Math.floor(((j + 0.5) / n) * flat.length))]!,
          at: [number, number] = [8 + (Math.floor(j / deep) + 0.5) * (W / cols), y + ((j % deep) + 0.5) * (h / deep)],
          sh = m.k < take ? "strong" : "soft";
        dots[sh].push(at);
        marks.push({ x: at[0], y: at[1], k: m.i, shade: sh });
      }
      s.marks("marks", "soft", dots.soft, Math.min(2.6, pitch * 0.32), {});
      s.marks("finding", "strong", dots.strong, Math.min(2.6, pitch * 0.32), {});
      y += h + 8;
    }
    answers(
      s,
      within,
      g,
      marks,
      marks.filter((m) => m.shade === "strong").map((m) => m.k),
    );
  },
  key(g) {
    const G = groupsOf(g),
      q = G.find((r) => r.k === leadOf(g, G)) ?? G[0];
    return q ? [{ shade: "strong", name: cap(pickedSay(g)), text: `${number(Math.round(q.share), 0)}% of ${low(q.name)}` }] : [];
  },
  count(g, short) {
    const N = groupsOf(g).reduce((a, q) => a + q.n, 0);
    return short ? `Each dot is one ${g.name("row")}.` : `${number(N, 0)} ${things(g)}, a dot each. Every group is as wide as its whole.`;
  },
  speak(g) {
    return `${cap(pickedSay(g))}: ${list(groupsOf(g).map((q) => `${q.name} ${number(q.on, 0)} of ${number(q.n, 0)}${q.small ? ", too few for a share" : `, ${number(Math.round(q.share), 0)}%`}`))}.`;
  },
  table(g) {
    const G = groupsOf(g),
      L = steps(g);
    return {
      heads: [g.name("name"), ...L, cap(pickedSay(g)), cap(things(g))],
      rows: G.map((q) => [
        q.name,
        ...q.at.map((r) => (q.small ? number(r.length, 0) : `${say((100 * r.length) / q.n, 0, "%")}`)),
        q.small ? number(q.on, 0) : say(Math.round(q.share), 0, "%"),
        number(q.n, 0),
      ]),
    };
  },
  press(g, k) {
    const G = groupsOf(g),
      q = G.find((r) => r.at.some((a) => a.includes(k))) ?? G[0]!,
      j = Math.max(
        0,
        q.at.findIndex((a) => a.includes(k)),
      );
    return {
      title: q.name,
      rows: [
        { shade: (j < takeOf(g) ? "strong" : "soft") as Shade, text: steps(g)[j] ?? "" },
        { text: `${number(q.at[j]!.length, 0)} of ${number(q.n, 0)}${q.small ? "" : `, ${number(Math.round((100 * q.at[j]!.length) / q.n), 0)}%`}` },
      ],
    };
  },
  own(g) {
    const B = groupsOf(g)
        .filter((q) => !q.small)
        .sort((a, b) => b.share - a.share),
      [a, b] = [B[0], B.at(-1)];
    if (!a || !b || a === b) return "Too few answers are left to compare";
    const t = `The share was highest for ${low(a.name)}, ${number(Math.round(a.share), 0)}% against ${number(Math.round(b.share), 0)}%`;
    return t.split(/\s+/).length <= 13 ? t : `The shares run from ${number(Math.round(b.share), 0)}% to ${number(Math.round(a.share), 0)}%`;
  },
  means(g, a): Fault[] {
    const G = groupsOf(g),
      B = G.filter((q) => !q.small),
      t = a.title ?? titleOf(g),
      bad = (what: string): Fault[] => [{ rule: "M11", what }];
    if (B.length < 2 || new Set(B.map((q) => Math.round(q.share))).size < 2) return [{ rule: "M7", what: "every group has the same share" }];
    if (g.r.origin === "code") return t === within.own(g) ? [] : bad("the shares have changed since this title was worked out");
    const at = namedAt(t, B),
      named = B.map((q, j) => ({ q, at: at[j]! }))
        .filter((x) => x.at >= 0)
        .sort((x, y) => x.at - y.at)
        .map((x) => x.q),
      ends = steps(g).map((l) => l.toLowerCase().split(" ").at(-1)!),
      // "Quieter" is more quiet, where quiet is one of the steps.
      up = MORE.test(t) || (t.toLowerCase().match(/[a-z]{4,}r\b/g) ?? []).some((w) => ends.includes(w.slice(0, -1)) || ends.includes(w.slice(0, -2))),
      down = LESS.test(t);
    if (!named.length || NOT.test(t)) return [];
    // A title that speaks of the steps at the other end counts the other share: "less safe" over the people who felt unsafe.
    const T = new Set(
        (t.toLowerCase().match(/[a-z]{3,}/g) ?? []).flatMap((w) => [w, w.replace(/ier$/, "y"), w.replace(/r$/, ""), w.replace(/er$/, "")]),
      ),
      says = (L: string[]) => L.some((l) => T.has(l.toLowerCase().split(" ").at(-1)!)),
      other = says(steps(g).slice(takeOf(g))) && !says(steps(g).slice(0, takeOf(g))),
      far =
        other ||
        (steps(g)
          .slice(takeOf(g))
          .some((l) => t.toLowerCase().includes(l.toLowerCase())) &&
          !steps(g)
            .slice(0, takeOf(g))
            .some((l) => t.toLowerCase().includes(l.toLowerCase()))),
      [x, ...rest] = named,
      others = rest.length ? rest : B.filter((q) => q !== x),
      of = (q: Group) => (far ? 100 - q.share : q.share),
      off = timesOff(t, of(x!), others.map(of));
    if (off) return bad(off);
    if (SAME.test(t) || up === down) return [];
    return others.every((o) => (up !== far ? x!.share > o.share : x!.share < o.share))
      ? []
      : bad(`${low(x!.name)} has ${number(Math.round(x!.share), 0)}%, and ${low(others[0]!.name)} ${number(Math.round(others[0]!.share), 0)}%`);
  },
};
