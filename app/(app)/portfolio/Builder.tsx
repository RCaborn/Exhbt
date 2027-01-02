"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { Undo2 } from "lucide-react";
import { TrialThenReload } from "@/components/site/FreeTrial";
import { Button } from "@/components/ui/Button";
import type { AimLoaded } from "@/lib/aim";
import type { Plan } from "@/lib/entitlements";
import { savingChanges } from "@/lib/portfolio-changes";
import { SECTION_NAMES } from "@/lib/portfolio-layout";
import { profileProblems, type ProfileDraft } from "@/lib/portfolio-profile";
import { DEFAULT_THEME, isStartingLook, themeAmong, type PortfolioTheme, type ThemeSet } from "@/lib/portfolio-themes";
import { useHydrated } from "@/lib/use-hydrated";
import { saveBuilderAction } from "./actions";
import { personOf, problemOf } from "./builder-state";
import { homeFrom, Preview } from "./Preview";
import { StepLook } from "./StepLook";
import { StepProjects } from "./StepProjects";
import { StepPublish } from "./StepPublish";
import { StepYou } from "./StepYou";
import { isStep, STEPS, type BuilderPlan, type BuilderProject, type BuilderState, type Step, type ThemeLock } from "./steps";
import { useBuilder } from "./useBuilder";
import { Tick } from "@/components/ui/Tick";

/** The step with the new themes comes down only where they are offered (decision 0047). */
const StepTheme = dynamic(() => import("./StepTheme").then((m) => m.StepTheme));

/** The step builder's Undo, which takes the focus when the thing that had it is removed (parkFocus). */
const UNDO_ID = "builder-undo";

/**
 * What Undo puts back, but for the job or industry they want: it is typed, so it is not a change to undo. And a look
 * they are no longer offered stays as it is now, since the server would not take it back.
 */
const putBack = (offered: (themeId: string) => boolean) => (back: BuilderState, now: BuilderState): BuilderState => ({
  ...back,
  arrangement: { ...back.arrangement, aim: now.arrangement.aim, themeId: offered(back.arrangement.themeId) ? back.arrangement.themeId : now.arrangement.themeId },
});

/**
 * Build your portfolio (decision 0016): one guided flow, You, Your look, Your projects and Publish,
 * with a progress rail, a live preview of the whole page (beside the steps on a wide screen, under
 * them on a phone) and autosave with one quiet status line. Every change shows in the preview at
 * once and saves itself about half a second later (useBuilder); the server checks it all again.
 */

const TITLES: Record<Step, string> = {
  you: "About you",
  look: "Your look",
  projects: "Your projects",
  publish: "Publish and share",
};
const INTROS: Record<Step, string> = {
  you: "Your name, a photo and a line in your own words. This is what an employer reads first.",
  look: "",
  projects: "",
  publish: "",
};

const STATUS_TEXT = { saved: "Saved", pending: "Saving soon", saving: "Saving" } as const;

export type BuilderProps = {
  step: Step;
  initial: BuilderState;
  projects: BuilderProject[];
  drafts: { id: string; title: string; live: boolean }[];
  photoUrl: string | null;
  username: string | null;
  plan: BuilderPlan;
  addressBlocked: { reason: string; upgradeTo?: Plan } | null;
  /** The sets of looks to list, in order (THEMES_IN). With two, the second goes under a heading: "Earlier looks". */
  lookSets: readonly ThemeSet[];
  /** The new themes this page may draw (load.ts): all of them where they are offered, else the one their page is on. */
  newThemes: readonly PortfolioTheme[];
  /** By look: the ones their plan doesn't have. */
  locks: Record<string, ThemeLock>;
  savedButLocked: string | null;
  viewHref: string | null;
};
/** What the loader knew of the job or industry they want (load.ts), for the You step. */
type Known = { aim: AimLoaded };

