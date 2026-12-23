import type { ReactNode } from "react";
import { ExampleLine } from "@/components/front/Alex";
import { Bars } from "@/components/front/Bars";
import { eightLooks } from "@/components/front/looks";
import { fontFamily } from "@/components/portfolio/themeFonts";
import { PLAN_NAMES } from "@/lib/entitlements";
import { demoOwner } from "@/lib/exhbt";
import { clouds } from "@/lib/front/cloud";
import { foundTitle } from "@/lib/front/example-graphs";
import { graphPairs, graphVars } from "@/lib/graph-vars";
import { graphsOn } from "@/lib/graphs-switch";
import { APEX } from "@/lib/hosts";
import { contrastRatio, type PortfolioTheme } from "@/lib/portfolio-themes";
import { GalaxyCloud, PlanetCloud } from "./Clouds";
import { Shapes } from "./Shapes";
import "./looks.css";

const ID = "front-looks";
const planOf = (t: PortfolioTheme) => (t.plan === "free" ? PLAN_NAMES.free : `${PLAN_NAMES[t.plan]} plan`);
const initials = demoOwner.name.split(" ").map((w) => w[0]).join("");
/** Faces that look larger or smaller than the others at one size. */
const SIZE: Partial<Record<PortfolioTheme["type"]["display"], number>> = { newsreader: 1.06, "instrument-serif": 1.16, "jetbrains-mono": 0.8, "mona-sans": 1.08 };

/** Night. White glass over it has to be nearly solid (data-over-dark). */
const isDark = (t: PortfolioTheme) => contrastRatio(t.palette.ground, "#ffffff") > 10;

/** What one look sets, as declarations. */
function wornBy(t: PortfolioTheme): string {
  const p = t.palette, v = t.parts?.vars, g = graphVars(t);
  // Studio is its one loud block; the others are their page.
  const loud = t.look === "studio";
  const across = (name: "many" | "finding" | "missed") => `${(Number(v?.[`--pf-${name}-size`] ?? 1) * 2).toFixed(2)}px`;
  const vars: Record<string, string | number | undefined> = {
    ground: loud ? p.band : p.ground, heading: loud ? p.bandInk : p.heading, soft: loud ? p.bandInk : p.soft, faint: p.faint,
    avatar: loud ? p.bandInk : p.avatar, "avatar-ink": loud ? p.band : p.avatarInk, round: t.photo === "square" ? "0" : "50%", ring: v?.["--pf-photo-ring"] ?? "none",
    card: p.card, edge: p.edge, rule: p.rule, line: p.line, figure: p.figure, highlight: p.highlight, "highlight-ink": p.highlightInk, link: p.link,
    many: g["--g-soft"], found: g["--g-strong"], missed: g["--g-quiet"], ink: p.ink, "many-size": across("many"), "found-size": across("finding"), "missed-size": across("missed"),
    radius: t.shape.radius, face: fontFamily(t.type.display), body: fontFamily(t.type.body), label: t.parts ? fontFamily(t.parts.words.axis.face) : undefined,
    weight: t.type.displayWeight, title: v?.["--pf-title-weight"], stretch: v?.["--pf-display-stretch"], tracking: t.type.tracking, case: v?.["--pf-name-case"], size: SIZE[t.type.display],
  };
  const chart = t.parts ? { soft: g["--g-soft"], strong: g["--g-strong"] } : { soft: p.chartSoft, strong: p.chartStrong };
  return [...Object.entries(vars).flatMap(([k, val]) => (val === undefined ? [] : [`--look-${k}:${val}`])), `--chart-soft:${chart.soft}`, `--chart-strong:${chart.strong}`].join(";");
}

const on = (t: PortfolioTheme) => `#${ID}:has([value="${t.id}"]:checked)`;

/** The part of a title the page points at. */
const pointed = (title: string, part: string): ReactNode => {
  const [a, b] = title.split(part);
  return b === undefined ? title : <>{a}<b>{part}</b>{b}</>;
};

function Graph({ name, ticks, children }: { name: string; ticks: { v: string; at: number }[]; children: ReactNode }) {
  return (
    <>
      <p className="front-look-axis">{name}</p>
      <div className="front-look-graph">
        {ticks.map(({ v, at }) => (
          <span key={v} style={{ top: `${at}%` }}>
            {v}
          </span>
        ))}
        {children}
      </div>
    </>
  );
}

