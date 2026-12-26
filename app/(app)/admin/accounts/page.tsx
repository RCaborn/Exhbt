import Link from "next/link";
import { DataTable, num, when } from "@/components/admin/Admin";
import { Button } from "@/components/ui/Button";
import { ACCOUNTS_PAGE_SIZE, adminAccountsPage, requireAdmin } from "@/lib/admin";
import { cleanQuery } from "@/lib/admin-types";
import { isList, LIST_TITLES, peopleIn } from "@/lib/board/load";
import { lastDid } from "@/lib/board/people";
import { Page } from "@/components/ui/Page";
import { PLAN_NAMES } from "@/lib/entitlements";

export const dynamic = "force-dynamic";

export default async function AdminAccountsPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string; show?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  // A list from the board's "Needs a look" (decision 0061): only its people, and no search among them.
  const show = isList(sp.show) ? sp.show : null;
  const only = show ? await peopleIn(show) : undefined;
  const q = show ? "" : cleanQuery(sp.q ?? "");
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);
  const data = await adminAccountsPage(q, page, only ?? undefined);
  const pages = Math.max(1, Math.ceil(data.total / ACCOUNTS_PAGE_SIZE));
  const href = (p: number) => `/admin/accounts?${new URLSearchParams({ ...(show ? { show } : {}), ...(q ? { q } : {}), ...(p > 1 ? { page: String(p) } : {}) }).toString()}`;

  return (
    <Page title="Accounts" measure="list">
      <form role="search" method="get" action="/admin/accounts" className="flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="q" className="block text-[0.85rem] font-semibold text-graphite">
            Search by email or username
          </label>
          <input id="q" name="q" type="search" defaultValue={q} autoComplete="off" className="mt-1 w-72 max-w-full rounded-[14px] border border-field bg-surface px-3.5 py-2.5" />
        </div>
        <Button type="submit" variant="secondary">
          Search
        </Button>
        {(q || show) && (
          <Link href="/admin/accounts" className="link py-2.5">
            {show ? "Show everyone" : "Clear"}
          </Link>
        )}
      </form>

      {show && <h2 className="text-[1.375rem]">{LIST_TITLES[show]}</h2>}
      {only === null && <p className="text-error">This list couldn&rsquo;t be worked out just now, so here is everyone.</p>}
      <p className="text-[0.9rem] text-graphite" aria-live="polite">
        <span data-stat="accounts-found">{num(data.total)}</span> {data.total === 1 ? "account" : "accounts"}
        {q ? ` match "${q}"` : ""}. Newest first.
      </p>

      <div>
        <DataTable
          caption="Accounts"
          head={["Email", "Last did", "Created", "Plan", "Username", "Roadmaps", "Projects", "Last activity"]}
          numeric={[5, 6]}
          empty="No accounts match."
          rows={data.rows.map((a) => [
            <Link key={a.id} href={`/admin/accounts/${encodeURIComponent(a.id)}`} className="link">
              {a.email}
            </Link>,
            lastDid({ lastEvent: a.lastEvent, projects: a.exhbts, published: a.published, roadmaps: a.roadmaps }),
            when(a.createdAt),
            `${PLAN_NAMES[a.plan]}${a.comp ? " (comp)" : ""}`,
            a.username ?? "-",
            num(a.roadmaps),
            num(a.exhbts),
            when(a.lastActive),
          ])}
        />
      </div>

      {pages > 1 && (
        <nav aria-label="Pages" className="flex items-center gap-4 text-[0.95rem] font-semibold">
          {data.page > 1 ? (
            <Link href={href(data.page - 1)} rel="prev" className="link">
              Previous
            </Link>
          ) : (
            <span className="text-graphite">Previous</span>
          )}
          <span className="text-graphite">
            Page {data.page} of {pages}
          </span>
          {data.page < pages ? (
            <Link href={href(data.page + 1)} rel="next" className="link">
              Next
            </Link>
          ) : (
            <span className="text-graphite">Next</span>
          )}
        </nav>
      )}
    </Page>
  );
}
