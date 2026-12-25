import type { ReactNode } from "react";
import { RichText } from "@/components/exhbt/RichText";
import type { RichText as RichTextValue } from "@/lib/exhbt/blocks";
import { countAt, type Story } from "@/lib/exhbt/story";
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
  /** "page" opens a step at a press and names what was found; a "tile" prints each step's lead alone, thinner, and its heading says the rest. */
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
                    <Opens lead={s.lead} big={page} marked={markedIn(s, marked, page)} beside={page ? s.beside : ""} more={page ? s.more : []} mine={Boolean(page && s.mine)} />
                  </div>
                  {page && s.turn && (
                    <div className="st-turn" data-turn>
                      <p className="st-t">
                        <Bend />
                        <span className="st-w">
                          <Line text={s.turn.words} />
                        </span>
                      </p>
                      {s.turn.said.length > 0 && (
                        <p className="st-say">
                          <RichText value={s.turn.said} />
                        </p>
                      )}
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
            {page && finding && (
              <>
                <Heading className="st-f">
                  <Line text={finding.lead} />
                </Heading>
                {finding.mine && <Mine />}
                {finding.more.map((m, i) => (
                  <p key={i} className="st-say">
                    {m}
                  </p>
                ))}
              </>
            )}
            {graph}
          </div>
        )}
        {children}
      </div>
      {page && <StoryHand />}
    </div>
  );
}

/** How the graph was read, behind a press: how it was made, and nothing the project found. It goes in `graph`, after the drawing. */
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

/**
 * One part of what follows the graph: the other findings, the conclusion, what comes next or the skills. Each says what it
 * is, in the look's own quiet label, and all of it is in view. "next" is where the dotted line ends. `label` is what the
 * page prints ("" where the person cleared it), and `word` is what a screen reader hears then.
 */
export function Part({ kind, label, word, heading: Heading = "h2", children }: { kind: "also" | "means" | "next" | "skills"; label: string; word: string; heading?: "h2" | "h3"; children: ReactNode }) {
  return (
    <div className="st-more" data-part={kind}>
      {kind === "next" && (
        <>
          <i aria-hidden />
          <b aria-hidden />
        </>
      )}
      <Heading className={label ? "st-label" : "sr-only"}>{label || word}</Heading>
      <div className="st-body">{children}</div>
    </div>
  );
}

/** The other findings, a line each, with the words the person made bold easy to catch. */
export function Findings({ said }: { said: readonly RichTextValue[] }) {
  return (
    <ul className="st-list">
      {said.map((f, i) => (
        <li key={i}>
          <RichText value={kept(f)} />
        </li>
      ))}
    </ul>
  );
}

/** A number stays with its unit, and "rs = -0.99" stays in one piece. */
const kept = (said: RichTextValue): RichTextValue => said.map((r) => ({ ...r, t: tied(r.t).replace(/ ([=<>\u2248]) (?=[-\u2212]?[.\d])/g, "\u00a0$1\u00a0") }));

/** The skills, in a line. */
export function Skills({ skills }: { skills: readonly string[] }) {
  return (
    <ul className="st-skills">
      {skills.map((s) => (
        <li key={s}>{s}</li>
      ))}
    </ul>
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

/** Group work: real text after the words, so it is there on paper and to a screen reader (MineMark.tsx, decision 0048). */
const Mine = () => (
  <>
    {" "}
    <span className="st-mine">Mine</span>
  </>
);

/** A step that opens, or the same line with nothing to press. What stands beside its words is there either way. */
function Opens({ lead, beside, more, big, marked, mine }: { lead: string; beside: string; more: ReactNode[]; big: boolean; marked?: "lead" | "beside"; mine: boolean }) {
  const opens = more.length > 0;
  const line = <Line text={lead} big={big} marked={marked === "lead"} end={opens && !beside} />;
  const quiet = beside && (
    <>
      <span className="st-gap"> </span>
      <span className="st-x">{opens || marked === "beside" ? <Line text={beside} marked={marked === "beside"} end={opens} /> : beside}</span>
    </>
  );
  const bead = <i className="st-bead" />;
  if (!opens)
    return (
      <p className="st-s" data-answers={Boolean(marked) || undefined}>
        {bead}
        <span className="st-w">{line}</span>
        {quiet}
        {mine && <Mine />}
      </p>
    );
  return (
    <details>
      <summary className="st-s" data-answers={Boolean(marked) || undefined}>
        {bead}
        {/* All of it is one press, so it is one piece: the ring that shows where Tab is goes round both halves. */}
        <span className="st-w">
          {line}
          {quiet}
        </span>
        {mine && <Mine />}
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
function Line({ text, big = false, marked = false, end = false }: { text: string; big?: boolean; marked?: boolean; end?: boolean }) {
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
