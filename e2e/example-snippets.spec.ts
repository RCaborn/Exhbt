import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { CV_PROJECT_LINE, demoExhbts, demoNotes, demoOwner } from "../lib/exhbt";
import { findingsOf, plain } from "../lib/exhbt/blocks";
import { EXAMPLES, foundTitle } from "../lib/front/example-graphs";
import { POWER } from "../lib/front/example-story";
import { portfolioHost } from "../lib/hosts";

/**
 * The example person is real and the work is made up (decision 0038), and four pages that search engines may list
 * show it: Home, What is an exhbt, the universities page and the employer guide. A search result's snippet could quote
 * the name beside a made-up project without the note that says it is made up. So each picture of the example, and
 * each other place on those pages that draws the name or the made-up work outside a note, carries Google's
 * data-nosnippet, and the notes stay quotable. It keeps words out of snippets only: the pages stay indexed.
 *
 * Each page is checked as it is drawn and as the server sends it (Google may read either), the second parsed with no
 * script run:
 *  1. data-nosnippet is only on a div, a span or a section, the elements Google honours it on;
 *  2. every text, seen or for screen readers only, that names Alex is inside data-nosnippet or inside one of the page's
 *     notes: the smallest element that holds a note word for word, and only while that element names Alex nowhere but
 *     in the note. A picture's label (read in place of the picture) ends with a note, but it is the picture's own words,
 *     so it never counts as a note;
 *  3. the made-up exhbts' own words (each one's title, summary, opening lines, flowchart steps, findings, chart title
 *     and reflection), the CV line and the skill radar's title are on the page only inside data-nosnippet, and the ones
 *     the page is known to show are found there;
 *  4. [data-portfolio-home] and article[data-exhbt-page], which also draw real people's pages and are the golden
 *     copies' roots, carry none of it and hold none, and each sits inside an element that carries it;
 *  5. the server's HTML marks the same elements as the drawn page;
 *  6. the notes beside the pictures, which say what is made up, are outside data-nosnippet.
 *
 * The new pages (decision 0051) keep the same rules, with today's charts and with the graphs and the story that come with
 * EXHBT_GRAPHS. They draw none of rule 4's pages. Pricing shows the example's address, so it is one of them.
 */

/** The skill radar's title on Home (components/home/SkillsGapExample.tsx), written out here so no component is imported. */
const RADAR_TITLE = "Alex, against a graduate data scientist job";

const FEATURED = demoExhbts[0]!.doc.title;
/** The featured exhbt's summary, which the portfolio home's card shows. Its exhbt page does not. */
const FEATURED_SUMMARY = (demoExhbts[0]!.doc.summary ?? "").trim();
/** The featured exhbt's first finding, which its exhbt page shows. */
const FEATURED_FINDING = plain(findingsOf(demoExhbts[0]!.doc)[0] ?? []).trim();
/**
 * The words checked by rule 3, on every page. The skills, the context line, where and when, the flowchart's details and
 * the chart's labels are left out: they are short enough for ordinary copy to use.
 */
const MADE_UP = [
  ...new Set(
    [
      ...demoExhbts.flatMap(({ doc }) => [
        doc.title,
        doc.summary ?? "",
        ...doc.gap.map((run) => run.t),
        ...doc.flow.map((box) => box.step),
        ...doc.sections.flatMap((s) =>
          s.kind === "findings" ? s.items.map(plain) : s.kind === "reflection" ? [plain(s.text)] : s.kind === "graph" ? [s.chart.title] : [],
        ),
      ]),
      CV_PROJECT_LINE,
      RADAR_TITLE,
      ...EXAMPLES.map(foundTitle),
      ...POWER.steps.flatMap((s) => [s.lead, ...(s.turn ? [s.turn.words] : [])]),
    ]
      .map((words) => words.trim())
      .filter(Boolean),
  ),
];

type Root = "[data-portfolio-home]" | "article[data-exhbt-page]";
type PageCase = {
  path: string;
  /** Of MADE_UP, what the page is known to show. */
  shows: string[];
  /** The golden roots on the page, in order. */
  roots: Root[];
  /** The notes beside the pictures, word for word. */
  notes: string[];
};

