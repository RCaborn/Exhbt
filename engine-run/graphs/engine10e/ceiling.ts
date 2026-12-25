import { squash } from "./num";
import { wentPast } from "./gates";
import type { Copied } from "./plan";

/**
 * A limit is a line and never the finding. "Largest reading 71 dB" beside "Legal limit 65 dB" came out as two dots with the limit dark, as though the law had been measured.
 * The row that is a limit, a target or a recommended amount goes across the picture as a line, and what was measured is the mark. The average of everybody else, or
 * last year's figure, is one too where the title says that something went past it.
 */
const NOUN =
    "(?:limit(?: value)?|target(?: (?:time|speed|score|weight|temperature|level|value|dose|rate|figure|intake|pH))?|threshold|guideline(?: value)?|(?:legal|price|pay|rent|spending|budget|emissions?) ceiling|cut-?off|pass mark|allowance|requirement|benchmark|quota|(?:safe|alarm|action|warning|trigger) level|(?:legal|statutory|safe|permitted|recommended|allowed|regulation|regulations|regs|WHO|EU|UK|NHS) (?:maximum|minimum|max|min)|(?:minimum|living) wage)",
  /** "Limit, set by the council", "Target (2 a day)", "Threshold for action", "Guideline". */ FIRST = new RegExp(
    `^(?:the |its |our |their )?${NOUN}(?:$|\\s*[,(:]|\\s+(?:of|for|in|set|from|by|to)\\b)`,
    "i",
  ),
  /** "Legal limit", "WHO guideline", "Recommended daily limit". */ LAST = new RegExp(
    `^(?:[\\p{L}\\d'\u2019/.-]+ ){1,4}${NOUN}(?:\\s*[,(].*)?$`,
    "iu",
  ),
  /** "Maximum allowed", "Allowed daily dose", "Recommended (NHS)". "Recommended by a friend" and "Allowed in class" are groups. */ GIVEN =
    new RegExp(
      `^(?:the )?(?:(?:max(?:imum)?|min(?:imum)?|least|most) (?:legally )?${"(?:recommended|allowed|allowable|permitted|permissible|required)"}|${"(?:recommended|allowed|allowable|permitted|permissible|required)"} (?:(?:daily|weekly|hourly|annual|yearly|safe|legal|total) )*(?:max(?:imum)?|min(?:imum)?|amount|dose|intake|level|value|exposure|concentration|weight|load|speed|temperature|time|hours|sleep|range|figure|rate|score|depth|distance|width|height))(?:\\s*[,(].*)?$`,
      "i",
    ),
  /** The bare word stands for an amount only where the title goes past it, or falls short of it. */ BARE =
    /^(?:the )?(?:recommended|allowed|permitted|required)(?:\s*[,(].*)?$/i,
  AGAINST =
    /\b(?:than|above|below|over|under|past|beyond|exceed\w*|twice|times|within|short of|met|meets?)(?: what (?:is|was)|(?: the)?(?: \w+)?) (?:recommended|allowed|permitted|required)\b/i,
  /** Shots "on target", homes "without a limit", the street "after the new limit": groups of things, and no line. */ GROUP =
    /\b(?:on|off|under|over|above|below|past|within|without|with|no|not|hit|met|missed|beat|before|after|new|old|time|given|set a)\b/i,
  AVERAGE =
    /^(?:the )?(?:(?:national|uk|england|english|scottish|welsh|british|regional|county|city|global|world|european|eu|industry|sector|school|class|overall|usual|long[- ]term) )+(?:average|mean|norm|figure|rate)\b|^(?:average|mean) (?:for|of|across|in) (?:all|every|the (?:country|class|county|region|uk))\b|^last (?:year|season|term|month)(?:['\u2019]s)?(?: \w+)?$|^(?:the )?year before$/i,
  /** Past it, either way. */ BEYOND =
    /\b(?:above|below|over|under|beat|beats|past|passed|higher than|lower than|more than|less than|fewer than|better than|worse than|exceed\w*|topped|ahead of|behind)\b[^,;]*\b(?:average|norm|mean|figure|rate|last (?:year|season|term|month))\b/i;
const NAMED = new RegExp(`\\b(?:${GROUP.source.slice(5, -3)}) (?:the |a |an |any )?(?:[\\w-]+ )?${NOUN}s?\\b`, "i");
export const isLimit = (name: string, title: string): boolean => {
  const n = squash(name);
  if (FIRST.test(n) || GIVEN.test(n) || (BARE.test(n) && AGAINST.test(title))) return true;
  if (LAST.test(n)) return !GROUP.test(n.replace(new RegExp(`${NOUN}.*$`, "i"), ""));
  return AVERAGE.test(n) && (BEYOND.test(title) || (wentPast(title) && /\b(?:average|norm|last (?:year|season|term|month))\b/i.test(title)));
};
/** The same numbers with the one that is a limit taken out of the rows and drawn as a line. As it was where no row is one, two are, or the picture has a line already. */
export function limitApart(p: Copied): Copied {
  if (p.kind !== "dots" || p.limit || p.rows.length < 2 || p.across.length > 1) return p;
  const at = p.rows.flatMap((r, i) => (isLimit(r.name, p.title) ? [i] : [])),
    row = p.rows[at[0]!],
    c = row?.cells[0];
  // Beside "No limit" or "Before the limit", a limit is one of the things compared.
  if (at.length !== 1 || !row || !c || p.rows.some((r) => !r.cells[0] || (r !== row && NAMED.test(r.name)))) return p;
  const rows = p.rows.filter((_, i) => i !== at[0]),
    strong = p.strong.filter((n) => n !== row.name && rows.some((r) => r.name === n)),
    { note, ...rest } = p;
  return {
    ...rest,
    rows,
    strong: strong.length ? strong : rows.length === 1 ? [rows[0]!.name] : [],
    limit: { v: c.v, text: c.text, name: row.name, on: "values" },
    ...(note && note.on !== row.name ? { note } : {}),
  };
}
