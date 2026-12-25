import type { ReactNode } from "react";
import { RichText } from "@/components/exhbt/RichText";
import type { RichText as RichTextValue } from "@/lib/exhbt/blocks";
import { countAt, openingOf, type Story } from "@/lib/exhbt/story";
import { loose, tied } from "@/lib/exhbt/tied";
import type { PortfolioTheme } from "@/lib/portfolio-themes";
import { STORY_CSS } from "./story-css";
import { storyVars } from "./story-look";
import { StoryHand } from "./StoryHand";

/**
 * The line that runs through a project's steps and into its graph (decision 0053). One component draws it everywhere:
 * the project's page (Story.tsx), a Full tile, and a Full tile on a page for a job. No hooks and nothing measured, so
 * the server draws it whole. Put it inside the look's wrapper.
 *
 * The line runs on into `graph` when that holds a meeting point: LineGraph (components/graphs/Graph.tsx) puts one in,
 * and `comes()` in components/graphs/meets.ts makes one for any other drawing. With none, it stops at what was found.
 */
export type StoryLineProps = {
  /** What it says: storyOf() in lib/exhbt/story.ts. */
  story: Pick<Story, "steps" | "finding">;
  /** The line's colour is the graph's own strong colour in this look. */
  theme: PortfolioTheme;
  /** The list's name, for a screen reader. The page passes the flowchart's own title. */
  label: string;
  /** "page" opens at a press and names what was found; a "tile" prints each step's lead alone, thinner, and its heading says the rest. */
  size?: "page" | "tile";
  heading?: "h2" | "h3";
  /** What stands over the steps in the same column: a tile's heading and its line. */
  above?: ReactNode;
  /** What stands under them, before what was found. It draws its own piece of the line. */
  below?: ReactNode;
  graph?: ReactNode;
  /** A page for a job: the step that answers the advert, by its name or its detail. The look's highlighter goes over those words, or over the name where the detail isn't in view. */
  marked?: string;
  /** Something comes after the finding, so the line goes on, dotted. */
  goes?: boolean;
  /** What comes after it, inside the same column (Story.tsx). */
  children?: ReactNode;
};

export function StoryLine({ story, theme, label, size = "page", heading: Heading = "h2", above, below, graph, marked, goes, children }: StoryLineProps) {
  const { steps, finding } = story;
  const page = size === "page";
  const lands = graph || (page && finding);
  return (
    <div data-story={size} className="st" style={storyVars(theme)}>
      <style href="exhbt-story" precedence="medium">
        {STORY_CSS}
      </style>
      <div className="st-in" data-goes={goes || undefined}>
        <div className="st-words">
          {above}
          {steps.length > 0 && (
            <ol aria-label={label} className="st-steps" data-stops={!lands || undefined}>
              {steps.map((s) => (
                <li key={s.at}>
                  <div className="st-part">
                    <Opens className="st-s" before={<i className="st-bead" />} lead={s.lead} big={page} marked={markedIn(s, marked, page)} beside={page ? s.beside : ""} more={page ? s.more : []} mine={page && s.mine} />
                  </div>
                  {page && s.turn && (
                    <div className="st-turn" data-turn>
                      <Opens className="st-t" before={<Bend />} lead={s.turn.words} more={s.turn.said.length ? [<RichText key="said" value={s.turn.said} />] : []} />
                    </div>
                  )}
                </li>
              ))}
            </ol>
          )}
          {below}
          {!page && steps.length > 0 && <div aria-hidden className="st-fall" />}
        </div>
        {lands && (
          <div className="st-land" data-long={(finding && page && count(finding.lead) > LONG) || undefined}>
            {page && steps.length > 0 && (
              <i aria-hidden className="st-end">
                <b />
                <b />
                <b />
              </i>
            )}
            {page && finding && <Opens className="st-f" lead={finding.lead} more={finding.more} heading={Heading} mine={finding.mine} />}
            {graph}
          </div>
        )}
        {children}
      </div>
      {page && <StoryHand />}
    </div>
  );
}

/** Everything else there is to read about the result, behind one press. It goes in `graph`, after the drawing. */
export function Also({ label, children }: { label: string; children: ReactNode }) {
  return (
    <details className="st-also">
      <summary>
        <span className="st-w">
          {label}
          <i aria-hidden className="st-chev" />
        </span>
      </summary>
      <div className="st-d">{children}</div>
    </details>
  );
}

/** What comes next, where the dotted line ends. `title` is the person's own, and `word` is what a screen reader hears without one. */
export function Next({ said, title, word }: { said: RichTextValue; title?: string; word: string }) {
  return (
    <p className="st-next" data-part="next">
      <i aria-hidden />
      <b aria-hidden />
      {title ? <strong>{title}</strong> : <span className="sr-only">{word}: </span>}
      <RichText value={said} />
    </p>
  );
}

/** The skills, in a line. */
export function Skills({ skills, label }: { skills: readonly string[]; label: string }) {
  return (
    <ul aria-label={label} className="st-skills">
      {skills.map((s) => (
        <li key={s}>{s}</li>
      ))}
    </ul>
  );
}

/**
 * The line under a story's title: its first sentence, and the rest at a press (openingOf, lib/exhbt/story.ts). It stands
 * in the page's own context line, so its face and size are the look's.
 */
