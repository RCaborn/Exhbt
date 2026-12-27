import { PIECES, swipes, type Carries, type Piece } from "./pieces";
import json from "./words.json";

/**
 * Everything the affiliate kit says in words (decision 0063): what to post, film, answer and say aloud, and when. The words are
 * in words.json, with a name in curly brackets for every figure that another file owns. [Square brackets] are for the poster to
 * fill in. Nothing here asks for the server: the kit's page builds its texts in the browser, from this file, which the browser
 * keeps, and from the figures (./words.ts), which come with the page. Sent as part of the page each time, the same words made it
 * six times as heavy as Home.
 *
 *   filled       all of it, with the figures and somebody's link: {link} to press, {address} to type, {advert} to open the roadmap at once
 *   picturesIn   the pictures a piece of advice names, as “Geography”
 */
/** `note`: who or what a text is for, said beside it and never copied with it. */
export type Caption = { id: string; where: string; with: string[]; note?: string; words: string };
export type Script = { id: string; name: string; seconds: number; says: string; beats: { show: string; say: string }[]; caption: string };
export type KitWords = {
  captions: Caption[];
  scripts: Script[];
  talk: { ten: string; minute: string; after: string };
  /** `short`: the same in a TikTok comment, where the answer is too long for one. */
  replies: { they: string; you: string; short?: string }[];
  months: { month: string; on: string; post: string }[];
  firstfive: { day: number; do: string }[];
  places: { where: string; tip: string }[];
  never: string[];
};

export function filled(figures: Record<string, string>, who: Carries): KitWords {
  const names: Record<string, string> = { ...figures, ...who };
  const fill = (words: string) => words.replace(/\{(\w+)\}/g, (all, name: string) => names[name] ?? all);
  const all = <T,>(part: T): T =>
    (typeof part === "string" ? fill(part) : Array.isArray(part) ? part.map(all) : part && typeof part === "object" ? Object.fromEntries(Object.entries(part).map(([k, v]) => [k, all(v)])) : part) as T;
  return all(json as KitWords);
}

/** A piece's place among the tips, by the words the captions use for it. */
const TIP_FOR: Record<string, string> = { "Instagram or TikTok": "A post", "WhatsApp or a group chat": "A group chat" };
export const tipFor = (places: KitWords["places"], where: string): string | undefined => places.find((p) => p.where === (TIP_FOR[where] ?? where))?.tip;

export function picturesIn(advice: string): Piece[] {
  const named = [...advice.matchAll(/“([^”]+?)[,.]?”/g)].map((m) => m[1]!);
  const found = named.flatMap((name) => PIECES.find((p) => p.name === name && p.set !== "swipe") ?? swipes().find((s) => s.name === name)?.slides[0] ?? []);
  return [...new Set(found)];
}
