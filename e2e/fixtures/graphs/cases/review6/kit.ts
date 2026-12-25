/**
 * A small made-up project from its write-up to both of its pictures, as a reader meets them. Shared by round6-review.mts, by show.mts beside this file and by the script that photographs the same cases.
 * The answers are written by hand the way the model writes them (plan.ts), and the second look calls every line true unless a case says otherwise.
 */
import { askAgain, graphOf, lookAt, planOf } from "@/lib/graphs/graph5";
import { countWords, figure } from "@/components/graphs/draw/figure";
import { fill } from "@/components/graphs/draw/text";
import { layout, speak, type Checked } from "@/components/graphs/draw";

export type Seen1 = { answer?: "true" | "false" | "unsure"; wrong?: string; better?: string };
export type Case = {
  id: string;
  /** Which rule of round six it is about, in a few words. */
  rule: string;
  /** What a student would see is wrong, or what should hold. */
  why: string;
  files: Record<string, string>;
  answer: Record<string, unknown>;
  second?: Record<string, unknown>;
  /** What the second look says of each part; "off" is a run with no second look. */
  look?: Partial<Record<"title" | "shown" | "note" | "tested" | "measure" | "across" | "limit", Seen1>> | "off";
};
const none = { table: "", form: "", x: "", y: [""], by: "" };
export const answerOf = (a: Record<string, unknown>) => ({
  finding: "",
  kind: "dots",
  measure: "",
  across: [],
  acrossName: "",
  rows: [],
  rowIs: "",
  rowsAre: "",
  strong: [],
  limit: { value: "", name: "", on: "" },
  title: "",
  note: { text: "", on: "", at: "" },
  tested: "",
  file: none,
  ...a,
});
/** Rows as "name | value | value". */
export const rowsOf = (...l: string[]) =>
  l.map((t) => {
    const [name, ...values] = t.split("|").map((x) => x.trim());
    return { name: name!, values };
  });
export const table = (head: string, ...rows: string[]) => {
  const h = head.split("|").map((x) => x.trim());
  return [
    `| ${h.join(" | ")} |`,
    `|${h.map(() => "---").join("|")}|`,
    ...rows.map(
      (r) =>
        `| ${r
          .split("|")
          .map((x) => x.trim())
          .join(" | ")} |`,
    ),
  ].join("\n");
};

export type Out = { d: ReturnType<typeof graphOf>; again: string | null };
export async function run(c: Case): Promise<Out> {
  const files = Object.entries(c.files).map(([name, s]) => ({ name, bytes: new TextEncoder().encode(s) })) as Parameters<typeof planOf>[0];
  const { paper } = await planOf(files),
    a = answerOf(c.answer),
    b = c.second ? answerOf(c.second) : undefined;
  paper.looks = c.look !== "off";
  const again = askAgain(a, paper),
    ask = c.look === "off" ? null : lookAt(paper, a, b),
    over = c.look === "off" ? {} : (c.look ?? {});
  const looked = ask
    ? {
        lines: ask.lines.map((l, i) => ({
          line: i + 1,
          check: "",
          answer: "true",
          wrong: "",
          better: "",
          ...((over as Record<string, Seen1>)[l.part] ?? {}),
        })),
      }
    : undefined;
  return { d: graphOf(paper.m, paper, a, b, looked), again };
}

const undone = (s: string) =>
    s
      .replace(/<[^>]+>/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/\u00a0/g, " ")
      .replace(/\s+/g, " ")
      .trim(),
  part = (s: string, re: RegExp) => [...s.matchAll(re)].map((m) => undone(m[1]!)).filter(Boolean);
export const title = (g?: Checked) => (g ? fill(g.recipe.title, g.recipe) : "");
/** The words on the drawing, one by one, without the numbers of its scales. */
export const words = (g: Checked, w = 720) =>
  [...figure(g, [w]).html.matchAll(/<text\b([^>]*)>([\s\S]*?)<\/text>/g)]
    .filter((m) => !/gx-tk/.test(m[1]!))
    .map((m) => undone(m[2]!))
    .filter(Boolean);
export const scaleOf = (g: Checked, w = 720) =>
  [...layout(g, w).svg.matchAll(/<text\b([^>]*)>([\s\S]*?)<\/text>/g)].filter((m) => /gx-tk/.test(m[1]!)).map((m) => undone(m[2]!));
/** The lines in view under the picture, those over it, and those behind the press. */
export const under = (g: Checked, w = 720) => part(figure(g, [w]).html, /<figcaption[^>]*>([\s\S]*?)<details/g).join(" ");
export const over1 = (g: Checked, w = 720) => part(figure(g, [w]).html, /<p class="gx-each">([\s\S]*?)<\/p>/g).join(" ");
export const press = (g: Checked, w = 720) => part(figure(g, [w]).html, /<li>([\s\S]*?)<\/li>/g);
export const table1 = (g: Checked) =>
  (/<table[\s\S]*?<\/table>/.exec(figure(g, [720]).html)?.[0] ?? "")
    .replace(/<\/t[hd]>\s*(?=<t[hd])/g, " | ")
    .replace(/<\/tr>/g, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .trim();
export const spoken = (g: Checked) => undone(speak(g));
export const inView = (g: Checked, w = 720) =>
  countWords(
    figure(g, [w])
      .html.replace(/<ul>[\s\S]*?<\/ul>/g, " ")
      .replace(/<div class="gx-sr">[\s\S]*$/, " "),
  );
/** The names a press gives the dark marks, and the light and the grey ones. */
export function shades(g: Checked, w = 720): { strong: string[]; soft: string[]; quiet: string[] } {
  const h = layout(g, w).hits,
    of = (s: string) => [
      ...new Set(
        h.shade.flatMap((q, k) =>
          q === s
            ? [
                h
                  .read(k)
                  .rows.map((r) => r.text)
                  .join(", ") || h.read(k).title,
              ]
            : [],
        ),
      ),
    ];
  return { strong: of("strong"), soft: of("soft"), quiet: of("quiet") };
}
/** What a reader comes to, in the order they meet it. */
export function report(g: Checked, w = 720): string[] {
  return [
    `title : ${title(g)}`,
    ...(over1(g, w) ? [`marks : ${over1(g, w)}`] : []),
    `on it : ${words(g, w).join(" | ")}`,
    `scale : ${scaleOf(g, w).join(" ")}`,
    ...(under(g, w) ? [`under : ${under(g, w)}`] : []),
    ...press(g, w).map((t) => `press : ${t}`),
    `words : ${inView(g, w)}`,
  ];
}
