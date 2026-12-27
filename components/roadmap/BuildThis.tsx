import { SiteLink as Link } from "@/components/site/SiteLink";
import { createFromIdea, createFromSavedIdea } from "@/app/(app)/exhbts/[id]/actions";
import { EmailLinkButton } from "@/components/roadmap/EmailLinkButton";
import { Button } from "@/components/ui/Button";
import { emailLinkHref } from "@/lib/auth-links";
import { chosenNext } from "@/lib/roadmap/chosen";
import { carry } from "@/lib/with";

/**
 * What the Projects view knows about building an idea as an exhbt (null when Phase 2 is off).
 * The button says "Add as an exhbt" (decision 0033). `portfolioFirst` is set when the portfolio switch is at "page"
 * (lib/portfolio-kind.ts, decision 0031): its accessible name then says the exhbt goes on the person's portfolio.
 * Signed out, `email` is the address the project-ideas gate was given (RoadmapViews), which the idea's button emails a
 * link to.
 */
export type BuildState = (
  | { state: "signed-out"; email?: string }
  | { state: "ok" }
  | {
      state: "full";
      reason: string;
      /** Whether to offer the plans: false while nobody can pay, when the reason says how to make room instead (lib/plan.ts roomToStart). */
      plans?: boolean;
    }
) & { portfolioFirst?: true };

/**
 * "Add as an exhbt" under a project idea: starts an exhbt prefilled from the idea and
 * opens the editor. Signed out, with the gate's address known, one press emails that address a link to log in
 * (EmailLinkButton, through the "Email me a link" page's own action and limits) and lands on "Check your email"; the
 * link comes back to this idea, in view and marked as the one chosen (lib/roadmap/chosen.ts), where the next press is
 * its "Add as an exhbt". Without a known address it opens "Email me a link", which comes back the same way. Not Create
 * an account: on the live site the gate's roadmap email has already made that address an account with no password
 * (signInLinkFor, lib/auth.ts), so Create an account refuses it. When the plan is full
 * it gives the reason and, while anyone can pay, the plans. `inForm` is for ideas drawn inside another form
 * (the plan editor), where a nested form isn't allowed.
 */
export function BuildThis({
  build,
  sender = null,
  roadmapId,
  ideaId,
  savedId,
  title,
  inForm = false,
}: {
  build: BuildState;
  /** Who sent the visitor (lib/with.ts), for the link the email brings. */
  sender?: string | null;
  /** The idea's roadmap and its id there; left out when building from the saved list. */
  roadmapId?: string;
  ideaId?: string;
  /** A saved idea's id (the saved list), instead of a roadmap's idea. */
  savedId?: string;
  title: string;
  inForm?: boolean;
}) {
  if (build.state === "signed-out") {
    const idea = { id: savedId ?? ideaId ?? "", title };
    const next = carry(chosenNext(idea, savedId ? { saved: true } : { roadmapId: roadmapId ?? "" }), sender);
    // A button keeps to one line and cuts off what doesn't fit. The whole sentence is wider than an idea's card on a
    // phone (about 240px at 360px wide), so a phone shows its start, which fits; the accessible name is the whole
    // sentence and the idea's title, so it holds the words shown at every width (WCAG 2.5.3).
    const label = `Email me a link to add it as a project: ${title}`;
    const words = (
      // One span, so the button's flex row holds one item and the space before "as" stays a space.
      <span>
        Email me a link to add it<span className="max-sm:hidden"> as a project</span>
      </span>
    );
    if (!build.email) {
      return (
        <Button href={emailLinkHref(next)} size="sm" label={label}>
          {words}
        </Button>
      );
    }
    // In the plan editor the plan's form carries the address (PlanEditor); elsewhere the button's own form does.
    return inForm ? (
      <EmailLinkButton inForm next={next} label={label}>
        {words}
      </EmailLinkButton>
    ) : (
      <EmailLinkButton email={build.email} next={next} label={label}>
        {words}
      </EmailLinkButton>
    );
  }
  if (build.state === "full") {
    return (
      <p className="text-sm text-graphite">
        {build.reason}
        {build.plans !== false && (
          <>
            {" "}
            <Link href="/account/billing" className="link font-semibold text-ink">
              See plans
            </Link>
          </>
        )}
      </p>
    );
  }
  const action = savedId ? createFromSavedIdea.bind(null, savedId) : createFromIdea.bind(null, roadmapId ?? "", ideaId ?? "");
  const words = "Add as a project";
  const label = build.portfolioFirst ? `Add as a project to your exhbt: ${title}` : `Add as a project: ${title}`;
  if (inForm) {
    return (
      <Button type="submit" size="sm" formAction={action} label={label}>
        {words}
      </Button>
    );
  }
  return (
    <form action={action}>
      <Button type="submit" size="sm" label={label}>
        {words}
      </Button>
    </form>
  );
}
