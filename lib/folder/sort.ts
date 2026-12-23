import type { Facts, Handed } from "./read";
import { blank } from "./read";
import type { CountedFile } from "./edit";
import { MODULE, STOP, dirOfPath, nameParts, plain } from "./names";
import { MIN_WORDS } from "@/lib/draft-limits";
import { saysConfidential, studyFolders } from "./tidy";
import type { LeftKind, Pile, Sorted } from "./types";

/**
 * Sorts a folder into projects (spec section 5), on the person's device and with no AI. Whose each file is, which project it
 * goes with, and which version is the newest. It is a guess, and the page shows it as one.
 *
 *   lookAtNames   what the names alone settle, before a file is opened
 *   sortFacts     the rest, from what lib/folder/read.ts found in each file
 *
 * The rules and their numbers were tried on nine made-up folders with answer keys (spec 5.10). A change to one needs them all
 * scored again, not the one it was meant for.
 */

type Who = "own" | "lecture" | "paper" | "brief";
/** A file as the sort works on it: its facts, and what is worked out from them along the way. */
interface Work extends Facts {
  score: Record<Who, number>;
  /** Teaching points from the file itself, not from who saved it. */
  signs: number;
  classNotes: boolean;
  is: Who | "support" | "unsure";
  dir: string;
  top: string;
  flatTitle: string;
  low: string;
  fileLow: string;
  titleWords: Set<string>;
  /** The words in it that look like a file's name, for "one file names the other". */
  mentions: string;
  /** Every run of four words, each as a number. */
  runs4: Set<number>;
  /** Lists many of the folder's files, so it is an index and not a part of each project. */
  index: boolean;
  bag: Map<string, number>;
  bagSize: number;
}

/* ------------------------------------------------------------------ stopping for breath */

/** Lets go of the thread every so often: on the page so nothing freezes, in a worker so it can answer that it is alive. */
export function breather() {
  const most = typeof document === "undefined" ? 250 : 12;
  let last = Date.now();
  return async () => {
    if (Date.now() - last < most) return;
    await new Promise((r) => setTimeout(r));
    last = Date.now();
  };
}
type Breathe = ReturnType<typeof breather>;

/* ------------------------------------------------------------------ whose file is it */

const NOBODY = /^(|user|admin|administrator|student|owner|guest|author|microsoft office user|windows user|microsoft account|python-docx|openpyxl|apache poi|un-named|unknown|dell|hp|lenovo)$/i;
const person = (s: string) => (NOBODY.test(s.trim()) ? "" : plain(s));
/** "Shah, Mina", "M Shah" and "Mina Shah" are one person. */
export function samePerson(a: string, b: string): boolean {
  const [x, y] = [person(a).split(" ").filter(Boolean), person(b).split(" ").filter(Boolean)];
  if (!x.length || !y.length) return false;
  if (x.join(" ") === y.join(" ")) return true;
  const [s, l] = x.length <= y.length ? [x, y] : [y, x];
  return s.length >= 2 && s.some((t) => t.length > 2 && l.includes(t)) && s.every((t) => l.includes(t) || (t.length === 1 && l.some((u) => u[0] === t)));
}

