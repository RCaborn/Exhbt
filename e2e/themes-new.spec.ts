import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { ENTITLEMENTS, planFeatures, type Plan } from "../lib/entitlements";
import { canUseTheme, NOT_A_LOOK } from "../lib/plan-rules";
import { NEW_THEMES, themeAllowance, themeById, themeFor, THEMES_IN } from "../lib/every-theme";
import { contrastPairs, contrastRatio, DEFAULT_THEME, mix, planForTheme, PORTFOLIO_THEMES, redressed, themeAllowedOn, type PortfolioTheme, type ThemeSet } from "../lib/portfolio-themes";
import { putOnNew } from "../lib/start-page";
import { isNewAccount, setsOffered, THEMES_FROM, themesNow } from "../lib/themes-switch";
import { themeVarNames } from "../lib/theme-vars";
import { asCode, newThemes, OUT, PAINTS, read } from "../scripts/new-themes";
import { lookFonts } from "./fixtures/look-fonts";

/*
 * The eight new themes (decision 0047), from their definitions: who gets which, the switch, every pair of colours that
 * meet on screen and on paper, and what each sets. No page is opened. The earlier looks are e2e/themes-frozen.spec.ts,
 * and the pages themselves are e2e/themes-pages.spec.ts.
 */

const PLANS: Plan[] = ["free", "premium", "max", "institutional"];
const SETS: ThemeSet[] = ["new", "earlier"];
const SHAPES = ["disc", "ring", "cross", "saltire", "diamond", "square", "stroke", "slash", "tri", "tridown"];
const styleOf = (t: PortfolioTheme) => lookFonts.themeStyle(t) as Record<string, string>;

test.describe("Who gets which", () => {
  test("the new eight by plan: Exhbt for everyone, three more on Premium, all on Max and at universities", () => {
    const open = (plan: Plan) => NEW_THEMES.filter((t) => themeAllowedOn(plan, t)).map((t) => t.id);
    expect(open("free")).toEqual(["exhbt2"]);
    expect(open("premium")).toEqual(["exhbt2", "plate", "field", "drawing"]);
    expect(open("max")).toEqual(["exhbt2", "plate", "field", "drawing", "night2", "ledger2", "logbook", "gallery"]);
    expect(open("institutional")).toEqual(open("max"));
  });

  test("both sets hold the number of looks each plan is sold with (lib/entitlements.ts)", () => {
    for (const set of SETS) {
      for (const plan of PLANS) {
        const n = ENTITLEMENTS[plan].portfolioThemes;
        expect(themeAllowance(plan, set), `${set} on ${plan}`).toBe(n === "all" ? THEMES_IN[set].length : n);
      }
    }
  });

  test("the order of a list decides nothing: turned round and shuffled, every plan has the same looks", () => {
    for (const set of SETS) {
      const list = THEMES_IN[set] as PortfolioTheme[];
      const before = [...list];
      const answers = () => Object.fromEntries(PLANS.map((plan) => [plan, { n: themeAllowance(plan, set), has: before.filter((t) => themeAllowedOn(plan, t)).map((t) => t.id), opens: before.map((t) => planForTheme(t)), shows: before.map((t) => themeFor({ themeId: t.id }, plan).id) }]));
      const said = answers();
      try {
        for (const order of [[...before].reverse(), [3, 0, 6, 1, 7, 4, 2, 5].map((i) => before[i]!)]) {
          list.splice(0, list.length, ...order);
          expect(answers()).toEqual(said);
        }
      } finally {
        list.splice(0, list.length, ...before);
      }
    }
  });

  test("a plan that drops shows the new Exhbt for a new theme and today's for an earlier one, and the choice comes back with the plan", () => {
    for (const t of NEW_THEMES) {
      const stored = { themeId: t.id };
      expect(themeFor(stored, "max").id).toBe(t.id);
      expect(themeFor(stored, "free").id).toBe("exhbt2");
      expect(themeFor(stored, "premium").id).toBe(t.plan === "max" ? "exhbt2" : t.id);
      expect(stored.themeId).toBe(t.id);
    }
    expect(themeFor({ themeId: "bloom-mint" }, "premium")).toBe(DEFAULT_THEME);
    for (const nothing of [null, "", undefined, "no-such-theme"]) expect(themeFor({ themeId: nothing }, "max")).toBe(DEFAULT_THEME);
  });

  test("eight ids no earlier look has ever had, each found by its id, each with a round picture and six words at most", () => {
    expect(new Set(NEW_THEMES.map((t) => t.id)).size).toBe(8);
    for (const t of NEW_THEMES) {
      expect(PORTFOLIO_THEMES.some((e) => e.look === t.look)).toBe(false);
      expect(themeById(t.id)).toBe(t);
      expect(t.id.length).toBeLessThanOrEqual(40);
      expect(t.photo).toBe("round");
      expect(t.blurb.split(/\s+/).length, t.blurb).toBeLessThanOrEqual(6);
      expect(t.blurb).toMatch(/^[A-Z][^.]*\.$/);
    }
  });
});

