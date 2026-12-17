import { Link } from "@astryxdesign/core/Link";
import { TopNavHeading } from "@astryxdesign/core/TopNav";
import { Logo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/Button";
import { BareTopNav } from "./BareTopNav";
import { HeaderLinks } from "./HeaderLinks";
import { MobileNav } from "./MobileNav";
import { appNav } from "./app-nav";
import type { PortfolioKind } from "@/lib/portfolio-kind";
import "./shell.css";

/** Signed out: the information pages. The header's button sits between them. */
const NAV = [
  { href: "/what-is-an-exhbt", label: "What is an exhbt?" },
  { href: "/pricing", label: "Pricing" },
];

/**
 * The one marketing call to action that stays in the header: Home's action as the live site gives it, which has run
 * the portfolio switch at "page" since 15 Dec 2026 (START in app/(marketing)/page.tsx). It is fixed here, not read
 * from the switch, so the marketing pages stay static: at "steps" (the code's default, and the way back) Home's own
 * button says "Build your Exhbt" and this one stays as it is. The page's own button is the mint one.
 */
const ACTION = { href: "/portfolio", label: "Start your portfolio", variant: "secondary" } as const;

type HeaderProps = { signedIn?: boolean; phase2?: boolean; portfolio?: PortfolioKind };

/**
 * The header, drawn by Astryx: a TopNav with the logo in its heading, the "Main" navigation in its start slot
 * and "Log in" or "Account" in its end slot; below a breakpoint the row gives way to a Menu button and
 * Astryx's MobileNav drawer. Marketing pages call it bare, so they stay static. The app layout
 * (app/(app)/layout.tsx) reads the session on the server and passes `signedIn`, which swaps the marketing
 * links and "Log in" for the person's own links: no flash, no extra request.
 * With Phase 2 off (`phase2` false) there are no exhbts or portfolio yet, so the nav is just Roadmaps.
 * `portfolio` is the structure the person gets (lib/portfolio-kind.ts); the nav for each is in app-nav.ts.
 * Job links are a section of the portfolio page, so the header does not list them.
 *
 * Use it on a page with no AppShell (the 404 page): it is its own banner. The two layouts put SiteTopNav in
 * AppShell's topNav slot instead, where the shell draws the banner.
 */
export function SiteHeader(props: HeaderProps = {}) {
  return (
    <header className="site-header">
      <SiteTopNav {...props} />
    </header>
  );
}

/**
 * The header's bar on its own, for AppShell's topNav slot.
 *
 * TopNav always makes its whole bar a navigation landmark. The site's "Main" navigation has only ever held the
 * links (the logo and the account control sit beside it, and e2e/portfolio-landing.spec.ts reads it), so the
 * bar's own landmark is turned off (role "none", no name: BareTopNav, which does it in the browser) and
 * HeaderLinks carries the "Main" one. Layout only is in shell.css; every colour and type setting comes from the theme.
 */
export function SiteTopNav({ signedIn = false, phase2 = false, portfolio = "steps" }: HeaderProps = {}) {
  const nav = signedIn ? appNav(portfolio, phase2) : NAV;
  return (
    <BareTopNav
      className="site-nav"
      heading={<TopNavHeading logo={<Logo />} logoLabel="Exhbt home" headingHref="/" />}
      startContent={
        <HeaderLinks
          items={nav}
          className={signedIn ? "hidden sm:flex" : "hidden lg:flex"}
          middle={
            signedIn ? undefined : (
              <Button href={ACTION.href} variant={ACTION.variant} size="sm">
                {ACTION.label}
              </Button>
            )
          }
        />
      }
      endContent={
        <div className="site-nav-end text-[0.95rem]">
          <MobileNav items={nav} actions={signedIn ? [] : [ACTION]} breakpoint={signedIn ? "sm" : "lg"} />
          {signedIn ? (
            <Button href="/account" variant="secondary" size="sm">
              Account
            </Button>
          ) : (
            <Link href="/login" type="inherit" color="primary" weight="medium" hasUnderline>
              Log in
            </Link>
          )}
        </div>
      }
    />
  );
}
