import type { myAffiliate } from "@/lib/affiliates-server";
import { DAYS_HELD, LEAST_PENCE } from "@/lib/affiliates";

/* The parts of an affiliate's dashboard (decision 0062). None needs a script, and every picture has its numbers in words. */

type Mine = NonNullable<Awaited<ReturnType<typeof myAffiliate>>>;
type Sale = Mine["sales"][number];

const LEAST = `£${LEAST_PENCE / 100}`;
const pounds = (pence: number) => `£${pence / 100}`;
const day = (at: string | Date) => new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
export const students = (n: number) => `${n} ${n === 1 ? "student" : "students"}`;

const SAYS = { paid: "paid out", ready: "ready", waiting: "processing" } as const;
const WAYS = ["paid", "ready", "waiting"] as const;
const countOf = (sales: Sale[], is: Sale["is"]) => sales.filter((s) => s.is === is).length;
const inWords = (sales: Sale[]) =>
  WAYS.map((is) => [countOf(sales, is), SAYS[is]] as const)
    .filter(([n]) => n)
    .map(([n, says]) => `${n} ${says}`)
    .join(", ");

/** More than this and a row of them says nothing the numbers don't. */
const MOST_COINS = 60;

/** One for each student who paid: solid once it is paid out, an outline until it is ready. */
export function Coins({ sales }: { sales: Sale[] }) {
  if (sales.length > MOST_COINS) return null;
  return (
    <div className="aff-coins" role="img" aria-label={`${students(sales.length)}: ${inWords(sales)}`}>
      {WAYS.flatMap((is) => sales.filter((s) => s.is === is)).map((s, i) => (
        <i key={i} data-is={s.is} />
      ))}
    </div>
  );
}

const gotBack = (n: number) => `${n === 1 ? "a student" : `${n} students`} who got their money back`;
/** Why a payment is less than its students come to, or nothing. */
const less = ({ students: n, pence }: { students: number; pence: number }) => (n ? `, less ${pounds(pence)} for ${n === 1 ? "one" : n} who got their money back` : "");

export function States({ pence, off, payment, payments, state }: Pick<Mine, "pence" | "off" | "payment" | "payments" | "state">) {
  const one = payments.length === 1 ? ` on ${day(payments[0]!.at)}` : payments.length ? " so far" : "";
  const { due, late, wait } = payment, on = day(payment.day);
  // What is ready today and what goes out on the 1st differ when more is ready by then, or since.
  const when = !due ? (state === "open" ? `. We pay from ${LEAST}` : "") : due === pence.ready ? `, ${late ? "due since" : "paid on"} ${on}` : `. ${pounds(due)} ${late ? "has been due since" : "is paid on"} ${on}`;
  return (
    <>
      <ul className="aff-states">
        {pence.paid > 0 && <li data-is="paid"><b>{pounds(pence.paid)}</b> paid{one}</li>}
        {pence.ready > 0 && <li data-is="ready"><b>{pounds(pence.ready)}</b> ready{when}</li>}
        {pence.ready < 0 && <li data-is="waiting"><b>{pounds(-pence.ready)}</b> comes off your next payment, for {gotBack(off)}</li>}
        {pence.ready >= 0 && off > 0 && <li data-is="waiting"><b>{pounds(pence.off)}</b> already taken off, for {gotBack(off)}</li>}
        {pence.waiting > 0 && <li data-is="waiting"><b>{pounds(pence.waiting)}</b> processing, which takes {DAYS_HELD} days</li>}
      </ul>
      {/* Too little to be paid by itself, it waits for more. */}
      {wait && (
        <p className="aff-small">
          {pounds(wait.pence)} of the {pounds(due)} due on {on} is for {wait.students === 1 ? "a student" : "students"} who can still change their mind, so
          that part may wait until {day(wait.until)}{state === "open" && wait.pence < LEAST_PENCE && " or longer"}.
        </p>
      )}
    </>
  );
}

const DAY = 86_400_000;
const WEEKS_AT_MOST = 20;
const MONTHS_AT_MOST = 12;
/** Taller than this and dots give way to a bar with its number. */
const DOTS_AT_MOST = 8;

type Stack = { from: Date; name: string; tick: string | null; sales: Sale[] };