test.describe("The switch", () => {
  const live = (variable: string | undefined, from = "") => themesNow({ variable, from, production: true });

  test("only \"on\" is on, and the day is the one they started for everyone", () => {
    for (const said of [undefined, "", "off", "ON", "true", "1", "on "]) expect(live(said).on, String(said)).toBe(false);
    expect(live("on")).toEqual({ on: true, from: "" });
    expect(THEMES_FROM).toBe("2026-12-24");
  });

  test("the development cookie stands in for the variable and the day, and never in production", () => {
    const now = (devCookie: string, production = false) => themesNow({ variable: undefined, from: "", production, devCookie });
    expect(now("on")).toEqual({ on: true, from: "" });
    expect(now("on 2020-01-01")).toEqual({ on: true, from: "2020-01-01" });
    expect(now("off").on).toBe(false);
    expect(now("on 2020-01-01", true)).toEqual({ on: false, from: "" });
  });

  test("a new account is one made on or after the day; with no day, or no date, it is an existing one", () => {
    expect(isNewAccount("2027-01-31T00:00:00.000Z", "2027-01-31")).toBe(true);
    expect(isNewAccount("2027-01-30T23:59:59.999Z", "2027-01-31")).toBe(false);
    // As Postgres writes it.
    expect(isNewAccount("2027-02-01T09:12:44.12345+00:00", "2027-01-31")).toBe(true);
    expect(isNewAccount("2030-01-01T00:00:00.000Z", "")).toBe(false);
    expect(isNewAccount(null, "2027-01-31")).toBe(false);
  });

  test("off, everyone is offered the earlier looks; on, the new eight, and an existing account the earlier looks after them", () => {
    const made = "2027-02-01T00:00:00.000Z";
    expect(setsOffered({ on: false, from: "2027-01-31" }, made)).toEqual(["earlier"]);
    expect(setsOffered({ on: true, from: "2027-01-31" }, made)).toEqual(["new"]);
    expect(setsOffered({ on: true, from: "2027-01-31" }, "2026-12-01T00:00:00.000Z")).toEqual(["new", "earlier"]);
    expect(setsOffered({ on: true, from: "" }, made)).toEqual(["new", "earlier"]);
  });

  test("a new account's page is put on the new Exhbt, and nothing the store does can stop the project being made", async () => {
    const on = { on: true, from: "2027-01-31" };
    const profile = (themeId: string | null = null) => async () => ({ createdAt: "2027-02-01T00:00:00.000Z", themeId });
    const wrote: string[] = [];
    const store = { getOwnPortfolioProfile: profile(), listExhbts: async () => [] as unknown[], updatePortfolioProfile: async (_: string, p: { themeId: string }) => void wrote.push(p.themeId) };
    await putOnNew(store, "u", on);
    expect(wrote).toEqual(["exhbt2"]);
    // Nothing to start: the switch off, an account from before, a look already picked, a project already made.
    await putOnNew(store, "u", { ...on, on: false });
    await putOnNew(store, "u", { on: true, from: "2028-01-01" });
    await putOnNew({ ...store, getOwnPortfolioProfile: profile("mono") }, "u", on);
    await putOnNew({ ...store, listExhbts: async () => [{}] }, "u", on);
    expect(wrote).toEqual(["exhbt2"]);
    // Each thing it asks of the store failing in turn: it says so in the log and comes back, so the caller goes on.
    const fails = async () => {
      throw new Error("the store is down");
    };
    const said: unknown[] = [];
    const log = console.error;
    console.error = (...a: unknown[]) => void said.push(a.join(" "));
    try {
      for (const broken of [{ updatePortfolioProfile: fails }, { getOwnPortfolioProfile: fails }, { listExhbts: fails }]) await putOnNew({ ...store, ...broken }, "u", on);
    } finally {
      console.error = log;
    }
    expect(said).toHaveLength(3);
    expect(said[0]).toContain("the store is down");
  });

  test("off, no plan can choose a new theme; on, the plan decides, and a new account can't choose an earlier look", () => {
    const refused = { ok: false, reason: NOT_A_LOOK };
    for (const t of NEW_THEMES) for (const plan of PLANS) expect(canUseTheme(plan, t)).toEqual(refused);
    const night = themeById("night2")!;
    expect(canUseTheme("max", night, ["new"])).toEqual({ ok: true });
    expect(canUseTheme("premium", night, ["new", "earlier"])).toEqual({ ok: false, reason: "The Night look comes with Max.", upgradeTo: "max" });
    expect(canUseTheme("free", themeById("plate")!, ["new"])).toMatchObject({ ok: false, upgradeTo: "premium" });
    expect(canUseTheme("max", DEFAULT_THEME, ["new"])).toEqual(refused);
    expect(canUseTheme("free", DEFAULT_THEME, ["new", "earlier"])).toEqual({ ok: true });
  });

  test("on, Max's list drops \"in every colour\", and no other line of any plan changes", () => {
    for (const plan of ["free", "premium", "max"] as const) {
      expect(planFeatures(plan, { newThemes: true })).toEqual(planFeatures(plan).map((l) => l.replace(", in every colour", "")));
    }
    expect(planFeatures("max", { newThemes: true })).toContain("Every look for your exhbt");
  });
});

