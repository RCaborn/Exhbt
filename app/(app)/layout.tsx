import { AppShell } from "@astryxdesign/core/AppShell";
import { FreeTrial } from "@/components/site/FreeTrial";
import { LastSaves } from "@/components/site/LastSaves";
import { PaymentsOpen } from "@/components/site/PaymentsOpen";
import { SiteTopNav } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";
import { ForgetStart } from "@/components/start/ForgetStart";
import { getCurrentUser } from "@/lib/auth";
import { affiliatesHere } from "@/lib/pages-here-server";
import { portfolioServed } from "@/lib/portfolio-kind-server";
import { isPhase2Enabled } from "@/lib/site";
import { startOpen } from "@/lib/start-switch-server";
import { paymentsOpen } from "@/lib/stripe";
import { trialHere } from "@/lib/trial-server";

/**
 * App pages read the session here so the header can show a signed-in person their own links.
 * (Marketing pages keep the static header; reading the session makes these pages dynamic,
 * which most of them are already.) Whether anyone can pay is read here too, once, for every
 * part of the app's pages that offers a price (components/site/PaymentsOpen.tsx), and so is whether this person can have
 * the free trial (components/site/FreeTrial.tsx, decision 0069). LastSaves puts the
 * editors' saves on every one of these pages, for a change sent as someone leaves an editor.
 */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  const phase2 = isPhase2Enabled();
  const portfolio = await portfolioServed();
  const [open, trial] = await Promise.all([paymentsOpen(), phase2 ? trialHere(user?.id) : null]);
  return (
    <>
      {/* The frame, as the marketing layout has it (components/site/shell.css). */}
      <AppShell
        height="auto"
        contentPadding={0}
        variant="surface"
        mobileNav={false}
        className="site-shell"
        topNav={<SiteTopNav signedIn={Boolean(user)} phase2={phase2} portfolio={portfolio} />}
      >
        <div id="main" tabIndex={-1} className="outline-none">
          <PaymentsOpen open={open}>
            <FreeTrial offered={trial?.offered ?? false}>{children}</FreeTrial>
          </PaymentsOpen>
        </div>
      </AppShell>
      <SiteFooter affiliates={await affiliatesHere()} />
      <LastSaves />
      {(await startOpen()) && <ForgetStart />}
    </>
  );
}
