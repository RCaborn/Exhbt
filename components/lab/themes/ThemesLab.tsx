"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import { flushSync } from "react-dom";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { Switch } from "@astryxdesign/core/Switch";
import { Text } from "@astryxdesign/core/Text";
import { MadeWith } from "@/components/brand/MadeWith";
import { projectDress } from "@/components/exhbt/project-dress";
import { PersonPage, useLab } from "@/components/lab/LabFrame";
import { ProjectPager } from "@/components/portfolio/ProjectNav";
import { ProjectView } from "@/components/portfolio/ProjectView";
import { ThemedHome as HomePage } from "@/components/portfolio/themes/ThemedHome";
import { ThemedJob as JobLinkPage } from "@/components/portfolio/themes/ThemedJob";
import { ThemeDock } from "@/components/portfolio/ThemeDock";
import { fontFamily, lookAttrs, printStyle, themeStyle } from "@/components/portfolio/themeFonts";
import { demoExhbts, demoHomeProjects, demoNotes, demoOwner, demoPortfolio } from "@/lib/exhbt";
import { NEW_DEFAULT_THEME, NEW_THEMES } from "@/lib/every-theme";
import { moveTo } from "./change-theme";
import { sampleJob } from "./job";
import { addressOf, BASE, HOME, JOB, placeOf, type Place } from "./place";

/** Stands in for a photo: a grey figure, so no one's picture is made up. */
const STAND_IN = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path fill="#c9c9c7" d="M0 0h100v100H0z"/><circle cx="50" cy="40" r="17" fill="#8f8f8c"/><path d="M14 100c0-24 16-37 36-37s36 13 36 37z" fill="#8f8f8c"/></svg>')}`;

/**
 * The eight new themes on one real page of each kind (decision 0047): the person's home page, a project and a job link,
 * drawn by the components a live exhbt uses, with the demo's person and projects. The eight are along a glass dock at
 * the foot, and pressing one changes the page behind it (change-theme.ts).
 */
