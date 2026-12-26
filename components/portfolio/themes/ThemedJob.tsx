import { Fragment } from "react";
import Link from "next/link";
import { FootLinks } from "@/components/brand/FootLinks";
import { Logo } from "@/components/brand/Logo";
import { arrangeTiles, type TilePlace } from "@/lib/portfolio-tiles";
import type { PortfolioTheme } from "@/lib/portfolio-themes";
import type { NewThemeId } from "@/lib/portfolio-themes-new-types";
import type { JobPageData, JobPageProps } from "../JobLinkView";
import { TiledJob } from "../jobs/TiledJob";
import { CountedFoot } from "../opened/CountedFoot";
import { FOOT_LINK } from "../PortfolioHome";
import { fontFamily, lookAttrs, printStyle, themeStyle } from "../themeFonts";
import { homeCss, SHARED_CSS, WIDE } from "./home-css";
import { RoundPicture } from "./RoundPicture";
import { Tile } from "./ThemedHome";

/**
 * A job link's page in one of the eight new themes (decision 0047): whose it is, the job, their words to the employer,
 * and the projects they picked, each a tile of their home page (ThemedHome.tsx) with the reason it fits under it.
 * `JobLinkPage` (./pages.tsx, ./pages-lazy.tsx) draws this when a theme has `parts`, with the same data and the same editor's
 * slots, so the public page, the owner's preview and the editor all draw it. Plain markup, no hooks.
 */

type Vars = React.CSSProperties;

export function ThemedJob(props: JobPageProps) {
  // A link made with tiles on has a page of its own kind (decision 0049).
  return props.data.about ? <TiledJob {...props} /> : <PickedJob {...props} />;
}

