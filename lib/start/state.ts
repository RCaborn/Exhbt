import { z } from "zod/v4";
import { AIM_MAX_CHARS, fitAim } from "@/lib/aim";
import { MB, MIN_WORDS } from "@/lib/draft-limits";
import { ENTITLEMENTS, PLAN_NAMES } from "@/lib/entitlements";
import { FORMATS } from "@/lib/exhbt/formats";
import { usernameClaimProblem } from "@/lib/hosts";
import { isSeen, LINK_MAX, linkShape, tidyLink, tidyName } from "@/lib/link-suggest";
import type { HomeProject } from "@/lib/portfolio-home";
import { PROFILE_LIMITS } from "@/lib/portfolio-profile";
import type { BuildFound, DraftRoom, LinkAnswer, StartAccount } from "@/lib/start-types";
import { FILES_MAX, type Counts } from "./files";
import { HEADINGS, type HeadingId } from "./headings";
import { LEVELS, NO_STUDY, STUDY_CHARS, studyProblem, type Study } from "./study-line";

/*
 * The start ("Build your exhbt", /build, decision 0045) as one state and one reducer, with no React and no browser in it.
 *
 *   openStart     what a fresh load lands on, from the browser's copy (./keep.ts) and what the server knows
 *   startReducer  every answer, every move and everything the build does
 *   screenOf      the screen to draw
 *   whyNot        why Continue can't go on, or null
 *   cleanStart    the part that is kept in the browser. Only what it lists is ever written
 *
 * What the building screen does next, and what it has done, is worked out from the same state in ./build.ts.
 */

export const QUESTIONS = ["name", "heading", "studying", "work", "link"] as const;
export type Question = (typeof QUESTIONS)[number];
/** Where they are. `account` is the sign-up in the sheet. */
export type Step = Question | "account" | "build" | "done";
const STEPS: readonly Step[] = [...QUESTIONS, "account", "build", "done"];

export type StartFile = {
  id: string;
  name: string;
  bytes: number;
  /** `scan`: only the AI reader can read it, and we haven't their yes. `agreed`: they said yes, to be read after they sign up. */
  status: "reading" | "ready" | "scan" | "agreed" | "bad";
  counts: Counts;
  /** What a bad file's row says. */
  why: string;
  /** Its id under the account, once it is stored. */
  fileId: string | null;
  /** Our storage refused it: the project is built from the rest. */
  refused: boolean;
};

/** What came back with the draft. The counts are worked out by code on the server. `toCheck`: how many numbers wait for the person; a copy kept before it was counted has none. */
export type StartProject = { id: string; title: string; format: (typeof FORMATS)[number]; found: number; flagged: number; toCheck?: number };

export type Build = {
  /** Made once and sent with the draft, so a request sent twice gives one project. */
  id: string;
  begun: boolean;
  /** It has got to the end once, so the finished page is there to go back to. */
  finished: boolean;
  link: "todo" | "yours" | "taken" | "refused";
  saved: boolean;
  /** When the draft was asked for, while its answer hasn't come. */
  sentAt: number | null;
  project: StartProject | null;
  figure: "todo" | "placed" | "none";
  /** The page of their file the figure came from, when the figure says. */
  figurePage: number | null;
  /** The intro lines offered, kept so a refresh doesn't ask the AI again. Null until they were asked for. */
  intros: string[] | null;
};

/** What is wrong while building. The build waits until the person tries again. */
export type Trouble = {
  /** `again`: the draft has failed twice. `refused`: a plan or a daily limit, which trying again won't change. `offline`: the server couldn't be asked. */
  kind: "save" | "store" | "draft" | "again" | "refused" | "offline";
  /** The server's own sentence, when it gave one. */
  say?: string;
};

