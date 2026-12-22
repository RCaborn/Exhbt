import Link from "next/link";
import { ViewTabs } from "./ViewTabs";
import { ArrowLeft, ArrowRight, Check, Mail } from "lucide-react";
import { WaitlistForm } from "@/components/waitlist/WaitlistForm";
import { EmailLinkButton } from "@/components/roadmap/EmailLinkButton";
import { PLAN_NAMES } from "@/lib/entitlements";
import { ideaAnchor } from "@/lib/roadmap/chosen";
import { isPhase2Enabled } from "@/lib/site";
import type { IdeasStatus } from "@/lib/roadmap/ideas";
import { SkillRadar } from "@/components/charts/SkillRadar";
import { BuildThis, type BuildState } from "@/components/roadmap/BuildThis";
import { IdeaCard } from "@/components/roadmap/IdeaCard";
import { PlanEditor } from "@/components/roadmap/PlanEditor";
import { SaveIdea, type SaveState } from "@/components/roadmap/SaveIdea";
import { IdeasPending } from "@/components/roadmap/IdeasPending";
import { ProjectsGate } from "@/components/roadmap/ProjectsGate";
import type { Roadmap } from "@/lib/ai/schemas";
import type { Contact } from "@/lib/cv-contact";
import type { ProjectIdea } from "@/lib/store";
import { SKILLS_SOURCE_NOTE } from "@/lib/jobs/claim";
import { chartableSkills, radarSkills, sortGapsByShortfall } from "@/lib/roadmap/skills";
import { Button } from "@/components/ui/Button";

/**
 * Order: everything free first (overview, the radar, strengths), then the project ideas behind
 * the details gate, then what next (docs/decisions/0004).
 */
export const VIEWS = [
  { key: "overview", label: "Overview" },
  { key: "gaps", label: "Gaps" },
  { key: "strengths", label: "Already strong" },
  { key: "projects", label: "Projects" },
  { key: "next", label: "What next" },
] as const;
export type ViewKey = (typeof VIEWS)[number]["key"];

export function parseView(v: string | undefined): ViewKey {
  return VIEWS.some((x) => x.key === v) ? (v as ViewKey) : "overview";
}

/** The Projects page: the gate (no email yet), the plan being shaped, or the settled plan. */
export type ProjectsState =
  | { unlocked: false; prefill: Contact; signedInEmail: string | null }
  | { unlocked: true; ideas: ProjectIdea[]; ideasStatus: IdeasStatus; swapsLeft: number; done: boolean };

type Props = {
  id: string;
  roadmap: Roadmap;
  view: ViewKey;
  emailedTo: string | null;
  signedIn: boolean;
  projects: ProjectsState;
  /** Building an idea as an exhbt (Phase 2 only; left out when it's off). */
  build?: BuildState;
  /** Saving ideas to the person's list (signed in, Phase 2 only; locked on Free). */
  save?: SaveState;
  /**
   * The plan's ideas, for the Gaps radar's "After the projects" view. Empty until the details gate
   * is filled in and the ideas exist: the radar then shows Now only (docs/decisions/0023).
   */
  planIdeas?: ProjectIdea[];
  /** The idea a link back here chose, checked by the page against the ideas shown (lib/roadmap/chosen.ts). */
  chosen?: string;
  /** Whether anyone can pay now (lib/stripe.ts paymentsOpen): What next names a paid plan and the plans only then. */
  paymentsOpen?: boolean;
};

/** The id of the hidden region in the roadmap's card that the ideas' wait speaks through (IdeasPending.tsx). */
const IDEAS_SAID = "ideas-said";