const CLASS_NOTES = /\b(lecture|seminar|revision|class|reading|week \d+|wk \d+) notes\b|\bnotes (for )?(week|wk|lecture|lec) \d+/;
const NAME_SIGNS: [Who, number, RegExp][] = [
  ["lecture", 3, /\b(lectures?|lec|slides|handouts?|tutorial|worksheet|problem (sheet|set)s?|pset|seminar|workshop|lab (script|manual|sheet)|revision|formula sheet|reading list|answers|solutions?)\b/],
  ["lecture", 2, /\b(week|wk|topic|unit|session|class|lec|l) \d+\b/],
  ["lecture", 5, CLASS_NOTES],
  ["brief", 3, /\b(brief|specification|spec|rubric|mark(ing)? (criteria|scheme)|handbook|syllabus|template|guidelines|guidance|instructions|past papers?|exam|examination|questions|assessment)\b/],
  ["own", 1, /\b(dissertation|diss|thesis|essay|report|coursework|cw|assignment|project|presentation|pres|pitch|deck|poster|reflection|portfolio|proposal|case study|plan|hand in|group \d+|my)\b/],
];
const PUBLISHER = /^(1-s2\.0-|\d{4}\.\d{4,5}(v\d+)?\b|s\d{5}-\d{3}-|pii|nihms|ssrn|10\.\d{4}|jstor|fulltext|main\.pdf$|\d{7,}\.pdf$|[a-z]{3,5}\d{6,}\.pdf$)/i;
const AUTHOR_YEAR = /^[a-z]+( (and|et|al|[a-z]+))* ?(19|20)\d\d[a-z]?\b/;
/** Telling phrases on a first page. */
const PHRASES: Record<Who, RegExp[]> = {
  lecture: [/\blecture \d+/i, /learning (outcomes|objectives)\b(?! assessed)/i, /\b(Dr|Prof|Professor)\.? [A-Z]/, /by the end of (this|the) \w+/i, /\brecap\b/i, /office hours/i, /(in pairs|before the seminar|discuss with your)/i],
  paper: [/\bdoi(\.org\/|:| )/i, /\bissn\b/i, /\b(received|accepted|published)[: ]+(\d{1,2} \w+|\w+ \d{1,2},?) \d{4}/i, /(©|\(c\)) ?(19|20)\d\d/i, /\barxiv:\d{4}/i, /all rights reserved/i, /contents lists? available/i, /\bdownloaded from\b/i],
  brief: [/word limit/i, /\bdeadline\b/i, /\b(turnitin|moodle|blackboard)\b/i, /marking (criteria|scheme)/i, /module (leader|convenor)/i, /learning outcomes assessed/i, /\bweighting\b/i, /(equal|\d+) marks\b/i, /you (are|will be) (expected|required|asked) to/i, /(choose|answer) (one|two|three|four|all|a|any) (\w+ )?questions?/i],
  own: [/student (number|id|no\b)/i, /candidate (number|no\b)/i, /word count:? ?\d/i, /\bmy (part|role|project|supervisor)\b/i, /this (dissertation|essay|report|project) (asks|looks|examines|explores|presents|investigates|aims)/i],
};
const COURSE_DIR = /\b(lectures?|slides|handouts?|tutorials?|seminars?|workshops?|past papers|exams?|problem sheets?|module (materials|resources)|resources)\b/;
const PAPER_DIR = /\b(readings?|papers|literature|references|articles|journals?|books?|textbooks?|bibliography|sources|inspiration|mood ?board|examples|samples|fonts|stock)\b/;
const OWN_SERIES = /\b(essay|report|coursework|assignment|draft|version|chapter|figure|fig|chart|interview)\b/;
/** Files only a maker has: a page layout, a drawing, a 3D part. We can't read them, but they say whose folder this is. */
const MAKER = /\.(ai|psd|indd|fig|sketch|xd|blend|sldprt|sldasm|dwg|dxf|f3d|skp|step)$/i;

/** Folders that belong to the folder they are in. */
const FOLD = /^(data|datasets?|raw|processed|figures?|figs?|images?|img|pictures|photos|plots|charts|graphs|screenshots|code|src|scripts?|notebooks?|analysis|drafts?|old|older|archive|versions?|previous|backup|final|submission|submitted|reports?|write ?up|docs?|documents?|outputs?|results|tables|appendix|appendices|notes|presentations?|assets|misc|other|new folder|untitled folder|tex|latex)( \d+)?$/;
const topDir = (path: string) => dirOfPath(path).split("/").filter((d) => d && !FOLD.test(plain(d))).join("/");

const work = (f: Facts): Work => ({
  ...f,
  score: { own: 0, lecture: 0, paper: 0, brief: 0 },
  signs: 0,
  classNotes: CLASS_NOTES.test(f.name),
  is: "unsure",
  dir: dirOfPath(f.path).split("/").map(plain).join("/"),
  top: topDir(f.path),
  flatTitle: plain(f.title),
  titleWords: new Set(wordsOf(f.title)),
  low: f.text.toLowerCase(),
  mentions: f.text.toLowerCase().split(/\s+/).filter((w) => w.includes(".")).join(" "),
  fileLow: f.file.toLowerCase(),
  runs4: new Set(),
  index: false,
  bag: new Map(),
  bagSize: 1,
});

