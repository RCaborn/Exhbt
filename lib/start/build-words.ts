import { portfolioHost } from "@/lib/hosts";
import { countsLine, shortName } from "./files";
import { hasWork, usable, type StartFile, type StartState } from "./state";

/*
 * What the build says (decision 0045), worked out from the state alone, so the same lines come back after a refresh and
 * none can say more than has happened. The screen is components/start/Building.tsx. Pure.
 */

/** The start's own sentences have curly apostrophes on the screen, whichever way a file wrote them. */
export const curly = (t: string): string => t.replace(/(^|[\s(])'/g, "$1‘").replace(/'/g, "’");

const many = (n: number, what: string) => `${n.toLocaleString("en-GB")} ${what}${n === 1 ? "" : "s"}`;
const isPdf = (f: StartFile) => /\.pdf$/i.test(f.name);

/** The file whose first page hangs on their page: the first PDF, or the first of any kind. */
export const leadOf = (s: Pick<StartState, "files">): StartFile | null => usable(s).find(isPdf) ?? usable(s)[0] ?? null;

/** What was read, whichever number of files it was in. A scan is counted once it has been read. */
export function readLine(s: Pick<StartState, "files">): string {
  const all = usable(s).filter((f) => f.counts.words || f.counts.pages);
  if (all.length === 1) return `Read ${countsLine(all[0]!.counts)}`;
  return `Read ${many(all.length, "file")}, ${many(all.reduce((n, f) => n + f.counts.words, 0), "word")}`;
}

export type Line = { id: string; say: string; /** Something went wrong with one part, and the rest goes on. */ bad?: true };

/** Everything that has happened, in the order it happens. */
export function linesOf(s: StartState): Line[] {
  const { build } = s;
  const out: Line[] = [];
  const add = (id: string, say: string, bad?: true) => out.push(bad ? { id, say, bad } : { id, say });
  if (hasWork(s) && !usable(s).some((f) => f.status === "agreed")) add("read", readLine(s));
  if (s.link && !s.noLink) {
    if (build.link === "yours") add("link", `${portfolioHost(s.link)} is reserved for you`);
    if (build.link === "taken") add("link", `${s.link} was taken while you signed up. Pick another when this is done.`, true);
    if (build.link === "refused") add("link", `We couldn’t reserve ${s.link} just now. Pick it again when this is done.`, true);
  }
  const { trouble } = s;
  if (trouble?.kind !== "store") for (const f of s.files) if (f.refused) add(`refused-${f.id}`, `We couldn’t store ${shortName(f.name)}. Your project will be built from the rest.`, true);
  // A scan that gave nothing, read or tried after they signed up. A file that was bad before the build was said on its own row.
  for (const f of s.files) if (f.status === "bad" && f.fileId) add(`scan-${f.id}`, curly(f.why), true);
  const p = build.project;
  if (p) {
    add("wrote", "Wrote your project");
    if (p.found) {
      const sum = `Checked ${many(p.found, "number")}.`;
      add("checked", p.flagged ? `${sum} ${p.flagged} ${p.flagged === 1 ? "needs" : "need"} your eye` : p.found === 1 ? `${sum} It is in the file` : `${sum} All ${p.found} are in the file`);
    }
    if (build.figure === "placed") add("figure", build.figurePage ? `Chose a graph from page ${build.figurePage}` : "Chose a graph from your file");
    if (build.figure === "none" && !p.found) add("figure", "We found how you did it but no results in this file. Add them and the graph follows.");
  }
  return out;
}

/** What is happening now. `waited`: how long the draft has been out, in milliseconds. */
export function nowOf(s: StartState, waited: number): string {
  const { build } = s;
  if (build.project) {
    if (build.figure === "todo") return "Choosing a graph from your file";
    return build.intros === null ? "Writing your intro" : "Done";
  }
  if (s.link && !s.noLink && build.link === "todo" && !s.who.link) return "Reserving your link";
  if (usable(s).some((f) => f.status === "agreed")) return "Reading your scan";
  if (build.sentAt === null) return "Storing your file";
  if (waited >= 120_000) return "This is taking much longer than it should.";
  if (waited >= 45_000) return "Still going. Keep this page open.";
  if (waited >= 20_000) return "Still writing. Longer files take longer.";
  return "Writing up your project";
}

/** How much of it is behind them, from 0 to 1. Each part counts the same, since nobody knows how long the draft takes. */
export function shareOf(s: StartState): number {
  const { build } = s;
  const parts = [build.saved, usable(s).every((f) => f.fileId), !!build.project, build.figure !== "todo", build.intros !== null];
  // A link of their own to keep comes first, and moves the bar in the first second or two.
  if (s.link && !s.noLink) parts.push(build.link !== "todo" || !!s.who.link);
  return parts.filter(Boolean).length / parts.length;
}

/** The draft was out for the two minutes the server gives it. */
export const LATE = "This is taking much longer than it should.";

/** What went wrong, over the buttons. `again`: Try again is offered. `open`: so is their page, which is there unless they are offline. `online`: whether the browser says it is. */
export function troubleOf(s: StartState, online: boolean): { say: string; again: boolean; open: boolean } | null {
  const t = s.trouble;
  if (!t) return null;
  const say = (line: string, again = true) => ({ say: line, again, open: true });
  switch (t.kind) {
    case "store":
      return say(s.files.length === 1 ? "We couldn’t store your file. Nothing was lost; it’s still in this browser." : "We couldn’t store your files. Nothing was lost; they’re still in this browser.");
    case "draft":
      return say(t.say === LATE ? LATE : `We couldn’t write up your project just now. Your ${usable(s).length > 1 ? "files are" : "file is"} stored, and this hasn’t used your draft.`);
    case "again":
      return say("It still isn’t working. The fault is ours and your file is fine. Try again later from this browser.", false);
    case "offline":
      return online ? say("We couldn’t reach exhbt just now. Try again in a moment.") : { say: "You’re offline. We’ll carry on when you’re back.", again: false, open: false };
    case "refused":
      return say(curly(t.say ?? "We can’t write this up now."), false);
    case "save":
      return say(curly(t.say ?? "We couldn’t save your answers just now. They’re still in this browser. Try again in a moment."));
  }
}