/** What the server knows of the person. Each `true` is a question the start doesn't ask, since a full answer is never written over. */
export type Who = {
  signedIn: boolean;
  name: boolean;
  aim: boolean;
  studies: boolean;
  /** The link they already have. */
  link: string | null;
  projects: number;
  draft: DraftRoom;
  /** The plan's name, the largest file it takes and what is left of its storage. */
  plan: string;
  perFileBytes: number;
  leftBytes: number;
};

/** What the page knows of the person, from the account the server hands it. With no account yet, Free's limits hold. */
export const whoOf = (account: StartAccount | null): Who =>
  account
    ? { signedIn: true, name: !!account.name.trim(), aim: !!account.aim.trim(), studies: account.studies.length > 0, link: account.username, projects: account.projects, draft: account.draft, plan: PLAN_NAMES[account.plan], perFileBytes: account.perFileBytes, leftBytes: account.storageLeftBytes }
    : { signedIn: false, name: false, aim: false, studies: false, link: null, projects: 0, draft: { ok: true }, plan: PLAN_NAMES.free, perFileBytes: ENTITLEMENTS.free.uploadMbPerFile * MB, leftBytes: ENTITLEMENTS.free.storageMbTotal * MB };

/** The part kept in the browser. Never an email address. */
export type KeptStart = {
  step: Step;
  name: string;
  heading: HeadingId | null;
  job: string;
  /** The job came from their roadmap and hasn't been changed. */
  fromRoadmap: boolean;
  studying: boolean;
  study: Study;
  files: StartFile[];
  /** The line about what was left out of a folder. */
  left: string | null;
  /** "I'll add work later". */
  later: boolean;
  link: string;
  /** They typed or chose the link, so a suggestion no longer fills it in. */
  linkTyped: boolean;
  /** "I'll pick a link later". */
  noLink: boolean;
  build: Build;
};

export type StartState = KeptStart & {
  who: Who;
  /** A screen over the one they were on. */
  aside: "welcome" | "pause" | "clear" | "moved" | "elsewhere" | "in-app" | null;
  /** The answers were here before this person signed in, so they are asked whose they are. Until they say, nothing is written or built. */
  whose: boolean;
  /** The emailed link has gone, so the account screen says to open it. */
  sent: boolean;
  /** What the server last said of a link, and which link that was. `unsure`: it couldn't be asked. */
  linkSaid: { link: string; said: LinkAnswer | "unsure" } | null;
  /** The server has been asked, since this page loaded, what the person has and may do. */
  asked: boolean;
  /** This page is waiting for the draft's answer. False after a reload or a lost answer, when the server is asked what became of it. */
  sentHere: boolean;
  /** The server says this build has made its project: asking for the draft again gives it back and costs nothing. */
  made: boolean;
  /** The project as their page draws it. Not kept: `homeWanted` says to ask for it (again). */
  home: HomeProject | null;
  homeWanted: boolean;
  trouble: Trouble | null;
  failures: number;
};

export function newStart(who: Who, buildId: string, roadmapJob = ""): StartState {
  const job = fitAim(roadmapJob);
  return {
    step: "name", name: "", heading: null, job, fromRoadmap: !!job, studying: true, study: NO_STUDY, files: [], left: null, later: false,
    link: "", linkTyped: false, noLink: false,
    build: { id: buildId, begun: false, finished: false, link: "todo", saved: false, sentAt: null, project: null, figure: "todo", figurePage: null, intros: null },
    who, aside: null, whose: false, sent: false, linkSaid: null, asked: false, sentHere: false, made: false, home: null, homeWanted: false, trouble: null, failures: 0,
  };
}

// ---- the answers ----

