import { SiteTopNav } from "@/components/site/SiteHeader";
import { Button } from "@/components/ui/Button";
import { labGate, labMetadata } from "@/components/lab/server";
import { FINISHES, TOKENS, finishVars, type FinishId } from "@/components/lab/finish-proof/finishes";
import { PLAN_NAMES } from "@/lib/entitlements";
import { portfolioHost } from "@/lib/hosts";
import "@/components/lab/finish-proof/finish-proof.css";

export const generateMetadata = labMetadata("Finish proof");

const ADDRESS = portfolioHost("name");

/** Sample roadmaps, as app/(app)/roadmap/page.tsx lists them. */
const ROADMAPS = [
  { role: "Junior data analyst", status: "Projects ready", date: "24 November 2026", iso: "2026-11-24" },
  { role: "UX researcher", status: "Roadmap ready", date: "19 November 2026", iso: "2026-11-19" },
];

/** One finish's wrapper: the values as CSS variables, read by finish-proof.css. */
function Finish({ id, className = "", children }: { id: FinishId; className?: string; children: React.ReactNode }) {
  return (
    <div data-finish={id} style={finishVars(id)} className={`fp-finish ${className}`.trim()}>
      {children}
    </div>
  );
}

function FinishName({ id }: { id: FinishId }) {
  const f = FINISHES.find((x) => x.id === id)!;
  return (
    <p className="mb-3">
      <span className="fp-label">{f.name}</span> <span className="fp-note">{f.line}</span>
    </p>
  );
}

/** The mint button at rest, pointed at and pressed. The last two are held in that state for the picture. */
function Buttons({ id }: { id: FinishId }) {
  return (
    <Finish id={id} className="rounded-[12px] border border-line bg-surface p-5">
      <ul className="flex flex-col gap-4">
        {[
          { state: "Rest", className: "" },
          { state: "Hover", className: "fp-hover" },
          { state: "Pressed", className: "fp-pressed" },
        ].map((s) => (
          <li key={s.state} className="flex items-center justify-between gap-4">
            <Button size="xl" variant="primary" className={s.className}>
              Build your exhbt
            </Button>
            <span className="fp-note">{s.state}</span>
          </li>
        ))}
      </ul>
    </Finish>
  );
}

/** The roadmap card on its mist ground, as the Roadmaps page draws it. */
function Cards({ id }: { id: FinishId }) {
  return (
    <Finish id={id} className="rounded-[12px] bg-mist p-5">
      <ol aria-label={`Sample roadmaps, finish ${id.toUpperCase()}`} className="space-y-3">
        {ROADMAPS.map((r) => (
          <li key={r.role} className="fp-card rounded-[16px] border border-line bg-surface p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <h3 className="text-[1.25rem]">
                <a href="#cards" className="link">
                  {r.role}
                </a>
              </h3>
              <span className="chip">{r.status}</span>
            </div>
            <p className="mt-1 text-sm text-graphite">
              <time dateTime={r.iso}>{r.date}</time>
            </p>
          </li>
        ))}
      </ol>
    </Finish>
  );
}

/** The site header over the first screen of Home's hero (app/(marketing)/page.tsx), full width. */
function FirstScreen({ id }: { id: FinishId }) {
  return (
    <Finish id={id} className="fp-screen">
      <SiteTopNav />
      <div className="fp-hero bg-surface">
        <div className="mx-auto flex max-w-[72rem] flex-col items-center px-4 pt-12 pb-14 text-center sm:px-8 sm:pt-16 lg:pt-20 lg:pb-16">
          {/* Home's h1, drawn as a div so the proof keeps one h1: the classes give it the h1's face. */}
          <div className="display max-w-[21ch] font-display font-semibold text-balance text-ink">
            A website of your own, <span className="highlight">built from your projects.</span>
          </div>
          <p className="mt-6 max-w-[38rem] text-[1.15rem] text-balance text-graphite sm:text-[1.3rem]">
            Turn your project work into a portfolio at {ADDRESS}. Start with a free roadmap that shows which skills to
            prove first.
          </p>
          <div className="mt-10 flex w-full justify-center">
            <Button size="xl" variant="primary">
              Build your exhbt
            </Button>
          </div>
          <p className="mt-5 text-[0.9375rem] text-slate">
            The roadmap is free. Your own address comes with {PLAN_NAMES.premium} and {PLAN_NAMES.max}.
          </p>
        </div>
      </div>
    </Finish>
  );
}