export function ThemesLab({ start }: { start: Place }) {
  const { moves } = useLab();
  const [place, setPlace] = useState(start);
  const now = useRef(start);
  const root = useRef<HTMLDivElement>(null);
  const theme = NEW_THEMES.find((t) => t.id === place.theme) ?? NEW_DEFAULT_THEME;
  const paper = printStyle(theme);
  const photoUrl = place.photo ? STAND_IN : null;

  function go(to: Partial<Place>, how: "replace" | "push" | "none" = "replace") {
    const next = { ...now.current, ...to };
    const turned = next.page !== now.current.page;
    now.current = next;
    const change = () => {
      flushSync(() => setPlace(next));
      if (turned) scrollTo({ top: Math.min(scrollY, root.current!.getBoundingClientRect().top + scrollY), behavior: "instant" });
    };
    if (root.current) moveTo(root.current, change, { still: !moves, keepPlace: !turned });
    if (how === "push") history.pushState(null, "", addressOf(next));
    if (how === "replace") history.replaceState(null, "", addressOf(next));
  }
  const goBack = useRef(go);
  useEffect(() => {
    goBack.current = go;
  });
  useEffect(() => {
    const back = () => goBack.current(placeOf(new URLSearchParams(location.search)), "none");
    addEventListener("popstate", back);
    return () => removeEventListener("popstate", back);
  }, []);

  // Every theme's faces once the page is up, so a press never shows a stand-in letter on its way.
  useEffect(() => {
    const t = setTimeout(() => {
      for (const { type, parts } of NEW_THEMES) {
        // A face that fails to come is only a face late: the page shows the next one in its list.
        const load = (font: string) => void document.fonts.load(font).catch(() => {});
        load(`${type.displayWeight} 40px ${fontFamily(type.display)}`);
        load(`400 16px ${fontFamily(type.body)}`);
        load(`600 16px ${fontFamily(type.body)}`);
        if (parts) for (const w of [parts.words.axis, parts.words.note, parts.words.area]) load(`${w.italic ? "italic " : ""}${w.weight} 14px ${fontFamily(w.face)}`);
      }
    }, 600);
    return () => clearTimeout(t);
  }, []);

  /** The page's own links go to the person's other pages here; any other link is left alone. */
  function follow(e: MouseEvent) {
    const a = (e.target as Element).closest<HTMLAnchorElement>("a[href]");
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || !a.getAttribute("href")!.startsWith(BASE)) return;
    e.preventDefault();
    const slug = a.pathname.slice(BASE.length + 1);
    go({ page: demoExhbts.some((x) => x.slug === slug) ? slug : HOME }, "push");
    const h = root.current?.querySelector<HTMLElement>("h1");
    if (h) {
      h.tabIndex = -1;
      h.focus({ preventScroll: true });
    }
  }

  const i = demoExhbts.findIndex((e) => e.slug === place.page);
  const project = demoExhbts[i];
  const kind = project ? "project" : place.page;
  return (
    <main id="main">
      <div className="flex items-center justify-between gap-x-2 border-b border-line bg-surface px-2 py-2 sm:justify-start sm:gap-x-6 sm:px-8 print:hidden">
        <h1 className="sr-only">Themes</h1>
        <SegmentedControl label="Page" value={kind} onChange={(v) => go({ page: v === "project" ? demoExhbts[0]!.slug : v }, "push")} size="lg">
          <SegmentedControlItem value={HOME} label="Home" />
          <SegmentedControlItem value="project" label="A project" />
          <SegmentedControlItem value={JOB} label="A job link" />
        </SegmentedControl>
        <Switch label="Photo" value={place.photo} onChange={(photo) => go({ photo })} />
      </div>
      <PersonPage>
        <div
          ref={root}
          data-themes-lab={kind}
          {...lookAttrs(theme)}
          style={themeStyle(theme)}
          onClick={follow}
          className="relative min-h-svh overflow-x-clip bg-[var(--pf-ground)] pb-40 text-[color:var(--pf-ink)] print:pb-0"
        >
          {paper && <style>{paper}</style>}
          {kind === HOME && (
            <HomePage
              person={{ ...demoPortfolio.person, photoUrl }}
              theme={theme}
              projects={demoHomeProjects().map((p) => ({ ...p, href: `${BASE}/${p.id}` }))}
              featuredId={null}
              sections={demoPortfolio.sections}
              tiles={demoPortfolio.tiles}
              checksNote={demoNotes.featuredTicks}
            />
          )}
          {project && (
            <div className="mx-auto max-w-[64rem] px-4 pt-8 pb-10 sm:px-8 sm:pt-12">
              <ProjectView
                doc={project.doc}
                owner={{ name: demoOwner.name, photoUrl, bio: demoOwner.headline, homeHref: BASE, shape: theme.photo }}
                checkedOn={project.checkedOn}
                checksNote={demoNotes.ticks}
                sidebarLabels="plain"
                headingLevel="h1"
                dress={projectDress(theme)}
              />
              <ProjectPager base={BASE} prev={demoExhbts[i - 1]} next={demoExhbts[i + 1]} />
              <MadeWith />
            </div>
          )}
          {kind === JOB && <JobLinkPage data={{ ...withLinks(sampleJob(photoUrl, BASE)), theme }} embedded />}
          <div className="pointer-events-none fixed inset-x-0 bottom-[calc(12px+env(safe-area-inset-bottom))] z-20 flex justify-center px-2 lg:bottom-[18px] print:hidden">
            <ThemeDock themes={NEW_THEMES} chosen={theme.id} onChoose={(id) => go({ theme: id })} legend="Theme" name="lab-theme" className="pointer-events-auto" />
          </div>
        </div>
      </PersonPage>
      <div className="px-4 pt-5 pb-32 sm:px-8 print:hidden">
        <Text as="p" color="secondary">
          Alex is real. The work and the job are made up. The finer graphs from the pictures aren’t in this copy yet.
        </Text>
      </div>
    </main>
  );
}

/** The job's projects open here, not on /demo. */
const withLinks = (job: ReturnType<typeof sampleJob>) => ({ ...job, items: job.items.map((it) => ({ ...it, project: { ...it.project, href: `${BASE}/${it.project.id}` } })) });
