import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Page, PageSection } from "@/components/ui/Page";
import { requireAdmin } from "@/lib/admin";
import { themesSwitch } from "@/lib/themes-switch-server";
import { TRY_PARTS, type TryPart } from "@/lib/try-first";
import { tryingOut } from "@/lib/try-first-server";

export const dynamic = "force-dynamic";

/** Each part's row: its name, what it is, what stays after it is turned off, where it shows, and whether everyone has it already. */
const ROWS: Record<TryPart, { name: string; line: string; stays: string; href: string; link: string; everyone: () => Promise<boolean> }> = {
  themes: {
    name: "Themes",
    line: "Eight new looks for your exhbt. You can save the ones your plan includes.",
    stays: "A look you save stays on your page, for your visitors too, after you turn this off.",
    // With the looks open: on a phone they are two taps away, behind a button with no word on it.
    href: "/portfolio?open=look",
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
    <Page title="Try what’s next" lead={parts.every((p) => p.everyone) ? undefined : "Only you see these, in this browser, while you’re logged in."}>
      {parts.map(({ part, name, line, stays, href, link, everyone, on }) => (
        <PageSection key={part} id={`try-${part}`} title={name} lead={everyone ? line : `${line} ${stays}`}>
          {on && <p className="mb-3 font-semibold">{everyone ? "On for everyone" : "On in this browser"}</p>}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            {!everyone && (
              <form method="post" action="/api/admin/try">
                <input type="hidden" name="part" value={part} />
                <input type="hidden" name="on" value={on ? "0" : "1"} />
                <Button type="submit" label={`${on ? "Turn off" : "Turn on"} ${name}`}>
                  {on ? "Turn off" : "Turn on"}
                </Button>
              </form>
            )}
            {on && (
              <Link href={href} className="link py-2.5 font-semibold">
                {link}
              </Link>
            )}
          </div>
        </PageSection>
      ))}
    </Page>
  );
}