export function StoryContext({ line, className }: { line: RichTextValue; className: string }) {
  const { lead, rest } = openingOf(line);
  if (!rest.length)
    return (
      <p className={className}>
        <RichText value={lead} highlight />
      </p>
    );
  const last = lead.at(-1)!;
  const cut = last.t.length - tailOf(last.t.slice(last.t.lastIndexOf(" ") + 1)).length;
  return (
    <div data-story="context" className={`st-why ${className}`}>
      <details>
        <summary>
          <span className="st-w">
            <RichText value={[...lead.slice(0, -1), { ...last, t: last.t.slice(0, cut) }]} highlight />
            <span className="st-nb">
              <RichText value={[{ ...last, t: last.t.slice(cut) }]} highlight />
              <i aria-hidden className="st-chev" />
            </span>
          </span>
        </summary>
        <div className="st-d">
          <p>
            <RichText value={rest} highlight />
          </p>
        </div>
      </details>
    </div>
  );
}

/** What of a line's last word the mark that says a press shows more is kept with: all of it, or the end of one too long to be kept whole, or of a run of Chinese. */
const tailOf = (word: string) => (word.length < WHOLE && !/[\u2e80-\u9fff\uac00-\ud7af\uff00-\uffef]/.test(word) ? word : [...word].slice(-3).join(""));
/** A word this long may break. */
const WHOLE = 15;

const count = (t: string) => t.split(/\s+/).filter((w) => /[\p{L}\d]/u.test(w)).length;
/** A finding of more words than this is a sentence, and is set smaller. */
const LONG = 14;

/** Which half of a step the words a page marks are: its name, its detail beside it, or neither. */
const markedIn = (s: Story["steps"][number], words: string | undefined, page: boolean): "lead" | "beside" | undefined =>
  !words ? undefined : words === s.lead ? "lead" : page && words === s.beside ? "beside" : words === s.beside || s.more.includes(words) ? "lead" : undefined;

/** A line that opens, or the same line with nothing to press. What stands beside its words is there either way. */
export function Opens({ className, before, lead, beside = "", more, big = false, marked, mine = false, heading: H }: { className: string; before?: ReactNode; lead: string; beside?: string; more: ReactNode[]; big?: boolean; marked?: "lead" | "beside"; mine?: boolean; heading?: "h2" | "h3" }) {
  const opens = more.length > 0;
  const line = <Line text={lead} big={big} marked={marked === "lead"} end={opens && !beside} />;
  const quiet = beside && (
    <>
      <span className="st-gap"> </span>
      <span className="st-x">{opens || marked === "beside" ? <Line text={beside} big={false} marked={marked === "beside"} end={opens} /> : beside}</span>
    </>
  );
  // Group work: real text after the words, so it is there on paper and to a screen reader (MineMark.tsx, decision 0048).
  const own = mine && (
    <>
      {" "}
      <span className="st-mine">Mine</span>
    </>
  );
  if (!opens)
    return H ? (
      <>
        <H className={className}>{line}</H>
        {own}
      </>
    ) : (
      <p className={className} data-answers={Boolean(marked) || undefined}>
        {before}
        <span className="st-w">{line}</span>
        {quiet}
        {own}
      </p>
    );
  // All of it is one press, so it is one piece: the ring that shows where Tab is goes round both halves.
  const words = (
    <span className="st-w">
      {line}
      {quiet}
    </span>
  );
  return (
    <details>
      <summary className={className} data-answers={Boolean(marked) || undefined}>
        {before}
        {H ? <H>{words}</H> : words}
        {own}
      </summary>
      <div className="st-d">
        {more.map((m, i) => (
          <p key={i}>{m}</p>
        ))}
      </div>
    </details>
  );
}

/** A line of words: a step's first count is set larger, a short hyphenated word or a number with its unit stays in one piece, and the mark that says a press shows more never wraps alone. */
function Line({ text, big, marked, end }: { text: string; big: boolean; marked: boolean; end: boolean }) {
  const all = tied(text).split(" ").map(loose);
  const at = big ? countAt(all.map((w) => (w.length < WHOLE ? w : ""))) : -1;
  const drawn = all.map((w, i) => {
    const word = i === at ? <b className="st-num">{w}</b> : w;
    const last = end && i === all.length - 1;
    const whole = last || (i !== at && w.length < WHOLE && /\p{L}-\p{L}|\d[-\u2013]\d| /u.test(w));
    const tail = last && i !== at ? tailOf(w) : w;
    return (
      <span key={i}>
        {i > 0 && " "}
        {tail !== w && w.slice(0, -tail.length)}
        {whole ? (
          <span className="st-nb">
            {tail === w ? word : tail}
            {last && <i aria-hidden className="st-chev" />}
          </span>
        ) : (
          word
        )}
      </span>
    );
  });
  return marked ? <mark className="st-hl">{drawn}</mark> : <>{drawn}</>;
}

/** The turn: the line leaves its column, doubles back and rejoins it lower down. x = 0 is the middle of the line. */
const BEND = (() => {
  const h = 60, r = 11, out = 37, a = h / 2 - r, b = h / 2 + r;
  return { box: `0 0 ${out} ${h}`, d: `M0 0V${a - r}A${r} ${r} 0 0 0 ${r} ${a}H${out - r}A${r} ${r} 0 0 1 ${out - r} ${b}H${r}A${r} ${r} 0 0 0 0 ${b + r}V${h}` };
})();
const Bend = () => (
  <>
    <svg className="st-bend" viewBox={BEND.box} aria-hidden="true">
      <path d={BEND.d} />
    </svg>
    <span className="sr-only">Where it turned: </span>
  </>
);
