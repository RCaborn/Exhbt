import { headers } from "next/headers";
import { VStack } from "@astryxdesign/core/VStack";
import { UpgradePrompt } from "@/components/site/UpgradePrompt";
import { MatchPrompt } from "@/components/team/MatchPrompt";
import { ADD_EXHBT } from "@/lib/add-exhbt";
import { isAdmin } from "@/lib/admin";
import type { SessionUser } from "@/lib/auth";
import { draftVerdict } from "@/lib/drafting";
import { ENTITLEMENTS } from "@/lib/entitlements";
import { getPlan, roomToStart } from "@/lib/plan";
import { portfolioKind } from "@/lib/portfolio-kind-server";
import { getStore } from "@/lib/store";
import { paymentsOpen } from "@/lib/stripe";
import { trialHere } from "@/lib/trial-server";
import { AddFrame, Back, FreePrivateLine, NoRoom } from "../Chooser";
import { FolderFlow } from "./FolderFlow";
import { Kept } from "./Kept";
import { CHOOSE, ROW } from "./words";

/** Phones and tablets, as far as the address bar's own words tell. The page looks again once it is up. */
const TOUCH = /Mobile|Android|iPhone|iPad/;

/**
 * A folder in, drafts out (decision 0048): the person's folder is sorted into projects on their device, and the ones they
 * tick are drafted one at a time. This part only looks up what they have room for.
 *
 * Kept holds on to the first answer: the plan fills up while the drafts are made, and a refresh then must not take the
 * page away from under them.
 */
export async function FolderPage({ user }: { user: SessionUser }) {
  const store = getStore();
  const [plan, exhbts, kind] = await Promise.all([getPlan(user.id), store.listExhbts(user.id), isAdmin(user).then(portfolioKind)]);
  const portfolioFirst = kind === "page";
  const room = await roomToStart(plan, exhbts);
  return (
    <>
      <MatchPrompt />
      <Kept>{room.ok ? <Room user={user} projects={exhbts.map((x) => x.id)} portfolioFirst={portfolioFirst} isFree={!ENTITLEMENTS[plan].publicPortfolio} /> : <NoRoom reason={room.reason} upgradeTo={room.upgradeTo} portfolioFirst={portfolioFirst} />}</Kept>
    </>
  );
}

async function Room({ user, projects, portfolioFirst, isFree }: { user: SessionUser; projects: string[]; portfolioFirst: boolean; isFree: boolean }) {
  const store = getStore();
  const [draft, profile, files, recent, open, trial, agent] = await Promise.all([
    draftVerdict(user.id),
    store.getPortfolioProfile(user.id),
    // Asked for each project: a file taken off a deleted one is still theirs, and is on no project.
    Promise.all(projects.map((id) => store.listFiles(user.id, id))),
    store.countRecentEventsForUser("exhbt_drafted", user.id, 1),
    paymentsOpen(),
    trialHere(user.id),
    headers().then((h) => h.get("user-agent") ?? ""),
  ]);
  const start = TOUCH.test(agent) ? "files" : "folder";
  if (!draft.ok) {
    return (
      <AddFrame>
        <VStack gap={3} hAlign="start">
          <Back href={ADD_EXHBT}>{CHOOSE.back}</Back>
          <h1>{ROW.heading[start]}</h1>
        </VStack>
        <VStack className="max-w-2xl">
          <UpgradePrompt reason={draft.reason} upgradeTo={draft.upgradeTo} />
        </VStack>
      </AddFrame>
    );
  }
  return (
    <AddFrame>
      <FolderFlow
        back={<Back href={ADD_EXHBT}>{CHOOSE.back}</Back>}
        free={isFree && <FreePrivateLine mustPay={open && !trial.offered} />}
        start={start}
        room={Math.min(draft.left, draft.placesLeft)}
        recent={recent}
        owner={profile.name || null}
        kept={files.flat().map((f) => ({ name: f.path.split("/").pop() ?? "", bytes: f.bytes }))}
        maxFileMb={draft.uploadMbPerFile}
        portfolioFirst={portfolioFirst}
      />
    </AddFrame>
  );
}
