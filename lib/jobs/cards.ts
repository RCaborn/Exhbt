import type { JobCard, JobLine } from "./lines";

/**
 * The lines for a job once they are written (decision 0067): read back from wherever they were kept, changed by the person's own
 * hand, and turned into the text they copy. Pure, so both stores, the save and the editor share it, and it brings none of what
 * checks a line (./lines.ts) into the browser. Pinned by e2e/job-lines-rules.spec.ts.
 */

/** The longest a line may be, in characters: more than any the AI is let write (LINE_WORDS). */
export const LINE_CHARS = 300;
/** The most lines a card keeps: a project's first, and those under it. */
export const LINES_A_CARD = 3;
/** The most cards a link keeps: what one answer may hold, and the person's own from the answers before it. */
export const CARDS_KEPT = 20;
const ID_CHARS = 64;

const record = (v: unknown): Record<string, unknown> | null => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : null);
/** Words as they may be kept: on one row, or nothing where there are none or too many. One that is too long is left out whole, never cut. */
const words = (v: unknown): string | undefined => {
  if (typeof v !== "string" || v.length > LINE_CHARS * 2 || !v.isWellFormed()) return undefined;
  const text = v.replace(/[\s\0]+/g, " ").trim();
  return text && text.length <= LINE_CHARS ? text : undefined;
};

/** What a card is known by: its project, or, where it has none, what is asked for. No two cards of a link have the same. */
export const cardKey = (c: Pick<JobCard, "from" | "ask">): string => (c.from ? `from ${c.from}` : `ask ${plain(c.ask ?? "")}`);
const plain = (ask: string) => ask.toLowerCase().replace(/\s+/g, " ").trim();

/**
 * Cards from anything stored or sent: only what this code knows of them, and no more than a link may keep. Whatever else is there is
 * passed over. Undefined when there is no list at all, which is a link whose lines were never written; an empty list is one whose were,
 * and nothing came of it.
 */
export function readCards(v: unknown): JobCard[] | undefined {
  if (!Array.isArray(v)) return undefined;
  const seen = new Set<string>();
  const out: JobCard[] = [];
  for (const raw of v) {
    const c = record(raw);
    if (!c || out.length === CARDS_KEPT) continue;
    const from = typeof c.from === "string" && c.from && c.from.length <= ID_CHARS && c.from.isWellFormed() ? c.from : undefined;
    const ask = words(c.ask);
    const lines = (Array.isArray(c.lines) ? c.lines : []).flatMap((l): JobLine[] => {
      const text = words(record(l)?.text);
      const shows = words(record(l)?.ask);
      return text ? [{ text, ...(shows ? { ask: shows } : {}) }] : [];
    });
    // With no line it stands for what is asked, so without that there is nothing to it.
    if (!ask && (lines.length === 0 || !from)) continue;
    const card: JobCard = { ...(from ? { from } : {}), ...(ask ? { ask } : {}), lines: lines.slice(0, LINES_A_CARD), ...(c.mine === true && lines.length ? { mine: true as const } : {}) };
    if (seen.has(cardKey(card))) continue;
    seen.add(cardKey(card));
    out.push(card);
  }
  return out;
}

/** Whether two lists would be kept as the same one. */
export const sameCards = (a: readonly JobCard[] | undefined, b: readonly JobCard[] | undefined): boolean => a === b || JSON.stringify(readCards(a) ?? null) === JSON.stringify(readCards(b) ?? null);

/** A card's lines under what each shows, as it is drawn and copied: a line that names nothing stands with the one before it. */
export function partsOf(card: JobCard): { ask?: string; lines: { text: string; at: number }[] }[] {
  const parts: { ask?: string; lines: { text: string; at: number }[] }[] = [];
  for (const [at, l] of card.lines.entries()) {
    const ask = l.ask ?? (at === 0 ? card.ask : undefined);
    const now = parts.at(-1);
    if (now && (!ask || (now.ask && plain(now.ask) === plain(ask)))) now.lines.push({ text: l.text, at });
    else parts.push({ ...(ask ? { ask } : {}), lines: [{ text: l.text, at }] });
  }
  return parts;
}

/** Everything in the advert that a card answers, or would. */
const asksOf = (c: JobCard): string[] => [...(c.ask ? [c.ask] : []), ...c.lines.flatMap((l) => (l.ask ? [l.ask] : []))];
/** Whether it answers something by name, or stands for something nobody has answered: those cards come first. */
export const named = (c: JobCard): boolean => asksOf(c).length > 0;

/* ---------- the person's own hand ---------- */

