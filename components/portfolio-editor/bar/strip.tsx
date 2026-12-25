import "../css/bar.css";
import type { MouseEvent, ReactNode } from "react";
import { Check, Circle, X } from "lucide-react";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Step, Stepper } from "@astryxdesign/core/Stepper";
import { Text } from "@astryxdesign/core/Text";
import type { PortfolioData } from "@/app/(app)/portfolio/load";
import type { BuilderState } from "@/app/(app)/portfolio/steps";
import { Button } from "@/components/ui/Button";
import { AIM_LABEL, aimNow } from "@/lib/aim";
import { PLAN_NAMES } from "@/lib/entitlements";
import { isStartingLook } from "@/lib/portfolio-themes";
import { OfferStill } from "../refresh/offer-lazy";
import type { PortfolioEditorApi } from "../runtime";
import { pointAt, pointAtSave, pointWhen, showEmployerView } from "./point";

export { writeStripHidden } from "./strip-cookie";

/*
 * The first-run strip's words, its steps and how it is drawn, with no hooks and no state, so the
 * loading view (StandIn.tsx, in the gate's own chunk) can draw the same strip, inert, where the
 * editor's strip will be: nothing moves when the editor arrives. FirstRun.tsx keeps the state (which
 * step is shown, Skip, Hide) and passes it in. Decision 0031, "A new student"; 0033, G5.
 */

/** What the strip knows to tick its items. */
export type Facts = { aim: boolean; name: boolean; headline: boolean; photo: boolean; look: boolean; exhbt: boolean };

/**
 * The first item, the job or industry the person wants (decision 0042). `asked` is whether nothing said as the page was
 * read, which decides for the whole visit whether the item is drawn; `now` is what they want as the page stands, or "".
 */
export type StripAim = { asked: boolean; now: string };

/** `go` is given the strip's button that was pressed: what opens a sheet passes it to `open`, which gives the focus back to it. */
type Item = { id: keyof Facts; label: string; optional?: boolean; go(api: PortfolioEditorApi, pressed?: HTMLElement): void };
/** A press that points at a control. It is not a tick: nothing has to be done. `hideWhenOnlyYou` drops it where no employer can see the page. */
type Pointer = { id: string; label: string; hideWhenOnlyYou?: boolean; go(api: PortfolioEditorApi): void };
/** `leadOnlyYou` is the lead where only the person can see their page (onlyYouOf), when it differs. */
export type StripStep = { id: string; label: string; description: string; lead: string; leadOnlyYou?: string; items: Item[]; pointers?: Pointer[]; done(f: Facts): boolean; action?: { label: string; go(api: PortfolioEditorApi): void } };

/** Scrolls to where the first project goes: the band that says "Your best project goes here", else the Add tile. */
function toFirstProject(): void {
  const root = document.querySelector<HTMLElement>('[data-editor="portfolio"][data-ready]');
  const at = root?.querySelector<HTMLElement>("#best-work-h") ?? root?.querySelector<HTMLElement>("[data-add-tile], [data-owner]");
  if (!at) return;
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  at.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
  const button = at.closest("section, header, [data-owner]")?.querySelector<HTMLElement>("a[href], button") ?? null;
  const target = button ?? at;
  target.focus?.({ preventScroll: true });
  pointAt(target);
}

