import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import "@/components/affiliates/affiliates.css";
import "@/components/affiliates/kit/kit.css";
import { comeBackAction, leaveAction } from "@/app/(app)/affiliates/actions";
import { Coins, Path, Payments, States, Weeks } from "@/components/affiliates/Dashboard";
import { Few } from "@/components/affiliates/kit/Few";
import { Button } from "@/components/ui/Button";
import { CopyLink } from "@/components/ui/CopyLink";
import { Notice } from "@/components/ui/Notice";
import { EDGE } from "@/components/ui/page-frame";
import { affiliateLink, LEAST_PENCE } from "@/lib/affiliates";
import { ifReady, myAffiliate, NOT_READY, today } from "@/lib/affiliates-server";
import { getCurrentUser } from "@/lib/auth";
import { CONTACT_EMAIL, contactMailto } from "@/lib/business";
import { AFFILIATE_REWARD } from "@/lib/entitlements";
import { carries } from "@/lib/kit/pieces";
import { affiliatesHere } from "@/lib/pages-here-server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await affiliatesHere()) ? "Your link" : "Page not found", robots: { index: false } };
}

/** An affiliate's own side (decision 0062): what they have earned, their link, and how many came. Never who. */
export default async function AffiliateDashboard() {
  if (!(await affiliatesHere())) notFound();
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/affiliates/dashboard");
  const read = await ifReady(myAffiliate(user.id, await today()));
  if (read && !read.is) redirect("/affiliates/join");
  if (!read?.is)
    return (
      <div className={`${EDGE} aff-dash`}>
        <h1>Your link</h1>
        <Notice status="info" title={NOT_READY} live="off" />
      </div>
    );
  const mine = read.is;
  const link = affiliateLink(mine.name);
  const sold = mine.sales.length > 0;
  return (
    <div className={`${EDGE} aff-dash`}>
      {sold ? (
        <>
          <h1>£{mine.pence.earned / 100} earned</h1>
          <Coins sales={mine.sales} />
          <States {...mine} />
        </>
      ) : (
        <>
          <h1>{mine.state === "open" ? "Share your link" : "Your link"}</h1>
          {mine.state === "open" && <p className="aff-lead">You get {AFFILIATE_REWARD} for each new student who pays for a year through it.</p>}
        </>
      )}

      {mine.state === "paused" && (
        <div className="aff-note">
          <Notice status="warning" title="Your link is paused" live="off">
            It sends nobody, and we can&rsquo;t pay you, until we&rsquo;ve looked at it together. Email{" "}
            <a href={contactMailto()} className="link">{CONTACT_EMAIL}</a>.
          </Notice>
        </div>
      )}
      {mine.state === "left" && (
        <div className="aff-note">
          <Notice status="info" title="Your link is closed" live="off">
            It sends nobody. What you&rsquo;ve earned is still paid, however small.
          </Notice>
          <form action={comeBackAction}>
            <Button type="submit">Open my link again</Button>
          </form>
        </div>
      )}
      {mine.state === "open" && (
        <div className="aff-link">
          {/* On the narrowest phones a long one breaks after its last stroke. */}
          <p>{link.slice("https://".length, -mine.name.length)}<wbr />{mine.name}</p>
          <div>
            <CopyLink href={link} variant="ink" />
            <Button href="#qr">QR code</Button>
            <Button href="#words">Pictures and words</Button>
          </div>
        </div>
      )}

      {(sold || Object.values(mine.counts).some(Boolean)) && (
        <div className="aff-two">
          {sold && <Weeks sales={mine.sales} />}
          <Path counts={mine.counts} />
        </div>
      )}

      {(mine.payments.length > 0 || mine.pence.ready !== 0 || mine.payment.due > 0) && <Payments mine={mine} />}

      {mine.state === "open" && (
        <section id="words" aria-labelledby="aff-words" className="aff-one">
          <h2 id="aff-words" className="aff-dash-h2">Pictures and words</h2>
          <p className="aff-small">For your course, for the time of year, for a noticeboard. Your link is already on the pictures and the words.</p>
          <div className="aff-share">
            <div>
              <Few address={carries(mine.name).address} />
              <Button href="/affiliates/kit" variant="ink">Open the kit</Button>
            </div>
            <figure id="qr">
              {/* eslint-disable-next-line @next/next/no-img-element -- made for this person on each request, so there is nothing for the image service to keep. */}
              <img src="/affiliates/picture?of=qr" width={1080} height={1080} loading="lazy" alt={`QR code for ${link.replace("https://", "")}, with Ad above it`} />
              <figcaption>
                <a href="/affiliates/picture?of=qr" download={`exhbt-${mine.name}-qr.png`} className="link">Save the QR code</a>
              </figcaption>
            </figure>
          </div>
        </section>
      )}

      {mine.state === "open" && (
        <section aria-labelledby="aff-close" className="aff-one">
          <h2 id="aff-close" className="aff-dash-h2">Close your link</h2>
          <p className="aff-small">New students stop counting. We still pay what you&rsquo;ve earned, even under £{LEAST_PENCE / 100}, and you can open it again.</p>
          <form action={leaveAction} className="mt-4">
            <Button type="submit">Close my link</Button>
          </form>
        </section>
      )}
    </div>
  );
}
