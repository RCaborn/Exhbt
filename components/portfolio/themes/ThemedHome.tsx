/* eslint-disable @next/next/no-img-element -- signed Storage URLs change hourly; next/image would cache the wrong one. */
import { Fragment, memo } from "react";
import Link from "next/link";
import { CircleCheck, CircleDashed } from "lucide-react";
import { ThemedChart } from "@/components/charts/themed/ThemedChart";
import { SketchView } from "@/components/graphs/SketchView";
import { FootLinks } from "@/components/brand/FootLinks";
import { Logo } from "@/components/brand/Logo";
import { byFigures, resultOf } from "@/lib/figures";
import { portfolioHost } from "@/lib/hosts";
import { crowded, hatted, hyphenated, isLatin, nameRun, runs, wallName, type WallName } from "@/lib/name-fit";
import type { HomeProject } from "@/lib/portfolio-home";
import type { SectionKey } from "@/lib/portfolio-layout";
import type { PortfolioTheme } from "@/lib/portfolio-themes";
import type { NewThemeId, NewThemeParts } from "@/lib/portfolio-themes-new-types";
import { arrangeTiles, type TilePlace } from "@/lib/portfolio-tiles";
import type { HomeEdit } from "../home-ctx";
import { featuredOf, FIELD, FOOT_LINK, hasFigure, introOf, lowerFirst, Section, sectionHasContent, workProjects, type HomeProps } from "../PortfolioHome";
import { fontFamily, lookAttrs, printStyle, themeStyle } from "../themeFonts";
import { homeCss, SHARED_CSS } from "./home-css";
import { RoundPicture } from "./RoundPicture";
import type { TileProject, WallTheme } from "../tiles/tile-ctx";
import { Wall } from "../tiles/Wall";

/**
 * A person's home page in one of the eight new themes (decision 0047): a top with their name, a round picture, a line
 * about them and a button to the work, then the work itself with a picture on every project. The other sections are the
 * ones every look has (`Section`), in the theme's type.
 *
 * PortfolioHome hands over to this when a theme has `parts`, with the same props and the same editor's slots, so the
 * public page, the editor, the step builder and the pictures of a page all draw it. Plain markup, no hooks: on the public
 * page it runs on the server and sends no script. Where the tiles go is lib/portfolio-tiles.ts's to say, how large a name
 * is lib/name-fit.ts's, and each theme's own arrangement is ./home-css.ts, which only a page in that theme loads.
 */

type NewTheme = PortfolioTheme & { parts: NewThemeParts };
type Props = HomeProps & { theme: PortfolioTheme };
type Vars = React.CSSProperties;

const idOf = (t: PortfolioTheme) => t.look as NewThemeId;
const varsOf = (t: PortfolioTheme) => (t as NewTheme).parts.vars;
const dressOf = (t: PortfolioTheme) => varsOf(t)["--pf-number-dress"];
/** The themes that print a project's number apart from its title: how a number is dressed says which. */
const APART = new Set(["dimension", "double", "box"]);
/** The one that prints the number of a title as large as the wall allows. */
const HUGE = "huge";