/** The roadmap as five short click-through screens. Each view is its own URL (?view=). */
export function RoadmapViews({ id, roadmap, view, emailedTo, signedIn, projects, build, save, planIdeas = [], chosen, paymentsOpen = false }: Props) {
  const index = VIEWS.findIndex((v) => v.key === view);
  const href = (k: ViewKey) => `/roadmap/${id}?view=${k}`;
  const prev = VIEWS[index - 1];
  // The gate is the way on from Projects until it's filled in.
  const next = view === "projects" && !projects.unlocked ? undefined : VIEWS[index + 1];
  const role = roadmap.targetRole || "your target role";
  // Signed out, an idea's "Email me a link" sends a link to the address the gate was given (BuildThis).
  const buildFor = build?.state === "signed-out" && emailedTo ? { ...build, email: emailedTo } : build;

  return (
    <div className="min-h-[calc(100svh-4.75rem)] bg-mist px-4 pt-8 pb-16 sm:px-8 sm:pt-12">
      <div className="mx-auto max-w-[52rem]">
        <nav aria-label="Roadmap sections">
          <p className="text-sm font-semibold text-graphite sm:hidden">
            {index + 1} / {VIEWS.length} · {VIEWS[index].label}
          </p>
          <div className="hidden sm:block">
            <ViewTabs current={view} views={VIEWS.map((v) => ({ key: v.key, label: v.label, href: href(v.key) }))} />
          </div>
        </nav>

        {/* A card that lies in the page: the satin finish's ground and soft shadow, from the theme (decision 0034). */}
        <div className="mt-6 rounded-[24px] border border-line bg-surface p-6 [background-image:var(--exhbt-finish-surface)] shadow-[var(--exhbt-shadow-rest)] sm:p-10">
          {view === "overview" && <Overview roadmap={roadmap} role={role} href={href} />}
          {view === "gaps" && <Gaps roadmap={roadmap} role={role} planIdeas={planIdeas} />}
          {view === "projects" && <Projects id={id} roadmap={roadmap} role={role} state={projects} build={buildFor} save={save} chosen={chosen} />}
          {view === "strengths" && <Strengths roadmap={roadmap} role={role} />}
          {view === "next" && <Next emailedTo={emailedTo} signedIn={signedIn} id={id} unlocked={projects.unlocked} paymentsOpen={paymentsOpen} />}

          {/* Neither button shrinks, so each keeps its whole label; on a narrow phone the next view drops under the way back. */}
          <div className="mt-10 flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t border-line pt-6">
            {prev ? (
              <Button href={href(prev.key)} label={prev.label} className="shrink-0">
                <ArrowLeft aria-hidden size={18} strokeWidth={2.25} /> {prev.label}
              </Button>
            ) : (
              <span />
            )}
            {next && (
              <Button href={href(next.key)} variant="primary" size="lg" label={next.label} className="next-view ml-auto shrink-0">
                {next.label} <ArrowRight aria-hidden size={18} strokeWidth={2.5} />
              </Button>
            )}
          </div>

          {/* The ideas' wait speaks through this hidden region, which it fills (IdeasPending.tsx). It's in the card on every
              view, so coming from the details gate, where the wait's box arrives already filled, it's in the page and empty
              before the wait begins. Back or Forward from another page draws the card afresh with the box, and the region
              then arrives holding the words. It comes last, so a reader going down the card meets it after the buttons. */}
          <p id={IDEAS_SAID} className="sr-only" aria-live="polite" aria-atomic="true" />
        </div>
      </div>
    </div>
  );
}

function Context({ role }: { role: string }) {
  return <p className="text-sm font-semibold text-graphite">Your roadmap to {role}</p>;
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="mt-6 rounded-[var(--radius)] bg-mist px-5 py-4 text-graphite">{children}</p>;
}

function Overview({ roadmap, role, href }: { roadmap: Roadmap; role: string; href: (k: ViewKey) => string }) {
  const n = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
  return (
    <>
      <h1 className="">
        Your roadmap to <span className="highlight">{role}</span>
      </h1>
      {roadmap.summary && <p className="mt-5 max-w-[38rem] text-lg text-graphite">{roadmap.summary}</p>}
      <ul className="mt-8 divide-y divide-line border-y border-line">
        <SummaryRow href={href("gaps")} label={n(roadmap.gaps.length, "gap to close", "gaps to close")} />
        <SummaryRow href={href("projects")} label="Project ideas to prove them" />
        <SummaryRow href={href("strengths")} label={n(roadmap.strengths.length, "strength already in your CV", "strengths already in your CV")} />
      </ul>
    </>
  );
}

function SummaryRow({ href, label }: { href: string; label: string }) {
  return (
    <li>
      <Link href={href} className="flex items-center justify-between gap-4 py-4 text-[1.1rem] font-semibold hover:text-graphite">
        {label}
        <ArrowRight aria-hidden size={18} strokeWidth={2.25} />
      </Link>
    </li>
  );
}