/** The files a project can be made from. */
export const usable = (s: Pick<StartState, "files">): StartFile[] => s.files.filter((f) => (f.status === "ready" || f.status === "agreed") && !f.refused);
/** Whether a project is to be made from what they gave. */
export const hasWork = (s: Pick<StartState, "files" | "later">): boolean => !s.later && usable(s).length > 0;
/** The first word of their name, for a heading, when it is short enough to sit in one. */
export const firstName = (s: Pick<StartState, "name">): string => {
  const first = s.name.trim().split(/\s+/)[0] ?? "";
  return first.length <= 20 ? first : "";
};
/** Whether anything has been said worth keeping. */
export const hasSaid = (s: KeptStart): boolean => !!(s.name.trim() || s.heading || s.job.trim() || s.study.subject.trim() || s.files.length || s.link || s.build.begun);

/** The questions this person is asked, in order. */
export const questionsFor = ({ who }: Pick<StartState, "who">): Question[] =>
  QUESTIONS.filter((q) => !{ name: who.name, heading: who.aim, studying: who.studies, work: false, link: !!who.link }[q]);

const mbOf = (bytes: number) => Math.ceil(bytes / MB).toLocaleString("en-GB");

/** Where an answer falls short, and which field to say it about. Null when Continue can go on. `now` judges the years. */
export function whyNot(s: StartState, now: Date, step: Step = s.step): { field: "name" | "job" | "subject" | "place" | "year" | "files" | "link"; say: string } | null {
  if (step === "name") return isSeen(s.name) ? null : { field: "name", say: "Type your name to carry on." };
  if (step === "heading") return s.heading || s.job.trim() ? null : { field: "job", say: "Pick one, or choose Not sure yet." };
  if (step === "studying") return s.studying ? studyProblem(s.study, now) : null;
  if (step === "work") {
    if (s.later) return null;
    const no = (say: string) => ({ field: "files" as const, say });
    const use = usable(s);
    if (!s.files.length) return no("Choose a file, or add work later.");
    if (s.files.some((f) => f.status === "reading")) return no("Still reading. One moment.");
    const scan = s.files.find((f) => f.status === "scan");
    if (scan) return no(`Choose whether we read ${scan.name}, or remove it.`);
    if (!use.length) return no(s.files.length === 1 ? "We can’t use that file. Remove it and add another, or add work later." : "We can’t use those files. Remove them and add another, or add work later.");
    if (use.length > FILES_MAX) return no(`One project takes ${FILES_MAX} files. Remove ${use.length - FILES_MAX} to carry on.`);
    const bytes = use.reduce((n, f) => n + (f.fileId ? 0 : f.bytes), 0);
    if (bytes > s.who.leftBytes) {
      return no(
        s.who.signedIn
          ? `You have ${Math.floor(s.who.leftBytes / MB).toLocaleString("en-GB")} MB left on ${s.who.plan}, and these are ${mbOf(bytes)} MB. Remove one to carry on.`
          : `Together these are ${mbOf(bytes)} MB, and ${s.who.plan} holds ${mbOf(s.who.leftBytes)} MB. Remove one to carry on.`,
      );
    }
    const words = use.reduce((n, f) => n + f.counts.words, 0);
    // A scan's words aren't known until it has been read, after they sign up.
    if (words < MIN_WORDS && !use.some((f) => f.status === "agreed")) return no(`We found only ${words} ${words === 1 ? "word" : "words"} in that. Add the write-up as well, or add work later.`);
    return null;
  }
  if (step === "link") {
    if (s.noLink) return null;
    const no = (say: string) => ({ field: "link" as const, say });
    if (!s.link) return no("Type the link you want, or pick one later.");
    const shape = linkShape(s.link);
    if (shape) return no(shape);
    const said = s.linkSaid?.link === s.link ? s.linkSaid.said : null;
    // Reserved, protected and held names all get the one answer, so it says nothing about who has an account.
    if (usernameClaimProblem(s.link) || said === "not-free") return no(`${s.link} isn’t free. Add a surname or a word you like.`);
    return said ? null : no("Still checking. One moment.");
  }
  return null;
}

/** They are signed in and can't have a draft now, so work they give can't be written up. */
const noDraft = (s: StartState) => s.who.signedIn && !s.who.draft.ok;