/** Gives each file its points, and says whose it is. `designs`: files we can't read, for the folders only a maker has. */
function judge(files: Work[], owner: string, designs: { path: string }[] = []): string {
  const designIn = new Set(designs.filter((f) => MAKER.test(f.path) && f.path.includes("/")).map((f) => topDir(f.path)));
  // Numbered runs in one folder: L1, L2, L3. Three or more is a course handing things out.
  const runOf = new Map<Work, string>();
  const numbers = new Map<string, Set<string>>();
  for (const f of files) {
    const m = /^(.*?)\b(\d{1,2})\b/.exec(f.name.replace(MODULE, "").trim());
    if (!m || OWN_SERIES.test(m[1]!) || f.versioned || f.kind === "image" || f.kind === "data") continue;
    const run = `${f.dir}|${f.kind}|${m[1]!.trim()}`;
    runOf.set(f, run);
    numbers.set(run, (numbers.get(run) ?? new Set()).add(m[2]!));
  }
  // What a PDF could have been made from, by its folder and name, and by its title.
  const sources = files.filter((f) => ["doc", "slides", "notebook", "text"].includes(f.kind) && f.ext !== "txt");
  const madeHere = new Set(sources.map((f) => `${f.dir}|${f.name}`));
  const madeAs = new Set(sources.filter((f) => f.kind !== "text").map((f) => f.flatTitle));
  for (const f of files) {
    const s = f.score;
    const add = (who: Who, n: number) => {
      s[who] += n;
      if (who === "lecture") f.signs += n;
    };
    for (const [who, n, re] of NAME_SIGNS) if (re.test(f.name)) add(who, n);
    if (PUBLISHER.test(f.file)) add("paper", 4);
    else if (f.kind === "pdf" && AUTHOR_YEAR.test(f.name)) add("paper", 2);
    const first = (f.page1 || f.text).slice(0, 2500);
    for (const who of Object.keys(PHRASES) as Who[]) {
      const hits = PHRASES[who].filter((re) => re.test(first)).length;
      if (hits) add(who, hits === 1 ? 1 : 3);
    }
    if (COURSE_DIR.test(f.dir)) add("lecture", 2);
    if (PAPER_DIR.test(f.dir)) add("paper", 2);
    if ((numbers.get(runOf.get(f) ?? "")?.size ?? 0) >= 3) add("lecture", f.kind === "doc" ? 1 : 3);
    if (f.kind === "pdf" && f.wide && f.pages >= 8) add("lecture", 2); // a PDF of slides
    if (/elsevier|springer|wiley|arbortext|pdftk|jstor/i.test(f.maker)) add("paper", 2);
    if (f.versioned && f.kind !== "pdf") add("own", 2);
    if (f.studentNo) add("own", 2);
    if (f.kind === "pdf" && (madeHere.has(`${f.dir}|${f.name}`) || (f.flatTitle.length > 15 && madeAs.has(f.flatTitle)))) add("own", 4);
    if (designIn.has(f.top)) add("own", 3);
    if (f.kind === "notebook" || f.kind === "code" || f.ext === "tex") add("own", 3);
    if (f.kind === "doc") add("own", 1);
    // Google Docs, Slides and Canva leave no author. Teachers' files nearly always carry one.
    if (f.opened && f.kind === "doc" && !person(f.author) && !person(f.editor)) add("own", 2);
    if (/google docs|google slides|canva|turnitin/i.test(f.maker)) add("own", 2);
  }
  // Who teaches and who is the student? Count both kinds of evidence for each person who saved a file. Class notes in
  // Word are the student's own, so they count for the student and not for the teacher.
  const wrote = (f: Work) => person(f.editor) || person(f.author);
  const people: { name: string; teaches: number; studies: number }[] = [];
  for (const f of files) {
    const name = wrote(f);
    if (!name) continue;
    const theirs = Math.max(f.score.lecture, f.score.brief);
    let p = people.find((x) => samePerson(x.name, name));
    if (!p) people.push((p = { name, teaches: 0, studies: 0 }));
    if (theirs >= 3 && theirs > f.score.own && !f.classNotes) p.teaches++;
    else if (f.score.own >= 1) p.studies++;
  }
  const teachers = people.filter((p) => p.teaches > p.studies && !samePerson(p.name, owner)).map((p) => p.name);
  // The student: the name on their account, or else whoever saved most of the coursework.
  const most = people.filter((p) => !teachers.includes(p.name) && p.studies).sort((a, b) => b.studies - a.studies)[0];
  const me = person(owner) || most?.name || "";
  // The name in Word is often a nickname or an old account, so whoever saved most of the coursework counts as the student too.
  const alias = most && most.studies >= 3 ? most.name : me;
  const mine = memo((name: string) => samePerson(name, me) || samePerson(name, alias));
  const teaches = memo((name: string) => teachers.some((t) => samePerson(t, name)));
  const bothWays = [me, me.split(" ").reverse().join(" ")];
  for (const f of files) {
    const s = f.score;
    const named = me.includes(" ") && bothWays.some((n) => plain((f.page1 || f.text).slice(0, 1200)).includes(n));
    if (named) s.own += 6;
    if (mine(f.author) || mine(f.editor)) s.own += 3;
    else if (!named && wrote(f) && teaches(wrote(f))) s.lecture += 3;
    else if (!named && wrote(f) && me) s.lecture += 1;
    if (me.split(" ").some((t) => t.length > 2 && f.name.split(" ").includes(t))) s.own += 1;
    // Which kind of other people's file it is matters less than whether it is the student's, so only that has to be clear.
    const [who, top] = (Object.entries(s) as [Who, number][]).filter(([k]) => k !== "own").sort((a, b) => b[1] - a[1])[0]!;
    f.is = top >= 3 && top > s.own ? who : f.kind === "data" || f.kind === "image" ? "support" : s.own >= 3 && s.own > top ? "own" : "unsure";
  }
  return me;
}

