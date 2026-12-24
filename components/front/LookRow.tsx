import type { CSSProperties } from "react";
import { SiteLink } from "@/components/site/SiteLink";
import { PLAN_NAMES } from "@/lib/entitlements";
import { graphVars } from "@/lib/graph-vars";
import type { PortfolioTheme } from "@/lib/portfolio-themes";
import { LookMark } from "./LookMark";

const planOf = (t: PortfolioTheme) => (t.plan === "free" ? PLAN_NAMES.free : `${PLAN_NAMES[t.plan]} plan`);
/** The address of the example in a look. The first look is the plain address. */
export const lookHref = (looks: readonly PortfolioTheme[], id: string) => (id === looks[0]!.id ? "/demo" : `/demo?look=${id}`);

/**
 * The looks in a row on a piece of glass, near the foot of the window while Alex's page is there. Each is a link to the page
 * in that look, so it works with scripts off, the address can be sent to someone, and the server draws the page. With
 * scripts on nothing but the page changes, and it stays where it was scrolled to.
 */
export function LookRow({ looks, chosen, overDark }: { looks: readonly PortfolioTheme[]; chosen: PortfolioTheme; overDark: boolean }) {
  return (
    <nav aria-label="Look" className="front-looks glass-bar glass-behind glass-pill" data-over-dark={overDark || undefined}>
      <p role="status">
        <b>{chosen.name}</b> <span>{planOf(chosen)}</span>
      </p>
      <ul>
        {looks.map((t) => {
          const v = graphVars(t);
          return (
            <li key={t.id}>
              <SiteLink href={lookHref(looks, t.id)} replace scroll={false} prefetch={false} aria-current={t.id === chosen.id || undefined} aria-label={`${t.name}, ${planOf(t)}`}>
                <LookMark style={{ "--look-ground": t.palette.ground, "--look-soft": v["--g-soft"], "--look-strong": v["--g-strong"] } as CSSProperties} />
              </SiteLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