export function ThemedHome(props: Props) {
  const { theme, sections, mode = "public", frame, edit } = props;
  const shown = edit ? sections : sections.filter((k) => mode === "preview" || sectionHasContent(k, props));
  const has = (k: SectionKey) => shown.includes(k) && sectionHasContent(k, props);
  // Hung by size (decision 0050), all their projects are one wall, where the first of the two sections with projects in stands.
  const hung = Boolean(props.person.hang && props.projects.length > 0 && !props.thumbnail && (!edit || edit.wall));
  const wallAt = hung ? shown.find((k) => k === "featured" || k === "work") : undefined;
  const work = has("featured") ? "#best-work" : has("work") ? "#work" : null;
  const paper = printStyle(theme);
  // The best piece and the rest are one run of tiles where one follows the other. While they are being arranged, each keeps an area of its own to be picked up by.
  const together = !hung && !edit && !frame && has("featured") && has("work") && shown.indexOf("work") === shown.indexOf("featured") + 1;
  const places = together ? arrangeTiles(varsOf(theme), 1 + workProjects(props).length) : null;
  const best = featuredOf(props);

  const top = (
    <>
      <TopBar props={props} about={has("about")} contact={has("contact")} hung={hung} />
      <Hero {...props} work={hung ? null : work} hung={hung} />
    </>
  );

  return (
    <div data-portfolio-home {...lookAttrs(theme)} style={themeStyle(theme)} className={`@container bg-[var(--pf-ground)] text-[color:var(--pf-ink)] ${mode === "public" && !props.thumbnail && !props.sectionsOnly ? "min-h-svh" : ""}`}>
      <style href="exhbt-home" precedence="medium">
        {SHARED_CSS}
      </style>
      <style href={`exhbt-home-${theme.look}`} precedence="medium">
        {homeCss(idOf(theme))}
      </style>
      {paper && <style>{paper}</style>}
      <div className="nh" style={{ "--axis-face": fontFamily(theme.parts!.words.axis.face) } as Vars}>
        {!props.sectionsOnly && (edit ? <div>{top}</div> : <div inert={props.inertChrome || undefined}>{top}</div>)}
        {props.thumbnail
          ? best && <BestWork {...props} project={best} place={arrangeTiles(varsOf(theme), 1)[0]!} anchors={false} />
          : shown.map((key, index) => {
              if (places && key === "work") return null;
              if (places && key === "featured") {
                return (
                  <div key="featured" className="nh-w nh-tiles nh-both" style={{ "--rows": places.at(-1)!.wide.row + 1 } as Vars}>
                    <BestWork {...props} project={best!} place={places[0]!} />
                    <Work {...props} places={places.slice(1)} />
                  </div>
                );
              }
              if (hung && key !== wallAt && (key === "featured" || key === "work")) return null;
              const node = key === wallAt ? <Hung key="wall" {...props} /> : <ThemedSection key={key} sectionKey={key} {...props} theme={theme} />;
              if (edit) return <Fragment key={key}>{edit.section({ key, index, count: shown.length }, node)}</Fragment>;
              return frame ? <div key={key}>{frame(key, node)}</div> : node;
            })}
        {edit && !props.sectionsOnly && !props.thumbnail && !sections.includes("work") && edit.owner("page-end")}
        {!props.sectionsOnly && !props.thumbnail && (
          <footer inert={props.inertChrome || (edit ? true : undefined)} className="nh-w nh-end">
            <p>
              <span>
                Made with <Logo size="sm" className="text-[color:var(--pf-ink)]" />
              </span>
              <Link href={props.startHref ?? "/start"} className={FOOT_LINK}>
                Build your own roadmap
              </Link>
              <FootLinks pageUrl={props.pageUrl} className={FOOT_LINK} />
            </p>
          </footer>
        )}
      </div>
    </div>
  );
}

/** Their address, and the parts of the page further down. The button in the hero goes to the work, and over a wall of tiles, where there is none, the one here is the page's own. */
function TopBar({ props: { person, edit }, about, contact, hung }: { props: Props; about: boolean; contact: boolean; hung: boolean }) {
  return (
    <nav aria-label="On this page" inert={edit ? true : undefined} className="nh-w nh-top">
      {person.username && <p>{portfolioHost(person.username)}</p>}
      {(about || contact) && (
        <ul>
          {about && (
            <li>
              <a href="#about">About</a>
            </li>
          )}
          {contact && (
            <li>
              <a href="#contact" className={hung ? "nh-btn" : undefined}>
                Get in touch
              </a>
            </li>
          )}
        </ul>
      )}
    </nav>
  );
}

/* ---------------- The top ---------------- */

const COUNTS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];
const projectsIn = (n: number) => `${COUNTS[n] ?? n} ${n === 1 ? "project" : "projects"}`;

/**
 * Their picture and their name; and in the hero of their own page the words, the line under them and the button. A job's
 * page of tiles draws it too (../jobs/TiledJob.tsx). Over a wall (`hung`) there is no button and no count: the work is the
 * next thing on the page, so a few words about them stand beside the name on a laptop (../tiles/wall-css.ts).
 */