function memo<T>(f: (key: string) => T): (key: string) => T {
  const had = new Map<string, T>();
  return (key) => {
    if (!had.has(key)) had.set(key, f(key));
    return had.get(key)!;
  };
}

/**
 * What the names alone settle, before a file is opened. `study`: folders named like a subject that hold study. `skip`: PDFs
 * that are a numbered run of lectures, or a publisher's file name in a reading folder. Never opened.
 */
export function lookAtNames(files: Handed[]): { study: Set<string>; skip: Set<number> } {
  const study = studyFolders(files.map((f) => ({ path: f.path, name: nameParts(f.path).name })));
  const list = files.map((f) => blank(f, study)).filter((f) => !f.aside).map(work);
  judge(list, "");
  return { study, skip: new Set(list.filter((f) => f.kind === "pdf" && !f.score.own && Math.max(f.score.lecture, f.score.paper, f.score.brief) >= 5).map((f) => f.id)) };
}

/* ------------------------------------------------------------------ which project */

const wordsOf = (t: string) => plain(t).split(" ").filter((w) => w.length > 2 && !STOP.has(w) && !/^\d+$/.test(w));
export const countIn = (f: Pick<Facts, "text">) => (f.text.match(/\S+/g) ?? []).length;
/** Kept as 30-bit numbers and not as words: thousands of files would otherwise take a phone's memory. */
function shingles(t: string): Set<number> {
  const w = plain(t).split(" ").map((s) => {
    let h = 17;
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
    return h;
  });
  const out = new Set<number>();
  for (let i = 0; i + 3 < w.length; i++) {
    let h = w[i]!;
    for (let j = 1; j < 4; j++) h = Math.imul(h ^ (h >>> 15), 2246822519) + w[i + j]!;
    out.add((h ^ (h >>> 13)) & 0x3fffffff);
  }
  return out;
}
/** How much of the shorter text is inside the longer one, in runs of four words. A draft and its final are near 1. */
function overlap(a: Work, b: Work): number {
  if (a.text.length < 60 || b.text.length < 60) return 0;
  const [x, y] = a.runs4.size <= b.runs4.size ? [a.runs4, b.runs4] : [b.runs4, a.runs4];
  let n = 0;
  for (const s of x) if (y.has(s)) n++;
  return x.size ? n / x.size : 0;
}
/** The same piece of writing at another time: mostly the same words under the same title. With no title to go by, about
 *  the same length, so that a chapter is not taken for an old version of the full draft it sits in. */