/* ---------- Colours ---------- */

type Pair = { label: string; fg: string; bg: string; min: number };

/** A see-through colour laid over a solid one, as #rrggbb. */
function over(tint: string, back: string): string {
  const [r, g, b, a = 1] = tint.match(/[\d.]+/g)!.map(Number) as [number, number, number, number?];
  const hex = `#${[r, g, b].map((n) => n.toString(16).padStart(2, "0")).join("")}`;
  return mix(back, hex, a);
}

/** The pairs only a new theme has: marks, notes, glass and the focus ring (final/PLAN.md, "What gets checked"). */
function ownPairs(t: PortfolioTheme): Pair[] {
  const p = t.palette, v = t.parts!.vars;
  // Gallery hangs its graphs and their keys on white, so its marks never sit on the wall.
  const page = t.id === "gallery" ? p.figure : p.ground;
  const many = v["--pf-many-colour"], finding = v["--pf-finding-colour"];
  const behind = { ground: p.ground, graph: p.figure, finding, many, "strongest mark": v["--pf-outlier-colour"], "main button": p.action };
  return [
    { label: "the many on the graph", fg: many, bg: p.figure, min: 3 },
    { label: "the many beside words on the page", fg: many, bg: page, min: 3 },
    { label: "the finding on the graph", fg: finding, bg: p.figure, min: 4.5 },
    { label: "the finding against the many", fg: finding, bg: many, min: 3 },
    { label: "a crowded mark on the graph", fg: v["--pf-crowd-colour"], bg: p.figure, min: 3 },
    { label: "the missed on the graph", fg: v["--pf-missed-colour"], bg: p.figure, min: 3 },
    { label: "the missed beside words on the page", fg: v["--pf-missed-colour"], bg: page, min: 3 },
    { label: "a value that went badly wrong", fg: v["--pf-outlier-colour"], bg: p.figure, min: 4.5 },
    { label: "the result's line", fg: v["--pf-result-line-colour"], bg: p.figure, min: 4.5 },
    { label: "a guide line", fg: v["--pf-guide-colour"], bg: p.figure, min: 3 },
    { label: "axis lines and ticks", fg: v["--pf-axis-colour"], bg: p.figure, min: 3 },
    { label: "notes on the graph", fg: p.ink, bg: p.figure, min: 7 },
    { label: "names of areas on the graph", fg: p.heading, bg: p.figure, min: 4.5 },
    { label: "the focus ring on the ground", fg: v["--pf-focus"], bg: p.ground, min: 3 },
    { label: "the focus ring on the graph", fg: v["--pf-focus"], bg: p.figure, min: 3 },
    { label: "words on solid glass", fg: p.ink, bg: v["--pf-glass-solid"], min: 4.5 },
    { label: "quiet words on solid glass", fg: p.soft, bg: v["--pf-glass-solid"], min: 4.5 },
    ...(["--pf-glass-tint", "--pf-readout-ground"] as const).flatMap((glass) =>
      Object.entries(behind).flatMap(([what, back]) => [
        { label: `words on ${glass} over the ${what}`, fg: p.ink, bg: over(v[glass], back), min: 4.5 },
        { label: `quiet words on ${glass} over the ${what}`, fg: p.soft, bg: over(v[glass], back), min: 4.5 },
      ]),
    ),
  ];
}

