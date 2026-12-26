import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { isAdmin } from "@/lib/admin";
import { getCurrentUser } from "@/lib/auth";
import { portfolioKind } from "@/lib/portfolio-kind-server";
import { isPhase2Enabled } from "@/lib/site";
import { getStore } from "@/lib/store";
import { readInvite, titleOf } from "@/lib/team";
import { logOut } from "../../login/log-out";
import { LogOutForm } from "../../login/LogOutForm";
import { AcceptForm } from "./AcceptForm";

export const metadata: Metadata = { title: "Join a team project", robots: { index: false } };
export const dynamic = "force-dynamic";

/** "ana@uni.ac.uk" → "a••@uni.ac.uk": enough to recognise the address without showing it whole. */
const masked = (email: string) => {
  const [local = "", domain = ""] = email.split("@");
  return `${local.slice(0, 1)}${"•".repeat(Math.max(2, Math.min(6, local.length - 1)))}@${domain}`;
};

/**
 * Where an invite email's button lands (decision 0013). Joining needs the person signed in with
 * the address the invite went to, with their password (or a new account at that address); then one
 * button, so a mail scanner that opens the link never joins anyone.
 */
export default async function AcceptInvitePage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  if (!isPhase2Enabled()) notFound();
  const { token } = await searchParams;
  const [view, user] = await Promise.all([readInvite(token), getCurrentUser()]);
  const here = `/team/accept?token=${encodeURIComponent(token ?? "")}`;
  const login = `/login?next=${encodeURIComponent(here)}`;

  const card = (body: React.ReactNode) => (
    <div className="min-h-[calc(100svh-var(--site-head))] bg-mist px-4 pt-10 pb-16 sm:px-8 sm:pt-14">
      {/* A card that lies in the page: the satin finish's ground and soft shadow, from the theme (decision 0034). */}
      <div className="mx-auto max-w-[36rem] rounded-[24px] border border-line bg-surface p-6 [background-image:var(--exhbt-finish-surface)] shadow-[var(--exhbt-shadow-rest)] sm:p-10">{body}</div>
    </div>
  );

  if (view.state === "invalid" || view.state === "cancelled") {
    return card(
      <>
        <h1 className="text-[2rem]">This invite link doesn&apos;t work</h1>
        <p className="mt-3 text-graphite">
          It may have been cancelled, or sent again with a new link. Ask whoever invited you to send it again.
        </p>
      </>,
    );
  }
  const title = titleOf(view.exhbt);
  // A person's own words may end with a mark already ("...the lunch queue?").
  const stop = (words: string) => (/[.?!]$/.test(words.trim()) ? "" : ".");
  const summary = (
    <p className="mt-3 text-graphite">
      {view.ownerName} invited you to <span className="font-semibold text-ink">&ldquo;{title}&rdquo;</span>
      {stop(title)}
      {view.invite.role ? (
        <>
          {" "}
          Your part: <span className="font-semibold text-ink">{view.invite.role}</span>
          {stop(view.invite.role)}
        </>
      ) : null}
    </p>
  );

  if (view.state === "expired") {
    return card(
      <>
        <h1 className="text-[2rem]">This invite has expired</h1>
        {summary}
        <p className="mt-3 text-graphite">Ask {view.ownerName} to send it again from their project&apos;s Teammates page.</p>
      </>,
    );
  }
  const member = user ? (await getStore().listMembers(view.exhbt.id)).some((m) => m.userId === user.id) : false;
  if (view.state === "used" || member) {
    // Portfolio first (decision 0031): team projects are a sheet on the portfolio.
    const portfolioFirst = member && user ? (await portfolioKind(await isAdmin(user))) === "page" : false;
    return card(
      <>
        <h1 className="text-[2rem]">{member ? "You're on this project" : "This invite has been used"}</h1>
        {summary}
        {member && (
          <div className="mt-6">
            {portfolioFirst ? (
              <Button href="/portfolio?open=team" variant="primary">
                See your team projects
              </Button>
            ) : (
              <Button href="/exhbts#team-projects" variant="primary">
                Go to your projects
              </Button>
            )}
          </div>
        )}
      </>,
    );
  }

  if (!user) {
    return card(
      <>
        <h1 className="text-[2rem]">Join a team project</h1>
        {summary}
        <p className="mt-3 text-graphite">Log in with {masked(view.invite.email)} to accept. If this is your first time, create an account with that address.</p>
        <div className="mt-6">
          <Button href={login} variant="primary">
            Log in to accept
          </Button>
        </div>
      </>,
    );
  }
  if (user.email.toLowerCase() !== view.invite.email.toLowerCase()) {
    return card(
      <>
        <h1 className="text-[2rem]">This invite is for another address</h1>
        {summary}
        <p className="mt-3 text-graphite">
          It went to {masked(view.invite.email)}, and you&apos;re logged in as {user.email}. Log in with the address it went to.
        </p>
        {/* Log in never shows its form to someone logged in, so this logs them out first, then opens it, coming back here:
            the button says so, so nobody is logged out of their own account by a press that said only "Log in". */}
        <LogOutForm action={logOut.bind(null, login)} className="mt-6">
          <Button type="submit">Log out and log in with that address</Button>
        </LogOutForm>
      </>,
    );
  }

  const profile = await getStore().getPortfolioProfile(user.id);
  return card(
    <>
      <h1 className="text-[2rem]">Join a team project</h1>
      {summary}
      <p className="mt-3 text-graphite">
        Your photo, name and role show on the project when it&apos;s published, linked to your exhbt (your online portfolio) if you have
        one. You can leave at any time, and make your own version of the project.
      </p>
      <AcceptForm token={token!} name={profile.name?.trim() ?? ""} />
    </>,
  );
}