/** Answered well enough to be past it. A link is only checked with the server on its own screen. */
const answered = (s: StartState, q: Question, now: Date): boolean =>
  q === "work" && noDraft(s) ? s.later
  : q === "link" ? s.noLink || (!!s.link && !linkShape(s.link) && !usernameClaimProblem(s.link) && !(s.linkSaid?.link === s.link && s.linkSaid.said === "not-free")) : !whyNot(s, now, q);

const firstLeft = (s: StartState, now: Date): Question | null => questionsFor(s).find((q) => !answered(s, q, now)) ?? null;

/** Whether they may stand on this step now: a question with every one before it answered. Once the build has begun, only the two that can still be given. */
export function canStandOn(s: StartState, step: Step, now: Date): boolean {
  const asked = questionsFor(s);
  if (s.build.begun) return s.step !== "account" && (step === "done" ? s.build.finished : (step === "work" && !s.build.project) || (step === "link" && !s.who.link));
  if (step === "account") return !s.who.signedIn && firstLeft(s, now) === null;
  if (step === "build" || step === "done") return false;
  return asked.includes(step) && asked.slice(0, asked.indexOf(step)).every((q) => answered(s, q, now));
}
/** Back at a question after the build began: from the finished page, to add what they left for later, or because the files didn't fit. */
const isLate = (s: StartState) => s.build.begun && (s.step === "work" || s.step === "link");

// ---- moving ----

const go = (s: StartState, step: Step): StartState => ({ ...s, step, aside: null, sent: false });
const enter = (s: StartState): StartState => (s.who.signedIn && !s.whose ? { ...go(s, "build"), build: { ...s.build, begun: true } } : go(s, "account"));

function forward(s: StartState): StartState {
  if (isLate(s)) return enter(s);
  const asked = questionsFor(s);
  const at = QUESTIONS.indexOf(s.step as Question);
  if (at < 0) return s;
  const next = asked.find((q) => QUESTIONS.indexOf(q) > at);
  return next ? go(s, next) : enter(s);
}

/** The step the Back button goes to, or null where there is none to go to and the button isn't drawn. */
export function backFrom(s: StartState): Step | null {
  if (s.step === "account") return s.sent ? "account" : s.build.begun ? null : (questionsFor(s).at(-1) ?? null);
  if (s.build.begun) return isLate(s) && s.build.finished ? "done" : null;
  const asked = questionsFor(s);
  const at = asked.indexOf(s.step as Question);
  return at > 0 ? asked[at - 1]! : null;
}

export type Screen = Question | "account" | "sent" | "build" | "done" | "leave" | "saving" | "full" | NonNullable<StartState["aside"]>;

/**
 * The screen to draw. Beside the steps and the asides:
 *   full    in place of the work screen: they can't have another draft, and `who.draft.reason` says why
 *   saving  there is nothing to build, so the last question stays up, its button waiting, while the link and answers are stored
 *   leave   there is nothing for them here: go to /portfolio
 */
export function screenOf(s: StartState): Screen {
  if (s.aside) return s.aside;
  if (s.whose) return "welcome";
  if (s.step === "work" && noDraft(s)) return "full";
  if (s.step === "account" && s.sent) return "sent";
  if (s.step === "build" && !s.build.project && s.build.sentAt === null && !hasWork(s)) return "saving";
  if (s.step === "done" && !s.build.project && s.who.projects > 0) return "leave";
  return s.step;
}

/** The bar: how many of their questions are behind them. `last` is the account, which is no question. Null once the build has begun. */
export function progressOf(s: StartState): { at: number; of: number; last: boolean } | null {
  if (s.build.begun) return null;
  const asked = questionsFor(s);
  if (s.step === "account") return { at: asked.length, of: asked.length, last: true };
  const i = asked.indexOf(s.step as Question);
  return i < 0 ? null : { at: i, of: asked.length, last: false };
}