function Gaps({ roadmap, role, planIdeas }: { roadmap: Roadmap; role: string; planIdeas: ProjectIdea[] }) {
  const skills = chartableSkills(roadmap);
  const radar = skills ? radarSkills(skills, { projects: planIdeas }) : null;
  // The "After the projects" view needs suggested projects that move at least one level.
  const showAfter = Boolean(radar?.some((s) => s.after > s.now));
  const gaps = skills ? sortGapsByShortfall(roadmap.gaps, skills) : roadmap.gaps;
  return (
    <>
      <Context role={role} />
      <h1 className="mt-2">Gaps to close</h1>
      <p className="mt-3 text-graphite">Skills this role asks for that your CV doesn&rsquo;t show yet, or not enough.</p>
      {radar && (
        // Here the chart has the card's whole width (Home's shares a row with words), so from 64rem its two lists go beside it and the chart fills the rest, a little larger than with the lists under it.
        <div className="mt-8">
          <SkillRadar title="You, against what the job asks for" skills={radar} showAfter={showAfter} note={SKILLS_SOURCE_NOTE} layout="beside" />
        </div>
      )}
      {roadmap.gaps.length === 0 ? (
        <Empty>Your CV already covers what this role usually asks for. Look at the projects anyway: evidence beats claims.</Empty>
      ) : (
        <ul aria-label="Gaps to close" className="mt-8 divide-y divide-line border-y border-line">
          {gaps.map((g) => (
            <li key={g.skill} className="grid gap-2 py-5 sm:grid-cols-[1fr_9rem] sm:gap-8">
              <div>
                <p className="text-[1.15rem] font-bold tracking-[-0.01em]">{g.skill}</p>
                <p className="mt-1 text-graphite">{g.whyItMatters}</p>
              </div>
              <p className="sm:text-right">
                <span className="chip">{g.currentEvidence === "none" ? "Not in your CV" : "Some, not enough"}</span>
              </p>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function Projects({
  id,
  roadmap,
  role,
  state,
  build,
  save,
  chosen,
}: {
  id: string;
  roadmap: Roadmap;
  role: string;
  state: ProjectsState;
  build?: BuildState;
  save?: SaveState;
  chosen?: string;
}) {
  if (!state.unlocked) {
    return (
      <>
        <Context role={role} />
        <h1 className="mt-2">Your project ideas</h1>
        <p className="mt-3 text-graphite">Tell us who you are and we&rsquo;ll email you a copy.</p>
        <ProjectsGate id={id} prefill={state.prefill} signedInEmail={state.signedInEmail} />
      </>
    );
  }
  const { ideas, ideasStatus, swapsLeft, done } = state;
  // The ideas are written in the background (docs/decisions/0019). Until they exist there is a
  // progress state, or a way to try again, and never an "empty" page.
  if (ideasStatus !== "ready") {
    return (
      <>
        <Context role={role} />
        <h1 className="mt-2">Projects that would prove them</h1>
        <p className="mt-3 text-graphite">Three ideas, each ending in something real you can attach as evidence.</p>
        <IdeasPending id={id} initial={ideasStatus} region={IDEAS_SAID} />
      </>
    );
  }
  return (
    <>
      <Context role={role} />
      <h1 className="mt-2">{done ? "Your plan" : "Projects that would prove them"}</h1>
      <p className="mt-3 text-graphite">
        {done ? "Each one ends with something real you can attach as evidence." : "Swap any that don’t fit, then keep your plan."}
      </p>
      {done ? (
        <ol aria-label="Your plan" className="mt-8 space-y-4">
          {ideas.map((p) => (
            <li key={p.id}>
              <IdeaCard
                idea={p}
                chosen={p.id === chosen}
                anchor={ideaAnchor(p.id)}
                footer={
                  (build || save) && (
                    <div className="flex flex-wrap items-center gap-3">
                      {build && <BuildThis build={build} roadmapId={id} ideaId={p.id} title={p.title} />}
                      {save && <SaveIdea save={save} roadmapId={id} ideaId={p.id} title={p.title} />}
                    </div>
                  )
                }
              />
            </li>
          ))}
        </ol>
      ) : (
        <PlanEditor id={id} ideas={ideas} swapsLeft={swapsLeft} build={build} save={save} chosen={chosen} />
      )}
      {save && (
        <p className="mt-6 text-sm text-graphite">
          <Link href="/roadmap/saved" className="link font-semibold text-ink">
            Saved ideas
          </Link>{" "}
          from all your roadmaps.
        </p>
      )}
      {chartableSkills(roadmap) && (
        <p className="mt-8 text-graphite">
          <Link href={`/roadmap/${id}?view=gaps`} className="link font-semibold text-ink">
            See what these projects do for your skills
          </Link>
        </p>
      )}
    </>
  );
}

function Strengths({ roadmap, role }: { roadmap: Roadmap; role: string }) {
  return (
    <>
      <Context role={role} />
      <h1 className="mt-2">Already in your CV</h1>
      <p className="mt-3 text-graphite">What you can already point to, and where it shows.</p>
      {roadmap.strengths.length === 0 ? (
        <Empty>We couldn&rsquo;t match anything in your CV to this role yet. The projects are the place to start.</Empty>
      ) : (
        <ul className="mt-8 space-y-4">
          {roadmap.strengths.map((s) => (
            <li key={s.skill} className="flex gap-3">
              <span className="mt-1 inline-flex size-5 shrink-0 items-center justify-center rounded-full border border-ink bg-mint">
                <Check aria-hidden size={12} strokeWidth={3} />
              </span>
              <p>
                <span className="font-semibold">{s.skill}.</span> <span className="text-graphite">{s.evidence}</span>
              </p>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function Next({
  emailedTo,
  signedIn,
  id,
  unlocked,
  paymentsOpen,
}: {
  emailedTo: string | null;
  signedIn: boolean;
  id: string;
  unlocked: boolean;
  paymentsOpen: boolean;
}) {
  return (
    <>
      <h1 className="">What next</h1>
      {!unlocked && (
        <p className="mt-5 rounded-[var(--radius)] bg-mist px-5 py-4">
          Your project ideas are waiting.{" "}
          <Link href={`/roadmap/${id}?view=projects`} className="link font-semibold text-ink">
            See them
          </Link>
        </p>
      )}
      {emailedTo && (
        <p className="mt-5 flex items-start gap-3 rounded-[var(--radius)] bg-mist px-5 py-4">
          <Mail aria-hidden size={20} strokeWidth={2} className="mt-0.5 shrink-0" />
          <span>
            We&rsquo;ve emailed a copy to <span className="font-semibold [overflow-wrap:anywhere]">{emailedTo}</span>.
            {!signedIn && " The link in it logs you in and keeps this roadmap, so you can open it on any device."}
          </span>
        </p>
      )}
      {!signedIn && !emailedTo && (
        <p className="mt-5 text-graphite">
          This roadmap is saved in this browser. <Link href={`/login?next=/roadmap/${id}`} className="link text-ink">Log in</Link> to keep it on any device.
        </p>
      )}

      <div className="mt-10 rounded-[16px] bg-ink p-6 text-white sm:p-8">
        <h2 className="text-white">{isPhase2Enabled() ? "Already finished a project?" : "Your finished projects"}</h2>
        {isPhase2Enabled() ? (
          <>
            <p className="mt-3 max-w-[34rem] text-[#c9cbcf]">
              A dissertation, a module project or placement work counts. Add it as your first exhbt.
              {/* A paid plan, and the plans, only while someone can pay for one. */}
              {paymentsOpen && <> {PLAN_NAMES.max} adds a custom link for each job you apply to.</>}
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
              {/* Logged out after the gate, the address it was given is an account on the live site already (the roadmap
                  email's link made it one, lib/auth.ts signInLinkFor), so one press emails it a link to log in with, which
                  comes back to Add an exhbt. A phone shows the sentence's start, which fits the ink box at 360px wide. */}
              {!signedIn && emailedTo ? (
                <EmailLinkButton email={emailedTo} next="/exhbts/new" variant="primary" size="lg" label="Email me a link to add an exhbt">
                  <span>
                    Email me a link<span className="max-sm:hidden"> to add an exhbt</span>
                  </span>
                </EmailLinkButton>
              ) : (
                <Button href="/exhbts/new" variant="primary" size="lg">
                  Add an exhbt
                </Button>
              )}
              {/* Logged in, Billing, where a plan is chosen, as it always was; logged out, the pricing page, which they can
                  read (Billing would send them to Log in first). */}
              {paymentsOpen && (
                <Link href={signedIn ? "/account/billing" : "/pricing"} className="link font-semibold text-white">
                  See the plans
                </Link>
              )}
            </div>
          </>
        ) : (
          <>
            <p className="mt-3 max-w-[34rem] text-[#c9cbcf]">
              {PLAN_NAMES.premium} drafts your exhbts from your files and puts them online at your address. {PLAN_NAMES.max} adds a
              custom link for each job you apply to, with your best-fit projects. Both open soon.
            </p>
            <div className="mt-6">
              <WaitlistForm source="roadmap-next" interest="max" defaultEmail={emailedTo ?? ""} tone="dark" />
            </div>
          </>
        )}
      </div>

      <p className="mt-8 text-graphite">
        Aiming at a different role? <Link href="/roadmap/new" className="link text-ink">Build another roadmap</Link>
      </p>
    </>
  );
}
