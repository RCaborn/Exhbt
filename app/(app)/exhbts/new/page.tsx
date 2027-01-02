import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { UpgradePrompt } from "@/components/site/UpgradePrompt";
import { MatchPrompt } from "@/components/team/MatchPrompt";
import { ADD_EXHBT, addExhbtView, BUILD_IT_YOURSELF, DRAFT_WITH_AI, START_FROM_FOLDER } from "@/lib/add-exhbt";
import { isAdmin } from "@/lib/admin";
import { getCurrentUser, type SessionUser } from "@/lib/auth";
import { draftVerdict } from "@/lib/drafting";
import { editorKind } from "@/lib/editor-kind-server";
import { ENTITLEMENTS } from "@/lib/entitlements";
import { offeredIn } from "@/lib/exhbt/formats";
import { signedFileUrl } from "@/lib/files";
import { folderHere } from "@/lib/folder-here-server";
import { graphsHere } from "@/lib/pages-here-server";
import { canPublish, getPlan, roomToStart } from "@/lib/plan";
import { portfolioKind } from "@/lib/portfolio-kind-server";
import { portfolioHref } from "@/lib/portfolio-links";
import { isPhase2Enabled } from "@/lib/site";
import { getStore } from "@/lib/store";
import { paymentsOpen } from "@/lib/stripe";
import { trialHere } from "@/lib/trial-server";
import { canDraftInto, teamFilesFor } from "@/lib/team";
import { asSender, carry } from "@/lib/with";
import { Back, Chooser, FreePrivateLine, NoRoom, type Where } from "./Chooser";
import { DraftForm, type PreloadFile } from "./DraftForm";
import { FolderPage } from "./folder/FolderPage";
import { LayoutGallery } from "./LayoutGallery";

type Query = { into?: string; start?: string; refused?: string; with?: string };

const TITLES = { choose: "Add a project", draft: "Draft it from your files", blank: "Choose a layout", folder: "Start from a folder" };

export async function generateMetadata({ searchParams }: { searchParams: Promise<Query> }): Promise<Metadata> {
  return { title: TITLES[addExhbtView(await searchParams, (await folderHere()) !== "off")], robots: { index: false } };
}
/** Phase 2 is switched on at runtime (EXHBT_PHASE2), so this page must never be prerendered as a 404. */
export const dynamic = "force-dynamic";

/**
 * "Add an exhbt": two ways to start, of equal weight (lib/add-exhbt.ts has the addresses).
 *  - Draft it from my files: the upload form (docs/phase-2.md section 6), as it always was.
 *  - Write it myself: the layouts the person's editor offers; choosing one makes an empty exhbt in it.
 * Under them, while the folder switch is on, a third for several projects at once: a folder (./folder).
 * An address that already says what is being drafted skips the chooser and opens the upload form:
 * `?start=draft`, and `?into=<id>` (a teammate drafting their own exhbt from a team project).
 *
 * Every screen here is links and forms, so it works before, or without, the page's scripts.
 */
export default async function NewExhbtPage({ searchParams }: { searchParams: Promise<Query> }) {
  if (!isPhase2Enabled()) notFound();
  const q = await searchParams;
  const folder = await folderHere();
  const view = addExhbtView(q, folder !== "off");
  const user = await getCurrentUser();
  if (!user) {
    // Signed out, this is most often someone new (the home page's "Build your exhbt"), so it opens Create an account;
    // that page's "Already have an account? Log in" keeps the same `next`. Portfolio first, the plain chooser comes back
    // to the portfolio, where adding one starts.
    if (view === "choose" && !q.into && (await portfolioKind(false)) === "page") redirect(carry("/login/new?next=/portfolio", asSender(q.with)));
    const back = q.into ? `${ADD_EXHBT}?into=${q.into}` : view === "draft" ? DRAFT_WITH_AI : view === "blank" ? BUILD_IT_YOURSELF : view === "folder" ? START_FROM_FOLDER : ADD_EXHBT;
    redirect(carry(`/login/new?next=${encodeURIComponent(back)}`, asSender(q.with)));
  }
  // The upload form checks its own allowance, and an exhbt being drafted into already has its place in the plan.
  if (view === "draft") return <DraftPage user={user} intoParam={q.into} />;
  // So does a folder, sorted into projects on the device (decision 0048).
  if (view === "folder") return <FolderPage user={user} />;

  const store = getStore();
  const [plan, exhbts] = await Promise.all([getPlan(user.id), store.listExhbts(user.id)]);
  // While nobody can pay, the full plan's reason says how to make room and offers no plan (roomToStart, lib/plan.ts).
  const room = await roomToStart(plan, exhbts);
  const portfolioFirst = (await portfolioKind(await isAdmin(user))) === "page";
  if (!room.ok) return <NoRoom reason={room.reason} upgradeTo={room.upgradeTo} portfolioFirst={portfolioFirst} />;

  // The layouts this person's editor offers (decided as the edit page decides it), and whether an AI draft is left.
  const [offered, draft] = await Promise.all([editorKind(await isAdmin(user)).then(offeredIn), draftVerdict(user.id)]);
  if (view === "blank") return <LayoutGallery offered={offered} refused={q.refused === "1"} canDraft={draft.ok} />;

  const [profile, host] = await Promise.all([store.getPortfolioProfile(user.id), headers().then((h) => h.get("x-forwarded-host") ?? h.get("host"))]);
  // Where the exhbt ends up: on a plan with a public portfolio, at the person's own address; on Free, why not yet.
  const publish = canPublish(plan, exhbts, "");
  const where: Where = ENTITLEMENTS[plan].publicPortfolio
    ? { live: true, liveBase: profile.username ? portfolioHref(profile.username, host) : null }
    : { live: false, reason: publish.ok ? "" : publish.reason };
  return <Chooser draft={draft} offered={offered} where={where} portfolioFirst={portfolioFirst} mustPay={(await paymentsOpen()) && !(await trialHere(user.id)).offered} fromFolder={folder === "on"} />;
}