/** What `?step=` says for a step. The account and the build share one, which is where signing in comes back to. */
export const stepParam = (step: Step): string => (step === "account" || step === "build" ? "make" : step);

// ---- arriving ----

/**
 * What a load of /build starts from. `saved` is the browser's copy, `buildId` a new UUID for when there is none.
 * `param` is `?step=`, which is only a hint: the answers decide which screen can be drawn.
 * `mine`: the copy is this person's for certain. Their account is on it, or they came by the link it asked for. Anybody
 * else signed in, on a shared computer say, is asked before one answer reaches their account.
 */
export function openStart(a: { saved: KeptStart | null; who: Who; mine: boolean; buildId: string; now: Date; param?: string | null; sameVisit: boolean; inApp: boolean; roadmapJob?: string }): StartState {
  const { saved, who, now, param } = a;
  const fresh = newStart(who, a.buildId, a.roadmapJob);
  if (!saved) {
    const s = go(fresh, questionsFor(fresh)[0]!);
    if (who.signedIn && (who.projects > 0 || param === "done")) return { ...go(s, "done"), who: { ...who, projects: Math.max(1, who.projects) } };
    // Signed in from an emailed link, somewhere that never had the answers.
    if (who.signedIn && param === "make") return { ...s, aside: "elsewhere" };
    return a.inApp && !who.signedIn ? { ...s, aside: "in-app" } : s;
  }
  const s: StartState = { ...fresh, ...saved, whose: who.signedIn && !a.mine && hasSaid(saved) };
  if (s.build.begun) {
    if (!who.signedIn) return go(s, "account");
    if (s.step === "done" && !a.sameVisit) return { ...s, build: { ...s.build, project: null }, who: { ...who, projects: Math.max(1, who.projects) } };
    return { ...(s.step === "account" ? enter(s) : s), homeWanted: !!s.build.project };
  }
  const left = firstLeft(s, now);
  if (who.signedIn && (s.step === "account" || param === "make")) return left ? go(s, left) : enter(s);
  // A step the browser's own Back or a refresh asks for, if they may stand there; else the one they were on; else the first that isn't answered.
  const wanted = QUESTIONS.find((q) => q === param);
  const to = [wanted, s.step].find((x) => x && canStandOn(s, x, now)) ?? left;
  const at = to ? go(s, to) : enter(s);
  return a.sameVisit || s.whose || !hasSaid(s) ? at : { ...at, aside: "welcome" };
}

// ---- the reducer ----

export type StartAction =
  // the answers
  | { do: "name"; name: string }
  | { do: "heading"; heading: HeadingId }
  | { do: "job"; job: string }
  | { do: "study"; study: Partial<Study> }
  | { do: "not-studying" }
  | { do: "file"; id: string; name: string; bytes: number }
  | { do: "file-read"; id: string; counts: Counts }
  | { do: "file-scan"; id: string }
  | { do: "file-agreed"; id: string }
  | { do: "file-bad"; id: string; why: string }
  | { do: "file-off"; ids: string[] }
  | { do: "left"; line: string | null }
  | { do: "work-later" }
  | { do: "link"; link: string; typed?: boolean }
  | { do: "link-said"; link: string; said: LinkAnswer | "unsure" }
  | { do: "link-later" }
  // moving
  | { do: "next"; now: Date }
  | { do: "back" }
  | { do: "go"; step: string | null; now: Date }
  | { do: "sent" }
  | { do: "mine" }
  | { do: "signed-in"; who: Who }
  | { do: "aside"; aside: "pause" | "clear" | "moved" | null }
  // the build (./build.ts says which of these to do next)
  | { do: "who"; who: Who; found: BuildFound | null; at: number }
  | { do: "claimed"; link: "yours" | "taken" | "refused" }
  | { do: "saved" }
  | { do: "stored"; id: string; fileId: string }
  | { do: "store-refused"; id: string; why?: string }
  | { do: "scan-read"; id: string; words: number }
  | { do: "scan-unread"; id: string; why: string }
  | { do: "drafting"; at: number }
  | { do: "drafted"; project: StartProject; home: HomeProject }
  | { do: "not-drafted"; trouble: Trouble }
  | { do: "lost"; offline?: boolean }
  | { do: "writing" }
  | { do: "home"; home: HomeProject | null }
  | { do: "figured"; placed: boolean; page?: number }
  | { do: "introduced"; lines: string[] }
  | { do: "finished" }
  | { do: "trouble"; trouble: Trouble }
  | { do: "again" }
  | { do: "files-deleted" }
  | { do: "signed-out" };