const PAGES: PageCase[] = [
  {
    path: "/",
    shows: [FEATURED, FEATURED_SUMMARY, FEATURED_FINDING, CV_PROJECT_LINE, RADAR_TITLE],
    roots: ["[data-portfolio-home]", "article[data-exhbt-page]"],
    notes: [
      "Alex McNeil and the physics degree are real; everything else in the picture is made up.",
      "Alex McNeil is real, but this project and its numbers are made up, so the link to the work is left out.",
      "Alex McNeil and the physics degree are real; the project, skills and numbers are made up.",
      `${portfolioHost(demoOwner.username)} is shown here as an example. Alex McNeil is real, but the projects and numbers are made up.`,
    ],
  },
  {
    path: "/what-is-an-exhbt",
    shows: [FEATURED, FEATURED_FINDING],
    roots: ["article[data-exhbt-page]"],
    notes: ["This one is an example. Alex McNeil is real, but the project and its numbers are made up, so the link to the work is left out."],
  },
  {
    path: "/universities",
    shows: [FEATURED, FEATURED_SUMMARY],
    roots: ["[data-portfolio-home]"],
    notes: [demoNotes.portfolioPicture],
  },
  {
    path: "/how-to-read-an-exhbt",
    shows: [FEATURED, FEATURED_FINDING],
    roots: ["article[data-exhbt-page]"],
    notes: ["The example below is one project from an exhbt. Alex McNeil is real, but the project, its numbers and its checks are made up, so there’s no file to open."],
  },
];

/** The line under every picture on the new pages (ExampleLine, components/front/Alex.tsx). */
const EXAMPLE_LINE = "Example. Only the name and degree are real.";
/** The new pages at their own addresses, then as they are with new graphs on, which only development draws. */
const NEW_PAGES: PageCase[] = [
  { path: "/", shows: [CV_PROJECT_LINE, foundTitle("power-demand"), POWER.steps[0]!.lead], roots: [], notes: [EXAMPLE_LINE] },
  { path: "/what-is-an-exhbt", shows: [...EXAMPLES.map(foundTitle), POWER.title, POWER.steps[0]!.lead], roots: [], notes: [EXAMPLE_LINE] },
  { path: "/how-to-read-an-exhbt", shows: [POWER.title, foundTitle("power-demand"), POWER.steps[0]!.lead], roots: [], notes: [EXAMPLE_LINE] },
  { path: "/pricing", shows: [], roots: [], notes: [EXAMPLE_LINE] },
  { path: "/dev/front/top", shows: [], roots: [], notes: [EXAMPLE_LINE] },
  { path: "/dev/front/home", shows: [CV_PROJECT_LINE, foundTitle("power-demand"), POWER.steps[0]!.lead], roots: [], notes: [EXAMPLE_LINE] },
  { path: "/dev/front/what", shows: [...EXAMPLES.map(foundTitle), POWER.title, POWER.steps[0]!.lead], roots: [], notes: [EXAMPLE_LINE] },
  { path: "/dev/front/how", shows: [POWER.title, foundTitle("power-demand"), POWER.steps[0]!.lead], roots: [], notes: [EXAMPLE_LINE] },
];

type Report = {
  /** Every element that carries data-nosnippet, in order: its tag and first classes. */
  marked: string[];
  /** Rule 1: those that are not a div, a span or a section. */
  wrongTags: string[];
  /** Rule 2: each text that names Alex outside data-nosnippet and outside a note, with the words round it. */
  names: string[];
  /** Rule 3: where each of MADE_UP is, inside data-nosnippet and outside it. */
  madeUp: { words: string; inside: number; outside: string[] }[];
  /** Rule 4. */
  roots: { root: string; carries: boolean; holds: number; wrapped: boolean }[];
  /** Rule 6: how many places hold each note, and how many of them are inside data-nosnippet. */
  notes: { note: string; found: number; inside: number }[];
};

/**
 * Reads a page for the rules above: the page in the browser (`html` null) or the server's HTML, parsed and never run.
 * Run in the browser, so it uses nothing from this file. A script's, a style's or a template's text is never a reader's.
 */