export function Hero({ person, theme, edit, projects, work, hung = false }: Props & { work: string | null; hung?: boolean }) {
  const look = idOf(theme);
  const tracking = parseFloat(theme.type.tracking) || 0;
  const wall = theme.treatment.hero === "block" ? { phone: wallName(look, person.name, tracking, "phone"), wide: wallName(look, person.name, tracking, "wide") } : null;
  const said = hyphenated(look, person.name, tracking);
  const drawn = theme.parts?.vars["--pf-name-case"] === "uppercase" ? said.toUpperCase() : said;
  const run = nameRun(look, drawn, tracking);
  const fit = wall
    ? { ...wallVars("p", wall.phone), ...wallVars("w", wall.wide) }
    : { "--one": run.all.toFixed(2), "--two": run.two.toFixed(2) };
  const name = edit ? edit.text({ ...FIELD.name, value: person.name, as: "block" }) : wall ? <WallLines name={person.name} {...wall} /> : said;
  const face = <RoundPicture name={person.name} photoUrl={person.photoUrl} />;
  const paras = introOf(person);
  const headline = person.headline?.trim();

  return (
    <header
      className="nh-w nh-hero"
      style={fit as Vars}
      // On a phone a name this long has a line to itself, under the picture.
      data-hung={hung ? (paras.join(" ").length + (headline?.length ?? 0) <= BESIDE ? "beside" : "") : undefined}
      data-stack={!wall && run.two > 7 ? "" : undefined}
      data-script={isLatin(person.name) ? undefined : "other"}
      data-crowded={!wall && crowded(drawn) ? "" : undefined}
      data-fit-phone={wall ? (wall.phone.beside ? "beside" : "above") : undefined}
      data-fit-wide={wall ? (wall.wide.beside ? "beside" : "above") : undefined}
    >
      <div className="nh-face">{edit ? edit.photo(face) : face}</div>
      {theme.treatment.hero === "greeting" && (
        <p className="nh-hi">
          <span>Hi, I&rsquo;m</span>
        </p>
      )}
      <h1 className="nh-name">
        {/* In capitals a Greek name drops its accents, which needs its language said. */}
        <span lang={/\p{Script=Greek}/u.test(person.name) ? "el" : undefined}>{name}</span>
      </h1>
      {(edit || headline || paras.length > 0) && (
        <div className="nh-bio" data-intro>
          {edit ? <p className="nh-line">{edit.text({ ...FIELD.headline, value: person.headline ?? "", as: "block" })}</p> : headline && <p className="nh-line">{headline}</p>}
          {edit
            ? edit.paras({ ...FIELD.bio, value: person.bio ?? "", paraClass: "nh-para" })
            : paras.map((p, i) => (
                <p key={i} className="nh-para">
                  <Figures words={p} />
                </p>
              ))}
          {edit?.tools("intro")}
        </div>
      )}
      <Status person={person} count={hung ? 0 : projects.length} edit={edit} />
      {work && (
        <a className="nh-btn" href={work} inert={edit ? true : undefined}>
          See the work
        </a>
      )}
    </header>
  );
}

/** The most letters about someone that still stand beside their name, in five lines or so. */
const BESIDE = 240;

/** How many projects, where they are and what they're looking for, on one quiet line. */
function Status({ person, count, edit }: { person: HomeProps["person"]; count: number; edit?: HomeEdit }) {
  if (!edit && count === 0 && !person.location && !person.lookingFor) return null;
  return (
    <p className="nh-status">
      {count > 0 && <span>{projectsIn(count)}</span>}
      {(edit || person.location) && <span>Based in {edit ? edit.text({ ...FIELD.location, value: person.location ?? "", as: "inline" }) : person.location}</span>}
      {(edit || person.lookingFor) && <span data-looking-for>Looking for {edit ? edit.text({ ...FIELD.lookingFor, value: person.lookingFor ?? "", as: "inline" }) : lowerFirst(person.lookingFor!)}</span>}
    </p>
  );
}

const wallVars = (at: "p" | "w", w: WallName) => ({
  [`--long-${at}`]: w.longest.toFixed(3),
  [`--short-${at}`]: w.shortest.toFixed(3),
  [`--row-${at}`]: String(w.short),
  [`--lead-${at}`]: String(w.leading),
  [`--tail-${at}`]: String(w.tail),
  [`--cap-${at}`]: `${w.cap}px`,
  [`--hat-${at}`]: hatted(w.lines[0]!) ? ".2" : "0",
});

/** Gallery's name, broken into the lines that print largest: one set of breaks on a phone, one on a laptop. The words are written once. */
function WallLines({ name, phone, wide }: { name: string; phone: WallName; wide: WallName }) {
  const ends = (w: WallName) => {
    let n = 0;
    return new Set(w.lines.slice(0, -1).map((l) => (n += l.split(" ").length)));
  };
  const [p, w] = [ends(phone), ends(wide)];
  return name
    .trim()
    .split(/\s+/)
    .map((word, i) => (
      <Fragment key={i}>
        {i > 0 && " "}
        {p.has(i) && <br className="nh-br-p" />}
        {w.has(i) && <br className="nh-br-w" />}
        {word}
      </Fragment>
    ));
}

/** Someone's words with the figures in them marked, in the way of the theme; `only` marks that one. */
function Figures({ words, only }: { words: string; only?: string }) {
  return byFigures(words).map((w, i) => (w.figure && (!only || w.text === only) ? <span key={i} className="nh-f">{w.text}</span> : <Fragment key={i}>{w.text}</Fragment>));
}

