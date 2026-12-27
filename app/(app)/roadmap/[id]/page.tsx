import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { isAdmin } from "@/lib/admin";
import { getCurrentUser } from "@/lib/auth";
import { portfolioKind } from "@/lib/portfolio-kind-server";
import { canView } from "@/lib/access";
import { getStore, type ProjectIdea } from "@/lib/store";
import { Generating } from "@/components/roadmap/Generating";
import { RoadmapViews, parseView, type ProjectsState } from "@/components/roadmap/RoadmapViews";
import { extractContact } from "@/lib/cv-contact";
import { ENTITLEMENTS } from "@/lib/entitlements";
import { ideasState, planDone, projectsUnlocked } from "@/lib/roadmap/ideas";
import type { BuildState } from "@/components/roadmap/BuildThis";
import { canSaveIdeas, getPlan, roomToStart } from "@/lib/plan";
import type { SaveState } from "@/components/roadmap/SaveIdea";
import { isChosen } from "@/lib/roadmap/chosen";
import { isPhase2Enabled } from "@/lib/site";
import { startWaysIn } from "@/lib/start-everyone-server";
import { paymentsOpen } from "@/lib/stripe";
import { asSender, carry } from "@/lib/with";

export const metadata: Metadata = { title: "Your roadmap", robots: { index: false } };

export default async function RoadmapPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  /** `idea`: the idea a link back here chose (lib/roadmap/chosen.ts), only ever compared with the ideas shown. */
  searchParams: Promise<{ view?: string; idea?: string | string[]; with?: string }>;
}) {
  const [{ id }, { view, idea, with: sent }] = await Promise.all([params, searchParams]);
  // Whoever sent them goes on with every link and form of this page, to the account it leads to (decision 0062).
  const sender = asSender(sent);
  const user = await getCurrentUser();
  const record = await getStore().getRoadmap(id);
  if (!record) notFound();

  if (!(await canView(record, user))) {
    // Not signed in on this device (e.g. opened from the email later): log in, then come back.
    if (!user) redirect(carry(`/login?next=/roadmap/${id}`, sender));
    // Signed in as someone else: same response as "missing", so ids can't be probed.
    notFound();
  }

  if (!record.output) return <Generating id={id} role={record.input.targetRole} emailing={Boolean(record.pendingEmail)} />;

  const current = parseView(view);
  let projects: ProjectsState;
  // The idea an "Email me a link" chose, if it is still one of the ideas shown, as it was: its card is marked.
  let chosen: string | undefined;
  // The Gaps radar's "After the projects" view reads the plan's ideas, but only once the details
  // gate is filled in, so nothing from the plan shows before it (docs/decisions/0004, 0023).
  let planIdeas: ProjectIdea[] = [];
  if (projectsUnlocked(record)) {
    const allowed = ENTITLEMENTS.free.projectSwapsPerRoadmap;
    // Ideas are only read where they're shown. They're made in the background from the moment the
    // roadmap is saved, so by now they're usually there; if not, the page shows progress.
    const { ideas, status } =
      current === "projects" || current === "gaps" ? await ideasState(record) : { ideas: [], status: "ready" as const };
    if (current === "gaps" && status === "ready") planIdeas = ideas;
    if (current === "projects") chosen = ideas.find((i) => isChosen(idea, i))?.id;
    projects = {
      unlocked: true,
      ideas,
      ideasStatus: status,
      swapsLeft: Math.max(0, allowed - record.projectSwapsUsed),
      done: planDone(record, allowed),
    };
  } else {
    projects = { unlocked: false, prefill: extractContact(record.input.cvText), signedInEmail: user?.email ?? null };
    if (current === "projects") await getStore().logEvent("projects_gate_viewed", user?.id ?? null);
  }

  // "Build this as an exhbt" (Phase 2): who can, and why not.
  let build: BuildState | undefined;
  // Saving an idea to the list kept across roadmaps (Premium and Max); a locked star on Free.
  let save: SaveState | undefined;
  if (isPhase2Enabled() && current === "projects" && projects.unlocked && projects.ideasStatus === "ready") {
    if (!user) build = { state: "signed-out" };
    else {
      const plan = await getPlan(user.id);
      // While nobody can pay, a full plan's line says how to make room, with no plans to see (roomToStart, lib/plan.ts).
      const verdict = await roomToStart(plan, await getStore().listExhbts(user.id));
      build = verdict.ok ? { state: "ok" } : { state: "full", reason: verdict.reason, plans: await paymentsOpen() };
      const canSave = canSaveIdeas(plan);
      save = canSave.ok
        ? { state: "ok", saved: await getStore().savedTitlesForRoadmap(user.id, id) }
        : { state: "locked", reason: canSave.reason, upgradeTo: canSave.upgradeTo };
    }
    // Portfolio first (decision 0031): the idea is added to the portfolio as an exhbt.
    if (build && (await portfolioKind(user ? await isAdmin(user) : false)) === "page") build = { ...build, portfolioFirst: true };
  }

  // While the start's ways in are open, someone with no project yet starts there, with this roadmap's job filled in.
  const toStart = current === "next" && (await startWaysIn()) && (!user || (await getStore().listExhbts(user.id)).length === 0);

  return (
    <RoadmapViews
      id={id}
      sender={sender}
      roadmap={record.output}
      view={current}
      emailedTo={record.emailSentAt ? record.pendingEmail : null}
      signedIn={Boolean(user)}
      projects={projects}
      build={build}
      save={save}
      planIdeas={planIdeas}
      chosen={chosen}
      addHref={toStart ? `/build?${new URLSearchParams({ from: "roadmap", roadmap: id })}` : undefined}
      paymentsOpen={current === "next" && (await paymentsOpen())}
    />
  );
}
