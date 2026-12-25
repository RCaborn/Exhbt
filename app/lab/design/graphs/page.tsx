import Link from "next/link";
import { FOUND_QUESTION } from "@/components/exhbt-editor/figures/graph/words";
import { depthsOf } from "@/components/graphs/depths";
import { Graph } from "@/components/graphs/Graph";
import made from "@/components/lab/graphs/samples.json";
import { labGate, labMetadata } from "@/components/lab/server";
import { lookAttrs, themeStyle } from "@/components/portfolio/themeFonts";
import { NEW_DEFAULT_THEME, NEW_THEMES } from "@/lib/every-theme";

export const generateMetadata = labMetadata("Graphs");

const CARD = "min-w-0 rounded-[var(--pf-radius-lg)] border-[length:var(--pf-edge-width)] border-[color:var(--pf-edge)] bg-[var(--pf-figure)] p-5 text-[color:var(--pf-ink)] sm:p-7";
type Made = { name: string; recipe: unknown; rows?: unknown };

/**
 * The new graphs in each of the eight themes (decision 0046), drawn by the component a project's page uses. The first
 * twelve are invented student projects, each with the graph the engine and Haiku made of its files. The rest are the
 * small tables a report holds, and what a project with nothing to draw says. `?theme=` picks the theme. The data is
 * components/lab/graphs/samples.json.
 */
export default async function GraphsPage({ searchParams }: { searchParams: Promise<{ theme?: string }> }) {
  labGate();
  const { theme: asked } = await searchParams;
  const theme = NEW_THEMES.find((t) => t.id === asked) ?? NEW_DEFAULT_THEME;
  const drawn = (list: Made[]) =>
    list.map(({ name, recipe, rows }) => (
      <li key={name} className="min-w-0">
        <h3 className="mb-2 text-sm text-[color:var(--pf-soft)]">{name}</h3>
        <div className={CARD}>
          <Graph recipe={recipe} rows={rows} theme={theme} depths={depthsOf(recipe, rows, theme)} fallback={<p>This one can’t be drawn.</p>} />
        </div>
      </li>
    ));
  return (
    <main id="main">
      <div className="border-b border-line bg-surface px-4 py-3 sm:px-8 print:hidden">
        <h1 className="sr-only">Graphs</h1>
        <nav aria-label="Theme" className="flex flex-wrap gap-x-1 gap-y-1">
          {NEW_THEMES.map((t) => (
            <Link key={t.id} href={`?theme=${t.id}`} scroll={false} replace aria-current={t.id === theme.id || undefined} className="flex min-h-11 items-center rounded-full px-4 text-ink no-underline hover:bg-mist aria-[current]:bg-ink aria-[current]:text-white">
              {t.name}
            </Link>
          ))}
        </nav>
      </div>
      <div data-graphs-lab={theme.id} {...lookAttrs(theme)} style={themeStyle(theme)} className="bg-[var(--pf-ground)] px-4 pt-10 pb-24 text-[color:var(--pf-ink)] sm:px-8">
        <div className="mx-auto max-w-[72rem]">
          <h2 className="mb-6 text-2xl">Twelve projects</h2>
          <ul className="grid gap-8 lg:grid-cols-2">{drawn(made.samples)}</ul>
          <h2 className="mt-16 mb-6 text-2xl">Small tables</h2>
          <ul className="grid gap-8 lg:grid-cols-2">
            {drawn(made.small)}
            <li className="min-w-0">
              <h3 className="mb-2 text-sm text-[color:var(--pf-soft)]">No graph yet</h3>
              <p className={CARD}>{FOUND_QUESTION}</p>
            </li>
          </ul>
        </div>
      </div>
    </main>
  );
}
