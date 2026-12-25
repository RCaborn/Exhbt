import type { CSSProperties } from "react";
import { SiteLink } from "@/components/site/SiteLink";
import { PLAN_NAMES } from "@/lib/entitlements";
import { graphVars } from "@/lib/graph-vars";
import type { PortfolioTheme } from "@/lib/portfolio-themes";
import { LookMark } from "./LookMark";

const planOf = (t: PortfolioTheme) => (t.plan === "free" ? PLAN_NAMES.free : `${PLAN_NAMES[t.plan]} plan`);
/** What a look adds to the end of an address in the example. The first look adds nothing. */
export const lookQuery = (looks: readonly PortfolioTheme[], id: string) => (id === looks[0]!.id ? "" : `?look=${id}`);

/**
 * The looks in a row on a piece of glass, near the foot of the window while the page they change is there. Each is a link to
 * that page, `path`, in that look, so it works with scripts off, the address can be sent to someone, and the server draws the page. With
 * scripts on nothing but the page changes, and it stays where it was scrolled to.
 */
export function LookRow({ path, looks, chosen, overDark }: { path: string; looks: readonly PortfolioTheme[]; chosen: PortfolioTheme; overDark: boolean }) {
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
              <SiteLink href={`${path}${lookQuery(looks, t.id)}`} replace scroll={false} prefetch={false} aria-current={t.id === chosen.id || undefined} aria-label={`${t.name}, ${planOf(t)}`}>
                <LookMark style={{ "--look-ground": t.palette.ground, "--look-soft": v["--g-soft"], "--look-strong": v["--g-strong"] } as CSSProperties} />
              </SiteLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
