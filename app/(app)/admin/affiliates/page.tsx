import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import "@/components/affiliates/affiliates.css";
import { DataTable, num } from "@/components/admin/Admin";
import { PaidButton } from "@/components/affiliates/PaidButton";
import { students } from "@/components/affiliates/Dashboard";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { Page, PageSection } from "@/components/ui/Page";
import { requireAdmin } from "@/lib/admin";
import { affiliateLink, LEAST_PENCE, nameShown } from "@/lib/affiliates";
import { foundersList, ifReady, NOT_READY, shownToPay, type ToPay } from "@/lib/affiliates-server";
import { affiliatesHere } from "@/lib/pages-here-server";
import { openAction, pauseAction } from "./actions";

export const metadata: Metadata = { title: "Affiliates", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const pounds = (pence: number) => `£${(pence / 100).toLocaleString("en-GB")}`;
const people = (n: number) => `${n} ${n === 1 ? "person" : "people"}`;
const sum = (of: { pence: number }[]) => of.reduce((s, p) => s + p.pence, 0);
const called = (p: Pick<ToPay, "person" | "name">) => p.person || nameShown(p.name);
const shortLink = (name: string) => affiliateLink(name).replace("https://", "");
const look = (p: ToPay) => p.look.sameCard > 0 || p.look.inAMonth > 0;
const STATE = { open: "Open", paused: "Paused", left: "Left" } as const;

const whyLook = ({ look: { sameCard, inAMonth } }: ToPay) =>
  [sameCard > 0 && `${sameCard} of their students paid with a card another of them used.`, inAMonth > 0 && `${inAMonth} students paid in one month.`].filter(Boolean).join(" ");

function Person({ p, why, children }: { p: ToPay; why?: string; children?: ReactNode }) {
  return (
    <li>
      <div className="aff-who">
        <Link href={`/admin/accounts/${encodeURIComponent(p.userId)}`} className="link">{called(p)}</Link>
        <span>{shortLink(p.name)}</span>
        <span>{p.email}</span>
        {why && <p>{why}</p>}
      </div>
      <dl>
        <div><dt>Students</dt><dd>{num(p.ready.length)}</dd></div>
        <div><dt>Reference</dt><dd>{p.reference}</dd></div>
        <div><dt>To pay</dt><dd>{pounds(p.pence)}</dd></div>
      </dl>
      <form action={pauseAction.bind(null, p.userId)}>
        <Button type="submit" size="sm" label={`Pause ${called(p)}`}>Pause</Button>
      </form>
      {children}
    </li>
  );
}

/** Who is to be paid, and the button that says they have been (decision 0062). Opening it asks Stripe about every sale on it. */
export default async function AdminAffiliates() {
  const me = await requireAdmin();
  if (!(await affiliatesHere())) notFound();
  const read = await ifReady(foundersList(me.id));
  if (!read)
    return (
      <Page title="Affiliates" measure="list">
        <Notice status="info" title={NOT_READY} live="off" />
      </Page>
    );
  const { payday, toPay, everyone, unchecked } = read.is;
  const plain = toPay.filter((p) => !look(p)), first = toPay.filter(look);
  const day = payday.toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
  const paidFor = everyone.reduce((n, p) => n + p.students, 0);
  return (
    <Page title={paidFor ? `${students(paidFor)} paid through a link` : "Nobody has paid through a link yet"} measure="list" lead={`${people(everyone.length)} ${everyone.length === 1 ? "has" : "have"} a link.`}>
      {unchecked > 0 && (
        <Notice status="warning" title={`Stripe didn’t answer for ${unchecked === 1 ? "one sale" : `${unchecked} sales`}`} live="off">
          {unchecked === 1 ? "It isn’t" : "They aren’t"} on the list below, and nobody can be paid for {unchecked === 1 ? "it" : "them"} yet. Open the page again in a minute.
        </Notice>
      )}
      <PageSection id="to-pay" title={toPay.length ? `To pay on ${day}: ${pounds(sum(toPay))} to ${people(toPay.length)}` : `Nothing to pay on ${day}`} lead={toPay.length ? undefined : `Somebody is here once ${pounds(LEAST_PENCE)} of theirs is ready.`}>
        {plain.length > 0 && (
          <>
            <ul className="aff-to-pay">{plain.map((p) => <Person key={p.userId} p={p} />)}</ul>
            <p className="aff-small">Email each of them for an account to pay. Make the transfers with these references, then press the button. It marks what is on this page and nothing newer.</p>
            <PaidButton shown={await shownToPay(plain)} label={`I’ve paid ${pounds(sum(plain))} to ${people(plain.length)}`} />
          </>
        )}
      </PageSection>
      {first.length > 0 && (
        <PageSection id="look" title="Look before you pay">
          <ul className="aff-to-pay">
            {await Promise.all(
              first.map(async (p) => (
                <Person key={p.userId} p={p} why={whyLook(p)}>
                  <PaidButton shown={await shownToPay([p])} label={`I’ve paid them ${pounds(p.pence)}`} to={called(p)} />
                </Person>
              )),
            )}
          </ul>
        </PageSection>
      )}
      {everyone.length > 0 && (
        <PageSection id="everyone" title="Everyone with a link">
          <DataTable
            caption="Everyone with a link"
            head={["Name", "Link", "State", "Students", "Waiting", "Paid", ""]}
            numeric={[3, 4, 5]}
            rows={everyone.map((p) => [
              <Link key="who" href={`/admin/accounts/${encodeURIComponent(p.userId)}`} className="link">{called(p)}</Link>,
              shortLink(p.name),
              STATE[p.state],
              num(p.students),
              pounds(p.waitingPence),
              pounds(p.paidPence),
              p.state === "left" ? "" : (
                <form key="do" action={(p.state === "paused" ? openAction : pauseAction).bind(null, p.userId)}>
                  <Button type="submit" size="sm" label={p.state === "paused" ? `Open the link of ${called(p)}` : `Pause the link of ${called(p)}`}>{p.state === "paused" ? "Open" : "Pause"}</Button>
                </form>
              ),
            ])}
          />
        </PageSection>
      )}
    </Page>
  );
}
