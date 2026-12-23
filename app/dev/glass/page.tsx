import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { lookAttrs, themeStyle } from "@/components/portfolio/themeFonts";
import { themeById } from "@/lib/portfolio-themes";
import { Group } from "../astryx/parts";
import { Answers, Bar, LookTools, Strengths } from "./Samples";

export const metadata: Metadata = { title: "Glass and buttons", robots: { index: false, follow: false } };
// The gate is read on each request, as /dev/astryx's is.
export const dynamic = "force-dynamic";

/*
 * Glass at every strength over the grounds that try it hardest, and every button that answers (decision 0043). The
 * recipe is in app/globals.css ("Glass", "Buttons that answer"); its measures are in themes/exhbt/exhbtTheme.ts.
 *
 * Not found in production unless the build has EXHBT_LAB=1 (it is never set on the live Worker).
 */
const enabled = () => process.env.NODE_ENV !== "production" || process.env.EXHBT_LAB === "1";

/** The dotted graph of the picture the founder liked: a share of the dots in each colour, left to right. */
function Dots({ id, bands, ground }: { id: string; bands: [colour: string, from: number, to: number][]; ground: string }) {
  return (
    <svg aria-hidden className="absolute inset-0 size-full" preserveAspectRatio="none">
      <defs>
        {bands.map(([colour], i) => (
          <pattern key={i} id={`${id}-${i}`} width="7" height="7" patternUnits="userSpaceOnUse">
            <circle cx="3.5" cy="3.5" r="2.2" fill={colour} />
          </pattern>
        ))}
      </defs>
      <rect width="100%" height="100%" fill={ground} />
      {bands.map(([, from, to], i) => (
        <rect key={i} x={`${from}%`} width={`${to - from}%`} height="100%" fill={`url(#${id}-${i})`} />
      ))}
    </svg>
  );
}

/** A piece of work as busy as they come: a drawing with dark, light and strong colours side by side. */
function Work() {
  return (
    <svg aria-hidden className="absolute inset-0 size-full" viewBox="0 0 1000 320" preserveAspectRatio="xMidYMid slice">
      <rect width="1000" height="320" fill="#f6f7f8" />
      {Array.from({ length: 50 }, (_, i) => {
        const tall = 60 + Math.round(210 * Math.abs(Math.sin(i * 0.61) * Math.cos(i * 0.17)));
        return <rect key={i} x={i * 20 + 2} y={320 - tall} width="15" height={tall} fill={["#0e0f12", "#00755d", "#4fe9b4", "#c9cbcf", "#ffffff"][(i * 7) % 5]} />;
      })}
      {[0, 1, 2, 3].map((i) => (
        <path key={i} d={`M0 ${70 + i * 34} C 250 ${10 + i * 60}, 420 ${220 - i * 30}, 1000 ${40 + i * 50}`} fill="none" stroke={["#c92324", "#0e0f12", "#00755d", "#6f7278"][i]} strokeWidth="5" />
      ))}
    </svg>
  );
}

const BRAND: [string, number, number][] = [
  ["#4fe9b4", 0, 42],
  ["#00755d", 42, 51],
  ["#d5d7da", 51, 100],
];

function Ground({ name, children, picture, className = "" }: { name: string; children: React.ReactNode; picture?: React.ReactNode; className?: string }) {
  return (
    <figure data-ground={name}>
      <figcaption className="mb-2 text-sm font-semibold text-graphite">{name}</figcaption>
      <div className={`relative overflow-hidden rounded-[20px] border border-line p-6 sm:p-10 ${className}`}>
        {picture}
        <div className="relative">{children}</div>
      </div>
    </figure>
  );
}

export default function DevGlass() {
  if (!enabled()) notFound();
  const night = themeById("night")!;
  const bloom = themeById("bloom")!;
  return (
    <main id="main" className="mx-auto max-w-[76rem] px-4 py-10 sm:px-8">
      <Heading level={1} type="display-2">
        Glass and buttons
      </Heading>
      <Text as="p" display="block" color="secondary" type="large">
        If content passes under it, it is glass. If it lies in the page and is there to be read, it is solid.
      </Text>

      <Group id="bar" title="The bar" purpose="The picture the founder liked, drawn by the recipe. The menus in it are glass too.">
        <Ground name="glass-bar, for ink and graphite words" className="flex min-h-[19rem] items-end justify-center" picture={<Dots id="bar" bands={BRAND} ground="#ffffff" />}>
          <Bar strength="glass-bar" />
        </Ground>
        <Ground name="glass-clear, for a dock with short ink labels and nothing else" className="flex min-h-[12rem] items-end justify-center" picture={<Dots id="dock" bands={BRAND} ground="#ffffff" />}>
          <Bar strength="glass-clear" />
        </Ground>
      </Group>

      <Group id="strengths" title="Every strength" purpose="The same five over a busy picture, black and white, with the words each one is allowed to carry.">
        <Ground name="Over a busy picture" picture={<Work />}>
          <Strengths />
        </Ground>
        <Ground name="Over black" className="bg-[#000]">
          <Strengths />
        </Ground>
        <Ground name="Over white">
          <Strengths />
        </Ground>
      </Group>

      <Group id="looks" title="On a person's page" purpose="Tinted from the look's card, with the look's own ink. Night comes out dark.">
        <div {...lookAttrs(night)} style={themeStyle(night)}>
          <Ground name="Night" className="border-transparent bg-[var(--pf-ground)]" picture={<Dots id="night" bands={[["#4fe9b4", 0, 30], ["#ffffff", 30, 52], ["#3e4044", 52, 100]]} ground="#101215" />}>
            <LookTools />
          </Ground>
        </div>
        <div {...lookAttrs(bloom)} style={themeStyle(bloom)}>
          <Ground name="Bloom, pink" className="border-transparent bg-[var(--pf-ground)]" picture={<Work />}>
            <LookTools />
          </Ground>
        </div>
      </Group>

      <Group id="buttons" title="Buttons that answer" purpose="Point at one, press it with a mouse, a finger, the space bar or Enter, and let go.">
        <Answers />
      </Group>

      {/* Room to scroll, so the strip along the top of the window can be seen over all of it. */}
      <div className="h-24" />
    </main>
  );
}