function sameWork(a: Work, b: Work): boolean {
  if (overlap(a, b) < 0.6) return false;
  if (a.flatTitle && b.flatTitle) return a.flatTitle === b.flatTitle;
  return Math.min(a.length, b.length) / Math.max(a.length, b.length) >= 0.5;
}
type Related = (a: Work, b: Work) => number;
/** A shared-topic score from 0 to 1: words two files share count for more when few other files have them. */
function topics(files: Work[]): Related {
  const seen = new Map<string, number>();
  const bags = files.map((f) => new Set([...wordsOf(f.text), ...wordsOf(f.title), ...f.subject]));
  for (const bag of bags) for (const w of bag) seen.set(w, (seen.get(w) ?? 0) + 1);
  files.forEach((f, i) => {
    // A word only one file has can't be shared, so it counts towards the size and is let go.
    let size = 0;
    for (const w of bags[i]!) {
      const n = seen.get(w)!;
      const weight = Math.log(1 + files.length / n) ** 2;
      size += weight;
      if (n > 1) f.bag.set(w, weight);
    }
    f.bagSize = Math.sqrt(size) || 1;
  });
  return (a, b) => {
    const [x, y] = a.bag.size <= b.bag.size ? [a, b] : [b, a];
    let n = 0;
    for (const [w, weight] of x.bag) if (y.bag.has(w)) n += weight;
    return n / (a.bagSize * b.bagSize);
  };
}

/** Folders that hold many projects. */
const CONTAINER = /^((year|y|yr|sem|semester|term|stage|level|part) ?\d.*|(first|second|third|fourth|final|1st|2nd|3rd|4th) (year|semester|sem|term|trimester|block)|(autumn|spring|summer|winter|michaelmas|hilary|trinity|lent|easter)( term| semester)?|uni|university|uni work|uni stuff|college|school|coursework|assignments?|essays|projects?|my projects|work|my work|portfolio|documents|desktop|downloads|modules?|(19|20)\d\d( \d\d| \d{4})?|msc|bsc|ba|ma|masters|undergrad|degree)$/;
const isContainer = (seg: string) => CONTAINER.test(plain(seg)) || ((plain(seg).match(MODULE) ?? []).length > 0 && !/\b(dissertation|thesis|project|report|coursework|cw|lab)\b/.test(plain(seg)));
const isMain = (f: Facts) => f.kind !== "data" && f.kind !== "image";

/** "Practical 1" and "Practical 2", "cw1" and "cw2": the same kind of work set twice, so two projects. Chapters are not. */
const SET_WORK = /\b(practical|lab|essay|assignment|coursework|cw|homework|hw|exercise|task|project|report|problem) (\d{1,2})\b/;
function setTwice(a: Work, b: Work): boolean {
  const [x, y] = [SET_WORK.exec(a.stem), SET_WORK.exec(b.stem)];
  return Boolean(x && y && x[1] === y[1] && x[2] !== y[2]);
}

/** `x` has `y`'s file name in its words. */
const names = (x: Work, y: Work) => x.mentions !== "" && y.file.length > 6 && x.mentions.includes(y.fileLow.slice(y.fileLow.lastIndexOf(" ") + 1)) && x.low.includes(y.fileLow);

function link(a: Work, b: Work, related: Related): number {
  // A README that lists every file is an index of the folder, not a part of each project.
  if ((!a.index && names(a, b)) || (!b.index && names(b, a))) return 1; // one file opens or names the other
  if (setTwice(a, b) && !(a.title && a.flatTitle === b.flatTitle)) return 0;
  if (a.stem && a.stem === b.stem) return a.text && b.text && isMain(a) && isMain(b) && overlap(a, b) < 0.1 && related(a, b) < 0.08 ? 0 : 1;
  if (overlap(a, b) >= 0.5) return 1; // the same words under another name
  const shared = a.subject.filter((t) => b.subject.some((u) => u === t || (t.length > 4 && u.length > 4 && (u.startsWith(t) || t.startsWith(u)))));
  const said = a.subject.filter((t) => b.titleWords.has(t)).length + b.subject.filter((t) => a.titleWords.has(t)).length;
  const [p, q] = a.stem.length <= b.stem.length ? [a.stem, b.stem] : [b.stem, a.stem];
  const nests = p && q.startsWith(`${p} `) && (/\d/.test(p) || p.includes(" ")) ? 0.5 : 0;
  const near = Math.abs(a.modified - b.modified) < 4 * 864e5 ? 0.1 : 0;
  return Math.min(0.95, shared.length * 0.45 + Math.min(said, 2) * 0.25 + nests + related(a, b) * 1.6 + near);
}

