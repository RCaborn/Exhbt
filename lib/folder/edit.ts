import { MIN_WORDS } from "@/lib/draft-limits";
import { MAX_CODE_FILES, MAX_KEPT_FILES } from "./limits";
import type { FileKind, FolderFile, LeftKind, Pile, Sending, Sorted } from "./types";

/** What a person can change about the sort. Each change gives a new Sorted and loses no file: every id is in one place before and after. */

/** With more piles than this, none is ticked for them. */
const TICKED_AT_MOST = 12;

const WRITE_UPS: readonly FileKind[] = ["doc", "pdf", "slides"];
/** The order words are sent in (spec 6.2): write-ups, then text, notebooks and code. */
const WORDS: readonly FileKind[] = [...WRITE_UPS, "text", "notebook", "code"];

/** The write-ups our storage takes (lib/uploads.ts). */
const KEPT = /\.(pdf|docx?|odt|rtf|pptx)$/i;
/** The ones a figure can be looked for in: their pages can be drawn, or their pictures taken out. */
const HAS_FIGURES = /\.(pdf|docx|pptx)$/i;

/** A file's words as the sort counted them (lib/folder/sort.ts). None for a file nobody has opened. */
export type CountedFile = FolderFile & { words?: number };

const fileOf = (s: Sorted, id: number): CountedFile => {
  const f = s.files[id]?.id === id ? s.files[id] : s.files.find((x) => x.id === id);
  if (!f) throw new Error(`No file ${id}`);
  return f;
};

/** The letters and digits of a name as storage would write it, a copy of safeName in lib/uploads.ts. A stored name comes out the same. */
const storedName = (name: string) =>
  name
    .normalize("NFKD")
    .replace(/[^\w.-]+/g, "-")
    .replace(/^[-.]+|-+$/g, "")
    .slice(-80)
    .replace(/[^A-Za-z0-9]+/g, "")
    .toLowerCase();

const newest = (s: Sorted, p: Pile) => {
  const [stack] = p.stacks;
  if (p.stacks.length !== 1 || !stack || stack.length < 2) return false;
  const [top, ...older] = stack.map((id) => fileOf(s, id).modified);
  return older.every((m) => top! > m);
};

/** The one place that says what a pile sends: its "Sends" line and the request are both made from this. */
export function sending(s: Sorted, pile: string): Sending {
  const p = s.piles.find((x) => x.id === pile);
  const tops = (p?.stacks ?? []).flatMap((stack) => (stack[0] === undefined ? [] : [fileOf(s, stack[0])])).filter((f) => f.state === "ready");
  let code = 0;
  const words = tops
    .filter((f) => WORDS.includes(f.kind))
    .sort((a, b) => rank(a) - rank(b))
    .filter((f) => f.kind !== "code" || ++code <= MAX_CODE_FILES);
  const writeUps = words.filter((f) => WRITE_UPS.includes(f.kind));
  return {
    words: words.map((f) => f.id),
    headings: tops.filter((f) => f.kind === "data").map((f) => f.id),
    copies: writeUps
      .filter((f) => KEPT.test(f.name))
      .sort((a, b) => b.modified - a.modified)
      .slice(0, MAX_KEPT_FILES)
      .map((f) => f.id),
    figure: writeUps.find((f) => HAS_FIGURES.test(f.name))?.id ?? null,
  };
}
const rank = (f: FolderFile) => (WRITE_UPS.includes(f.kind) ? 0 : WORDS.indexOf(f.kind));

/** Whether a pile has fewer words to send than a draft takes. One file nobody has opened is enough: nobody knows what is in it. */
function tooThin(s: Sorted, p: Pile): boolean {
  const files = sending({ ...s, piles: [p] }, p.id).words.map((id) => fileOf(s, id));
  return !files.some((f) => f.words === undefined) && files.reduce((n, f) => n + f.words!, 0) < MIN_WORDS;
}

/** A pile led by a sheet or a picture, once it has something to read, is led by that instead. */
function led(s: Sorted, p: Pile): Pile {
  const reads = (stack: number[]) => WORDS.includes(fileOf(s, stack[0]!).kind);
  return p.stacks.length < 2 || reads(p.stacks[0]!) || !p.stacks.some(reads) ? p : { ...p, stacks: [...p.stacks.filter(reads), ...p.stacks.filter((x) => !reads(x))] };
}

/** The piles brought up to date after a change: none left empty, a changed pile's facts worked out again, and nothing thin ticked. */
function tidy(s: Sorted, changed: string[]): Sorted {
  const left = s.left.filter((g) => g.ids.length);
  const piles = s.piles
    .map((p) => ({ ...p, stacks: p.stacks.filter((x) => x.length) }))
    .filter((p) => p.stacks.length)
    .map((p) => {
      if (!changed.includes(p.id)) return p;
      const thin = tooThin(s, p);
      return { ...led(s, p), thin, ticked: p.ticked && !thin };
    });
  return { ...s, piles, left };
}