/** The strip's words and steps, in one place. */
export const STRIP = {
  title: "Your exhbt in three steps",
  lead: "This page is your exhbt. Type straight onto it.",
  /** Where only the person can see the page (onlyYouOf): no employer will see it. */
  leadOnlyYou: `This page is your exhbt. On ${PLAN_NAMES.free} only you can see it. Type straight onto it.`,
  skip: "Skip to your first project",
  hide: "Hide this",
  next: "Next",
  aimingFor: "Aiming for",
  steps: [
    {
      // A true head start: signing up was the first step, so the strip starts one in (decision 0033, G5).
      id: "account",
      label: "Account",
      description: "Done",
      lead: "Your account is ready. Next, your exhbt.",
      items: [],
      done: () => true,
    },
    {
      id: "page",
      label: "Your exhbt",
      description: "About a minute",
      lead: "Who you are, in a line or two.",
      items: [
        { id: "aim", label: AIM_LABEL, go: (api, pressed) => api.open("aim", pressed) },
        { id: "name", label: "Your name", go: (api) => api.jumpTo("profile.name") },
        { id: "headline", label: "One line about you", go: (api) => api.jumpTo("profile.headline") },
        { id: "photo", label: "A photo", optional: true, go: (api, pressed) => { api.open("photo", pressed); pointWhen('[data-sheet="photo"]'); } },
        { id: "look", label: "Pick a look", go: (api, pressed) => { api.open("look", pressed); pointWhen("[data-look-menu]"); } },
      ],
      pointers: [
        { id: "visitor", label: "See it as an employer would", hideWhenOnlyYou: true, go: showEmployerView },
        { id: "saves", label: "It saves as you type", go: () => pointAtSave() },
      ],
      done: (f) => f.aim && f.name && f.headline && f.look,
    },
    {
      // The id stays "exhbt": addresses and tests already key the step on it. The label is the new name (0035).
      id: "exhbt",
      label: "Your first project",
      description: "Your work, written up",
      lead: "A project is one piece of work on your exhbt: what you did, how, and the result. When it's live, it has a link to send.",
      leadOnlyYou: "A project is one piece of work on your exhbt: what you did, how, and the result. It stays a draft that only you can see.",
      items: [],
      done: (f) => f.exhbt,
      action: { label: "Show me where it goes", go: () => toFirstProject() },
    },
  ] as StripStep[],
};

/**
 * Whether only the person can see their page: a plan with no public page (Free), whether or not a plan can be bought now.
 * The strip then says so, and nothing about employers or links to send.
 */
export const onlyYouOf = (data: PortfolioData): boolean => !data.builder.plan.isPublic;

/** What the strip says of the job or industry. The editor keeps `asked` as it was when the page loaded (FirstRun.tsx). */
export const stripAimOf = (data: PortfolioData, now: { told?: string; lookingFor: string }): StripAim => ({ asked: data.aimKnown === "", now: aimNow(data, now)?.aim ?? "" });

/**
 * The facts from the loader's data and the edited state. `lookChosen` is what only the editor knows: the
 * Look menu opened this visit, or the look changed since it opened. A look other than the default counts.
 */
export function factsOf(data: PortfolioData, now: { name: string; headline: string; themeId: string }, aim: StripAim, lookChosen = false): Facts {
  return {
    aim: !aim.asked || aim.now !== "",
    name: now.name.trim().length > 0,
    headline: now.headline.trim().length > 0,
    photo: Boolean(data.builder.photoUrl),
    look: lookChosen || !isStartingLook(now.themeId),
    exhbt: data.builder.projects.length + data.builder.drafts.length + data.ownerOnly.length > 0,
  };
}

/** The step shown when the person has not picked one: the first not done, the last after Skip, or Your Exhbt once every step is done (Show the guide). */
export function stepShown(facts: Facts, skipped = false): number {
  const steps = STRIP.steps;
  if (skipped) return steps.length - 1;
  const i = steps.findIndex((s) => !s.done(facts));
  return i < 0 ? 1 : i;
}

/** Whether there is nothing left for the strip to say. The job or industry alone doesn't keep it up, or bring it back to someone who has finished. */
export const allDone = (facts: Facts) => STRIP.steps.every((s) => s.done({ ...facts, aim: true }));

type Handlers = { api: PortfolioEditorApi; hide(): void; skip(): void; view(step: number): void };

/**
 * The strip as drawn. With no `on` it is the loading view's copy: the same boxes, nothing to press.
 * `narrow` is the one-line strip (a window under 48rem); `size` the bar's control size (md under a finger);
 * `onlyYou`, its words where only the person can see the page (onlyYouOf); `aim`, the job or industry's item; `aimPassed`,
 * whether Next leaves that item behind (its sheet was opened and closed).
 */