/**
 * Upload → AI draft (docs/phase-2.md section 6). Files are read in the browser and uploaded
 * straight to Storage; the draft is made on the server and opens in the editor.
 *
 * `?into=<id>`: a teammate drafting their own exhbt from a team project (decision 0013). The
 * project's files they were given are read in the browser like new ones, and the draft fills
 * that exhbt instead of starting another.
 */
async function DraftPage({ user, intoParam }: { user: SessionUser; intoParam?: string }) {
  let into: string | undefined;
  const preload: PreloadFile[] = [];
  if (intoParam) {
    const target = await getStore().getExhbt(intoParam);
    const mine = target?.userId === user.id ? target.id : null;
    // Not theirs, already written in or live: their editor, or a fresh draft page.
    if (!canDraftInto(target, user.id)) redirect(mine ? `/exhbts/${mine}/edit` : DRAFT_WITH_AI);
    into = target.id;
    for (const f of await teamFilesFor(user.id, target.id)) {
      const url = await signedFileUrl(f.id, user.id);
      if (url) preload.push({ fileId: f.id, name: f.path.split("/").pop() ?? "file", mime: f.mime, url });
    }
  }
  const [v, plan, open, kind, trial] = await Promise.all([draftVerdict(user.id, undefined, into), getPlan(user.id), paymentsOpen(), portfolioKind(await isAdmin(user)), trialHere(user.id)]);
  // Where this person's exhbts are listed, by the portfolio switch.
  const list = kind === "page" ? <Back href="/portfolio">Your exhbt</Back> : <Back href="/exhbts">Your projects</Back>;

  return (
    <div className="min-h-[calc(100svh-var(--site-head))] bg-mist px-4 pt-10 pb-16 sm:px-8 sm:pt-14">
      <MatchPrompt />
      <div className="mx-auto max-w-[40rem]">
        {/* The way back up: to the chooser it was reached from, or, drafting into a teammate's exhbt, to the list. */}
        <div className="mb-4">{into ? list : <Back href={ADD_EXHBT}>Add a project</Back>}</div>
        {/* A card that lies in the page: the satin finish's ground and soft shadow, from the theme (decision 0034). */}
        <div className="rounded-[24px] border border-line bg-surface p-6 [background-image:var(--exhbt-finish-surface)] shadow-[var(--exhbt-shadow-rest)] sm:p-10">
          <h1 className="text-[2rem] sm:text-[2.6rem]">Draft it from your files</h1>
          <p className="mt-3 text-graphite">
            {into
              ? "Your team's project files are below. Add your own files and notes about your part; we draft your own version from them, and you check every word."
              : "Add your project files and a few notes. We draft it from them; you check every word."}
          </p>
          {/* The chooser's Free line, from the same component, for a Free account that came straight here. */}
          {!ENTITLEMENTS[plan].publicPortfolio && <FreePrivateLine className="mt-4" mustPay={open && !trial.offered} />}
          <p className="mt-4 text-sm text-graphite" id="allowance">
            {v.left} of {v.perPeriod} AI {v.perPeriod === 1 ? "draft" : "drafts"} left · files up to {v.uploadMbPerFile} MB each
          </p>
          {v.ok ? (
            <DraftForm maxFileMb={v.uploadMbPerFile} into={into} preload={preload} {...((await graphsHere()) && { graphs: true })} />
          ) : (
            <UpgradePrompt reason={v.reason} upgradeTo={v.upgradeTo} tone="alert" className="mt-6" />
          )}
        </div>
      </div>
    </div>
  );
}