const NO_COUNTS: Counts = { words: 0, pages: 0, visuals: 0 };

/** A link we filled in goes when what it was made from changes, so the link screen fills it in again. One they typed or chose stays. */
const unfilled = (s: StartState): StartState => (s.linkTyped ? s : { ...s, link: "", linkSaid: null });

export function startReducer(s: StartState, a: StartAction): StartState {
  const file = (id: string, p: Partial<StartFile>): StartState => ({ ...s, files: s.files.map((f) => (f.id === id ? { ...f, ...p } : f)) });
  const build = (p: Partial<Build>, more: Partial<StartState> = {}): StartState => ({ ...s, ...more, build: { ...s.build, ...p } });
  switch (a.do) {
    case "name":
      return { ...unfilled(s), name: tidyName(a.name, PROFILE_LIMITS.nameChars) };
    // A choice and a typed job are one answer: each takes the other's place.
    case "heading":
      return { ...s, heading: a.heading, job: "", fromRoadmap: false };
    case "job": {
      const job = a.job.replace(/\s+/g, " ").trimStart().slice(0, AIM_MAX_CHARS);
      return { ...s, job, heading: job.trim() ? null : s.heading, fromRoadmap: false };
    }
    case "study":
      return { ...unfilled(s), studying: true, study: { ...s.study, ...a.study } };
    case "not-studying":
      return s.step === "studying" ? forward({ ...s, studying: false }) : s;
    case "file":
      if (s.files.some((f) => f.id === a.id)) return s;
      return { ...s, later: false, files: [...s.files, { id: a.id, name: a.name, bytes: a.bytes, status: "reading", counts: NO_COUNTS, why: "", fileId: null, refused: false }] };
    case "file-read":
      return file(a.id, { status: "ready", counts: a.counts, why: "" });
    case "file-scan":
      return file(a.id, { status: "scan" });
    case "file-agreed":
      return s.files.some((f) => f.id === a.id && f.status === "scan") ? file(a.id, { status: "agreed" }) : s;
    case "file-bad":
    case "scan-unread": {
      const next = file(a.id, { status: "bad", why: a.why });
      // A file this browser has lost, found as the build reaches it: they can add it again. A scan with no words only leaves less to build from.
      return a.do === "file-bad" && s.step === "build" && hasWork(s) && !hasWork(next) && !s.build.project ? go(next, "work") : next;
    }
    case "file-off": {
      const files = s.files.filter((f) => !a.ids.includes(f.id));
      return { ...s, files, left: files.length ? s.left : null };
    }
    case "left":
      return { ...s, left: a.line };
    case "work-later":
      return s.step === "work" ? forward({ ...s, later: true }) : s;
    case "link": {
      const link = tidyLink(a.link);
      if (!a.typed && s.linkTyped) return s;
      return build({ link: s.build.link === "yours" ? "yours" : "todo" }, { link, linkTyped: s.linkTyped || !!a.typed, noLink: !a.typed && s.noLink });
    }
    case "link-said":
      return a.link === s.link ? { ...s, linkSaid: { link: a.link, said: a.said } } : s;
    case "link-later":
      return s.step === "link" ? forward({ ...s, noLink: true }) : s;

    case "next":
      return s.aside || s.whose || whyNot(s, a.now) ? s : forward(s);
    case "back": {
      const to = backFrom(s);
      return to ? go(s, to) : s;
    }
    case "go": {
      // The browser's Back and Forward. The build and the account keep their place; nothing is lost by pressing either.
      if (s.step === "build" || s.whose) return s;
      if (a.step === "make") return s.step === "account" || canStandOn(s, "account", a.now) ? go(s, "account") : s;
      const step = STEPS.find((x) => x === a.step);
      return step && canStandOn(s, step, a.now) ? go(s, step) : { ...s, sent: false };
    }
    case "sent":
      return s.step === "account" ? { ...s, sent: true } : s;
    case "aside":
      return { ...s, aside: a.aside };
    // "Carry on": they are theirs. Everything was answered when they stood at the account.
    case "mine":
      return s.step === "account" ? enter({ ...s, whose: false }) : { ...s, whose: false };
    // They opened the emailed link in another tab and came back to this one, which has their file.
    case "signed-in":
      return s.step === "account" ? enter({ ...s, who: a.who }) : s;

    case "who": {
      const { who, found } = a;
      const next: StartState = { ...s, who, asked: true, made: found?.state === "done", trouble: s.trouble?.kind === "offline" ? null : s.trouble };
      // Their account has the link already: the claim worked and its answer was lost.
      if (who.link && who.link === s.link) next.build = { ...next.build, link: "yours" };
      if (s.step !== "build" || s.build.project || !hasWork(s)) return next;
      if (found?.state === "writing") return { ...next, build: { ...next.build, sentAt: s.build.sentAt ?? a.at } };
      if (s.build.sentAt !== null && !s.sentHere) {
        next.build = { ...next.build, sentAt: null };
        // This page asked, the answer never came and there is no project: that is a try that failed. After a reload it is only asked for again.
        if (!next.made && s.failures) next.trouble = { kind: s.failures > 1 ? "again" : "draft" };
      }
      if (next.made) return next;
      // Said before anything is uploaded: no draft to give them, or no room for these files.
      const small = usable(s).reduce((n, f) => n + (f.fileId ? 0 : f.bytes), 0) <= who.leftBytes;
      return who.draft.ok && small ? next : go(next, "work");
    }
    case "claimed":
      return build({ link: a.link }, a.link === "yours" ? { who: { ...s.who, link: s.link } } : a.link === "taken" ? { linkSaid: { link: s.link, said: "not-free" } } : {});
    case "saved":
      return build({ saved: true });
    case "stored":
      return file(a.id, { fileId: a.fileId });
    case "store-refused": {
      const next = file(a.id, { refused: true });
      if (hasWork(next)) return next;
      // `why`: the server won't take what they gave, whenever it is asked. They are told on the file's own row, where they can add another.
      if (a.why) return go({ ...s, files: next.files.map((f) => (f.refused ? { ...f, refused: false, status: "bad", why: a.why! } : f)) }, "work");
      return { ...s, trouble: { kind: "store" } };
    }
    case "scan-read":
      return file(a.id, { status: "ready", counts: { ...(s.files.find((f) => f.id === a.id)?.counts ?? NO_COUNTS), words: a.words } });
    case "drafting":
      return build({ sentAt: a.at }, { sentHere: true });
    case "drafted":
      return build({ sentAt: null, project: a.project }, { sentHere: false, trouble: null, failures: 0, home: a.home, homeWanted: false, who: { ...s.who, projects: Math.max(1, s.who.projects) } });
    case "not-drafted": {
      if (a.trouble.kind !== "draft") return build({ sentAt: null }, { sentHere: false, trouble: a.trouble });
      const failures = s.failures + 1;
      return build({ sentAt: null }, { sentHere: false, failures, trouble: { ...a.trouble, kind: failures > 1 ? "again" : "draft" } });
    }
    // The answer never came, so the server is asked what became of it. `sentAt` stays: a project may have been made. A
    // connection that dropped is no failure of ours or theirs: it says "We'll carry on when you're back", and does.
    case "lost":
      return { ...s, sentHere: false, failures: s.failures + (a.offline ? 0 : 1) };
    case "writing":
      return { ...s, sentHere: false };
    case "home":
      return { ...s, home: a.home ?? s.home, homeWanted: false };
    case "figured":
      // The tile has a new figure to show.
      return build({ figure: a.placed ? "placed" : "none", figurePage: a.placed ? (a.page ?? null) : null }, a.placed ? { homeWanted: true } : {});
    case "introduced":
      return build({ intros: a.lines });
    case "finished":
      return s.step === "build" ? { ...go(s, "done"), build: { ...s.build, finished: true } } : s;
    case "trouble":
      return { ...s, trouble: a.trouble };
    case "again":
      return { ...s, trouble: null, asked: false, files: s.trouble?.kind === "store" ? s.files.map((f) => ({ ...f, refused: false })) : s.files };
    case "files-deleted":
      return { ...s, files: s.files.map((f) => ({ ...f, fileId: null })) };
    case "signed-out":
      return { ...go(s, "account"), who: { ...s.who, signedIn: false }, asked: false };
  }
}

