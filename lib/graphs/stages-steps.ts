import type { Graph, Scene, Step, Stepped } from "@/components/graphs/draw/scene";
import { limitOf, names, pooled, shapeOf, steps } from "@/components/graphs/draw/asked/marks";
import { esc } from "@/components/graphs/draw/text";

/**
 * "How it was done" for the graphs drawn as they were asked for (forms/asked.ts): which step each thing in the finished picture comes in with. The drawing puts
 * everything pale among the groups and everything dark with the finding, which is right for the last picture and tells nothing on the way there. The steps follow the
 * student's own way of working instead: what was read, then what was worked out or joined, then what it is held against, then what is found.
 *
 * Nothing is drawn or moved here.
 */
type Rule = (on: Step, html: string) => Stepped | null;
const cls = (h: string): string => /class="([^"]*)"/.exec(h)?.[1] ?? "",
  /** Whether the first thing in it is drawn so: "nm", a row's name; "mute", a grey number; "lead", a hairline to words. */
  is = (h: string, c: string): boolean => cls(h).split(" ").includes(`gx-${c}`),
  words = (h: string): boolean => h.startsWith("<text"),
  dots = (h: string): boolean => h.startsWith("<use"),
  dark = (h: string): boolean => /\bgx-(?:s-)?strong\b/.test(h),
  said = (h: string): string => /^<text[^>]*>([^<]*)</.exec(h)?.[1] ?? "",
  at = (h: string, k: string): number => Number(new RegExp(` ${k}="([-\\d.]+)"`).exec(h)?.[1] ?? 0),
  /** The words of a note, and the hairline that joins them to their mark. */
  note = (h: string): boolean => (words(h) ? !["b", "f", "nm", "mute"].some((c) => is(h, c)) : is(h, "lead") && !is(h, "faded") && !is(h, "tick")),
  /** The same marks in one of the two lighter greys. */
  as = (h: string, shade: "quiet" | "pale"): string => h.replace(/\bgx-(s-)?(?:strong|soft|quiet)\b/g, `gx-$1${shade}`),
  /** The slanting lines between two limits lie on the ground, and come with the limits. */
  hatched = (on: Step, h: string): boolean => on === "ground" && is(h, "grid") && / d="M[-\d. ]+L/.test(h);

/** Everything read off is there from the start, and only the darker shade waits for the finding. */
const flat: Rule = (on, h) =>
  on === "groups" || (on === "finding" && !dots(h) && !note(h) && !/^\d.* together$/.test(said(h))) ? { step: "marks" } : null;

/** The readings first, and then the middle of each row among them. */
const middles: Rule = (on, h) => (on === "groups" || (on === "finding" && !note(h)) ? { step: is(h, "nm") ? "marks" : "groups" } : null);

/** One side of every row first. The other comes with the line between the two, in the darker grey until the finding. Where both are middles of readings, the readings are first. */
function paired(s: Scene, g: Graph): Rule {
  const first: Step = pooled(g) ? "groups" : "marks";
  // The names of the shades are written before anything else is, each after its own mark.
  let key = s.words,
    lead = false;
  return (on, h) => {
    if (on === "finding")
      return note(h) ? null : dots(h) ? { step: "finding", from: "groups", quiet: true } : { step: is(h, "nm") ? "marks" : "groups" };
    if (on !== "groups") return null;
    if (is(h, "nm")) {
      key = false;
      return { step: "marks" };
    }
    if (h.startsWith("<path")) return { step: "groups" };
    if (key && dots(h)) {
      lead = dark(h);
      if (lead) return { step: "finding", from: "groups", till: as(h, "quiet") };
    }
    return { step: key && lead ? "groups" : first, from: first };
  };
}

/** A pale row of everything that was counted, and then the part of it that the picture is about; or a whole, and then its parts. */
function parted(s: Scene, g: Graph): Rule {
  // All of a row is as thin as the rest of it until its part is told.
  const rest = s.parts.groups.find((h) => is(h, "s-pale")),
    thin = /--w:([\d.]+)px/.exec(rest ?? "")?.[1];
  const part = new Set(shapeOf(g) === "whole" ? steps(g).map(esc) : []);
  return (on, h) => {
    if ((on !== "groups" && on !== "finding") || (on === "finding" && note(h))) return null;
    if (words(h)) return { step: is(h, "nm") && !part.has(said(h)) ? "marks" : "groups" };
    return is(h, "s-pale")
      ? { step: "marks" }
      : { step: "groups", till: thin ? as(h, "pale").replace(/--w:[\d.]+px/, `--w:${thin}px`) : as(h, "pale") };
  };
}