const IDS: FinishId[] = ["a", "b", "c"];

/*
 * The finish proof (Rory, 28 Nov 2026): the same four things at three finishes, so he can say how far
 * to take the brand off matte. A is the site as it is; B and C add light and depth and nothing else.
 * New files only; nothing in the product reads them.
 */
export default function FinishProofPage() {
  labGate();
  return (
    <main id="main" className="bg-surface pb-20">
      <div className="mx-auto max-w-[84rem] px-4 pt-10 sm:px-8">
        <h1 className="text-[2rem]">Finish proof</h1>
        <p className="mt-3 max-w-[46rem] text-graphite">
          The mint button, a card, the header and Home&rsquo;s first screen at three finishes. A is the site today. B and C
          add a little light and depth: the colours are the same, and there is no gloss, glass, blur or glow. B and C
          would soften two rules, &ldquo;only the work is raised&rdquo; (decision 0033) and &ldquo;no gradients&rdquo;
          (DESIGN.md), for app and marketing pages only. Portfolio and exhbt pages are untouched.
        </p>

        <section aria-labelledby="buttons" className="mt-10">
          <h2 id="buttons" className="text-[1.375rem]">
            The mint button
          </h2>
          <div className="mt-4 grid gap-6 lg:grid-cols-3">
            {IDS.map((id) => (
              <div key={id} data-shot={`button-${id}`}>
                <FinishName id={id} />
                <Buttons id={id} />
              </div>
            ))}
          </div>
        </section>

        <section aria-labelledby="cards" className="mt-12">
          <h2 id="cards" className="text-[1.375rem]">
            A card
          </h2>
          <div className="mt-4 grid gap-6 lg:grid-cols-3">
            {IDS.map((id) => (
              <div key={id} data-shot={`card-${id}`}>
                <FinishName id={id} />
                <Cards id={id} />
              </div>
            ))}
          </div>
        </section>

        <section aria-labelledby="screens" className="mt-12">
          <h2 id="screens" className="text-[1.375rem]">
            The header and Home&rsquo;s first screen
          </h2>
          <div className="mt-4 space-y-8">
            {IDS.map((id) => (
              <div key={id} data-shot={`screen-${id}`}>
                <FinishName id={id} />
                <FirstScreen id={id} />
              </div>
            ))}
          </div>
        </section>

        <section aria-labelledby="values" className="mt-12">
          <h2 id="values" className="text-[1.375rem]">
            The values
          </h2>
          <p className="mt-2 max-w-[46rem] text-graphite">
            As they would go into the theme (themes/exhbt/exhbtTheme.ts). Every colour is white or ink at a low alpha,
            except the hero ground, which mixes a little mint into white.
          </p>
          <div className="mt-4 overflow-x-auto" tabIndex={0} role="region" aria-label="The values of each finish">
            <table className="fp-table">
              <thead>
                <tr>
                  <th scope="col">Token</th>
                  {FINISHES.map((f) => (
                    <th key={f.id} scope="col">
                      {f.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {TOKENS.map((t) => (
                  <tr key={t.name}>
                    <th scope="row">
                      <code>{t.name}</code>
                      <span className="fp-note mt-1 block font-normal">{t.use}</span>
                    </th>
                    {IDS.map((id) => (
                      <td key={id}>
                        <code>{t.values[id]}</code>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </main>
  );
}