/** Alex's page as the eight themes draw it. A picture: the radios under it say what each is. */
function Themed({ graphs }: { graphs: boolean }) {
  const { planets, galaxies } = clouds();
  return (
    <div className="front-look" aria-hidden data-nosnippet="">
      <p className="front-look-top">
        <span>
          {demoOwner.username}.{APEX}
        </span>
        <span>Example</span>
      </p>
      <div className="front-look-who">
        <span className="front-look-round">{initials}</span>
        <p className="front-look-name">{demoOwner.name}</p>
        <p className="front-look-line">{demoOwner.headline}</p>
      </div>
      <div className="front-look-tiles">
        <div>
          <p className="front-look-title">{pointed(foundTitle("small-planets"), "26% more")}</p>
          {graphs ? <Graph name="Planet size, in Earths" ticks={planets.ticks}><PlanetCloud /></Graph> : <Bars of="small-planets" />}
        </div>
        <div>
          <p className="front-look-title">{pointed(foundTitle("galaxy-distances"), "0.019")}</p>
          {graphs ? <Graph name="How far each guess missed" ticks={galaxies.ticks}><GalaxyCloud /></Graph> : <Bars of="galaxy-distances" />}
        </div>
      </div>
    </div>
  );
}

/** Alex's page as today's eight looks draw it, with a graph that is nowhere else on Home. */
function Plain() {
  return (
    <div className="front-look" data-plain="" aria-hidden data-nosnippet="">
      <span className="front-look-round">{initials}</span>
      <p className="front-look-name">{demoOwner.name}</p>
      <p className="front-look-line">{demoOwner.headline}</p>
      <div className="front-look-card">
        <p className="front-look-title">{foundTitle("galaxy-distances")}</p>
        <Bars of="galaxy-distances" />
      </div>
    </div>
  );
}

/**
 * Alex's page, worn in eight looks: the eight themes while their switch is on, today's eight until then. The looks are
 * radio buttons and the stylesheet does the dressing, so a press works before any script has loaded, or with none.
 * With graphs on, the page needs <CloudMarks galaxies /> before it.
 */
export async function Looks({ graphs = graphsOn() }: { graphs?: boolean }) {
  const looks = await eightLooks();
  const themes = looks[0]!.set === "new";
  const css = [
    ...looks.map((t) => `${on(t)}{${wornBy(t)}}`),
    `${looks.map((t) => `${on(t)} [data-name="${t.id}"]`).join(",")}{display:flex}`,
    // Firmer marks for a reader who asks for more contrast.
    ...(themes ? [`@media (prefers-contrast:more){${looks.map((t) => `${on(t)}{--look-many:${graphPairs(t).more.soft};--look-found:${graphPairs(t).more.strong}}`).join("")}}`] : []),
  ].join("\n");
  const mark = (t: PortfolioTheme, k: "many" | "finding" | "missed") => {
    const v = t.parts?.vars;
    return v && v[`--pf-${k}-shape`] !== "disc" ? `${v[`--pf-${k}-shape`]} ${v[`--pf-${k}-size`]} ${v[`--pf-${k}-weight`]}` : undefined;
  };
  return (
    <section className="front-wrap front-looks" aria-labelledby="looks">
      <h2 className="front-h2" id="looks">
        Eight {themes ? "themes" : "looks"}. Press one.
      </h2>
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <div className="front-wear" id={ID}>
        <div className="front-look-page">{themes ? <Themed graphs={graphs} /> : <Plain />}</div>
        <div className="front-dock glass-bar glass-behind glass-pill">
          <p aria-hidden>
            {looks.map((t) => (
              <span key={t.id} data-name={t.id}>
                <b>{t.name}</b> <span>{planOf(t)}</span>
              </span>
            ))}
          </p>
          <div role="radiogroup" aria-label="Look">
            {looks.map((t, i) => {
              const g = graphVars(t), p = t.palette, loud = t.look === "studio";
              const [ground, soft, strong] = t.parts ? [p.ground, p.chartSoft, g["--g-strong"]] : [loud ? p.band : p.ground, loud ? p.bandInk : p.chartSoft, loud ? p.band : p.chartStrong];
              return (
                <label key={t.id} style={{ "--dot-ground": ground, "--dot-soft": soft, "--dot-strong": strong } as React.CSSProperties}>
                  <input
                    type="radio"
                    name="look"
                    value={t.id}
                    aria-label={`${t.name}, ${planOf(t)}`}
                    defaultChecked={i === 0}
                    data-many={mark(t, "many")}
                    data-found={mark(t, "finding")}
                    data-missed={mark(t, "missed")}
                    data-dark={isDark(t) ? "" : undefined}
                  />
                  <i />
                </label>
              );
            })}
          </div>
        </div>
        <Shapes id={ID} />
      </div>
      <ExampleLine />
    </section>
  );
}