/** Loose files with no folder to go by: join the strongest links first. */
async function cluster(files: Work[], related: Related, breathe: Breathe): Promise<Work[][]> {
  const n = files.length;
  const at = new Map(files.map((f, i) => [f, i]));
  const links = new Float64Array(n * n);
  const strong: [number, Work, Work][] = [];
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const w = link(files[i]!, files[j]!, related);
      links[i * n + j] = links[j * n + i] = w;
      if (w >= 0.55) strong.push([w, files[i]!, files[j]!]);
    }
    await breathe();
  }
  const between = (a: Work, b: Work) => links[at.get(a)! * n + at.get(b)!]!;
  strong.sort((a, b) => b[0] - a[0]);
  const of = new Map(files.map((f) => [f, [f]]));
  for (const [w, a, b] of strong) {
    const [x, y] = [of.get(a)!, of.get(b)!];
    if (x === y) continue;
    // Two groups that each hold written work must agree on more than one pair of files, or a chain joins everything.
    if (w < 1) {
      const pairs = x.filter(isMain).flatMap((p) => y.filter(isMain).map((q) => between(p, q)));
      if (pairs.length > 1 && pairs.reduce((sum, v) => sum + v, 0) / pairs.length < 0.4) continue;
    }
    x.push(...y);
    for (const f of y) of.set(f, x);
    await breathe();
  }
  const groups = [...new Set(of.values())];
  // Data, code or a few lines of notes are rarely a project when a write-up about the same thing sits beside them. They join the
  // write-up it is most like, if that one clearly stands out.
  const written = (g: Work[]) => g.some((f) => isWriteUp(f) && countIn(f) >= 40);
  for (const g of groups.filter((g) => !written(g))) {
    const best = groups
      .filter(written)
      .map((h) => ({ h, w: g.reduce((top, a) => h.reduce((t, b) => Math.max(t, between(a, b)), top), 0) }))
      .sort((a, b) => b.w - a.w);
    if (best[0] && best[0].w >= 0.3 && best[0].w >= 1.4 * (best[1]?.w ?? 0)) {
      best[0].h.push(...g);
      g.length = 0;
    }
    await breathe();
  }
  return groups.filter((g) => g.length);
}
const isWriteUp = (f: Facts) => f.kind === "doc" || f.kind === "pdf" || f.kind === "slides";

interface Folder {
  name: string;
  path: string;
  loose: Work[];
  kids: Map<string, Folder>;
}
const inside = (n: Folder): Work[] => [...n.loose, ...[...n.kids.values()].flatMap(inside)];

/** `repos`: folders with a README, a package.json and the like. Each is one project. */
async function projects(files: Work[], related: Related, repos: ReadonlySet<string>, breathe: Breathe): Promise<{ folder: string; files: Work[] }[]> {
  const root: Folder = { name: "", path: "", loose: [], kids: new Map() };
  for (const f of files) {
    let at = root;
    for (const seg of f.path.split("/").slice(0, -1)) {
      if (FOLD.test(plain(seg)) && at !== root) continue; // "Drafts" and "data" belong to the folder they are in
      if (!at.kids.has(seg)) at.kids.set(seg, { name: seg, path: at.path ? `${at.path}/${seg}` : seg, loose: [], kids: new Map() });
      at = at.kids.get(seg)!;
    }
    at.loose.push(f);
  }
  const linked = async (a: Work[], b: Work[]) => {
    for (const f of a) {
      if (b.some((g) => link(f, g, related) >= 0.55)) return true;
      await breathe();
    }
    return false;
  };
  const allApart = async (kids: Folder[]) => {
    const held = kids.map(inside);
    for (let i = 0; i < held.length; i++) for (let j = i + 1; j < held.length; j++) if (await linked(held[i]!, held[j]!)) return false;
    return true;
  };
  const out: { folder: string; files: Work[] }[] = [];
  const walk = async (n: Folder, top: boolean) => {
    const kids = [...n.kids.values()];
    const numbered = kids.filter((k) => SET_WORK.test(plain(k.name))).length >= 2;
    const repo = !top && repos.has(n.path);
    const holdsMany = !repo && (top || isContainer(n.name) || numbered || (!n.loose.some(isMain) && kids.length > 1 && (await allApart(kids))));
    const oneWriteUp = !top && !kids.length && n.loose.filter((f) => isWriteUp(f) || f.kind === "notebook").length === 1;
    if (!holdsMany || oneWriteUp) {
      out.push({ folder: n.name, files: inside(n) });
      return;
    }
    for (const k of kids) await walk(k, false);
    for (const c of await cluster(n.loose, related, breathe)) out.push({ folder: "", files: c });
  };
  await walk(root, true);
  return out;
}