// ---- what is kept ----

const text = (max: number) => z.string().catch("").transform((v) => v.slice(0, max));
const flag = (or: boolean) => z.boolean().catch(or);
const count = z.number().int().min(0).catch(0);
const ids = <T extends string>(list: readonly { id: T }[]) => z.enum(list.map((x) => x.id) as [T, ...T[]]);

const FileSchema = z.object({
  id: z.string().min(1).max(64),
  name: z.string().max(400),
  bytes: count,
  status: z.enum(["reading", "ready", "scan", "agreed", "bad"]),
  counts: z.object({ words: count, pages: count, visuals: count }).catch(NO_COUNTS),
  why: text(300),
  fileId: z.string().max(64).nullable().catch(null),
  // Tried again after a reload.
  refused: z.unknown().transform(() => false),
});

const KeptSchema = z.object({
  step: z.enum(STEPS as [Step, ...Step[]]),
  name: text(PROFILE_LIMITS.nameChars),
  heading: ids(HEADINGS).nullable().catch(null),
  job: text(AIM_MAX_CHARS),
  fromRoadmap: flag(false),
  studying: flag(true),
  study: z.object({ level: ids(LEVELS).nullable().catch(null), subject: text(STUDY_CHARS), place: text(STUDY_CHARS), year: text(4), finished: flag(false) }).catch(NO_STUDY),
  // A damaged file is left out by itself.
  files: z.array(z.unknown()).catch([]).transform((all) => all.flatMap((f) => FileSchema.safeParse(f).data ?? [])),
  left: z.string().max(1_000).nullable().catch(null),
  later: flag(false),
  link: text(LINK_MAX),
  linkTyped: flag(false),
  noLink: flag(false),
  build: z.object({
    id: z.string().min(1).max(64),
    begun: flag(false),
    finished: flag(false),
    link: z.enum(["todo", "yours", "taken", "refused"]).catch("todo"),
    saved: flag(false),
    sentAt: z.number().nullable().catch(null),
    project: z.object({ id: z.string().min(1).max(64), title: text(300), format: z.enum(FORMATS), found: count, flagged: count, toCheck: z.number().int().min(0).optional().catch(undefined) }).nullable().catch(null),
    figure: z.enum(["todo", "placed", "none"]).catch("none"),
    figurePage: z.number().int().min(1).nullable().catch(null),
    intros: z.array(z.string().max(300)).max(5).nullable().catch(null),
  }),
});

/** The answers out of a stored copy, or out of the state to store it. Anything it doesn't list is left behind, and a copy with no step or build id is no copy. */
export const cleanStart = (raw: unknown): KeptStart | null => KeptSchema.safeParse(raw).data ?? null;
