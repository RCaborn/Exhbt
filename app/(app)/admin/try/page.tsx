import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Page, PageSection } from "@/components/ui/Page";
import { requireAdmin } from "@/lib/admin";
import { themesSwitch } from "@/lib/themes-switch-server";
import { TRY_PARTS, type TryPart } from "@/lib/try-first";
import { tryingOut } from "@/lib/try-first-server";

export const dynamic = "force-dynamic";

/** Each part's row: its name, what it is, where it shows, and whether everyone has it already. */
const ROWS: Record<TryPart, { name: string; line: string; href: string; link: string; everyone: () => Promise<boolean> }> = {
  themes: {
    name: "Themes",
    line: "Eight new looks for your exhbt. Save one and your visitors see it too.",
    href: "/portfolio",
    link: "Open your exhbt",
    everyone: async () => (await themesSwitch()).on,
  },
};

/**
 * Where an admin turns on a part nobody else has yet, in this browser (decision 0054). It reads nothing but who is
 * asking, and each switch is a plain form, so it opens at once on a phone and works before any script has loaded.
 */
export default async function AdminTryPage() {
  await requireAdmin();
  const parts = await Promise.all(
    TRY_PARTS.map(async (part) => {
      const everyone = await ROWS[part].everyone();
      return { part, ...ROWS[part], everyone, on: everyone || (await tryingOut(part)) };
    }),
  );
  return (
    <Page title="Try what’s next" lead={parts.every((p) => p.everyone) ? undefined : "Only you see these, in this browser, while you’re signed in."}>
      {parts.map(({ part, name, line, href, link, everyone, on }) => (
        <PageSection key={part} id={`try-${part}`} title={name} lead={line}>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            {everyone ? (
              <p className="font-semibold">On for everyone</p>
            ) : (
              <form method="post" action="/api/admin/try">
                <input type="hidden" name="part" value={part} />
                <input type="hidden" name="on" value={on ? "0" : "1"} />
                <Button type="submit" label={`${on ? "Turn off" : "Turn on"} ${name}`}>
                  {on ? "Turn off" : "Turn on"}
                </Button>
              </form>
            )}
            {on && (
              <Link href={href} className="link font-semibold">
                {link}
              </Link>
            )}
          </div>
        </PageSection>
      ))}
    </Page>
  );
}
