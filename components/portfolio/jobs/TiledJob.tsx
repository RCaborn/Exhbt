import Link from "next/link";
import { FootLinks } from "@/components/brand/FootLinks";
import { Logo } from "@/components/brand/Logo";
import { portfolioHost } from "@/lib/hosts";
import type { SectionKey } from "@/lib/portfolio-layout";
import type { PortfolioTheme } from "@/lib/portfolio-themes";
import type { NewThemeId } from "@/lib/portfolio-themes-new-types";
import { lowerFirst, onlyStudies } from "@/lib/study-said";
import type { Hang } from "@/lib/tiles/hang";
import type { JobPageProps } from "../JobLinkView";
import { CountedFoot } from "../opened/CountedFoot";
import { FOOT_LINK, Section, sectionHasContent, type HomeProps } from "../PortfolioHome";
import { fontFamily, lookAttrs, printStyle, themeStyle } from "../themeFonts";
import { homeCss, SHARED_CSS, WIDE } from "../themes/home-css";
import { Hero } from "../themes/ThemedHome";
import type { TileMatch, TileProject, WallTheme } from "../tiles/tile-ctx";
import { Wall } from "../tiles/Wall";
import { SIDE } from "../tiles/wall-css";
import { AUTO, PhraseSentence } from "./PhraseSentence";

/**
 * A page for one job, as a wall of tiles (decision 0049): whose it is, the job, the advert's own phrases, the student's
 * words to the employer, then the projects with the closest first and largest. Drawn for a link made with tiles on, in a
 * new theme; ThemedJob.tsx draws the ones made before. Plain markup but for the phrases (GoToTile.tsx) and what the tiles
 * themselves need, so the public page, the owner's preview and the editor all draw it.
 *
 * Only a printed match is in `data` (publicPicks). What the student alone is told is in the editor (jobs/MatchList.tsx).
 */

/** What the page has under the work, in the student's own order. Their other sections stay on their own page. */
const UNDER: readonly SectionKey[] = ["about", "experience", "contact"];

/** "Demand forecaster" reads on after the company; "Graduate Data Analyst" and "SQL analyst" keep their capitals. */
const roleOf = (s: string) => (/\p{Lu}/u.test(s.slice(1)) ? s : lowerFirst(s));