/** The readings as dots, then the lines through them with their names. Where the readings stand too close for a dot each, or are behind an average, the lines are the start or come after them. */
function joined(s: Scene, g: Graph): Rule {
  const real = g.val("v").filter((v, i) => v !== null && g.val("at")[i] !== null).length,
    marks = [...s.parts.groups, ...s.parts.finding].filter(dots).join(""),
    seen = new Set([...marks.matchAll(/href="#([^"]+)"/g)].map((m) => m[1])),
    drawn =
      s.defs
        .filter((d) => seen.has(/ id="([^"]+)"/.exec(d)?.[1] ?? ""))
        .join("")
        .match(/M/g)?.length ?? 0,
    behind = pooled(g),
    line: Step = behind || drawn >= real ? "groups" : "marks",
    right = s.shown?.frame[2] ?? s.w;
  return (on, h) => {
    if (on === "marks") return is(h, "lead") ? { step: line } : null;
    if (on !== "groups" && on !== "finding") return null;
    if (dots(h)) return on === "finding" ? { step: on, from: behind ? "groups" : "marks" } : { step: line, from: behind ? "groups" : "marks" };
    // The names stand to the right of the plot. What is written on the plot itself is the finding's.
    return on === "groups" || !words(h) || at(h, "x") > right + 8 ? (note(h) && on === "finding" && !words(h) ? null : { step: line }) : null;
  };
}

/** Every dot from the start. Two groups are told apart by their greys, and the names of more than two wait for the shades they name. */
function scattered(s: Scene, g: Graph): Rule {
  const kinds = new Set(s.parts.marks.flatMap((h) => /\bgx-(soft|quiet)\b/.exec(h)?.[1] ?? [])),
    keyed = names(g).length > 1 && names(g).length < s.hits.x.length,
    two = keyed && kinds.size < 2;
  return (on, h) => {
    if (on === "groups") {
      if (!keyed) return { step: "marks" };
      if (!two) return { step: "finding" };
      return dots(h) && dark(h) ? { step: "finding", till: as(h, "quiet") } : { step: "marks" };
    }
    if (on !== "finding") return null;
    if (dots(h)) return two ? { step: on, quiet: true } : null;
    // A fitted line belongs with what was worked out.
    return is(h, "s-ink") ? { step: "guides" } : null;
  };
}

/** The student's own graph in our hand. Lines come after the readings they join, error bars and the middles of boxes after what they are of. */
function theirOwn(s: Scene, g: Graph): Rule {
  const drawn = (g.r.set?.drawn as string[] | undefined) ?? [],
    // Dots at the readings of a line are there where they stand apart, and then the line comes after them.
    dotted = drawn.length > 0 && drawn.every((d) => d === "line with marks") && [...s.parts.groups, ...s.parts.finding].some((h) => is(h, "m")),
    // Two sets told apart by their shade alone.
    two = drawn.length === 2 && (g.r.strongs?.length ?? 0) === 1,
    named = new Set([0, 1, 2, 3].flatMap((i) => (g.r.set?.[`guideName${i}`] ? [esc(String(g.r.set[`guideName${i}`]))] : []))),
    boxes = drawn.includes("boxes");
  return (on, h) => {
    if (on === "marks") return dotted && is(h, "lead") ? { step: "groups" } : null;
    if (on === "guides") return { step: "guides" };
    if ((on !== "groups" && on !== "finding") || (on === "finding" && note(h))) return null;
    if (named.has(said(h))) return { step: "guides" };
    if (is(h, "whisk")) return { step: "guides" };
    if (boxes && /--w:3\.4px/.test(h)) return { step: "groups" };
    const step: Step = dotted && !is(h, "m") ? "groups" : "marks";
    return two && dark(h) ? { step: "finding", from: step, till: as(h, "quiet") } : { step };
  };
}

/** Called once a picture is drawn. */
export function askedSteps(s: Scene, g: Graph): void {
  const shape = shapeOf(g),
    rule = g.r.set?.theirs
      ? theirOwn(s, g)
      : shape === "lines"
        ? joined(s, g)
        : shape === "cloud"
          ? scattered(s, g)
          : shape === "pairs" || shape === "sides"
            ? paired(s, g)
            : shape === "shares" || (shape === "whole" && names(g).length > 1 && !s.parts.groups.concat(s.parts.finding).some(dots))
              ? parted(s, g)
              : pooled(g)
                ? middles
                : flat;
  s.stepped((on, h) => (hatched(on, h) && limitOf(g) ? { step: "guides" } : rule(on, h)));
}