/** Marks the piles already on their exhbt and the thin ones, and ticks by the rule in the spec's 4.3: every one there is room for, or none. */
export function prepare(s: Sorted, kept: { name: string; bytes: number }[], room: number): Sorted {
  const had = new Set(kept.map((k) => `${storedName(k.name)}|${k.bytes}`));
  const piles = s.piles.map((p) => {
    const main = fileOf(s, p.stacks[0]![0]!);
    return { ...p, already: had.has(`${storedName(main.name)}|${main.size}`), thin: p.thin || tooThin(s, p) };
  });
  const could = piles.filter((p) => !p.already && !p.thin);
  const all = piles.length <= TICKED_AT_MOST && could.length <= room;
  return { ...s, piles: piles.map((p) => ({ ...p, ticked: all && could.includes(p) })) };
}

export function tick(s: Sorted, pile: string, on: boolean): Sorted {
  return { ...s, piles: s.piles.map((p) => (p.id === pile ? { ...p, ticked: on && !p.thin } : p)) };
}

/** An older version put first. What was on top goes straight under it. */
export function putOnTop(s: Sorted, file: number): Sorted {
  const piles = s.piles.map((p) => {
    if (!p.stacks.some((x) => x.indexOf(file) > 0)) return p;
    const next = { ...p, stacks: p.stacks.map((x) => (x.includes(file) ? [file, ...x.filter((id) => id !== file)] : x)) };
    return { ...next, newestOnTop: p.newestOnTop && newest(s, next) };
  });
  return { ...s, piles };
}

/** The top file goes with its older versions, and an older version goes alone. Out of the left-out list a file is a stack of its own. */
function take(s: Sorted, files: number[]): { rest: Sorted; stacks: number[][]; from: string[] } {
  const wanted = new Set(files);
  const stacks: number[][] = [];
  const from: string[] = [];
  const piles = s.piles.map((p) => {
    const kept = p.stacks.flatMap((stack) => {
      if (stack[0] !== undefined && wanted.has(stack[0])) {
        stacks.push(stack);
        return [];
      }
      const going = stack.filter((id) => wanted.has(id));
      for (const id of going) stacks.push([id]);
      return [going.length ? stack.filter((id) => !wanted.has(id)) : stack];
    });
    if (kept.flat().length === p.stacks.flat().length) return p;
    from.push(p.id);
    const next = { ...p, stacks: kept };
    return { ...next, newestOnTop: p.newestOnTop && newest(s, next) };
  });
  const left = s.left.map((g) => {
    for (const id of g.ids) if (wanted.has(id)) stacks.push([id]);
    return { ...g, ids: g.ids.filter((id) => !wanted.has(id)) };
  });
  return { rest: { ...s, piles, left }, stacks, from };
}

export function moveTo(s: Sorted, files: number[], pile: string): Sorted {
  const target = s.piles.find((p) => p.id === pile);
  if (!target) return s;
  const { rest, stacks, from } = take(s, files.filter((id) => !target.stacks.flat().includes(id)));
  if (!stacks.length) return s;
  return tidy({ ...rest, piles: rest.piles.map((p) => (p.id === pile ? { ...p, stacks: [...p.stacks, ...stacks], newestOnTop: false } : p)) }, [...from, pile]);
}

export function makeProject(s: Sorted, files: number[]): Sorted {
  const { rest, stacks: taken, from } = take(s, files);
  if (!taken.length) return s;
  // Its write-up leads it and names it.
  const place = (stack: number[]) => (WORDS.includes(fileOf(s, stack[0]!).kind) ? rank(fileOf(s, stack[0]!)) : WORDS.length);
  const stacks = [...taken].sort((a, b) => place(a) - place(b));
  const f = fileOf(s, stacks[0]![0]!);
  let n = s.piles.length + 1;
  while (s.piles.some((p) => p.id === `made-${n}`)) n++;
  const id = `made-${n}`;
  const made: Pile = { id, name: f.title ?? f.name.replace(/\.[^.]+$/, ""), stacks, ticked: true, newestOnTop: false, thin: false, already: false };
  return tidy({ ...rest, piles: [...rest.piles, { ...made, newestOnTop: newest(s, made) }] }, [...from, id]);
}

export function leaveOut(s: Sorted, file: number): Sorted {
  const { rest, stacks, from } = take(s, [file]);
  if (!from.length) return s;
  const kind: LeftKind = "yours";
  const ids = stacks.flat();
  const left = rest.left.some((g) => g.kind === kind) ? rest.left.map((g) => (g.kind === kind ? { ...g, ids: [...g.ids, ...ids] } : g)) : [...rest.left, { kind, ids }];
  return tidy({ ...rest, left }, from);
}

/** `pile` goes into `into`, which keeps its name and its place. */
export function join(s: Sorted, pile: string, into: string): Sorted {
  const [a, b] = [s.piles.find((p) => p.id === pile), s.piles.find((p) => p.id === into)];
  if (!a || !b || a === b) return s;
  const both: Pile = { ...b, stacks: [...b.stacks, ...a.stacks], ticked: a.ticked || b.ticked, newestOnTop: false };
  return tidy({ ...s, piles: s.piles.filter((p) => p.id !== pile).map((p) => (p.id === into ? both : p)) }, [into]);
}

export function joinAll(s: Sorted, into: string): Sorted {
  return s.piles.filter((p) => p.id !== into).reduce((now, p) => join(now, p.id, into), s);
}