function PickedJob({ data, startHref = "/start", pageUrl, embedded = false, edit }: JobPageProps) {
  const Main = embedded ? "div" : "main";
  const { link, displayName, photoUrl, items, base, theme } = data;
  const job = [link.company, link.roleTitle].map((s) => s.trim()).filter(Boolean).join(" · "); // non-breaking space keeps the "·" on the company's line
  const intro = link.intro.split(/\n{2,}/).filter((p) => p.trim());
  const paper = printStyle(theme);
  const places = arrangeTiles(theme.parts!.vars, items.length);

  return (
    <div data-job-page {...lookAttrs(theme)} style={themeStyle(theme)} className="@container min-h-svh bg-[var(--pf-ground)] text-[color:var(--pf-ink)]">
      <style href="exhbt-home" precedence="medium">
        {SHARED_CSS}
      </style>
      <style href={`exhbt-home-${theme.look}`} precedence="medium">
        {homeCss(theme.look as NewThemeId)}
      </style>
      <style href="exhbt-job" precedence="medium">
        {JOB_CSS}
      </style>
      {paper && <style>{paper}</style>}
      <div className="nh nj" style={{ "--axis-face": fontFamily(theme.parts!.words.axis.face) } as Vars}>
        <Main id={embedded ? undefined : "main"}>
          <header className="nh-w nj-top">
            <div className="nj-who">
              <span className="nj-face">
                <RoundPicture name={displayName} photoUrl={photoUrl} />
              </span>
              <p>{displayName}</p>
            </div>
            <h1 className="nj-job">For {job}</h1>
            {edit ? (
              <div data-intro className="nj-intro">
                {edit.intro({ value: link.intro, label: "Your intro to the employer", placeholder: "A line or two to the employer, in your words", paraClass: "nh-para" })}
              </div>
            ) : (
              intro.length > 0 && (
                <div data-intro className="nj-intro">
                  {intro.map((p, i) => (
                    <p key={i} className="nh-para">
                      {p}
                    </p>
                  ))}
                </div>
              )
            )}
          </header>

          <section aria-labelledby="job-picks-h" className="nh-w nh-tiles">
            <h2 id="job-picks-h" className="sr-only">
              Work picked for this role
            </h2>
            <ol>
              {items.map((it, i) => {
                const pick = (
                  <>
                    {/* Inert while editing: a press on the card reaches the editor's frame, not the link. */}
                    <Tile project={it.project} place={places[i]!} theme={theme} heading="h3" inert={Boolean(edit)} />
                    <Reason reason={it.reason} />
                  </>
                );
                const style = placeOf(places[i]!);
                return edit ? (
                  <Fragment key={it.id}>{edit.pick({ id: it.id, index: i, count: items.length, title: it.project.title, className: "nj-pick", style }, pick)}</Fragment>
                ) : (
                  <li key={it.id} data-card={it.id} className="nj-pick" style={style}>
                    {pick}
                  </li>
                );
              })}
              {edit?.owner()}
            </ol>
          </section>

          <p className="nh-w nj-all" inert={edit ? true : undefined}>
            <Link href={base || "/"} className="nh-btn">
              See all of {displayName}&apos;s work
            </Link>
          </p>
        </Main>

        <footer inert={edit ? true : undefined} className="nh-w nh-end">
          <CountedFoot name={data.counted}>
            <p>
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

/** Why a pick fits, under it, when it has a reason. */
function Reason({ reason }: { reason: string }) {
  if (!reason.trim()) return null;
  return (
    <p data-reason className="nj-why">
      <span>Why it fits</span> (written automatically by Exhbt): {reason.trim()}
    </p>
  );
}

/** A pick lifted to be moved, in the editor: the tile as it is on a phone, where it has a whole row. */
export function LiftedPick({ project, theme }: { project: JobPageData["items"][number]["project"]; theme: PortfolioTheme }) {
  const [{ phone }] = arrangeTiles(theme.parts!.vars, 1) as [TilePlace];
  const place = { phone, wide: phone };
  return (
    <div className="nh nj" style={placeOf(place)}>
      <Tile project={project} place={place} theme={theme} heading="h3" inert />
    </div>
  );
}

/** Where a pick sits on a laptop, and the room for its graph, for ./home-css.ts. */
const placeOf = ({ phone, wide }: TilePlace) => ({ "--from": wide.from, "--span": wide.span, "--graph-p": phone.graph, "--graph-w": wide.graph }) as Vars;

const sizes = (at: string) => `--job:var(--pf-type-title${at});--lead:var(--pf-type-lead${at})`;
const wide = (css: string) => `@container (min-width:${WIDE}){${css}}`;
const t = (id: string) => `[data-theme=${id}]`;

// Only the picks' own list is laid out here: a tile of a project with no graph has a list inside it, its steps.
const JOB_CSS = `
.nj{${sizes("")}}${wide(`.nj{${sizes("-wide")}}`)}
.nj-top{padding-block:28px 32px}
.nj-who{display:flex;align-items:center;gap:16px;font:var(--pf-title-weight) 21px/1.15 var(--font-display);font-stretch:var(--pf-display-stretch);color:var(--pf-heading)}.nj-who p{min-width:0;font:inherit;color:inherit;overflow-wrap:anywhere}
.nj-face{flex:none;--face:min(var(--pf-photo-size),80px)}
.nj-job{margin-top:22px;max-width:19em;font:var(--pf-title-weight) var(--job) var(--font-display);font-stretch:var(--pf-display-stretch);letter-spacing:var(--pf-tracking);color:var(--pf-heading);text-wrap:balance;overflow-wrap:break-word}
.nj-intro{position:relative;max-width:40em;margin-top:16px;font:400 var(--lead) var(--pf-font-body);color:var(--pf-soft);text-wrap:pretty}.nj-intro p{font:inherit;color:inherit}
.nj .nh-tiles>ol{display:grid;grid-template-columns:minmax(0,1fr);gap:var(--gap)}
.nj-pick{min-width:0;color:inherit;display:flex;flex-direction:column}.nj-pick>.nh-tile{flex:1 1 auto;height:auto}
.nj-why{margin-top:12px;max-width:44em;font:400 16px/1.45 var(--pf-font-body);color:var(--pf-soft);text-wrap:pretty}.nj-why span{font-weight:600;color:var(--pf-ink)}
.nj-all{padding-block:20px 0}
${wide(`.nj-top{padding-block:44px 48px}.nj-who{gap:22px;font-size:27px}.nj-face{--face:min(var(--pf-photo-size-wide),96px)}.nj-job{margin-top:30px}.nj-intro{margin-top:20px}
.nj .nh-tiles>ol{grid-template-columns:repeat(12,minmax(0,1fr))}.nj-pick{grid-column:var(--from)/span var(--span)}.nj .nh-tiles>ol>[data-owner]{grid-column:span 6}`)}
:is(${t("exhbt2")},${t("field")},${t("drawing")}) .nj-why{padding:0 4px}
${t("field")} .nj-why{margin-bottom:20px;padding:0}
${t("plate")} .nj-top{position:relative;display:grid;justify-items:center;text-align:center}${t("plate")} .nj-top::before{content:"";position:absolute;inset:12px var(--side) auto;height:4px;border:solid var(--pf-rule);border-width:2px 0 1px}${t("plate")} .nj-who{flex-direction:column;gap:14px;margin-top:16px}${t("plate")} .nj-job{margin-top:14px}${t("plate")} .nj-intro{font-family:var(--pf-font-second);font-style:italic;text-wrap:balance}
${t("plate")} .nj-pick:has(>.nj-why)>.nh-tile{padding-bottom:0}${t("plate")} .nj-why{margin-bottom:30px;font-size:17px}
${t("drawing")} .nj-face{padding:10px 11px 10px 10px}${t("drawing")} .nj-who{gap:8px;text-transform:uppercase}
${t("night2")} .nj-pick{background:var(--pf-figure);box-shadow:var(--pf-tile-shadow)}${t("night2")} .nj-pick>.nh-tile{box-shadow:none}${t("night2")} .nj-pick:has(>.nj-why)>.nh-tile{padding-bottom:0}${t("night2")} .nj-why{margin-bottom:26px;padding-inline:var(--side)}
${t("ledger2")} .nh-tiles .nj-pick>.nh-tile{border-bottom:0}${t("ledger2")} .nj-why{margin:-8px 0 22px}${t("ledger2")} .nj-pick:last-of-type{border-bottom:1px solid var(--pf-rule)}
${t("logbook")} .nj-who{gap:0;border:1px solid var(--pf-ink)}${t("logbook")} .nj-face{padding:14px 0 14px 16px}${t("logbook")} .nj-who p{padding:14px 16px}
${t("logbook")} .nj-why{margin:0;max-width:none;padding:12px 16px;border:1px solid var(--pf-ink);border-top:0}
${t("gallery")} .nj-who{font-stretch:80%}${t("gallery")} .nj-why{color:var(--pf-ink)}
${wide(`${t("field")} .nj-why{margin-bottom:0;padding:0 4px}${t("night2")} .nj-why{padding-inline:max(calc((100cqi - 1120px)/2),40px)}${t("night2")} .nj-pick:has(>.nh-tile:not([data-starts])){border-left:1px solid var(--pf-line)}${t("night2")} .nj-pick>.nh-tile{border:0}${t("night2")} .nh-tile:not([data-starts])~.nj-why{padding-left:34px}${t("night2")} .nh-tile:not([data-ends])~.nj-why{padding-right:34px}${t("ledger2")} .nj-why{margin:-10px 0 26px 284px}${t("plate")} .nj-top::before{top:20px}${t("logbook")} .nj-why{padding:14px 22px}`)}
`;
