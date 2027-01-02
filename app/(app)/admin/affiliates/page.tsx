import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import "@/components/affiliates/affiliates.css";
import { DataTable, num } from "@/components/admin/Admin";
import { PaidButton, Told, UndoButton } from "@/components/affiliates/PaidButton";
import { students } from "@/components/affiliates/Dashboard";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { Page, PageSection } from "@/components/ui/Page";
import { requireAdmin } from "@/lib/admin";
import { affiliateLink, LEAST_PENCE, nameShown } from "@/lib/affiliates";
import { foundersList, ifReady, NOT_READY, shownToPay, today, type ToPay } from "@/lib/affiliates-server";
import { PLAN_NAMES } from "@/lib/entitlements";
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
const PAGE = "/admin/affiliates";
const studentsWho = (n: number) => `${students(n)} who can`;
const dayOf = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
const STATE = { open: "Open", paused: "Paused", left: "Left" } as const;

const whyLook = ({ look: { sameCard, inAMonth } }: ToPay) =>
  [sameCard > 0 && `${sameCard} of their students paid with a card another of them used.`, inAMonth > 0 && `${inAMonth} students paid in one month.`].filter(Boolean).join(" ");

/** The sales behind a mark, each with the account that paid, so that a founder can open it. */
function Sales({ p }: { p: ToPay }) {
  return (
    <details className="aff-see">
      <summary>See them</summary>
      <DataTable
        caption={`Students of ${called(p)} who paid`}
        head={["Student", "Paid for", "On", "Card"]}
        rows={p.sales.map((s, i) => [
          s.student ? <Link key="who" href={`/admin/accounts/${encodeURIComponent(s.student)}`} className="link">Student {i + 1}</Link> : "Account deleted",
          s.plan ? PLAN_NAMES[s.plan] : "",
          dayOf(new Date(s.at)),
          s.card ? `Card ${s.card}, used twice or more` : "Their own",
        ])}
      />
    </details>
  );
}

/**
 * What of a payment can still be cancelled, and what becomes of it: left for that day, or not when they would then be paid nothing.
 * Somebody who left after the 1st it is for is still held to the least for that one (nextPayment), so what they lose is a month.
 */
function StillOpen({ p: { open, state, pence }, left }: { p: ToPay; left: string | null }) {
  if (!open) return null;
  if (!open.stays) return <p>{pounds(open.pence)} {left ? `is left for ${left}` : `can still be cancelled, until ${dayOf(open.until)}`}.</p>;
  return (
    <p>
      {pounds(open.pence)} of it can still be cancelled, until {dayOf(open.until)}. Without it {state === "left" && open.pence >= pence ? "there’d be nothing to pay" : `they’d be under ${pounds(LEAST_PENCE)} and wait a month`}.
    </p>
  );
}

/** One person's payment. Its button is there from the 1st it is for. `left`: the day that what can still be cancelled was left for. */
async function Person({ p, left }: { p: ToPay; left: string | null }) {
  const marked = look(p);
  return (
    <li>
      <div className="aff-who">
        <Link href={`/admin/accounts/${encodeURIComponent(p.userId)}`} className="link">{called(p)}</Link>
        <span>{shortLink(p.name)}</span>
        <span>{p.email}</span>
        {marked && <p>{whyLook(p)}</p>}
        {p.isDue && <StillOpen p={p} left={left} />}
      </div>
      <dl>
        <div><dt>Students</dt><dd>{num(p.ready.length)}</dd></div>
        <div><dt>Reference</dt><dd>{p.reference}</dd></div>
        <div><dt>To pay</dt><dd>{pounds(p.pence)}</dd></div>
      </dl>
      <div className="aff-do">
        {p.isDue && <PaidButton shown={await shownToPay([p])} sum={pounds(p.pence)} to={called(p)} reference={p.reference} />}
        {p.state !== "left" && (
          <form action={pauseAction.bind(null, p.userId)}>
            <Button type="submit" size="sm" label={`Pause ${called(p)}`}>Pause</Button>
          </form>
        )}
      </div>
      {marked && <Sales p={p} />}
    </li>
  );
}
const People = ({ of, left = null }: { of: ToPay[]; left?: string | null }) => of.length > 0 && <ul className="aff-to-pay">{of.map((p) => <Person key={p.userId} p={p} left={left} />)}</ul>;

/**
 * Who is to be paid, for which 1st, and a button for each that says they have been (decision 0062). Opening it asks Stripe about every
 * sale on it. ?leave=1 leaves the sales whose students can still change their mind for the 1st after: it is only a way to look at the
 * list, and what is marked is what stands on it. Nobody's payment goes under the least by it, so whoever has a sale left also has a
 * button to press, and once that is pressed what was left belongs to the next 1st (nextPayment).
 */