/** Versions of one file in one stack, the one to use on top. The stack with the project's main write-up comes first. */
async function stacksOf(files: Work[], related: Related, breathe: Breathe): Promise<Work[][]> {
  const out: Work[][] = [];
  const alike = (f: Work, g: Work) => f.kind === g.kind || (isMain(f) && isMain(g) && f.kind !== "code" && g.kind !== "code");
  for (const f of files) {
    const home = out.find((p) => p.some((g) => alike(f, g) && ((f.stem === g.stem && link(f, g, related) === 1) || sameWork(f, g))));
    if (home) home.push(f);
    else out.push([f]);
    await breathe();
  }
  for (const p of out) {
    const times = p.map((f) => f.modified);
    const datesTell = Math.max(...times) - Math.min(...times) > 6e4; // all alike: unzipped or downloaded together
    p.sort((a, b) => Number(a.marked) - Number(b.marked) || b.rank - a.rank || (datesTell ? b.modified - a.modified : 0) || Number(b.kind === "pdf") - Number(a.kind === "pdf") || b.modified - a.modified);
  }
  const weight = ([f]: Work[]) => (isMain(f!) ? 4 : 0) + (f!.title ? 2 : 0) + (f!.kind === "code" || f!.kind === "text" ? 0 : 1);
  return out.sort((a, b) => weight(b) - weight(a) || b[0]!.length - a[0]!.length);
}

const sentence = (s: string) => (s ? s[0]!.toUpperCase() + s.slice(1) : s);
function nameOf(folder: string, files: Work[], lead: Work): string {
  if (folder && (nameParts(folder).subject.length > 0 || !lead.title)) {
    const said = sentence(folder.replace(/^\d{1,2}[ ._-]+/, "").replace(/[_-]+/g, " ").trim());
    if (said) return said;
  }
  const count = new Map<string, number>();
  for (const f of files) for (const t of new Set(f.subject)) count.set(t, (count.get(t) ?? 0) + 1);
  const common = lead.subject.filter((t) => count.get(t)! > files.length / 2);
  return lead.title || sentence(common.join(" ")) || sentence(lead.stem) || lead.file;
}

/** The group a left-out file is listed under. With no sign of any kind, all that is known is that someone else saved it, and calling it a lecture would be a guess. */
function groupOf(f: Work): LeftKind {
  if (f.aside === "picture") return "pictures";
  if (f.aside) return f.aside;
  if (f.state === "scan") return "closed";
  if (f.is === "lecture" || f.is === "paper" || f.is === "brief") {
    const [kind, n] = ([["teaching", f.signs], ["papers", f.score.paper], ["briefs", f.score.brief]] as [LeftKind, number][]).sort((a, b) => b[1] - a[1])[0]!;
    return n > 0 ? kind : "others";
  }
  // Nobody can say whose it is, and it can't be read either: the row says why.
  return f.state === "ready" ? "unsure" : "closed";
}
const GROUPS: readonly LeftKind[] = ["unsure", "others", "teaching", "papers", "briefs", "personal", "people", "confidential", "pictures", "closed"];

