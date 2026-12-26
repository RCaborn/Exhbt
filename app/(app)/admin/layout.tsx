import type { Metadata } from "next";
import { AdminNav } from "@/components/admin/AdminNav";
import { pageEdge } from "@/components/ui/page-frame";
import { requireAdmin } from "@/lib/admin";
import { affiliatesHere } from "@/lib/pages-here-server";

// Out of search results and out of the page's own listing: the panel is for the team only.
export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };

/** The panel's frame. Anyone who is not an exhbt_admin gets the 404 page, before anything is drawn. */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <div>
      <div className={pageEdge}>
        <nav aria-label="Admin" className="max-w-[64rem] flex flex-wrap items-center gap-x-6 gap-y-2 text-[0.95rem] font-semibold">
          <span className="text-graphite">Admin</span>
          <AdminNav affiliates={await affiliatesHere()} />
        </nav>
      </div>
      {children}
    </div>
  );
}