export function TiledJob({ data, startHref = "/start", pageUrl, embedded = false, edit, draw }: JobPageProps) {
  const Main = embedded ? "div" : "main";
  const { link, displayName, items, base, theme } = data;
  const { person, sections, tiles: words } = data.about!;
  const wall = items.flatMap((it): TileProject[] => (it.tile ? [it.tile] : []));
  const matches = items.flatMap((it): TileMatch[] => (it.match ? [{ id: it.id, ...it.match }] : []));
  const hang: Hang = {
    size: Object.fromEntries(items.flatMap((it) => (it.size ? [[it.id, it.size]] : []))),
    shows: Object.fromEntries(items.flatMap((it) => (it.shows ? [[it.id, it.shows]] : []))),
  };
  const [company, role] = [link.company.trim(), roleOf(link.roleTitle.trim())];
  const intro = link.intro.split(/\n{2,}/).filter((p) => p.trim());
  const home: HomeProps & { theme: PortfolioTheme } = { person: { ...person, location: null, lookingFor: null }, theme, projects: [], featuredId: null, sections, tiles: words };
  // The study line stands under the name, as on their own page, and About me is left out when it would say no more than that.
  const under = sections.filter((k) => UNDER.includes(k) && sectionHasContent(k, home) && !(k === "about" && onlyStudies(words)));
  const paper = printStyle(theme);

  return (
    <div data-job-page data-job-tiles {...lookAttrs(theme)} style={themeStyle(theme)} className="@container min-h-svh bg-[var(--pf-ground)] text-[color:var(--pf-ink)]">
      <style href="exhbt-home" precedence="medium">
        {SHARED_CSS}
      </style>
      <style href={`exhbt-home-${theme.look}`} precedence="medium">
        {homeCss(theme.look as NewThemeId)}
      </style>
      <style href="exhbt-job-tiles" precedence="medium">
        {CSS}
      </style>
      {paper && <style>{paper}</style>}
      <div className="nh tj" style={{ "--axis-face": fontFamily(theme.parts!.words.axis.face) } as React.CSSProperties}>
        <Main id={embedded ? undefined : "main"}>
          <div className="nh-w nh-top" inert={edit ? true : undefined}>
            {person.username && <p>{portfolioHost(person.username)}</p>}
            {under.includes("contact") && (
              <a href="#contact" className="nh-btn">
                Get in touch
              </a>
            )}
          </div>
          <div className="tj-head">
            <Hero {...home} work={null} />
            <p className="tj-for" data-long={company.length + role.length > 42 ? "" : undefined}>
              For {company}
              {role && (
                <>
                  , <span>{role}</span>
                </>
              )}
            </p>
          </div>
          {matches.length > 0 && (
            <div className="nh-w tj-open">
              <PhraseSentence matches={matches} />
            </div>
          )}

          {/* On a phone the closest project comes before these words, which are written once: the order is the stylesheet's. */}
          <div className="nh-w tj-work">
            {(edit || intro.length > 0 || matches.length > 0) && (
              <div className="tj-words">
                {edit ? (
                  <div data-intro className="tj-bio">
                    {edit.intro({ value: link.intro, label: "Your intro to the employer", placeholder: "A line or two to the employer, in your words", paraClass: "nh-para" })}
                  </div>
                ) : (
                  intro.length > 0 && (
                    <div data-intro className="tj-bio">
                      {intro.map((p, i) => (
                        <p key={i} className="nh-para">
                          {p}
                        </p>
                      ))}
                    </div>
                  )
                )}
                {matches.length > 0 && (
                  <p data-auto className="tj-auto">
                    {AUTO}
                  </p>
                )}
              </div>
            )}
            <section aria-labelledby="job-picks-h" className="tj-wall">
              <h2 id="job-picks-h" className="sr-only">
                Work picked for this role
              </h2>
              <Wall tiles={wall} hang={hang} theme={theme as WallTheme} label="Work picked for this role" job={{ matches }} edit={edit && { tile: edit.wall?.tile ?? edit.pick, owner: edit.owner }} draw={draw} />
            </section>
          </div>

          {under.length > 0 && (
            <div className="nh-w tj-under" data-count={under.length} inert={edit ? true : undefined}>
              {under.map((k) => (
                <Section key={k} sectionKey={k} {...home} />
              ))}
            </div>
          )}
        </Main>

        <footer inert={edit ? true : undefined} className="nh-w nh-end">
          <CountedFoot name={data.counted}>
            <p>
              <Link href={base || "/"} className={FOOT_LINK}>
                See all of {displayName.trim().split(/\s+/)[0]}’s work
              </Link>
              <span>
                Made with <Logo size="sm" className="text-[color:var(--pf-ink)]" />
              </span>
              <Link href={startHref} className={FOOT_LINK}>
                Build your own roadmap
              </Link>
              <FootLinks pageUrl={pageUrl} className={FOOT_LINK} />
            </p>
          </CountedFoot>
        </footer>
      </div>
    </div>
  );
}

const wide = (css: string) => `@container (min-width:${WIDE}){${css}}`;
/** A phone, and never paper: a sheet is as narrow, and has a laptop's wall on it (wall-css.ts). */
const slim = (css: string) => `@media screen{@container (max-width:859.9px){${css}}}`;
const t = (id: string) => `[data-theme=${id}]`;
/** The sentence's size, by theme: on a phone, then on a laptop. */
const WANT: Record<NewThemeId, [string, string]> = {
  exhbt2: ["19px/1.6", "36px/1.42"],
  plate: ["19px/1.6", "42px/1.42"],
  field: ["19px/1.6", "35px/1.46"],
  drawing: ["19px/1.6", "42px/1.42"],
  night2: ["24px/1.44", "54px/1.3"],
  ledger2: ["19px/1.6", "39px/1.42"],
  logbook: ["16px/1.75", "30px/1.6"],
  gallery: ["23px/1.42", "43px/1.2"],
};
const HEAD = "font-stretch:var(--pf-display-stretch);color:var(--pf-heading)";

