import { cannotRead } from "@/lib/folder/names";
import type { FileState, FolderFile, FolderProblemCode, LeftKind, Pile } from "@/lib/folder/types";

/**
 * Every word on the folder page (decision 0048), and nothing else, so e2e/folder-words.spec.ts can count them. The page
 * never says that somebody didn't write a file: the sort is a guess, so it only says where a file went.
 */

/** Whether a folder was chosen, or files. */
export type Mode = "folder" | "files";

const s = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-GB")} ${n === 1 ? one : many}`;
export const files = (n: number) => s(n, "file");
export const projects = (n: number) => s(n, "project");
const list = (names: string[]) => names.join(" and ");

/* ---- The chooser's row */

export const ROW = {
  heading: { folder: "Start from a folder", files: "Start from your files" },
  line: "We sort your files into projects on this device.",
  left: (n: number) => `You can draft ${n} now.`,
  button: { folder: "Choose a folder", files: "Choose files" },
} as const;

/* ---- 1. Choose */

export const CHOOSE = {
  back: "Add a project",
  heading: ROW.heading,
  line: {
    folder: "Your browser may call this an upload, but nothing leaves this device until you press Draft.",
    files: "Nothing leaves this device until you press Draft.",
  },
  recent: (n: number) => `You made ${s(n, "draft")} in the last hour.`,
  /** The link after it. */
  see: (n: number) => (n === 1 ? "See your draft" : "See your drafts"),
  /** The box, which is one control. */
  box: ROW.button,
  /** Under it, where there is a pointer to drop with. */
  drop: { folder: "or drop it here", files: "or drop them here" },
  other: { folder: "Choose files instead", files: "Choose a folder instead" },
} as const;

/** Why nothing could be sorted. `failed` has a link after it: FROM_FILES. */
export function problemLine(code: FolderProblemCode, mode: Mode, file?: string): string {
  const folder = mode === "folder";
  if (code === "nothing") return folder ? "There’s nothing in that folder we can read. Choose another, or add files." : "There’s nothing in those files we can read. Choose others.";
  if (code === "too-many") return folder ? "That folder has over 3,000 files. Choose a smaller one, such as one year." : "That’s over 3,000 files. Choose fewer.";
  if (code === "zip") return `Unzip ${file ?? "it"}, then choose ${folder ? "the folder" : "its files"}.`;
  return `We couldn’t sort ${folder ? "that folder" : "those files"} in this browser.`;
}
export const FROM_FILES = "Add a project from its files instead.";

/* ---- 2. Reading */

export const READING = {
  heading: (n: number) => `Reading ${files(n)}`,
  count: (done: number, total: number) => `${done.toLocaleString("en-GB")} of ${total.toLocaleString("en-GB")}`,
};
export const AGAIN: Record<Mode, string> = { folder: "Choose another folder", files: "Choose other files" };

/* ---- 3. Projects */

const NOTHING_LEAVES = "Nothing leaves this device until you press Draft.";

export const PROJECTS = {
  heading: (n: number, of: number) => (n ? `${projects(n)} in ${files(of)}` : `No projects found in ${files(of)}`),
  /** Said when none was ticked for them. */
  pick: (room: number, piles: number) => (room >= piles ? "Pick which to draft." : room === 1 ? "Pick 1 to draft." : `Pick up to ${room} to draft.`),
  likely: "Most likely first",
  all: (n: number) => `Show all ${n}`,
  leaves: (names: string[]) =>
    names.length === 0
      ? NOTHING_LEAVES
      : names.length === 1
        ? `${NOTHING_LEAVES} Then we send ${names[0]} to our AI and keep it with your draft.`
        : `${NOTHING_LEAVES} Then we send these ${names.length} projects to our AI and keep them with your drafts.`,
  draft: (n: number) => (n ? `Draft ${projects(n)}` : "Draft"),
  over: (room: number, ticked: number) => `Your plan has room for ${room} more. Untick ${ticked - room} first.`,
  none: "Pick at least one project.",
  already: "Already on your exhbt.",
  thin: "Too little writing to draft from.",
  notSent: "Not sent",
  headingsOnly: "Headings only",
  more: (name: string) => `More for ${name}`,
  join: (name: string) => `Join with ${name}`,
  joinAll: "Join with all the others",
  putOnTop: "Put on top",
  moveTo: (name: string) => `Move to ${name}`,
  makeProject: "Make it a project",
  leaveOut: "Leave it out",
  /** No projects found: hand what was asked about to the one-file form. */
  addAll: (n: number) => (n === 1 ? "Add 1 file as a project" : `Add ${n} files as one project`),
  addAllLine: (n: number) => `This sends ${n === 1 ? "it" : "them"} to us now. We’ll ask before our AI reads a photo or scan.`,
};

