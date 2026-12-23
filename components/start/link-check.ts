import { usernameClaimProblem } from "@/lib/hosts";
import { linkShape, linksToCheck, suggestLinks, type LinkIdeas } from "@/lib/link-suggest";
import { LINK_NAMES_MAX, type LinkAnswer, type LinkChecked } from "@/lib/start-types";
import type { StartState } from "@/lib/start/state";
import type { Stage } from "./stage";

/*
 * Asking the server which links can be had (POST /api/build/link), for the link screen. One connection may ask 20 times
 * an hour, so an answer is kept for a few minutes, and room left in a request goes to names we may want to offer next.
 */

/** How long an answer is good for. The claim has the last word. */
const TOLD_FOR = 5 * 60_000;
/** Nobody waits longer than this for one. */
const PATIENCE_MS = 6_000;
/** When no answer came they can go on at once, and it is asked again after these, so the line puts itself right. */
const AGAIN_MS = [3_000, 6_000];
const told = new Map<string, { said: LinkAnswer; at: number }>();

/** What the server said of a name, if it was asked in the last few minutes. */
export const toldOf = (name: string): LinkAnswer | null => {
  const t = told.get(name);
  return t && Date.now() - t.at < TOLD_FOR ? t.said : null;
};

/** The links their name could give them. The subject counts only while they say they are studying it. */
export const ideasFor = (s: StartState, name: string): LinkIdeas => suggestLinks(name, s.studying ? { subject: s.study.subject, year: s.study.year } : {});

/** Whether a link is worth asking about: a shape that could be one, and none of ours. */
const askable = (link: string) => !!link && !linkShape(link) && !usernameClaimProblem(link);

/** The names to offer as chips: free, and not the one in the field. Their first name comes first. */
export const freeOnes = ({ names, chip }: LinkIdeas, link: string): string[] => [...(chip ? [chip] : []), ...names].filter((n) => n !== link && toldOf(n) === "free").slice(0, 3);

/** "full": this connection has asked as often as it may this hour, so asking again is no use. */
async function ask(names: string[]): Promise<boolean | "full"> {
  try {
    const res = await fetch("/api/build/link", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ names }), signal: AbortSignal.timeout(PATIENCE_MS) });
    if (res.status === 429) return "full";
    if (!res.ok) return false;
    for (const { name, answer } of ((await res.json()) as LinkChecked).names) told.set(name, { said: answer, at: Date.now() });
    return true;
  } catch {
    return false;
  }
}

export type LinkCheck = ReturnType<typeof linkCheck>;

/**
 * Keeps `linkSaid` true to the link in the field, and fills an empty field with the first name that is free. `settled`
 * is called each time the link in the field has an answer, `heard` each time any answer has come.
 */
export function linkCheck(stage: Stage, name: string, on: { settled: () => void; heard: () => void }) {
  let late = 0;
  let over = false;
  /** How often this link has gone without an answer. */
  let tried = 0;
  /** The link being asked about now, so it isn't asked about twice. */
  let out: string | null = null;
  const here = () => !over && stage.get().step === "link";
  const ideas = () => ideasFor(stage.get(), name);
  /** The answer goes on the link in the field, if there is one for it. */
  const settle = (failed = false) => {
    const { link } = stage.get();
    const said = toldOf(link) ?? (failed ? "unsure" : null);
    if (!link || !said) return;
    stage.dispatch({ do: "link-said", link, said });
    on.settled();
  };
  /** A link we filled in is the first of theirs that the server says is free. */
  const fill = () => {
    const s = stage.get();
    if (s.linkTyped) return;
    const free = ideas().names.find((n) => toldOf(n) === "free");
    if (free && free !== s.link) stage.dispatch({ do: "link", link: free });
  };
  /** Those not asked about yet that there is room for in one request, `first` before them. */
  const unknown = (first: string) => {
    const i = ideas();
    const asked = linksToCheck(i);
    return [...new Set([...(askable(first) ? [first] : []), ...asked, ...i.names])].filter((n) => !toldOf(n)).slice(0, LINK_NAMES_MAX);
  };

  /** No answer for the link in the field: they can carry on, and it is asked about again in a moment. */
  const unanswered = (why: boolean | "full") => {
    if (!tried) settle(askable(stage.get().link));
    if (why === false && tried < AGAIN_MS.length) late = window.setTimeout(() => void look(), AGAIN_MS[tried++]);
  };

  async function look() {
    const { link } = stage.get();
    if (toldOf(link)) return settle();
    if (!askable(link) || out === link) return;
    out = link;
    const ok = await ask(unknown(link));
    if (out === link) out = null;
    if (!here()) return;
    on.heard();
    // They have typed on: that link has a check of its own.
    if (stage.get().link !== link) return;
    if (ok === true) settle();
    else unanswered(ok);
  }

  return {
    /** The screen has opened. */
    async open() {
      const s = stage.get();
      tried = 0;
      // The claim said so, since it was last asked.
      if (s.linkSaid?.said === "not-free") told.set(s.linkSaid.link, { said: "not-free", at: Date.now() });
      const names = unknown(s.link);
      if (names.includes(s.link)) out = s.link;
      const ok = !names.length || (await ask(names));
      if (out === s.link) out = null;
      if (!here()) return;
      fill();
      if (ok === true && !freeOnes(ideas(), "").length && unknown("").length) {
        await ask(unknown(""));
        if (!here()) return;
        fill();
      }
      on.heard();
      const { link } = stage.get();
      if (toldOf(link)) settle();
      else if (ok !== true) unanswered(ok);
      else if (link !== s.link) await look();
    },
    /** The link has changed: ask `ms` after the last key. */
    soon(ms: number) {
      clearTimeout(late);
      tried = 0;
      if (toldOf(stage.get().link)) return settle();
      late = window.setTimeout(() => void look(), ms);
    },
    end() {
      over = true;
      clearTimeout(late);
    },
  };
}
