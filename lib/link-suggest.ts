import { usernameClaimProblem, usernameProblem } from "@/lib/hosts";
import { LINK_NAMES_MAX } from "@/lib/start-types";

/**
 * The link a person's name could give them: `alexmorgan` in alexmorgan.exhbt.co.uk. Plain functions, safe on the server
 * and in the browser. Nothing here says a link is free: only the server knows that, once it has been asked.
 */

/** The longest link lib/hosts.ts accepts (USERNAME_RE: 3 to 30 characters). */
export const LINK_MAX = 30;

/** A first name and a surname are run together as the first suggestion up to this many characters. */
const RUN_TOGETHER_MAX = 15;

/** What the person typed, tidied for the page: spaces collapsed, nothing a keyboard can't type, at most `max` characters. */
export function tidyName(typed: string, max: number): string {
  return typed.replace(/\s+/g, " ").replace(/\p{Cc}/gu, "").trimStart().slice(0, max);
}

/** Whether there is anything to see in it. Some characters have no width, and a name made of those would be an empty page's. */
export const isSeen = (typed: string): boolean => /[^\p{C}\p{Z}]/u.test(typed);

/** Latin letters that don't come apart into a letter and an accent, spelt as English usually writes them. */
const SPELL: Record<string, string> = { "ł": "l", "ø": "o", "đ": "d", "ð": "d", "ß": "ss", "æ": "ae", "œ": "oe", "þ": "th", "ı": "i" };

/** Lower case, with accents and apostrophes dropped and ł, ø, ß and the like spelt out. */
export const plainLetters = (s: string): string =>
  s
    .toLowerCase()
    .replace(/[łøđðßæœþı]/g, (c) => SPELL[c] ?? c)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/['\u2018\u2019]/g, "");

/**
 * The name part of the address a typed name would give: plain letters, anything else between words one hyphen, at most
 * 30 characters (cut at a hyphen where it can). "Priya Shah" gives "priya-shah", "Siobhán O'Brien" gives
 * "siobhan-obrien", "Zoë Ćwikła" gives "zoe-cwikla".
 */
export function addressPart(name: string): string {
  const s = plainLetters(name)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (s.length <= LINK_MAX) return s;
  const cut = s.slice(0, LINK_MAX);
  // A cut that falls between two words keeps every word it has room for.
  if (s[LINK_MAX] === "-") return cut;
  const at = cut.lastIndexOf("-");
  return (at >= LINK_MAX / 2 ? cut.slice(0, at) : cut).replace(/-+$/, "");
}

/**
 * Where a typed name stands. `address` is set only when it could be claimed (usernameClaimProblem: the shape, single
 * hyphens, not a reserved or a protected name); otherwise `why` says, in a few words, what the address needs.
 */
export type NameState = { name: string; address: string | null; why: string | null };

export function nameState(typed: string, max: number): NameState {
  const name = tidyName(typed, max).trim();
  if (!name) return { name: "", address: null, why: null };
  const part = addressPart(name);
  if (!part) return { name, address: null, why: "An address uses the letters a to z, numbers and hyphens." };
  if (part.length < 3) return { name, address: null, why: "An address needs at least three letters or numbers." };
  if (usernameProblem(part)) return { name, address: null, why: "That one is kept for Exhbt itself. Try your full name." };
  if (usernameClaimProblem(part)) return { name, address: null, why: "That one is reserved. Try your full name." };
  return { name, address: part, why: null };
}

/**
 * The link field as it is typed: plain letters; spaces, dots and underscores a hyphen; anything else dropped; never two
 * hyphens together, one at the start, or more than 30 characters. A hyphen at the end stays while they type.
 */
export const tidyLink = (typed: string): string =>
  plainLetters(typed)
    .replace(/[\s._]+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-{2,}/g, "-")
    .replace(/^-/, "")
    .slice(0, LINK_MAX);

/** What is wrong with a tidied link's shape, for the line under the field, or null. */
export function linkShape(link: string): string | null {
  if (link.length < 3) return "A link needs at least 3 characters.";
  if (link.endsWith("-")) return "A link can’t end with a hyphen.";
  return null;
}

export type LinkIdeas = {
  /** In the order to fill the field with: the first the server says is free goes in. */
  names: string[];
  /** Their first name by itself. Only ever offered as a chip, since the short names would go in days. */
  chip: string | null;
};

/**
 * Links a name could have. First name and surname run together lead when that is 15 characters or fewer; a longer name
 * leads with the shortest that still holds the surname. Then the first name with the subject they typed or the year they
 * finish. Every one could be claimed (usernameClaimProblem), and none has a bare number added: "alex2" tells someone
 * they came second. A name with no Latin letters gives none, since a wrong spelling of it is worse than an empty field.
 */
export function suggestLinks(name: string, extras: { subject?: string; year?: string } = {}): LinkIdeas {
  const words = name.split(/\s+/).map(addressPart).filter(Boolean);
  const first = words[0];
  if (!first) return { names: [], chip: null };
  const last = words.length > 1 ? words[words.length - 1]! : "";
  const subject = addressPart((extras.subject ?? "").trim().split(/\s+/)[0] ?? "");
  const year = /^\d\d(\d\d)$/.exec((extras.year ?? "").trim())?.[1];

  const whole = first + last;
  const surnamed = last ? [whole, `${first}-${last}`, first[0] + last, last] : [];
  if (whole.length > RUN_TOGETHER_MAX) surnamed.sort((a, b) => a.length - b.length);
  const others = [subject && `${first}-${subject}`, year && `${first}-${year}`, last && first + last[0]];

  const can = (n: string | undefined): n is string => !!n && !usernameClaimProblem(n);
  return { names: [...new Set([...surnamed, ...others].filter(can))].filter((n) => n !== first), chip: can(first) ? first : null };
}

/** The names to ask the server about when the link screen opens: the likeliest to fill the field, and the chip. */
export const linksToCheck = ({ names, chip }: LinkIdeas): string[] => [...names.slice(0, LINK_NAMES_MAX - (chip ? 1 : 0)), ...(chip ? [chip] : [])];