const short = (pairs: Pair[]) => pairs.map((p) => ({ ...p, ratio: contrastRatio(p.fg, p.bg) })).filter((p) => p.ratio < p.min).map((p) => `${p.label}: ${p.ratio.toFixed(2)} of ${p.min}`);

/**
 * The one exception. Exhbt's many are the brand's #3dcc9f, 2.03 on white, settled on 22 Dec 2026: darker greens reached 3:1
 * and hid the finding in the crowd. The finding is told apart by size and shade, every value is printed in ink, and a
 * reader who asks for more contrast, and paper, get the firmer pair, which has no exception.
 */
const EXHBT_AT_REST = ["the many on the graph: 2.03 of 3", "the many beside words on the page: 2.03 of 3", "the finding against the many: 2.79 of 3"];

test.describe("Every pair of colours that meet", () => {
  for (const t of NEW_THEMES) {
    test(`${t.id}, on screen`, () => {
      expect(short(contrastPairs(t))).toEqual([]);
      expect(short(ownPairs(t))).toEqual(t.id === "exhbt2" ? EXHBT_AT_REST : []);
    });
    test(`${t.id}, on paper`, () => {
      const paper = redressed(t, "paper");
      expect(paper.palette.ground, "paper prints white").toBe("#ffffff");
      expect(short(contrastPairs(paper))).toEqual([]);
      // Nothing floats on paper, so glass has nothing to answer for there.
      expect(short(ownPairs(paper).filter((p) => !p.label.includes("glass") && !p.label.includes("readout")))).toEqual([]);
    });
  }

  test("exhbt2, for a reader who asks for more contrast: every pair, with no exception", () => {
    const firm = redressed(NEW_THEMES[0]!, "contrast");
    expect(short([...contrastPairs(firm), ...ownPairs(firm)])).toEqual([]);
  });

  test("the finding is larger than the many in every theme, so it is never told apart by hue alone", () => {
    for (const t of NEW_THEMES) {
      const v = t.parts!.vars;
      expect(Number(v["--pf-finding-size"]) / Number(v["--pf-many-size"]), t.id).toBeGreaterThan(1.1);
    }
  });

  for (const paint of Object.keys(PAINTS) as (keyof typeof PAINTS)[]) {
    test(`Gallery in ${paint}: every pair, on screen and on paper`, () => {
      const { source, layout } = read();
      const entry = newThemes(source, layout, paint).find((e) => e.id === "gallery")!;
      const gallery = { ...themeById("gallery")!, palette: entry.palette, parts: entry } as PortfolioTheme;
      expect(short([...contrastPairs(gallery), ...ownPairs(gallery)])).toEqual([]);
      const paper = redressed(gallery, "paper");
      expect(short([...contrastPairs(paper), ...ownPairs(paper).filter((p) => !p.label.includes("glass") && !p.label.includes("readout"))])).toEqual([]);
    });
  }
});