/** Under a pile's name, and the name of the button that opens its files. */
export function countLine(p: Pick<Pile, "stacks" | "newestOnTop">): string {
  const n = p.stacks.flat().length;
  if (p.stacks.length === 1 && n > 1) return p.newestOnTop ? `${n} versions, newest on top` : `${n} versions`;
  return files(n);
}

/** What a pile sends. `said`: the names of the files whose words go, in the order they are sent. `data`: its data files' names. */
export function sendsLine(said: string[], data: string[]): string {
  const more = said.length > 2 ? `${said.slice(0, 2).join(", ")} and ${said.length - 2} more` : list(said);
  const heads = data.length === 1 ? `the headings of ${data[0]}` : data.length ? `the headings of ${data.length} data files` : "";
  return `Sends ${more}${heads ? `${said.length > 2 ? "," : ""} and ${heads}` : ""}`;
}

/* ---- What was left out */

const SAID: Record<Exclude<LeftKind, "unsure" | "personal" | "people"> | "unopened", string> = {
  teaching: "lecture slides",
  others: "files saved under another name",
  papers: "published papers",
  briefs: "briefs and exam papers",
  unopened: "files we didn’t open",
  confidential: "files marked confidential",
  pictures: "loose pictures",
  closed: "files we can’t read",
  yours: "files you took out",
};

/** The line about what was left out, from how many files are in each group. "" when none was. */
export function leftOutLine(n: Partial<Record<LeftKind, number>>): string {
  const unsure = n.unsure ?? 0;
  const by = new Map<keyof typeof SAID, number>();
  for (const [k, v] of Object.entries(n) as [LeftKind, number][]) {
    if (!v || k === "unsure") continue;
    const to = k === "personal" || k === "people" ? "unopened" : k;
    by.set(to, (by.get(to) ?? 0) + v);
  }
  const known = [...by.values()].reduce((a, b) => a + b, 0);
  const all = known + unsure;
  if (!all) return "";
  if (!known) return `Left out: ${files(all)} we weren’t sure about.`;
  const [first, second] = [...by].sort((x, y) => y[1] - x[1]);
  const named = second && second[1] >= all / 5 ? [first!, second] : [first!];
  const share = named.reduce((sum, [, v]) => sum + v, 0);
  const kinds = list(named.map(([k]) => SAID[k]));
  // One kind and nothing else, whose words start with "files": "5 files we didn't open".
  const starts = kinds.startsWith("files ");
  const which = share <= all / 2 || (all === 1 && !starts) ? "" : share === all && named.length === 1 && starts ? kinds.slice(5) : `, mostly ${kinds}`;
  return `Left out: ${files(all)}${which}.${unsure ? ` We weren’t sure about ${unsure === 1 ? "one" : unsure} of them.` : ""}`;
}

/** The groups in the order they are listed, with what is said under the heading. */
export const LEFT: { kind: LeftKind; heading: string; under?: string }[] = [
  { kind: "unsure", heading: "Not sure" },
  { kind: "others", heading: "Saved under another name" },
  { kind: "teaching", heading: "Lecture and class files" },
  { kind: "papers", heading: "Published papers" },
  { kind: "briefs", heading: "Briefs and exam papers" },
  { kind: "personal", heading: "Set aside by name, not opened" },
  { kind: "people", heading: "About other people, not opened", under: "Leave these out unless you have permission." },
  { kind: "confidential", heading: "Marked confidential", under: "Only add these if you’re allowed to share them." },
  { kind: "pictures", heading: "Loose pictures" },
  { kind: "closed", heading: "Can’t be read" },
  { kind: "yours", heading: "Taken out by you" },
];
export const makeFromThese = (n: number) => `Make a project from these ${n}`;

const ending = (name: string) => (/\.([^.]+)$/.exec(name)?.[1] ?? "").toLowerCase();
const EXPORT: Record<string, string> = { pages: "Word", key: "PowerPoint", numbers: "Excel" };
const GOOGLE: Record<string, string> = {
  gdoc: "A Google Doc. Download it as Word first.",
  gsheet: "A Google Sheet. Download it as Excel first.",
  gslides: "Google Slides. Download it as PowerPoint first.",
};