/** `repos`: the folders that hold a README, a package.json and the like (repoFolders). `owner`: the name on their profile. */
export async function sortFacts(facts: Facts[], { owner = "", repos = [] }: { owner?: string | null; repos?: string[] } = {}): Promise<Sorted> {
  const breathe = breather();
  // A browser lists a folder in no promised order, so fix one: the same folder must always give the same piles.
  const list = facts.map(work).sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : a.id - b.id));
  await breathe();
  // Marked not to be shared, in a header, a footer or on the first page: found once it is open, then left alone.
  for (const f of list) if (!f.aside && saysConfidential(`${f.edges}\n${f.page1 || f.text}`)) f.aside = "confidential";
  const live = list.filter((f) => !f.aside);
  const me = judge(live, owner ?? "", list.filter((f) => f.aside === "closed"));
  await breathe();

  // Words that three different pieces of writing share are a template's, and say nothing about which are versions of one.
  const byName = new Map<string, Set<number>>();
  for (const f of live) {
    f.runs4 = shingles(f.text);
    const name = f.flatTitle || f.stem;
    const all = byName.get(name);
    if (all) for (const r of f.runs4) all.add(r);
    else byName.set(name, new Set(f.runs4));
    await breathe();
  }
  const usedBy = new Map<number, number>();
  for (const all of byName.values()) {
    for (const r of all) usedBy.set(r, (usedBy.get(r) ?? 0) + 1);
    await breathe();
  }
  byName.clear();
  for (const f of live) for (const r of f.runs4) if (usedBy.get(r)! >= 3) f.runs4.delete(r);
  usedBy.clear();
  for (const f of live) {
    if (f.kind === "text") f.index = live.filter((g) => g !== f && names(f, g)).length > 2;
    await breathe();
  }

  // The person's own name, and a word in a quarter of the files, are nobody's subject.
  const often = new Map<string, Set<string>>();
  for (const f of live) for (const t of f.subject) often.set(t, (often.get(t) ?? new Set()).add(f.stem));
  const mine = me.split(" ");
  const dull = memo((t: string) => mine.includes(t) || mine.some((m) => m.length > 3 && t.includes(m)) || (often.get(t)!.size >= 4 && often.get(t)!.size > live.length * 0.25));
  for (const f of live) f.subject = f.subject.filter((t) => !dull(t));
  const related = topics(live);
  await breathe();

  // A file the signs don't settle is asked about, never joined. One exception: a README beside the person's own code says what it does.
  const codeIn = new Set(live.filter((f) => f.is === "own" && f.kind === "code").map((f) => f.top));
  const readme = (f: Work) => f.is === "unsure" && /^readme\b/i.test(f.file) && f.score.own >= Math.max(f.score.lecture, f.score.paper, f.score.brief) && codeIn.has(f.top);
  const joining = live.filter((f) => f.is === "own" || f.is === "support" || readme(f));
  const good: { pile: Pile; written: boolean; newest: number }[] = [];
  const placed = new Set<Work>();
  for (const p of await projects(joining, related, new Set(repos), breathe)) {
    // A project needs writing to draft from. A spreadsheet or a picture on its own goes to the person as a question: only its headings would be sent.
    const words = p.files.filter(isMain).reduce((n, f) => n + countIn(f), 0);
    if (!p.files.some((f) => isMain(f) && f.is === "own") || words < MIN_WORDS) continue;
    const stacks = await stacksOf(p.files, related, breathe);
    for (const f of p.files) placed.add(f);
    const [first] = stacks;
    good.push({
      pile: {
        id: "",
        name: nameOf(p.folder, p.files, first![0]!),
        stacks: stacks.map((s) => s.map((f) => f.id)),
        ticked: false,
        newestOnTop: stacks.length === 1 && first!.length > 1 && first!.every((f, i) => i === 0 || first![0]!.modified > f.modified),
        thin: false,
        already: false,
      },
      written: p.files.some((f) => isWriteUp(f) || f.kind === "notebook" || f.ext === "tex"),
      newest: Math.max(...p.files.map((f) => f.modified)),
    });
  }
  // Those with a written report first, then the newest.
  good.sort((a, b) => Number(b.written) - Number(a.written) || b.newest - a.newest);
  const left = new Map<LeftKind, number[]>();
  for (const f of list) if (!placed.has(f)) left.set(groupOf(f), [...(left.get(groupOf(f)) ?? []), f.id]);
  const files = list
    .map((f): CountedFile => ({ id: f.id, path: f.path, name: f.file, size: f.size, modified: f.modified, kind: f.kind, state: f.state, title: f.title || null, ...(f.opened && isMain(f) ? { words: countIn(f) } : {}) }))
    .sort((a, b) => a.id - b.id);
  return { files, piles: good.map((g, i) => ({ ...g.pile, id: `pile-${i + 1}` })), left: GROUPS.flatMap((kind) => (left.has(kind) ? [{ kind, ids: left.get(kind)! }] : [])) };
}