function audit({ html, madeUp, notes }: { html: string | null; madeUp: string[]; notes: string[] }): Report {
  const doc = html === null ? document : new DOMParser().parseFromString(html, "text/html");
  const SKIP = ["SCRIPT", "STYLE", "TEMPLATE", "NOSCRIPT"];
  const NAME = /Alex|McNeil|alex-mcneil/;
  const norm = (s: string) => s.replace(/\s+/g, " ").trim();
  const inside = (el: Element) => el.closest("[data-nosnippet]") !== null;
  const describe = (el: Element) =>
    [el.tagName.toLowerCase(), ...(el.getAttribute("class") ?? "").split(/\s+/).filter(Boolean).slice(0, 3)].join(".");

  // Each element's text as a reader meets it, whitespace collapsed.
  const text = new Map<Element, string>();
  const read = (el: Element): string => {
    let s = "";
    for (const n of el.childNodes) {
      if (n.nodeType === Node.TEXT_NODE) s += (n as Text).data;
      else if (n.nodeType === Node.ELEMENT_NODE && !SKIP.includes(n.nodeName.toUpperCase())) s += read(n as Element);
    }
    text.set(el, norm(s));
    return s;
  };
  read(doc.body);
  /** The innermost elements whose text holds `words`. */
  const holders = (words: string) => [...text.keys()].filter((el) => text.get(el)!.includes(words) && ![...el.children].some((c) => text.get(c)?.includes(words)));

  const marked = [...doc.querySelectorAll("[data-nosnippet]")];

  // Rule 2's notes: the smallest element that holds a note, unless it also names Alex outside the note.
  const noteHolders = notes.flatMap((note) => holders(note).filter((el) => !NAME.test(text.get(el)!.split(note).join(" "))));
  const names: string[] = [];
  const walk = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const el = n.parentElement;
    if (!el || !text.has(el) || !NAME.test((n as Text).data) || inside(el)) continue;
    const label = el.closest("figcaption.sr-only") !== null;
    if (!label && noteHolders.some((h) => h.contains(n))) continue;
    names.push(`${label ? "a picture's label: " : ""}${text.get(el)!.slice(0, 120)}`);
  }

  return {
    marked: marked.map(describe),
    wrongTags: marked.filter((el) => !["DIV", "SPAN", "SECTION"].includes(el.tagName.toUpperCase())).map(describe),
    names,
    madeUp: madeUp.map((words) => {
      const found = holders(words);
      return { words, inside: found.filter(inside).length, outside: found.filter((el) => !inside(el)).map((el) => `${describe(el)}: ${text.get(el)!.slice(0, 120)}`) };
    }),
    roots: [...doc.querySelectorAll("[data-portfolio-home], article[data-exhbt-page]")].map((root) => ({
      root: root.matches("[data-portfolio-home]") ? "[data-portfolio-home]" : "article[data-exhbt-page]",
      carries: root.hasAttribute("data-nosnippet"),
      holds: root.querySelectorAll("[data-nosnippet]").length,
      wrapped: root.parentElement?.closest("[data-nosnippet]") != null,
    })),
    notes: notes.map((note) => {
      const found = holders(note);
      return { note, found: found.length, inside: found.filter(inside).length };
    }),
  };
}

/** Opens a page. The dev server now and then answers 500 while it compiles, so a 500 is tried again, twice at most. */
async function open(page: Page, path: string) {
  for (let tries = 1; ; tries++) {
    const res = await page.goto(path);
    if ((res?.status() ?? 200) < 500 || tries === 3) break;
  }
  await page.waitForLoadState("networkidle");
}

/** The HTML the server sends for a page, as a search engine fetches it, tried again on a 500 as above. */
async function serverHtml(request: APIRequestContext, path: string): Promise<string> {
  for (let tries = 1; ; tries++) {
    const res = await request.get(path);
    if (res.status() < 500 || tries === 3) {
      expect(res.status(), `${path}: the server's answer`).toBe(200);
      return res.text();
    }
  }
}

function expectRules(c: PageCase, where: string, r: Report) {
  const at = `${c.path}, ${where}`;
  expect(r.marked.length, `${at}: something carries data-nosnippet`).toBeGreaterThan(0);
  expect(r.wrongTags, `${at}: data-nosnippet on an element Google does not honour it on`).toEqual([]);
  expect(r.names, `${at}: the name outside data-nosnippet and outside a note`).toEqual([]);
  expect(
    r.madeUp.filter((m) => m.outside.length).map((m) => `${m.words} => ${m.outside.join(" | ")}`),
    `${at}: made-up work outside data-nosnippet`,
  ).toEqual([]);
  expect(
    c.shows.filter((words) => !r.madeUp.some((m) => m.words === words && m.inside)),
    `${at}: shown on the page but not found inside data-nosnippet`,
  ).toEqual([]);
  expect(r.roots, `${at}: the golden roots carry none of it and sit inside it`).toEqual(c.roots.map((root) => ({ root, carries: false, holds: 0, wrapped: true })));
  expect(
    r.notes.filter((n) => !n.found || n.inside).map((n) => `${n.note} (found ${n.found}, inside data-nosnippet ${n.inside})`),
    `${at}: a note that is missing or that a snippet could not quote`,
  ).toEqual([]);
}

for (const [set, pages] of [["off", PAGES], ["on", NEW_PAGES]] as const) for (const c of pages) {
  test(`${set === "on" ? "the new pages, " : ""}${c.path}: the example's own words are kept out of search snippets, and its notes are not`, async ({ page }) => {
    test.setTimeout(180_000);
    const request = page.request;
    for (const part of [`home?switch=${set}`, `start?switch=${set}`, `themes?set=${set}`, "portfolio-kind?kind=page"]) await request.get(`/dev/${part}`, { maxRedirects: 0 });
    const args = { madeUp: MADE_UP, notes: c.notes };
    await open(page, c.path);
    const drawn = await page.evaluate(audit, { ...args, html: null });
    expectRules(c, "as drawn", drawn);

    const html = await serverHtml(request, c.path);
    const sent = await page.evaluate(audit, { ...args, html });
    expectRules(c, "in the server's HTML", sent);
    expect(sent.marked, `${c.path}: the server's HTML marks the elements the drawn page marks`).toEqual(drawn.marked);
  });
}
