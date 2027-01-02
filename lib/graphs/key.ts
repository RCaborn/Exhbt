import { esc, squash } from "./num";
import type { Col, Table } from "./table";
import type { Sentence } from "./text";

/** Keys for columns that hold codes: "read on (1=paper 2=screen)", "0 = no, 1 = yes", "M/F". The words are what a reader is shown. */
const CODE = "[A-Za-z]{1,3}|\\d{1,3}";
const EVERYDAY: [RegExp, Record<string, string>][] = [
  [/^(?:m\/f|f\/m|sex|gender)$/i, { m: "Male", f: "Female" }],
  [/^(?:y\/n|n\/y)$/i, { y: "Yes", n: "No" }],
];

/** The codes and their words in a stretch of text, and where the first of them starts. */
export function keyIn(text: string): { to: Map<string, string>; at: number } | null {
  const s = squash(text),
    to = new Map<string, string>();
  let at = -1;
  const put = (code: string, word: string, i: number) => {
    const w = word
      .replace(/^(?:the|a|an)\s+/i, "")
      .replace(/\s+(?:and|or|,)$/i, "")
      // The bracket of "L1 (home language)" is its own.
      .replace(/(?:[.;,\]]|(?<!\([^()]*)\))+$/, "")
      .trim();
    if (!w || w.length > 40 || !/[A-Za-z]{2}|^\d/.test(w) || to.has(code.toLowerCase())) return;
    to.set(code.toLowerCase(), w);
    if (at < 0) at = i;
  };
  // "1 = paper, 2 = screen", "0: no; 1: yes", "1=paper 2=screen"
  const eq = new RegExp(
    `(?<![\\w.])(${CODE})\\s*[=:]\\s*([A-Za-z](?:[^=:;,()\\]/]|\\([^()]*\\))*?)(?=\\s*(?:[;,)\\]/.]|\\((?![^()]*\\))|\\band\\b|$)|\\s+(?:${CODE})\\s*[=:])`,
    "g",
  );
  for (const m of s.matchAll(eq)) put(m[1]!, m[2]!, m.index);
  // "paper = 1, screen = 2"
  if (to.size < 2) {
    to.clear();
    at = -1;
    for (const m of s.matchAll(/([A-Za-z][A-Za-z' -]{1,30}?)\s*=\s*(\d{1,3})(?![\d.])/g))
      put(m[2]!, m[1]!.replace(/^.*\b(?:and|or|where|key)\s+/i, ""), m.index);
  }
  // "1 is paper and 2 is screen", "0 means no and 1 means yes", "1 for paper and 2 for screen"
  if (to.size < 2) {
    to.clear();
    at = -1;
    for (const m of s.matchAll(
      new RegExp(
        `(?<![\\w.])["'\u201c]?(\\d{1,3}|[A-Z]{1,2})["'\u201d]?\\s+(?:is|means|meant|meaning|for|was|stands for|stood for)\\s+(?:the |a |an )?([a-z][a-z'-]*(?: [a-z][a-z'-]*){0,2}?)(?=\\s*(?:[;,).]|\\band\\b|$))`,
        "g",
      ),
    ))
      put(m[1]!, m[2]!, m.index);
  }
  // "(1 paper, 2 screen)"
  if (to.size < 2) {
    to.clear();
    at = -1;
    const b = /[([]([^)\]]*)[)\]]/.exec(s);
    if (b) {
      const parts = b[1]!.split(/[,;/]/).map((p) => /^\s*(\d{1,2})\s+([A-Za-z][A-Za-z' -]+)$/.exec(p));
      if (parts.length > 1 && parts.every(Boolean)) for (const p of parts) put(p![1]!, p![2]!, b.index);
    }
  }
  return to.size > 1 && at >= 0 ? { to, at } : null;
}
const SCALE = /\b(?:agree|disagree|often|always|never|rarely|sometimes|poor|good|excellent|satisfied|likely|easy|hard|happy|bad|low|high)\b/i;
const codesOf = (c: Col, n: number) => {
  const s = new Map<string, number>();
  for (let i = 0; i < n; i++) {
    const k = codeAt(c, i);
    if (k) s.set(k, (s.get(k) ?? 0) + 1);
    if (s.size > 40) break;
  }
  return s;
};
const codeAt = (c: Col, i: number): string => {
  const raw = (c.raw[i] ?? "").trim().toLowerCase();
  if (!raw || (c.lv && c.lv[i]! < 0) || (c.num && Number.isNaN(c.num[i]!))) return "";
  return c.num ? String(c.num[i]) : raw;
};

/** Where a line says a column's whole name, as the file writes it or with spaces for its joins. */
const saidAt = (c: Col, s: string): number => {
  const parts = squash(c.name.replace(/\([^)]*\)|\[[^\]]*\]/g, " "))
    .split(/[\s_.-]+/)
    .filter(Boolean);
  return parts.join("").length < 3 ? -1 : s.search(new RegExp(`(?<!\\w)${parts.map(esc).join("[\\s_.-]+")}(?!\\w)`, "i"));
};
/** Turns each column of codes into its words, where the heading, the caption, a line under the table or a sentence about the column gives them. */
export function readKeys(t: Table, near: string[], all: Sentence[]): void {
  for (const c of t.cols) {
    if (c.made || !c.raw.length || c.type === "date" || c.type === "order") continue;
    const codes = codesOf(c, t.n);
    if (codes.size < 2 || codes.size > 40 || [...codes.keys()].some((k) => k.length > 3) || [...codes.values()].every((v) => v < 2)) continue;
    const covers = (q: { to: Map<string, string> } | null) => !!q && [...codes.keys()].every((k) => q.to.has(k));
    const bare = squash(c.name.replace(/\([^)]*\)|\[[^\]]*\]/g, " ")),
      own = keyIn(c.name),
      words = bare
        .toLowerCase()
        .split(/[^a-z]+/)
        .filter((w) => w.length > 2 && !/^(?:the|and|for|code)$/.test(w));
    const alike = t.cols.filter(
      (q) =>
        q !== c &&
        !q.made &&
        q.raw.length &&
        q.type !== "date" &&
        q.type !== "order" &&
        [...codesOf(q, t.n).keys()].sort().join() === [...codes.keys()].sort().join(),
    );
    const about = (s: string) =>
      words.some((w) => new RegExp(`\\b${w}`, "i").test(s)) || (!alike.length && /=|\bkey\b|\bcoded?\b|\bmeans?\b|\bstands? for\b/i.test(s));
    let key = covers(own) ? own : null,
      from = "heading";
    // "cond_emp: 1 = employed, 2 = unemployed" is no word on cond_prior, whose own line comes next. A line that says this column's whole name goes first, from
    // that name to the next one's.
    const mine = (s: string): { to: Map<string, string>; at: number } | null => {
        const at = saidAt(c, s);
        if (at < 0) return null;
        const next = Math.min(
            ...t.cols
              .filter((q) => q !== c && !q.made)
              .map((q) => saidAt(q, s.slice(at + 1)))
              .filter((k) => k >= 0),
            s.length,
          ),
          q = keyIn(s.slice(at, at + 1 + next));
        return covers(q) ? q : null;
      },
      others = (s: string): boolean => alike.some((q) => saidAt(q, s) >= 0),
      lines = [...near.map((s) => ["table", s] as const), ...all.map((s) => ["write-up", s.text] as const)];
    if (!key)
      for (const [where, s] of lines) {
        const q = mine(s);
        if (q) {
          key = q;
          from = where;
          break;
        }
      }
    if (!key)
      for (const [where, s] of lines) {
        const q = keyIn(s);
        if (covers(q) && about(s) && !others(s)) {
          key = q;
          from = where;
          break;
        }
      }
    if (!key) {
      const e = EVERYDAY.find(
        ([re, to]) =>
          (re.test(bare) || [...c.name.matchAll(/[A-Za-z]\/[A-Za-z]/g)].some((q) => re.test(q[0]))) && [...codes.keys()].every((k) => to[k]),
      );
      if (e) key = { to: new Map(Object.entries(e[1])), at: -1 };
    }
    if (!key) continue;
    // Marks on a scale are measured. Their words name the ends of it, and an average of them still means something.
    const said = [...codes.keys()].map((k) => key!.to.get(k)!);
    if (new Set(said.map((w) => w.toLowerCase())).size !== said.length || (c.num && codes.size > 2 && said.filter((w) => SCALE.test(w)).length > 1))
      continue;
    const order = [...codes.keys()].sort((a, b) => (c.num ? Number(a) - Number(b) : 0)),
      levels = order.map((k) => {
        const w = key!.to.get(k)!;
        return `${w.charAt(0).toUpperCase()}${w.slice(1)}`;
      });
    c.lv = Int16Array.from({ length: t.n }, (_, i) => order.indexOf(codeAt(c, i)));
    c.levels = levels;
    c.num = undefined;
    c.unit = undefined;
    c.type = "group";
    c.ordered = false;
    c.dp = 0;
    // The heading keeps its place as the column's name. A reader is shown it without the key.
    const plain = squash(
      (from === "heading" && own ? `${c.name.slice(0, own.at).replace(/[([,:;-]\s*$/, "")}` : c.name)
        .replace(/\([^)]*\)|\[[^\]]*\]/g, " ")
        .replace(/\b[A-Za-z]\/[A-Za-z]\b/g, " "),
    )
      .replace(/[([,:;-]+$/, "")
      .trim();
    if (plain && plain !== c.name) c.say = plain;
  }
}
