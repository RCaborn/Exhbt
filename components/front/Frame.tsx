import type { ReactNode } from "react";
import { Logo } from "@/components/brand/Logo";
import { JsonLd } from "@/components/seo/JsonLd";
import { SiteLink } from "@/components/site/SiteLink";
import type { NEW_PAGES } from "@/lib/home-switch";
import { portfolioHost } from "@/lib/hosts";
import { siteLd } from "@/lib/seo";

const WHAT = ["/what-is-an-exhbt", "What is an exhbt?"] as const;
const PRICING = ["/pricing", "Pricing"] as const;
const UNIVERSITIES = ["/universities", "For universities"] as const;
const HOW = ["/how-to-read-an-exhbt", "How to read an exhbt"] as const;
const PRIVACY = ["/legal/privacy", "Privacy"] as const;
const TERMS = ["/legal/terms", "Terms"] as const;
const COOKIES = ["/legal/cookies", "Cookies"] as const;

/** A link of the header or the foot, marked when it leads to the page it is on. */
const linkFrom = (at?: string) =>
  function link([href, label]: readonly [string, string]) {
    return (
      <SiteLink key={href} href={href} aria-current={href === at ? "page" : undefined}>
        {label}
      </SiteLink>
    );
  };

/** The header of every new page, and of Log in and Create an account (AuthFront.tsx), which are no page of its own and pass no `at`. */
export function FrontBar({ at, ads = false }: { at?: keyof typeof NEW_PAGES; ads?: boolean }) {
  const link = linkFrom(at);
  return (
    <header className="front-bar glass-bar glass-behind glass-pill glass-top-below-lg">
      <SiteLink href="/" className="front-bar-logo" aria-label="Exhbt home">
        <Logo />
      </SiteLink>
      {!ads && (
        <>
          <nav aria-label="Main" className="front-bar-links">
            {[WHAT, PRICING].map(link)}
          </nav>
          <SiteLink href="/login" className="front-bar-in">
            Log in
          </SiteLink>
          {/* The browser's own popover, so the menu opens before any script has loaded. */}
          <button type="button" className="front-bar-menu" aria-label="Menu" popoverTarget="front-menu">
            <i aria-hidden />
          </button>
          <nav id="front-menu" popover="auto" aria-label="Menu" className="front-menu glass-panel">
            {[WHAT, PRICING, UNIVERSITIES, HOW].map(link)}
          </nav>
        </>
      )}
    </header>
  );
}

/**
 * What every new public page stands in: the header, the page and the foot. `at` is the page's public address, which the
 * header marks. The page has to say it: the server draws a page at its own address under /new and the browser shows the
 * public one, so nothing in here may ask which page it is on (usePathname).
 *
 * `ads` is the page ads lead to: the logo alone over it, and two small links under it. `ground="mint"` puts the whole page on
 * mint, bar included; its button is then `<BuildButton variant="ink" />`.
 */
export function Frame({ at, ads = false, ground, children }: { at: keyof typeof NEW_PAGES; ads?: boolean; ground?: "mint"; children: ReactNode }) {
  const link = linkFrom(at);
  return (
    <div className="front" data-ground={ground}>
      {/* What describes the whole site, on each page that search reads. The ads page has never had it. */}
      {!ads && <JsonLd data={siteLd()} />}
      <FrontBar at={at} ads={ads} />
      <main id="main" tabIndex={-1} className="front-main">
        {children}
      </main>
      {ads ? (
        <footer className="front-small">
          {link(PRIVACY)}
          <span aria-hidden> · </span>
          {link(TERMS)}
        </footer>
      ) : (
        <footer className="front-foot">
          <div className="front-wrap">
            <Logo className="text-white" />
            <p>Your own website at {portfolioHost("name")}, built from your projects.</p>
            <nav aria-label="Footer">
              <ul>
                {[WHAT, PRICING, UNIVERSITIES, HOW, PRIVACY, TERMS, COOKIES].map((l) => (
                  <li key={l[0]}>{link(l)}</li>
                ))}
              </ul>
            </nav>
          </div>
        </footer>
      )}
    </div>
  );
}
