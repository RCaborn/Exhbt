import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { planFeatures, type Plan } from "../lib/entitlements";
import { canUseTheme } from "../lib/plan-rules";
import { themeAllowance, themeById, themeFor } from "../lib/every-theme";
import { ALL_THEMES, contrastPairs, LEGACY_IDS, PORTFOLIO_THEMES, planForTheme, themeAllowedOn, variantsOf, type PortfolioTheme } from "../lib/portfolio-themes";
import { fontCalls, lookFonts } from "./fixtures/look-fonts";

/*
 * The earlier looks don't move (decision 0047). e2e/fixtures/themes-frozen.json was written from the code as it was on
 * 22 Dec 2026, before the eight new themes went in: everything each of the 18 stored choices sets, what each of the 14
 * older names, an empty value and an unknown one mean, and what every plan could use. A page that is live keeps its look,
 * so a change here is a change to someone's page. The file is written only when it is missing. The plans' lines were written
 * again on 23 Dec with the new names (decision 0044): the words changed, and what each plan holds did not.
 *
 * One thing may be added to a look: variables whose names start with --g-, which the graph engine reads (decision 0046).
 */

const FILE = join(__dirname, "fixtures", "themes-frozen.json");
const PLANS: Plan[] = ["free", "premium", "max", "institutional"];
/** Everything `profiles.portfolio_theme` can hold: a choice, an older name, nothing, or an id nobody knows. */
const STORED: (string | null)[] = [...ALL_THEMES.map((t) => t.id), ...Object.keys(LEGACY_IDS), "", null, "gone"];

const isNew = (name: string) => name.startsWith("--g-");
const without = (style: object) => Object.fromEntries(Object.entries(style).filter(([k]) => !isNew(k)));

/** A look's paper, as its selector and its declarations. */
function paper(css: string | null) {
  if (css === null) return null;
  const [, before, body, after] = css.match(/^(.*\{)([^{}]*)(\}+)$/)!;
  return { rule: `${before}${after}`, declarations: body!.split(";").filter((d) => d && !isNew(d)) };
}

/** What is stored in the theme itself and read outside themeStyle: the photo's shape, the picker's words and swatches, the treatments, the brief. */
const plain = ({ id, look, name, blurb, suits, variant, photo, palette, shape, type, treatment, bg, text, soft, accent, edge, initials, face }: PortfolioTheme) => ({
  id, look, name, blurb, suits, variant, photo, palette, shape, type, treatment, bg, text, soft, accent, edge, initials, face,
});

function record() {
  const looks = Object.fromEntries(
    ALL_THEMES.map((t) => [
      t.id,
      { theme: plain(t), style: without(lookFonts.themeStyle(t)), attrs: lookFonts.lookAttrs(t), paper: paper(lookFonts.printStyle(t)), heading: lookFonts.headingFamily(t), pairs: contrastPairs(t).map((p) => `${p.label}: ${p.fg} on ${p.bg}, ${p.min}`) },
    ]),
  );
  const access = Object.fromEntries(
    PLANS.map((plan) => [
      plan,
      {
        allowance: themeAllowance(plan),
        allowed: Object.fromEntries(ALL_THEMES.map((t) => [t.id, themeAllowedOn(plan, t)])),
        verdict: Object.fromEntries(ALL_THEMES.map((t) => [t.id, canUseTheme(plan, t)])),
        shown: Object.fromEntries(STORED.map((id) => [String(id), themeFor({ themeId: id }, plan).id])),
      },
    ]),
  );
  return JSON.parse(
    JSON.stringify({
      looks,
      listed: PORTFOLIO_THEMES.map((t) => t.id),
      colourways: Object.fromEntries(PORTFOLIO_THEMES.map((t) => [t.look, variantsOf(t.look).map((v) => v.id)])),
      means: Object.fromEntries(STORED.map((id) => [String(id), themeById(id)?.id ?? null])),
      opensWith: Object.fromEntries(ALL_THEMES.map((t) => [t.id, planForTheme(t)])),
      access,
      planLines: { free: planFeatures("free"), premium: planFeatures("premium"), max: planFeatures("max") },
      fonts: Object.fromEntries(["Inter_Tight", "Newsreader", "JetBrains_Mono", "IBM_Plex_Sans", "Nunito"].map((f) => [f, fontCalls[f]])),
    }),
  ) as Record<string, unknown> & { looks: Record<string, unknown> };
}

if (!existsSync(FILE)) writeFileSync(FILE, `${JSON.stringify(record(), null, 1)}\n`);
const frozen = JSON.parse(readFileSync(FILE, "utf8")) as ReturnType<typeof record>;

test.describe("the earlier looks are as they were", () => {
  test("the record is whole: 18 choices, 14 older names, an empty value and an unknown one", () => {
    expect(Object.keys(frozen.looks)).toHaveLength(18);
    expect(Object.keys(frozen.means as object)).toHaveLength(18 + 14 + 3);
  });

  for (const id of Object.keys(frozen.looks)) {
    test(`${id}: every variable, attribute and colour`, () => {
      expect(record().looks[id]).toEqual(frozen.looks[id]);
    });
  }

  test("what each stored value means, what each plan can use, and what each plan's list says", () => {
    const now = record();
    for (const key of Object.keys(frozen).filter((k) => k !== "looks")) expect(now[key], key).toEqual(frozen[key]);
  });
});