/* ---------------- The work ---------------- */

/** One section. The two with projects in are this page's own; the words are every look's. */
function ThemedSection(props: Props & { sectionKey: SectionKey }) {
  const { sectionKey, theme, edit } = props;
  const best = featuredOf(props);
  // Where the best piece and the rest are two areas, the second keeps the first's distance: the same as between two tiles.
  const before = props.sections[props.sections.indexOf(sectionKey) - 1];
  const next = (before === "featured" && best) || before === "work" ? "" : undefined;
  if (sectionKey === "featured" && best) {
    const area = (
      <div className="nh-w nh-tiles" data-next={next}>
        <BestWork {...props} project={best} place={arrangeTiles(varsOf(theme), 1)[0]!} />
      </div>
    );
    return edit ? edit.tile({ id: best.id, where: "band", index: 0, count: 1 }, area) : area;
  }
  if (sectionKey === "work" && (edit || sectionHasContent("work", props))) {
    const after = props.sections.includes("featured") && best ? 1 : 0;
    return (
      <div className="nh-w nh-tiles" data-next={next}>
        <Work {...props} places={arrangeTiles(varsOf(theme), workProjects(props).length, { after })} />
      </div>
    );
  }
  return <Section {...props} />;
}

/** All their projects as a wall of tiles, in their order. */
function Hung({ person, theme, projects, wall, edit }: Props) {
  return (
    <section data-section="work" id="work" aria-labelledby="work-h" className="nh-w hg-on">
      <h2 id="work-h" className="sr-only">
        My work
      </h2>
      <Wall tiles={projects.map((project) => ({ ...plainTile(project), ...wall?.tiles[project.id], project }))} hang={person.hang!} theme={theme as WallTheme} label="My work" edit={edit?.wall && { tile: edit.wall.tile, owner: () => edit.owner("work-end") }} draw={wall?.draw} />
    </section>
  );
}
/** A project as a tile when no more is known of it than its card says. */
const plainTile = (project: HomeProject): TileProject => ({
  project,
  work: { number: "", label: "", result: "", title: project.title, line: "", steps: [] },
  has: [...(project.figure.kind === "chart" ? (["graph"] as const) : project.figure.kind === "image" && project.imageUrl ? (["picture"] as const) : []), "words"],
  ...(project.figure.kind === "chart" ? { chart: project.figure.chart } : {}),
});

const placeVars = ({ phone, wide }: TilePlace) => ({ "--from": wide.from, "--span": wide.span, "--row": wide.row + 1, "--graph-p": phone.graph, "--graph-w": wide.graph }) as Vars;
const placeAttrs = ({ phone, wide }: TilePlace) => ({
  "data-words": phone.words,
  "data-words-wide": wide.words,
  "data-lead": wide.lead ? "" : undefined,
  "data-starts": wide.from === 1 ? "" : undefined,
  "data-ends": wide.from + wide.span === 13 ? "" : undefined,
});

function BestWork({ project, place, theme, anchors = true, checksNote, edit }: Props & { project: HomeProject; place: TilePlace; anchors?: boolean }) {
  return (
    <section data-section="featured" data-band {...(anchors ? { id: "best-work", "aria-labelledby": "best-work-h" } : {})} className="nh-best" style={placeVars(place)}>
      <Tile project={project} place={place} theme={theme} heading="h2" id={anchors ? "best-work-h" : undefined} inert={Boolean(edit)} note={checksNote?.trim() || null} checks />
    </section>
  );
}

function Work({ places, theme, edit, ...props }: Props & { places: TilePlace[] }) {
  const projects = workProjects(props);
  const more = props.sections.includes("featured");
  return (
    <section data-section="work" id="work" aria-labelledby="work-h" className="nh-rest">
      <h2 id="work-h" className="sr-only">
        {more ? "More of my work" : "My work"}
      </h2>
      <ul>
        {projects.map((p, i) => {
          const tile = <Tile project={p} place={places[i]!} theme={theme} heading="h3" inert={Boolean(edit)} />;
          return (
            <li key={p.id} data-card={p.id} style={placeVars(places[i]!)}>
              {edit ? edit.tile({ id: p.id, where: "card", index: i, count: projects.length }, tile) : tile}
            </li>
          );
        })}
        {edit?.owner("work-end")}
      </ul>
    </section>
  );
}

type TileProps = {
  project: HomeProject;
  place: TilePlace;
  theme: PortfolioTheme;
  heading: "h2" | "h3";
  id?: string;
  /** While editing: a press reaches the editor's frame, not the link. */
  inert?: boolean;
  /** HomeProps' checksNote, on the site's own example. */
  note?: string | null;
  /** Say that its source was checked. On the best piece only, as every look does. */
  checks?: boolean;
};