export function Builder(props: BuilderProps & Known) {
  const { initial, projects, drafts, photoUrl, username, plan, addressBlocked, lookSets, newThemes: given, locks, savedButLocked, viewHref } = props;
  const ready = useHydrated();
  const offered = (themeId: string) => lookSets.includes(themeAmong(given, themeId)?.set ?? "earlier");
  // Of the look, the star and the order a save says only what this window has changed (decision 0055).
  const [saving] = useState(() => savingChanges(initial, saveBuilderAction));
  const { state, status, change, undo, undoable, retry } = useBuilder<BuilderState>(initial, saving.save, problemOf, putBack(offered));
  const [step, setStep] = useState<Step>(props.step);
  const [visited, setVisited] = useState<Set<Step>>(() => new Set([props.step]));
  // A look on the preview and not saved: one the plan doesn't have, and with the new themes on, any they are trying.
  const [trying, setTrying] = useState<string | null>(null);
  const newThemes = lookSets.includes("new");
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  // Back and forward in the browser move between steps.
  useEffect(() => {
    const onPop = () => {
      const s = new URLSearchParams(window.location.search).get("step");
      setStep(isStep(s) ? s : "you");
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  // After a step change (not the first render), focus its heading so a screen reader hears where it is.
  useEffect(() => {
    if (!moved.current) return;
    heading.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, [step]);

  const go = (next: Step) => {
    if (next === step) return;
    moved.current = true;
    setStep(next);
    setVisited((v) => new Set(v).add(next));
    window.history.pushState(null, "", `?step=${next}`);
  };

  const index = STEPS.findIndex((s) => s.id === step);
  const a = state.arrangement;
  // One they were only trying stays on its own step, so the preview on the others is the page as it is saved.
  const theme = themeAmong(given, (newThemes && step !== "look" ? null : trying) ?? a.themeId) ?? DEFAULT_THEME;
  const person = personOf(state.profile, username, photoUrl, a.header.linkedin);
  const listed = new Set(projects.map((p) => p.id));
  const counts = {
    // What they did, which a step's tick goes by on every plan. `live` below also needs a plan that opens the page.
    published: projects.filter((p) => p.published && !a.hidden.includes(p.id)).length,
    live: projects.filter((p) => p.live && !a.hidden.includes(p.id)).length,
    hidden: a.hidden.filter((id) => listed.has(id)).length,
    drafts: drafts.filter((d) => !d.live).length,
  };
  const done: Record<Step, boolean> = {
    you: Boolean(state.profile.name.trim() && (photoUrl || state.profile.bio.trim())),
    look: visited.has("look") || !isStartingLook(a.themeId),
    projects: counts.published > 0,
    publish: Boolean(username) && plan.isPublic && counts.live > 0,
  };

  const setProfile = <K extends keyof ProfileDraft>(key: K, value: ProfileDraft[K], undoLabel?: string) =>
    change((s) => ({ ...s, profile: { ...s.profile, [key]: value } }), undoLabel);
  const changeArrangement = (update: (x: BuilderState["arrangement"]) => BuilderState["arrangement"], undoLabel?: string) =>
    change((s) => {
      const next = update(s.arrangement);
      return next === s.arrangement ? s : { ...s, arrangement: next };
    }, undoLabel);
  const pickLook = (id: string) => {
    const look = themeAmong(given, id);
    if (!look) return;
    // A look the plan doesn't have previews, but isn't saved (the colourways come with their look).
    if (locks[look.look]) return setTrying(look.id);
    setTrying(null);
    changeArrangement((x) => ({ ...x, themeId: look.id }), offered(a.themeId) ? `Changed the look to ${look.variant ? `${look.name}, ${look.variant.name}` : look.name}` : undefined);
  };
  const tryLook = (id: string) => setTrying(id === a.themeId ? null : id);
  // Found by its id, as the exhbt editor finds its Undo (components/exhbt-editor/topbar/UndoButton.tsx): Button.tsx passes no ref.
  const parkFocus = () => requestAnimationFrame(() => document.getElementById(UNDO_ID)?.focus({ preventScroll: true }));

  const statusLine =
    status.kind === "invalid" ? `Not saved yet. ${status.message}` : status.kind === "error" ? `Couldn’t save. ${status.message}` : ((status.kind === "saved" && status.note) || STATUS_TEXT[status.kind]);

  // A free trial started from one of the offers here (decision 0069) loads the page anew, once what was typed is saved.
  const saved = useRef(true);
  saved.current = status.kind === "saved";
  const again = useRef(retry);
  again.current = retry;
  const allSaved = useCallback(async () => {
    if (!saved.current) again.current();
    for (let i = 0; i < 30 && !saved.current; i++) await new Promise((done) => setTimeout(done, 100));
    return saved.current;
  }, []);

  const page = (
    <div className="bg-mist" data-ready={ready ? "true" : undefined}>
      <div className="mx-auto max-w-[84rem] px-4 pt-8 pb-16 sm:px-8 lg:pt-10">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <h1>Build your exhbt</h1>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <a href="#job-links" className="link text-sm font-semibold">
              Job links
            </a>
            {viewHref && done.publish && (
              <a href={viewHref} className="link text-sm font-semibold">
                View my exhbt
              </a>
            )}
          </div>
        </div>

        <nav aria-label="Steps" className="mt-6">
          <p className="mb-2 text-sm text-graphite sm:hidden">
            Step {index + 1} of {STEPS.length}
          </p>
          {/* A column is never narrower than its words, so the current step's name stays on one line on a phone. */}
          <ol className="grid grid-cols-[repeat(4,minmax(min-content,1fr))] gap-2 sm:gap-3">
            {STEPS.map((s, i) => {
              const current = s.id === step;
              return (
                <li key={s.id}>
                  <a
                    href={`?step=${s.id}`}
                    aria-current={current ? "step" : undefined}
                    onClick={(e) => {
                      e.preventDefault();
                      go(s.id);
                    }}
                    className="group block rounded-[6px] pt-0.5 focus-visible:outline-offset-4"
                  >
                    <span aria-hidden className={`block h-1.5 rounded-full ${current ? "bg-ink" : done[s.id] ? "bg-jade" : "bg-line"}`} />
                    <span className={`mt-2 flex items-center gap-1.5 text-sm ${current ? "font-semibold text-ink" : "text-graphite group-hover:text-ink"}`}>
                      {done[s.id] && !current ? (
                        <Tick size="xs" />
                      ) : (
                        <span aria-hidden className="tabular-nums">
                          {i + 1}
                        </span>
                      )}
                      <span className={current ? "whitespace-nowrap" : "max-sm:sr-only"}>{s.label}</span>
                      {done[s.id] && <span className="sr-only"> (done)</span>}
                    </span>
                  </a>
                </li>
              );
            })}
          </ol>
        </nav>

        <div className="mt-6 grid gap-6 lg:mt-8 lg:grid-cols-[minmax(0,32rem)_minmax(0,1fr)] lg:gap-8">
          <div className="min-w-0">
            {/* Status and undo stay in view while the step scrolls. */}
            <div className="glass-panel sticky top-0 z-20 -mx-4 px-4 py-2 sm:mx-0 sm:rounded-[14px]">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <p
                  role="status"
                  data-testid="save-status"
                  data-state={status.kind}
                  className={`text-sm ${status.kind === "error" || status.kind === "invalid" ? "font-semibold text-error" : "text-graphite"}`}
                >
                  {statusLine}
                </p>
                {status.kind === "error" && (
                  <button type="button" onClick={retry} className="link text-sm font-semibold">
                    Try again
                  </button>
                )}
                <span className="flex-1" />
                <Button id={UNDO_ID} size="sm" onClick={undo} disabled={!undoable} label={undoable ? `Undo: ${undoable.label}` : "Undo"}>
                  <Undo2 aria-hidden size={15} strokeWidth={2.25} /> Undo
                </Button>
              </div>
            </div>

            {/* The step's card lies in the page: the satin finish's ground and soft shadow, from the theme (decision 0034). */}
            <section
              aria-labelledby="step-heading"
              className="editor-touch mt-4 rounded-[20px] border border-line bg-surface p-5 [background-image:var(--exhbt-finish-surface)] shadow-[var(--exhbt-shadow-rest)] sm:p-8"
            >
              <h2 id="step-heading" ref={heading} tabIndex={-1} className="text-[1.75rem] focus:outline-none">
                {TITLES[step]}
              </h2>
              {INTROS[step] && <p className="mt-2 text-graphite">{INTROS[step]}</p>}
              <div className="mt-6">
                {step === "you" && (
                  <StepYou
                    profile={state.profile}
                    problems={profileProblems(state.profile)}
                    set={setProfile}
                    showLinkedin={a.header.linkedin}
                    setShowLinkedin={(on) => changeArrangement((x) => ({ ...x, header: { ...x.header, linkedin: on } }), `Turned LinkedIn ${on ? "on" : "off"}`)}
                    photo={{ url: photoUrl, maxMb: plan.uploadMb }}
                    aim={{ ...props.aim, told: a.aim ?? "", set: (aim) => changeArrangement((x) => ({ ...x, aim })) }}
                    ready={ready}
                  />
                )}
                {step === "look" && newThemes && (
                  <StepTheme
                    themes={given}
                    picked={trying ?? a.themeId}
                    saved={a.themeId}
                    onPick={tryLook}
                    onUse={() => trying && pickLook(trying)}
                    earlier={lookSets.includes("earlier")}
                    locks={locks}
                    savedButLocked={savedButLocked}
                    page={homeFrom(state, person, projects)}
                    ready={ready}
                  />
                )}
                {step === "look" && !newThemes && (
                  <StepLook
                    themes={given}
                    unlisted={!offered(a.themeId)}
                    picked={trying ?? a.themeId}
                    onPick={pickLook}
                    locks={locks}
                    savedButLocked={savedButLocked}
                    page={homeFrom(state, person, projects)}
                    ready={ready}
                  />
                )}
                {step === "projects" && (
                  <StepProjects state={a} change={changeArrangement} projects={projects} drafts={drafts} plan={plan} ready={ready} onFocusLost={parkFocus} />
                )}
                {step === "publish" && (
                  <StepPublish
                    username={username}
                    viewHref={viewHref}
                    addressBlocked={addressBlocked}
                    plan={plan}
                    counts={counts}
                    hideFromSearch={state.profile.hideFromSearch}
                    setHideFromSearch={(on) => setProfile("hideFromSearch", on)}
                    ready={ready}
                  />
                )}
              </div>

              <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-6">
                {index > 0 ? (
                  <Button onClick={() => go(STEPS[index - 1]!.id)}>Back</Button>
                ) : (
                  <span />
                )}
                {index < STEPS.length - 1 ? (
                  <Button variant="primary" onClick={() => go(STEPS[index + 1]!.id)} label={`Continue to ${STEPS[index + 1]!.label.toLowerCase()}`}>
                    Continue
                  </Button>
                ) : viewHref && plan.isPublic && counts.live > 0 ? (
                  <Button variant="primary" href={viewHref}>
                    View my exhbt
                  </Button>
                ) : (
                  <Button variant="primary" href="/exhbts">
                    Go to your projects
                  </Button>
                )}
              </div>
            </section>
          </div>

          <aside aria-label="Preview of your exhbt" className="min-w-0 lg:sticky lg:top-4 lg:self-start">
            <p className="mb-2 text-sm font-semibold text-graphite">Preview</p>
            <div tabIndex={0} role="region" aria-label="Preview, scrolls" className="overflow-hidden rounded-[20px] border border-line bg-mist shadow-pack lg:max-h-[calc(100svh-4rem)] lg:overflow-y-auto">
              <Preview
                state={state}
                person={person}
                theme={theme}
                projects={projects}
                onSections={(next, moved) => changeArrangement((x) => ({ ...x, sections: next }), `Moved ${SECTION_NAMES[moved]}`)}
                onRemove={(key) => {
                  changeArrangement((x) => ({ ...x, sections: x.sections.filter((k) => k !== key) }), `Removed ${SECTION_NAMES[key]}`);
                  parkFocus();
                }}
              />
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
  return <TrialThenReload settle={allSaved}>{page}</TrialThenReload>;
}