/** Why a file can't be read, and whether the one-file form would take it (then ON_ITS_OWN follows, as a link). */
export function cantRead(f: Pick<FolderFile, "name" | "state">, mode: Mode): { why: string; alone?: true } | null {
  const again = mode === "folder" ? "then choose the folder again." : "then choose it again.";
  const ext = ending(f.name);
  const closed = GOOGLE[ext] ?? (EXPORT[ext] ? `We can’t read .${ext} files yet. Export it as ${EXPORT[ext]} or PDF.` : ext === "zip" ? `A zip file. Unzip it, ${mode === "folder" ? again : "then choose its files."}` : cannotRead(f.name) ? `We can’t read .${ext} files.` : "This file won’t open. It may be damaged.");
  const why: Record<FileState, { why: string; alone?: true } | null> = {
    ready: null,
    scan: { why: "A scan, so there are no words to read.", alone: true },
    "no-pdf": { why: "This browser can’t open PDFs here. Update your device, or", alone: true },
    locked: { why: "Locked with a password." },
    away: { why: `Not on this device. Open it once, ${again}` },
    slow: { why: `This took too long to open. Open it once, ${again}` },
    closed: { why: closed },
    empty: { why: "This file is empty." },
    "too-big": { why: "Too big to open here." },
    made: { why: "Made by a program, so we leave it out." },
  };
  return why[f.state];
}
/** After "A scan, so there are no words to read." and, in lower case, after "Update your device, or". */
export const ON_ITS_OWN = "Add it on its own.";

/* ---- 4. Drafting, and 5. the end */

export type RowState = "waiting" | "reading" | "writing" | "reconnecting" | "files" | "drafted" | "failed" | "not";
/** Said on a row that isn't drafted. A drafted one shows its title and what is left to check. */
export const ROW_STATE: Record<Exclude<RowState, "drafted">, string> = {
  waiting: "Waiting",
  reading: "Reading",
  writing: "Writing",
  reconnecting: "Reconnecting",
  files: "Adding your files",
  failed: "Couldn’t draft",
  not: "Not drafted",
};

export const DRAFTING = {
  heading: (n: number) => `Drafting ${projects(n)}`,
  count: (done: number, of: number) => `${done} of ${of} done`,
  keepOpen: "Keep this page open. Each draft is saved as it finishes.",
  steps: "For group work, tap the steps you did.",
  yourSteps: "Your steps",
  stepsOf: (name: string) => `Your steps in ${name}`,
  stop: "Stop after this one",
  toCheck: (n: number) => (n ? `${s(n, "number")} to check` : "Read it through"),
  offline: "You’re offline. We’ll carry on when you’re back.",
};

export const END = {
  heading: (n: number) => (n === 1 ? "1 draft is on your exhbt" : `${n} drafts are on your exhbt`),
  noneHeading: (n: number) => (n === 1 ? "We couldn’t draft this" : "We couldn’t draft these"),
  line: (n: number) => (n === 1 ? "It stays in outline until you check it." : "Each stays in outline until you check it."),
  see: (n: number) => (n === 1 ? "See your draft" : "See your drafts"),
  again: "Try again",
  rest: "Draft the rest",
};

export const TROUBLE = {
  ai: "We couldn’t write this one up. It hasn’t used a draft.",
  unread: (name: string) => `We couldn’t read ${name} just now.`,
  lost: (some: boolean) => `We lost the connection.${some ? " Your drafts so far are saved." : ""}`,
  running: "You started another draft in the last few minutes. Let it finish, then try again.",
  signedOut: "You’ve been signed out.",
  signIn: "Sign in",
  signInThen: (mode: Mode, some: boolean) => `, then choose ${mode === "folder" ? "the folder" : "your files"} again.${some ? " The drafts that finished are saved." : ""}`,
  notKept: (name: string, why: "too-big" | "no-room" | "failed") =>
    why === "too-big" ? `${name} was too big to keep. We used its words.` : why === "no-room" ? `No room left to keep ${name}. We used its words.` : `We couldn’t keep ${name}. We used its words.`,
  marks: "We couldn’t save that. Try again.",
};

/* ---- What the page's one live region says */

export const SAY = {
  sorted: (piles: number, of: number, left: number, pick?: string) => [`${PROJECTS.heading(piles, of)}.`, left ? `${files(left)} left out.` : "", pick ?? ""].filter(Boolean).join(" "),
  moved: (file: string, to: string) => `${file} moved to ${to}.`,
  onTop: (file: string) => `${file} is on top.`,
  made: (name: string) => `${name} is a project.`,
  out: (file: string) => `${file} left out.`,
  joined: (a: string, b: string) => `${a} joined with ${b}.`,
  joinedAll: (into: string) => `All joined with ${into}.`,
  drafted: (name: string, toCheck: number) => `${name} drafted. ${DRAFTING.toCheck(toCheck)}.`,
  notDrafted: (name: string, why: string) => `${name}: ${why}`,
};