const CSS = `
.tj .nh-top{position:relative;flex-wrap:nowrap}
.tj .nh-hero{padding-block:8px 15px}.tj .nh-hero::before{bottom:0}
.tj-for{width:100%;max-width:1200px;margin-inline:auto;padding:0 var(--side) 20px;font:var(--pf-title-weight) 22px/1.2 var(--font-display);${HEAD};letter-spacing:-.015em;overflow-wrap:break-word}.tj-for[data-long]{font-size:18.5px}.tj-for span{display:inline-block}
.tj-open{padding-block:2px 24px}
.tj-want{font:var(--pf-title-weight) var(--want) var(--font-display);${HEAD};letter-spacing:-.018em}
.tj-want a{-webkit-tap-highlight-color:transparent;text-decoration:none}
.tj-want mark{padding:.12em .4em .15em;border-radius:var(--ask-r,6px);background:var(--pf-highlight);color:var(--pf-highlight-ink);font-weight:var(--ask-w,600);-webkit-box-decoration-break:clone;box-decoration-break:clone}
@media (hover:hover){.tj-want a:hover mark{box-shadow:0 0 0 2px var(--pf-focus)}}
.tj [data-lit]>*{outline:3px solid var(--pf-focus);outline-offset:3px}
.tj-bio{position:relative;font:400 18.5px/1.42 var(--pf-font-body);color:var(--pf-soft);text-wrap:pretty;overflow-wrap:break-word}.tj-bio p{font:inherit;color:inherit}
.tj-auto{font:400 15px/1.4 var(--pf-font-body);color:var(--pf-soft)}.tj-bio+.tj-auto{margin-top:8px}
${slim(`.tj-work{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}.tj-wall,.tj-wall>ol{display:contents}.tj .tj-wall>ol::before,.tj .tj-wall>ol::after{content:none}.tj-wall>ol>li{order:3}.tj-wall>ol>li:first-child{order:1}.tj-words{order:2;grid-column:1/-1;padding:calc(20px - var(--gs,0)*1px) 2px}.tj-want a{padding-block:.2em}.tj-under{padding-top:14px}.tj-under>[data-section]{padding-block:20px!important}`)}
.tj-under>[data-section]{padding-inline:0!important;row-gap:0}.tj-under>[data-section] dl{margin-top:14px!important}.tj-under [data-section=contact] dl>div{display:block}.tj-under [data-section=contact] dd{text-align:left;word-break:normal;overflow-wrap:anywhere}
${wide(`.tj-want{text-wrap:balance}.tj-want mark{display:inline-block;max-width:100%;margin-block:.07em}.tj-ph{white-space:nowrap}.tj-ph a{display:inline-block;max-width:100%;white-space:normal;line-height:1.2}
.tj-open{padding-block:0 14px}.tj-words{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px 40px;align-items:last baseline;padding-bottom:34px}.tj-bio{max-width:31em;font-size:19.5px}.tj-bio+.tj-auto{margin-top:0}.tj-auto:only-child{grid-column:1/-1}
.tj-for{font-size:26px;padding-bottom:26px}.tj .nh-hero{padding-block:12px 34px}
.tj-under:not([data-count="1"]){display:grid;grid-template-columns:repeat(auto-fit,minmax(0,1fr));gap:40px;padding-top:72px}.tj-under:not([data-count="1"])>[data-section]{display:block;padding-block:0!important}
${SIDE} .tj-head{display:grid;grid-template-columns:minmax(0,1.95fr) minmax(0,1fr);align-items:center;column-gap:28px;max-width:1200px;margin-inline:auto}${SIDE} .tj-head .nh-hero{--w:calc((min(1200px,100cqi) - 28px)*.66 - var(--side));padding-right:0}${SIDE} .tj-for{padding:0 var(--side) 20px 0}${SIDE} .tj-for span{display:block}`)}
${Object.entries(WANT).map(([id, [phone, laptop]]) => `${t(id)} .tj{--want:${phone}}${wide(`${t(id)} .tj-want{--want:${laptop}}`)}`).join("\n")}
${t("plate")} .tj{--ask-w:500}${t("plate")} .tj-want mark{padding-inline:0;border-radius:0;font-style:italic;color:var(--pf-accent);background:linear-gradient(var(--pf-accent),var(--pf-accent)) 0 96%/100% 1.5px no-repeat}${t("plate")} :is(.tj-for,.tj-want,.tj-words){text-align:center}${t("plate")} .tj-words{justify-items:center;grid-template-columns:minmax(0,1fr)}${t("plate")} .tj-bio{font-family:var(--pf-font-second);font-style:italic;font-size:19px}${t("plate")} .nh-top .nh-btn{font-size:17px}${t("plate")} .tj .nh-hero{padding-top:22px}
${slim(`:is(${t("drawing")},${t("logbook")}) .tj .nh-top{font-size:13px}`)}
${t("field")} .tj .nh-hi{display:none}${t("field")} .tj{--ask-r:999px;--ask-w:800}${t("field")} .tj-want mark{padding-inline:.55em}
${t("night2")} .tj{--ask-r:4px}${t("night2")} .tj-want mark{padding-inline:.32em}${t("night2")} .tj-for{font-size:29px}
${t("ledger2")} .tj{--ask-r:2px}${t("ledger2")} .tj .nh-top::after{position:absolute;inset:auto var(--side) 0}${t("drawing")} .tj,${t("logbook")} .tj{--ask-r:0}${t("logbook")} .tj-for{padding-top:14px;font-size:18.5px;letter-spacing:-.05em}${t("logbook")} .tj-want{letter-spacing:-.05em}
${t("gallery")} .tj{--ask-r:0;--ask-w:700}${t("gallery")} .tj-want{font-weight:800}${t("gallery")} .tj-want mark{background:var(--pf-ink);color:#fff}${t("gallery")} .tj-for{font-weight:800;font-size:27px;line-height:1.05}
${wide(`${t("night2")} .tj-for{font-size:36px}${t("logbook")} .tj-for{font-size:21px}${t("gallery")} .tj-for{font-size:42px}${t("plate")} .tj-bio{font-size:21px}`)}

/* Four projects for a job fit one sheet of A4: the job stands beside the name, and what is under the wall stands close. */
@media print{.nh.tj{--side:0px}${SIDE} .tj-head{display:grid;grid-template-columns:auto minmax(0,1fr);align-items:center;column-gap:26px}${SIDE} .tj-for{padding:0;font-size:18px}.tj .nh-hero{padding-block:0 8px}.tj-open{padding-block:0 8px}.tj-want{--want:19px/1.5}.tj .tj-bio{font-size:15px;max-width:none}.tj-auto{font-size:12px}.tj-under :is(h2,dt,dd,li,p,a){line-height:1.35!important}.tj-under>[data-section] :is(li,dl>div){padding-block:5px!important}.tj-under>[data-section] :is(dl,ul){margin-top:6px!important}.tj .tj-wall>ol::before{content:none}.tj .nh-top .nh-btn,.tj .nh-end{display:none}.tj-open,.tj-words,.tj-under>*{break-inside:avoid}.tj-words{padding-bottom:12px}.tj-under{padding-top:6px}.tj-under:not([data-count="1"]){display:grid;grid-template-columns:repeat(auto-fit,minmax(0,1fr));gap:26px}.tj-under>[data-section]{display:block!important;padding-block:4px!important}}
`;