export function StripView({ facts, aim, aimPassed = false, current, narrow, size, onlyYou = false, on }: { facts: Facts; aim: StripAim; aimPassed?: boolean; current: number; narrow: boolean; size: "sm" | "md"; onlyYou?: boolean; on?: Handlers }): ReactNode {
  const steps = STRIP.steps;
  const step = steps[current]!;
  const press = (run: (h: Handlers, pressed: HTMLElement) => void) => (on ? (e: MouseEvent) => run(on, e.currentTarget as HTMLElement) : undefined);
  const hideButton = <IconButton label={STRIP.hide} tooltip={STRIP.hide} variant="ghost" size={size} icon={<X aria-hidden size={18} />} onClick={press((h) => h.hide())} />;

  if (narrow) {
    // Next goes to what is still to do and leaves out what is optional (the photo), so it goes job (once), name, line,
    // look, then the first exhbt, never back to a photo the person closed. The photo stays a press away: "Add a photo" on the page.
    const next = step.items.find((i) => !i.optional && !facts[i.id] && !(i.id === "aim" && aimPassed));
    const go = (h: Handlers, pressed: HTMLElement) => (next ? next.go(h.api, pressed) : step.action ? step.action.go(h.api) : h.view(Math.min(steps.length - 1, current + 1)));
    return (
      <section className="pe-first" aria-label={STRIP.title} data-first-run={on ? "narrow" : undefined} data-step={step.id}>
        <div className="pe-first-head">
          <Text type="body" weight="semibold" className="pe-first-line">
            {`Step ${current + 1} of ${steps.length}: ${step.label}`}
          </Text>
          <span className="pe-first-actions">
            <Button size={size} onClick={press(go)} label={next ? `${STRIP.next}: ${next.label}` : step.action ? `${STRIP.next}: ${step.action.label}` : STRIP.next}>
              {STRIP.next}
            </Button>
            {hideButton}
          </span>
        </div>
      </section>
    );
  }

  return (
    <section className="pe-first" aria-labelledby={on ? "pe-first-h" : undefined} data-first-run={on ? "wide" : undefined} data-step={step.id}>
      <div className="pe-first-head">
        <div>
          <h2 id={on ? "pe-first-h" : undefined} className="pe-first-title">
            {STRIP.title}
          </h2>
          <Text type="body" color="secondary" className="pe-first-lead">
            {onlyYou ? STRIP.leadOnlyYou : STRIP.lead}
          </Text>
        </div>
        <span className="pe-first-actions">
          {current < steps.length - 1 && !facts.exhbt && (
            <Button size={size} onClick={press((h) => h.skip())}>
              {STRIP.skip}
            </Button>
          )}
          {hideButton}
        </span>
      </div>
      <div className="pe-first-body">
        <div className="pe-first-steps">
          <Stepper activeStep={current} label={STRIP.title} density="compact" onStepClick={on ? (i) => on.view(i) : undefined}>
            {steps.map((s, i) => (
              <Step key={s.id} step={i} label={s.label} description={s.description} indicator={s.done(facts) ? "auto" : "number"} status={s.done(facts) ? "success" : undefined} data-strip-step={s.id} data-done={s.done(facts) ? "true" : undefined} />
            ))}
          </Stepper>
        </div>
        <div className="pe-first-now">
          <Text type="body" className="pe-first-lead">
            {onlyYou && step.leadOnlyYou ? step.leadOnlyYou : step.lead}
          </Text>
          {step.items.length > 0 && (
            <ul className="pe-first-todo">
              {step.items.filter((item) => item.id !== "aim" || aim.asked).map((item) => {
                const done = facts[item.id];
                const label = item.id === "aim" && done ? `${STRIP.aimingFor}: ${aim.now}` : item.label;
                return (
                  <li key={item.id} data-todo={item.id} data-done={done ? "true" : undefined}>
                    <Button size={size} onClick={press((h, pressed) => item.go(h.api, pressed))} label={`${label}${item.optional ? " (optional)" : ""}${done ? ", done" : ""}`}>
                      {done ? <Check aria-hidden size={16} strokeWidth={2.75} className="pe-first-tick" /> : <Circle aria-hidden size={16} strokeWidth={2} className="pe-first-open" />}
                      <span className="pe-first-name">{label}</span>
                      {item.optional && <span className="pe-first-optional">optional</span>}
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
          {step.pointers && (
            <ul className="pe-first-todo">
              {step.pointers
                .filter((p) => !(onlyYou && p.hideWhenOnlyYou))
                .map((p) => (
                  <li key={p.id} data-pointer={p.id}>
                    <Button size={size} onClick={press((h) => p.go(h.api))}>
                      {p.label}
                    </Button>
                  </li>
                ))}
            </ul>
          )}
          {step.action && (
            <span>
              <Button size={size} onClick={press((h) => step.action!.go(h.api))}>
                {step.action.label}
              </Button>
            </span>
          )}
        </div>
      </div>
    </section>
  );
}

/** What someone who knew the old names is told, once (decision 0044, lib/new-names.ts). */
export const NAMES = {
  title: "New names",
  line: "Your whole page is now called your exhbt. What we called an exhbt is now a project.",
  /** Said only where the plan opens their page: a reserved address never had a link that worked. */
  links: "Your links still work.",
  close: "Close this note",
};

/** The note, in the strip's place until it is closed; steps still to do wait behind it. With no `close` it is the loading view's copy. */
export function NamesView({ size, isPublic, close }: { size: "sm" | "md"; isPublic: boolean; close?: () => void }) {
  return (
    <section className="pe-first" aria-label={NAMES.title} data-names-note={close ? "" : undefined}>
      <div className="pe-first-head pe-first-note">
        <Text type="body" className="pe-first-lead">
          {isPublic ? `${NAMES.line} ${NAMES.links}` : NAMES.line}
        </Text>
        <IconButton label={NAMES.close} tooltip={NAMES.close} variant="ghost" size={size} icon={<X aria-hidden size={18} />} onClick={close} />
      </div>
    </section>
  );
}

/**
 * The strip as the loading view draws it (StandIn.tsx, under the empty bar): the strip the editor will
 * draw first, inert and hidden from assistive technology. The server knows neither the window's width
 * nor the pointer, so each of the four is drawn and CSS shows the one that applies (css/bar.css). Where the
 * editor's strip would not show, "Hide this" included (STRIP_COOKIE, read by the server), it draws the offer
 * of a refresh, as the editor does, or nothing. That one is drawn alike at every width, so there is one of it.
 */
export function StripStandIn({ data, state }: { data: PortfolioData; state: BuilderState }): ReactNode {
  if (data.namesNote)
    return (
      <div aria-hidden inert className="pe-first-standin" data-first-run-stand-in="">
        {(["sm", "md"] as const).map((size) => (
          <div key={size} data-variant={`any-${size}`}>
            <NamesView size={size} isPublic={data.builder.plan.isPublic} />
          </div>
        ))}
      </div>
    );
  const instead = data.refresh ? (
    <div aria-hidden inert className="pe-first-standin" data-first-run-stand-in="">
      <OfferStill data={data} page={state.arrangement} />
    </div>
  ) : null;
  if (data.stripHidden) return instead;
  const aim = stripAimOf(data, { told: state.arrangement.aim, lookingFor: state.profile.lookingFor });
  const facts = factsOf(data, { name: state.profile.name, headline: state.profile.headline, themeId: state.arrangement.themeId }, aim);
  if (allDone(facts)) return instead;
  const current = stepShown(facts);
  return (
    <div aria-hidden inert className="pe-first-standin" data-first-run-stand-in="">
      {(["wide-sm", "wide-md", "narrow-sm", "narrow-md"] as const).map((v) => (
        <div key={v} data-variant={v}>
          <StripView facts={facts} aim={aim} current={current} narrow={v.startsWith("narrow")} size={v.endsWith("md") ? "md" : "sm"} onlyYou={onlyYouOf(data)} />
        </div>
      ))}
    </div>
  );
}