/** Whether two places are drawn the same, so a tile isn't drawn again when the page is and nothing about it moved. */
const samePlace = (a: TilePlace, b: TilePlace) => a === b || JSON.stringify(a) === JSON.stringify(b);

/** One project: its picture, its title and a line about it. The whole tile opens it; the link is the title, so it is read out as that. */
export const Tile = memo(
  function Tile({ project: p, place, theme, heading: H, id, inert, note, checks }: TileProps) {
    const dress = dressOf(theme);
    const chart = p.figure.kind === "chart" ? p.figure.chart : null;
    const number = APART.has(dress) || (dress === HUGE && !byFigures(p.title).some((w) => w.figure)) ? resultOf({ title: p.title, summary: p.summary, chart }) : null;
    // Where the title holds the number and this one has none, the line under it shows it.
    const said = APART.has(dress) || dress === HUGE || byFigures(p.title).some((w) => w.figure) ? null : resultOf(p);
    const words = dress === HUGE || !APART.has(dress) ? <Figures words={p.title} /> : p.title;
    return (
      <div className="nh-tile" {...placeAttrs(place)} data-number={number ? "" : undefined} data-plain={hasFigure(p.figure) ? undefined : ""} style={{ "--fit": titleFit(p.title), "--n": dress === HUGE ? wallNumber(theme, number, p.title) : undefined } as Vars}>
        <div className="nh-words">
          {number && dress === HUGE && (
            <p className="nh-n" data-figure>
              {number}
            </p>
          )}
          <H id={id} className="nh-title">
            {p.href ? (
              <Link href={p.href} inert={inert || undefined}>
                {words}
              </Link>
            ) : (
              <span>{words}</span>
            )}
          </H>
          {p.summary && <p className="nh-text">{said ? <Figures words={p.summary} only={said} /> : p.summary}</p>}
          {note && (
            <p data-checks-note className="nh-small">
              {note}
            </p>
          )}
          {checks &&
            (p.checked === false ? (
              <p data-checks="when-published" className="nh-small">
                <CircleDashed aria-hidden size={15} strokeWidth={2} />
                {p.sourceAttached ? "Source attached, checked when published" : "Checked when published"}
              </p>
            ) : (
              <p className="nh-small">
                <CircleCheck aria-hidden size={15} strokeWidth={2.25} />
                {p.sourceAttached ? "Source attached and checked" : "Checked by exhbt"}
              </p>
            ))}
        </div>
        {number && dress !== HUGE && (
          <p className="nh-n" data-figure>
            {number}
          </p>
        )}
        {hasFigure(p.figure) && (
          <div className="nh-fig" data-key-figure={p.figure.kind}>
            <Picture project={p} theme={theme} />
          </div>
        )}
      </div>
    );
  },
  (a, b) => {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]) as Set<keyof TileProps>;
    return [...keys].every((k) => (k === "place" ? samePlace(a.place, b.place) : Object.is(a[k], b[k])));
  },
);

/** A title longer than a line or two comes down a little, never below 70% of the theme's size. */
const titleFit = (title: string) => Math.max(0.7, Math.min(1, Math.sqrt(40 / Math.max(1, title.length)))).toFixed(2);

/** How long the number runs that Gallery prints on the wall, in ems, so it keeps to its column. */
const wallNumber = (theme: PortfolioTheme, number: string | null, title: string) =>
  Math.max(1, ...[number ?? "", ...byFigures(title).flatMap((w) => (w.figure ? [w.text] : []))].map((n) => runs(idOf(theme), n, parseFloat(theme.type.tracking) || 0))).toFixed(2);

/** The project's picture: its graph, its image or the steps of how it was done. */
function Picture({ project: { figure, imageUrl }, theme }: { project: HomeProject; theme: PortfolioTheme }) {
  switch (figure.kind) {
    case "chart":
      return figure.sketch ? <SketchView sketch={figure.sketch} chart={figure.chart} theme={theme} /> : <ThemedChart data={figure.chart} theme={theme} />;
    case "image":
      return imageUrl ? <img src={imageUrl} alt={figure.alt} /> : <p className="nh-text">{figure.alt}</p>;
    case "flow":
      return (
        <ol aria-label="How it was done" className="nh-steps">
          {figure.steps.map((s, i) => (
            <li key={`${i}-${s}`}>{s}</li>
          ))}
        </ol>
      );
  }
}
