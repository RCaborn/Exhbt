import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { Button } from "@/components/ui/Button";
import { Page, PageSection } from "@/components/ui/Page";
import { requireAdmin } from "@/lib/admin";
import { folderSwitch } from "@/lib/folder-switch";
import { graphsOn } from "@/lib/graphs-switch";
import { startForEveryone } from "@/lib/start-everyone-server";
import { storyOn } from "@/lib/story-switch";
import { themesSwitch } from "@/lib/themes-switch-server";
import { tilesOn } from "@/lib/tiles-switch";
import { startPassGood, TRY_PARTS, TRY_START_COOKIE, type TryPart } from "@/lib/try-first";
import { tryingOut } from "@/lib/try-first-server";

export const metadata: Metadata = { title: "Try what’s next", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Each part's row: its name, what it is, how long it lasts and what stays, where it opens, whether everyone has it already, and whether this browser does. */
const ROWS: Record<TryPart, { name: string; line: string; stays: string; href: string; link: string; everyone: () => Promise<boolean>; here: () => Promise<boolean> }> = {
  start: {
    name: "The new start",
    line: "A few questions, one file, then a finished page.",
    stays: "It stays open here for a day. Log out first to see it as a new student does. What you make there is saved for real.",
    href: "/build",
    link: "Open the start",
    everyone: async () => (await startForEveryone()) !== "off",
    here: async () => startPassGood((await cookies()).get(TRY_START_COOKIE)?.value),
  },
  themes: {
    name: "Themes",
    line: "Eight new looks for your exhbt. You can save the ones your plan includes.",
    stays: "They show while you’re logged in. A look you save stays on your page, for your visitors too, after you turn this off.",
    // With the looks open: on a phone they are two taps away, behind a button with no word on it.
    href: "/portfolio?open=look",
    link: "Open your exhbt",
    everyone: async () => (await themesSwitch()).on,
    here: () => tryingOut("themes"),
  },
  folder: {
    name: "A folder of projects",
    line: "Choose a folder. We sort it into projects, and you pick which to draft.",
    stays: "It shows while you’re logged in. Drafts are saved for real, and each uses one from your plan.",
    href: "/exhbts/new?start=folder",
    link: "Start from a folder",
    everyone: async () => (await folderSwitch()) !== "off",
    here: () => tryingOut("folder"),
  },
  story: {
    name: "Projects that tell a story",
    line: "A project’s steps read as one line that runs into its graph. New drafts are written that way, and the editor has a Story switch for the rest.",
    stays: "It shows while you’re logged in. A project you save as a story stays one, for your visitors too, after you turn this off.",
    href: "/exhbts",
    link: "Open your projects",
    everyone: async () => storyOn(),
    here: () => tryingOut("story"),
  },
  tiles: {
    name: "Tiles you shape, and a page for each job",
    line: "Pull a project’s tile to any of four sizes. A new job link picks and sizes your projects for one advert.",
    stays: "They show while you’re logged in and your exhbt is in one of the eight new themes. What you shape stays on your page, for your visitors too, after you turn this off.",
    href: "/portfolio",
    link: "Shape your exhbt",
    everyone: async () => tilesOn(),
    here: () => tryingOut("tiles"),
  },
  graphs: {
    name: "New graphs",
    line: "Draft a project from your files and it gets a graph of your own readings. You say it’s right before anyone else sees it.",
    stays: "It shows while you’re logged in. A graph you say is right stays on your page, for your visitors too, after you turn this off.",
    href: "/exhbts/new?start=draft",
    link: "Draft a project",
    everyone: async () => graphsOn(),
    here: () => tryingOut("graphs"),
  },
};

/**
 * Where an admin opens a part nobody else has yet, in this browser (decision 0054). It reads nothing but who is asking,
 * and each switch is a plain form, so it opens at once on a phone and works before any script has loaded.
 */
export default async function AdminTryPage() {
  await requireAdmin();
  const parts = await Promise.all(
    TRY_PARTS.map(async (part) => {
      const everyone = await ROWS[part].everyone();
      return { part, ...ROWS[part], everyone, on: everyone || (await ROWS[part].here()) };
    }),
  );
  return (
    <Page title="Try what’s next" lead={parts.every((p) => p.everyone) ? undefined : "Only you see these, in this browser."}>
      {parts.map(({ part, name, line, stays, href, link, everyone, on }) => (
        <PageSection key={part} id={`try-${part}`} title={name} lead={everyone ? line : `${line} ${stays}`}>
          {on && <p className="mb-3 font-semibold">{everyone ? "On for everyone" : "On in this browser"}</p>}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            {!everyone && (
              <form method="post" action="/api/admin/try">
                <input type="hidden" name="part" value={part} />
                <input type="hidden" name="on" value={on ? "0" : "1"} />
                <Button type="submit" label={`${on ? "Turn off" : "Turn on"} ${name.charAt(0).toLowerCase()}${name.slice(1)}`}>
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