/* ---------- What each sets ---------- */

test.describe("What a theme sets", () => {
  test("the written file is what the script makes of the design today", () => {
    const { source, layout } = read();
    expect(readFileSync(OUT, "utf8"), "run npx tsx scripts/new-themes.ts").toBe(asCode(newThemes(source, layout)));
  });

  for (const t of NEW_THEMES) {
    test(`${t.id}: every variable an earlier look sets, and every one of its own, with a value`, () => {
      const style = styleOf(t);
      const names = [...Object.keys(styleOf(DEFAULT_THEME)), ...themeVarNames()];
      expect(names.filter((n) => !style[n])).toEqual([]);
      expect(Object.keys(style).filter((n) => !names.includes(n) && !n.startsWith("--g-"))).toEqual([]);
      for (const part of ["many", "crowd", "missed", "finding", "outlier"]) expect(SHAPES).toContain(style[`--pf-${part}-shape`]);
      for (const n of Object.keys(style)) expect(style[n], n).not.toMatch(/undefined|NaN|[;{}<]/);
    });
  }

  test("the graph engine's names take the theme's marks, and an earlier look sets none", () => {
    const night = styleOf(themeById("night2")!);
    expect(night).toMatchObject({ "--g-ground": "#0c111f", "--g-soft": "#927338", "--g-strong": "#ffd27a", "--g-quiet": "#56607f", "--g-dot": "1.64px", "--g-focus": "#f3f0e7", "--g-frame": "transparent" });
    expect(styleOf(themeById("drawing")!)).toMatchObject({ "--g-soft-shape": "cross", "--g-strong-shape": "diamond", "--g-quiet-shape": "disc", "--g-cap": "butt", "--g-guide-dash": "14 3 2 3", "--g-frame": "#0c1730" });
    for (const t of PORTFOLIO_THEMES) expect(Object.keys(styleOf(t)).filter((n) => n.startsWith("--g-"))).toEqual([]);
  });

  test("paper: each theme's own rule, with only what changes, and the marks a graph draws change with it", () => {
    for (const t of NEW_THEMES) {
      const rule = lookFonts.printStyle(t)!;
      const print = rule.match(/@media print\{\[data-look="([a-z0-9]+)"\]\{([^}]*)\}\}$/)!;
      expect(print[1]).toBe(t.id);
      const was = styleOf(t);
      for (const d of print[2]!.split(";").filter(Boolean)) {
        const [, name, value] = d.match(/^(--[a-z0-9-]+):(.+) !important$/)!;
        expect(was[name!], `${t.id} ${name}`).not.toBe(value);
      }
      expect(rule.includes("prefers-contrast"), t.id).toBe(t.id === "exhbt2");
    }
    const night = lookFonts.printStyle(themeById("night2")!)!;
    for (const d of ["--pf-ground:#ffffff", "--g-ground:#ffffff", "--g-strong:#593a00", "--pf-finding-glow:0", "--pf-scheme:light", "--chart-wash:#efeae0"]) expect(night).toContain(`${d} !important`);
    const exhbt = lookFonts.printStyle(NEW_THEMES[0]!)!;
    for (const media of ["prefers-contrast:more", "print"]) {
      const part = exhbt.split("@media").find((r) => r.includes(media));
      for (const d of ["--g-soft:#179274", "--g-strong:#0e0f12", "--pf-many-colour:#179274", "--pf-finding-colour:#0e0f12"]) expect(part).toContain(`${d} !important`);
    }
  });
});
