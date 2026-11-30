import Link from "next/link";
import { createFromIdea, createFromSavedIdea } from "@/app/(app)/exhbts/[id]/actions";
import { Button } from "@/components/ui/Button";
import { emailLinkHref } from "@/lib/auth-links";

/**
 * What the Projects view knows about building an idea as an exhbt (null when Phase 2 is off).
 * The button says "Add as an exhbt" (decision 0033). `portfolioFirst` is set when the portfolio switch is at "page"
 * (lib/portfolio-kind.ts, decision 0031): its accessible name then says the exhbt goes on the person's portfolio.
 * Signed out, `email` is the address the project-ideas gate was given, for the "Email me a link" form (RoadmapViews).
 */
export type BuildState = (
  | { state: "signed-out"; email?: string }
  | { state: "ok" }
  | { state: "full"; reason: string }
) & { portfolioFirst?: true };

/**
 * "Add as an exhbt" under a project idea: starts an exhbt prefilled from the idea and
 * opens the editor. Signed out it opens "Email me a link", with the gate's email filled in, and the link comes back
 * here. Not Create an account: on the live site the gate's roadmap email has already made that address an account
 * with no password (signInLinkFor, lib/auth.ts), so Create an account refuses it. When the plan is full
 * it gives the reason and a way to upgrade. `inForm` is for ideas drawn inside another form
 * (the plan editor), where a nested form isn't allowed.
 */
export function BuildThis({
  build,
  roadmapId,
  ideaId,
  savedId,
  title,
  inForm = false,
}: {
  build: BuildState;
  /** The idea's roadmap and its id there; left out when building from the saved list. */
  roadmapId?: string;
  ideaId?: string;
  /** A saved idea's id (the saved list), instead of a roadmap's idea. */
  savedId?: string;
  title: string;
  inForm?: boolean;
}) {
  if (build.state === "signed-out") {
    const next = savedId ? "/roadmap/saved" : `/roadmap/${roadmapId}?view=projects`;
    // A button keeps to one line and cuts off what doesn't fit. The whole sentence is wider than an idea's card on a
    // phone (about 240px at 360px wide), so a phone shows its start, which fits; the accessible name is the whole
    // sentence and the idea's title, so it holds the words shown at every width (WCAG 2.5.3).
    return (
      <Button href={emailLinkHref(next, build.email)} size="sm" label={`Email me a link to add it as an exhbt: ${title}`}>
        {/* One span, so the button's flex row holds one item and the space before "as" stays a space. */}
        <span>
          Email me a link to add it<span className="max-sm:hidden"> as an exhbt</span>
        </span>
      </Button>
    );
  }
  if (build.state === "full") {
    return (
      <p className="text-sm text-graphite">
        {build.reason}{" "}
        <Link href="/account/billing" className="link font-semibold text-ink">
          See plans
        </Link>
      </p>
    );
  }
  const action = savedId ? createFromSavedIdea.bind(null, savedId) : createFromIdea.bind(null, roadmapId ?? "", ideaId ?? "");
  const words = "Add as an exhbt";
  const label = build.portfolioFirst ? `Add to your portfolio as an exhbt: ${title}` : `Add as an exhbt: ${title}`;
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