export default async function AdminAffiliates({ searchParams }: { searchParams: Promise<{ leave?: string }> }) {
  const me = await requireAdmin();
  if (!(await affiliatesHere())) notFound();
  const leave = (await searchParams).leave === "1";
  const read = await ifReady(foundersList(me.id, await today(), undefined, leave));
  if (!read)
    return (
      <Page title="Affiliates" measure="list">
        <Notice status="info" title={NOT_READY} live="off" />
      </Page>
    );
  const { next, toPay, marked, everyone, unchecked, open, leaves } = read.is;
  const left = leave && leaves ? dayOf(next) : null;
  const due = toPay.filter((p) => p.isDue), coming = toPay.filter((p) => !p.isDue), first = toPay.filter(look);
  const of = (them: ToPay[]) => `${pounds(sum(them))} to ${people(them.length)}`;
  const paidFor = everyone.reduce((n, p) => n + p.students, 0);
  return (
    <Page title={paidFor ? `${students(paidFor)} paid through a link` : "Nobody has paid through a link yet"} measure="list" lead={`${people(everyone.length)} ${everyone.length === 1 ? "has" : "have"} a link.`}>
      {unchecked > 0 && (
        <Notice status="warning" title={`Stripe didn’t answer for ${unchecked === 1 ? "one sale" : `${unchecked} sales`}`} live="off">
          {unchecked === 1 ? "It isn’t" : "They aren’t"} on the lists below, and nobody can be paid for {unchecked === 1 ? "it" : "them"} yet. Open the page again in a minute.
          {due.length > 0 && ` If you pay somebody before that, any sale of theirs that’s missing here waits for ${dayOf(next)}.`}
        </Notice>
      )}
      <Told>
        {open && (
          <div className="aff-open">
            <p>
              {left ? (
                <>{pounds(leaves!.pence)} for {studentsWho(leaves!.students)} still change their mind is left for {left}.</>
              ) : (
                <>
                  <b>{pounds(open.pence)}</b> of what&rsquo;s due is for {studentsWho(open.students)} still change their mind, until {dayOf(open.until)} at the
                  latest. If one does after you&rsquo;ve paid, it comes off the next payment.
                </>
              )}
            </p>
            {leaves && (
              <Button href={left ? PAGE : `${PAGE}?leave=1`} size="sm">{left ? "Put it back" : `Leave ${leaves.pence < open.pence ? `${pounds(leaves.pence)} of it` : "it"} for ${dayOf(next)}`}</Button>
            )}
          </div>
        )}
        {due.length > 0 && (
          <PageSection id="due" title={`${due[0]!.late ? "Due since" : "To pay on"} ${dayOf(due[0]!.day)}: ${of(due)}`} lead="Email each of them for an account to pay, make the transfer with their reference, then press their button. Sales that were ready after that day wait for the next 1st. Agree first which of you is doing this month’s.">
            <People of={due.filter((p) => !look(p))} left={left} />
          </PageSection>
        )}
        {coming.length > 0 ? (
          <PageSection id="coming" title={`To pay on ${dayOf(next)}: ${of(coming)}`} lead="You can email them for an account now. Their buttons come on the day, and a refund before then takes a sale off.">
            <People of={coming.filter((p) => !look(p))} />
          </PageSection>
        ) : (
          !due.length && <PageSection id="coming" title={`Nothing to pay on ${dayOf(next)}`} lead={`Somebody is here once ${pounds(LEAST_PENCE)} of theirs is ready.`}>{null}</PageSection>
        )}
        {first.length > 0 && (
          <PageSection id="look" title="Look before you pay">
            <People of={first} left={left} />
          </PageSection>
        )}
        {marked.length > 0 && (
          <PageSection id="marked" title="Paid lately" lead="Undo one if it was pressed by mistake, or the transfer never went. It’s due again, or on the next 1st if you’ve paid them since.">
            <DataTable
              buttons
              caption="Payments marked in the last 40 days"
              head={["Name", "Paid", "Marked on", "By", "Reference", ""]}
              rows={marked.map((m) => [m.toName, pounds(m.pence), dayOf(new Date(m.at)), m.by || "No name set", m.ref, <UndoButton key="undo" reference={m.ref} sum={pounds(m.pence)} to={m.toName} />])}
            />
          </PageSection>
        )}
      </Told>
      {everyone.length > 0 && (
        <PageSection id="everyone" title="Everyone with a link">
          <DataTable
            buttons
            caption="Everyone with a link"
            head={["Name", "Link", "State", "Students", "Processing", "Paid", ""]}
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