const changed = (cards: readonly JobCard[], key: string, to: (c: JobCard) => JobCard | null): JobCard[] =>
  cards.flatMap((c) => {
    if (cardKey(c) !== key) return [c];
    const next = to(c);
    return next ? [next] : [];
  });

/** A line as it is being typed. Past a card's last line it is a new one, which is how a card with none gets its first. */
export const typeLine = (cards: readonly JobCard[], key: string, at: number, text: string): JobCard[] =>
  changed(cards, key, (c) => ({ ...c, lines: at < c.lines.length ? c.lines.map((l, i) => (i === at ? { ...l, text } : l)) : [...c.lines, { text }], mine: true }));

/**
 * A line taken away. One that named nothing and stood with it (partsOf) is still under what it shows. With its last one gone a card stands for what is asked again, if anything is, and is nobody's own; else it goes too.
 */
export const dropLine = (cards: readonly JobCard[], key: string, at: number): JobCard[] =>
  changed(cards, key, (c) => {
    const gone = c.lines[at]?.ask;
    const lines = c.lines.flatMap((l, i) => (i === at ? [] : [i === at + 1 && gone && !l.ask ? { ...l, ask: gone } : l]));
    if (lines.length) return { ...c, lines, mine: true };
    const ask = c.lines[at]?.ask ?? c.ask;
    return ask ? { ...(c.from ? { from: c.from } : {}), ask, lines } : null;
  });

/**
 * An answer put in: the person's own cards stay where they are, whatever they are about is not answered again, and the rest give
 * way to the new ones.
 */
export function withAnswer(now: readonly JobCard[] | undefined, came: readonly JobCard[]): JobCard[] {
  const own = (now ?? []).filter((c) => c.mine);
  const keys = new Set(own.map(cardKey));
  const asks = new Set(own.flatMap(asksOf).map(plain));
  const taken = (ask: string | undefined) => ask !== undefined && asks.has(plain(ask));
  const fresh = came.flatMap((c): JobCard[] => {
    if (keys.has(cardKey(c)) || taken(c.ask) || taken(c.lines[0]?.ask)) return [];
    return [{ ...c, lines: c.lines.filter((l) => !taken(l.ask)) }];
  });
  const room = fresh.slice(0, Math.max(0, CARDS_KEPT - own.length));
  const out: JobCard[] = [];
  for (const c of now ?? []) {
    if (c.mine) out.push(c);
    else if (room.length) out.push(room.shift()!);
  }
  return [...out, ...room];
}

/**
 * The lines with one change taken back: `before` and `after` are as they stood on either side of it. A card typed in since keeps
 * what was typed, as every field of the editor does under Undo.
 */
export function takeBack(now: readonly JobCard[] | undefined, before: readonly JobCard[] | undefined, after: readonly JobCard[] | undefined): JobCard[] {
  const of = (list: readonly JobCard[] | undefined, key: string) => list?.find((c) => cardKey(c) === key);
  const same = (a: JobCard, b: JobCard) => sameCards([a], [b]);
  const back = (before ?? []).map((was): JobCard => {
    const [here, then] = [of(now, cardKey(was)), of(after, cardKey(was))];
    if (!here || !then || same(here, then)) return here && then && same(was, then) ? here : was;
    // Typed in since. A line that was taken out goes back among the words that stand there now.
    const gone = here.lines.length < LINES_A_CARD ? was.lines.findIndex((_, at) => JSON.stringify(was.lines.filter((_l, i) => i !== at)) === JSON.stringify(then.lines)) : -1;
    return gone < 0 ? here : { ...here, lines: [...here.lines.slice(0, gone), was.lines[gone]!, ...here.lines.slice(gone)] };
  });
  const added = (now ?? []).filter((c) => c.mine && !of(before, cardKey(c)));
  return [...back, ...added].slice(0, CARDS_KEPT);
}

/* ---------- what is copied ---------- */

const filled = (c: JobCard) => c.lines.map((l) => l.text.trim()).filter(Boolean);
/** With a capital first letter, as it is drawn over its lines. */
export const upFirst = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** One card's lines, one a row. */
export const cardText = (c: JobCard): string => filled(c).join("\n");

/** Every card's: what is asked, its lines, and an empty row between two cards. One with no line is left out. The link's address is the last row. */
export function allText(cards: readonly JobCard[], address?: string): string {
  const inOrder = [...cards.filter(named), ...cards.filter((c) => !named(c))];
  const said = inOrder.filter((c) => filled(c).length).map((c) =>
    partsOf(c)
      .flatMap((p) => [...(p.ask ? [upFirst(p.ask)] : []), ...p.lines.map((l) => l.text.trim()).filter(Boolean)])
      .join("\n"),
  );
  return [...said, ...(address ? [address] : [])].join("\n\n");
}