/** The sales in weeks from Monday, or in months once there are too many weeks to tell apart. */
export function stacksOf(sales: Sale[], now = new Date()): { by: "week" | "month"; stacks: Stack[] } {
  const times = sales.map((s) => Date.parse(s.at));
  const first = new Date(Math.min(...times));
  const monday = (d: Date) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - ((d.getUTCDay() + 6) % 7)));
  const month = (d: Date) => d.toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" });
  const weeks = Math.round((monday(now).getTime() - monday(first).getTime()) / (7 * DAY)) + 1;
  const starts: Date[] = [];
  const by = weeks <= WEEKS_AT_MOST ? "week" : "month";
  if (by === "week") for (let i = Math.max(weeks, 8) - 1; i >= 0; i--) starts.push(new Date(monday(now).getTime() - i * 7 * DAY));
  else for (let i = MONTHS_AT_MOST - 1; i >= 0; i--) starts.push(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1)));
  const stacks = starts.map((from, i) => {
    const end = starts[i + 1]?.getTime() ?? Infinity;
    // A week belongs to the month it starts in; its month is named under the first of them.
    const tick = i === 0 || month(from) !== month(starts[i - 1]!) ? month(from) : null;
    return {
      from,
      name: by === "week" ? `Week of ${day(from)}` : from.toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }),
      tick,
      sales: sales.filter((_, j) => times[j]! >= from.getTime() && times[j]! < end).sort((a, b) => WAYS.indexOf(a.is) - WAYS.indexOf(b.is)),
    };
  });
  // Two names side by side would run into each other: the first gives way.
  if (by === "week" && stacks[1]?.tick) stacks[0]!.tick = null;
  return { by, stacks };
}

export function Weeks({ sales }: { sales: Sale[] }) {
  const { by, stacks } = stacksOf(sales);
  const shown = stacks.flatMap((s) => s.sales);
  const since = new Date(shown.length === sales.length ? Math.min(...sales.map((s) => Date.parse(s.at))) : stacks[0]!.from).toLocaleDateString("en-GB", { month: "long", timeZone: "UTC" });
  const most = Math.max(...stacks.map((s) => s.sales.length));
  return (
    <section aria-labelledby="aff-weeks">
      <h2 id="aff-weeks" className="aff-dash-h2">{students(shown.length)} since {since}</h2>
      <div className="aff-weeks" data-by={by} data-bars={most > DOTS_AT_MOST || undefined} style={{ "--n": stacks.length } as React.CSSProperties} aria-hidden>
        {stacks.map((s) => (
          <div key={s.name}>
            {most > DOTS_AT_MOST ? s.sales.length > 0 && <u style={{ height: `${(s.sales.length / most) * 8}rem` }}><b>{s.sales.length}</b></u> : s.sales.map((x, i) => <i key={i} data-is={x.is} />)}
            {s.tick && <span>{s.tick}</span>}
          </div>
        ))}
      </div>
      {/* The box is what hides it: a table is as wide as its words, and with large letters that is wider than a phone. */}
      <div className="sr-only">
        <table>
          <caption>Students who paid, by {by}</caption>
          <thead><tr><th scope="col">{by === "week" ? "Week" : "Month"}</th><th scope="col">Students</th></tr></thead>
          <tbody>{stacks.map((s) => <tr key={s.name}><th scope="row">{s.name}</th><td>{s.sales.length}</td></tr>)}</tbody>
        </table>
      </div>
    </section>
  );
}

/** From the link to paying, as counts. A bar is as long as its number, against the largest. */
export function Path({ counts }: { counts: Mine["counts"] }) {
  const rows = [["Opened your link", counts.opened], ["Started an exhbt or a roadmap", counts.started], ["Made an account", counts.accounts], ["Paid for a year", counts.paid]] as const;
  const most = Math.max(1, ...rows.map(([, n]) => n));
  return (
    <section aria-labelledby="aff-path">
      <h2 id="aff-path" className="aff-dash-h2">From your link to paying</h2>
      <dl className="aff-path">
        {rows.map(([what, n]) => (
          <div key={what}>
            <dt>{what}</dt>
            <dd>{n.toLocaleString("en-GB")}</dd>
            <u aria-hidden style={{ width: n && `max(3px, ${(n / most) * 100}%)` }} />
          </div>
        ))}
      </dl>
      <p className="aff-small">You see how many. You never see who.</p>
    </section>
  );
}

export function Payments({ mine }: { mine: Mine }) {
  const { due, owed, late, off, students: n } = mine.payment, on = day(mine.payment.day);
  return (
    <section aria-labelledby="aff-payments" className="aff-one">
      <h2 id="aff-payments" className="aff-dash-h2">Payments</h2>
      <ul className="aff-lines">
        {due > 0 ? (
          <li><b>{on}</b><span>{students(n)}{less(off)}, {late ? "due now" : "to come"}. We&rsquo;ll email you to ask which account to pay it into.</span><b>{pounds(due)}</b></li>
        ) : owed > 0 ? (
          <li><b>{on}</b><span>{mine.state === "paused" ? "Held while your link is paused" : `Under ${LEAST}, so it waits`}</span><span>{pounds(owed)}</span></li>
        ) : null}
        {mine.payments.map((p) => (
          <li key={p.ref}><b>{day(p.at)}</b><span>{students(p.students)}{less(p.off)}, by bank transfer. The reference was {p.ref}.</span><b>{pounds(p.pence)}</b></li>
        ))}
      </ul>
    </section>
  );
}
