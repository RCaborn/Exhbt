import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { Button } from "@/components/ui/Button";
import { Page, PageSection } from "@/components/ui/Page";
import { requireAdmin } from "@/lib/admin";
import { AFFILIATE_REWARD } from "@/lib/entitlements";
import { folderSwitch } from "@/lib/folder-switch";
import { homeForEveryone, planetsForEveryone } from "@/lib/home-switch-server";
import { toolHostEnabled } from "@/lib/hosts";
import { affiliatesSwitch, graphsSwitch, linesSwitch, openedSwitch, refreshSwitch, storySwitch, tilesSwitch } from "@/lib/pages-switch-server";
import { SITE_ORIGIN } from "@/lib/seo";
import { startForEveryone } from "@/lib/start-everyone-server";
import { themesSwitch } from "@/lib/themes-switch-server";
import { passGood, startPassGood, TRY_HOME_COOKIE, TRY_PARTS, TRY_PLANETS_COOKIE, TRY_START_COOKIE, type TryPart } from "@/lib/try-first";
import { tryingOut } from "@/lib/try-first-server";

export const metadata: Metadata = { title: "Try what’s next", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Each part's row: its name, what it is, how long it lasts and what stays, where it opens, whether everyone has it already, and whether this browser does. `pass`: the address is on www, and the pass goes there in it. */
const ROWS: Record<TryPart, { name: string; line: string; stays: string; href: string; link: string; pass?: () => Promise<string | undefined>; everyone: () => Promise<boolean>; here: () => Promise<boolean> }> = {
  start: {
    name: "The new start",
    line: "A few questions, one file, then a finished page.",
    stays: "It stays open here for a day. Log out first to see it as a new student does. What you make there is saved for real.",
    href: "/build",
    link: "Open the start",
    everyone: async () => (await startForEveryone()) !== "off",
    here: async () => startPassGood((await cookies()).get(TRY_START_COOKIE)?.value),
  },
  home: {
    name: "The new Home",
    line: "Home, Pricing and the other public pages, with new frames for Log in and Sign up.",
    stays: "It stays open here for a day, logged in or out.",
    href: "/",
    link: "Open the new Home",
    // Cookies stop at their own host, and the public pages are on www.
    pass: async () => (await cookies()).get(TRY_HOME_COOKIE)?.value,
    everyone: async () => (await homeForEveryone()) === "on",
    here: async () => passGood("home", (await cookies()).get(TRY_HOME_COOKIE)?.value),
  },
  planets: {
    name: "Home with 12,000 planets",
    line: "Home opens on one project’s graph. Press a dot to read it. Two buttons show how it was done and whether it could be luck.",
    stays: "It stays open here for a day, logged in or out.",
    href: "/",
    link: "Open Home with the planets",
    pass: async () => (await cookies()).get(TRY_PLANETS_COOKIE)?.value,
    everyone: planetsForEveryone,
    here: async () => passGood("planets", (await cookies()).get(TRY_PLANETS_COOKIE)?.value),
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
    everyone: storySwitch,
    here: () => tryingOut("story"),
  },
  tiles: {
    name: "Tiles you shape, and a page for each job",
    line: "Pull a project’s tile to any of four sizes. A new job link picks and sizes your projects for one advert.",
    stays: "They show while you’re logged in and your exhbt is in one of the eight new themes. What you shape stays on your page, for your visitors too, after you turn this off.",
    href: "/portfolio",
    link: "Shape your exhbt",
    everyone: tilesSwitch,
    here: () => tryingOut("tiles"),
  },
  graphs: {
    name: "New graphs",
    line: "Draft a project from your files and it gets a graph of your own readings. You say it’s right before anyone else sees it.",
    stays: "It shows while you’re logged in. A graph you say is right stays on your page, for your visitors too, after you turn this off.",
    href: "/exhbts/new?start=draft",
    link: "Draft a project",
    everyone: graphsSwitch,
    here: () => tryingOut("graphs"),
  },
  refresh: {
    name: "A refresh for your page",
    line: "When new looks come out, your exhbt offers them to you. You try one on your own page before anyone else sees it, and Undo puts the old one back.",
    stays: "It shows while you’re logged in. A look you use stays on your page, for your visitors too, after you turn this off.",
    href: "/portfolio?open=look",
    link: "Try a new look",
    everyone: refreshSwitch,
    here: () => tryingOut("refresh"),
  },
  opened: {
    name: "Job links that show when they’ve been opened",
    line: "Copy a job link, send it, and see the day and time it was opened.",
    stays: "It shows while you’re logged in. Your links are counted whether this is on or off, and their pages tell the employer so.",
    href: "/job-links/opened",
    link: "See your links",
    everyone: openedSwitch,
    here: () => tryingOut("opened"),
  },
  affiliates: {
    name: `${AFFILIATE_REWARD} for whoever sends a student`,
    line: `Somebody shares their link. When a new student pays for a first year through it, they get ${AFFILIATE_REWARD}, and you pay them on the 1st.`,
    stays: "The pages show while you’re logged in. No sale counts for anybody until it’s on for everyone.",
    href: "/affiliates",
    link: "Open affiliates",
    everyone: affiliatesSwitch,
    here: () => tryingOut("affiliates"),
  },
  lines: {
    name: "Lines for a job, for a CV or a form",
    line: "The page you make for one job writes short lines from your own projects over what the advert asks for. You check them, change them and copy them.",
    stays: "They show while you’re logged in and your plan has job links. Lines you’ve had written stay with their link, and only you ever see them.",
    href: "/job-links",
    link: "Open your job links",
    everyone: linesSwitch,
    here: () => tryingOut("lines"),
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
      const row = ROWS[part];
      const everyone = await row.everyone();
      const on = everyone || (await row.here());
      const pass = on && !everyone ? await row.pass?.() : undefined;
      const away = row.pass ? `${toolHostEnabled() ? SITE_ORIGIN : ""}${row.href}${pass ? `?pass=${encodeURIComponent(pass)}` : ""}` : undefined;
      return { part, ...row, everyone, on, away };
    }),
  );
  return (
    <Page title="Try what’s next" lead={parts.every((p) => p.everyone) ? undefined : parts.some((p) => p.everyone) ? "Only you see a part you turn on here, in this browser." : "Only you see these, in this browser."}>
      {[...parts.filter((p) => !p.everyone), ...parts.filter((p) => p.everyone)].map(({ part, name, line, stays, href, away, link, everyone, on }) => (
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
            {on &&
              (away ? (
                <a href={away} className="link py-2.5 font-semibold">
                  {link}
                </a>
              ) : (
                <Link href={href} className="link py-2.5 font-semibold">
                  {link}
                </Link>
              ))}
          </div>
        </PageSection>
      ))}
    </Page>
  );
}
