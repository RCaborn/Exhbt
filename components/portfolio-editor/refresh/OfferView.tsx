import "../css/refresh-offer.css";
import type { MouseEvent } from "react";
import { Card } from "@astryxdesign/core/Card";
import type { PortfolioData } from "@/app/(app)/portfolio/load";
import { ThemeSwatch } from "@/components/portfolio/ThemeSwatch";
import { Button } from "@/components/ui/Button";
import type { CustomiseState } from "@/lib/portfolio-customise";
import type { PortfolioTheme } from "@/lib/portfolio-themes";
import { looksFor, offerNow, type Around } from "@/lib/updates";
import { lookOf } from "../home-props";
import { R } from "./words";

/*
 * The offer of a refresh as it is drawn (decision 0055), with no hooks and no state, so the loading view and the editor
 * draw the same card (./offer-lazy.tsx) and nothing moves when the editor arrives. It lies on the page's own ground.
 */

export type OfferProps = {
  data: PortfolioData;
  /** The page as it stands. */
  page: CustomiseState;
  /** What else is going on in the editor, which the offer gives way to. The loading view has none of it. */
  around?: Partial<Around>;
  /** What its buttons do. None: the loading view's copy, with nothing to press. */
  on?: { show(e: MouseEvent): void; later(): void; opening: boolean };
};

const NOTHING: Around = { steps: false, names: false, unsaved: false, trying: false, visitor: false, job: false, answered: false };

/** The looks its three pictures show, the front one first: three that are nothing like each other, of those their plan has. */
const FRONT = ["plate", "night2", "gallery", "field", "drawing", "exhbt2", "ledger2", "logbook"];
const fanOf = (looks: readonly PortfolioTheme[]) => [...looks].sort((a, b) => FRONT.indexOf(a.id) - FRONT.indexOf(b.id)).slice(0, 3).reverse();

export function OfferView({ data, page, around, on }: OfferProps) {
  if (!offerNow(data.refresh, page, { ...NOTHING, ...around })) return null;
  const { newThemes, locks } = data.builder;
  const looks = looksFor(newThemes, locks);
  const [what, how] = R.offer(looks.length);
  return (
    <div className="pe-offer-row" style={{ backgroundColor: lookOf(newThemes, page.themeId, null).palette.ground }}>
      <Card padding={0} className="pe-offer" role="region" aria-label={R.offerName} data-refresh-offer={on ? "" : undefined}>
        <span className="pe-offer-fan">
          {fanOf(looks).map((t) => (
            <ThemeSwatch key={t.id} theme={t} id={on ? "pe-offer" : "pe-offer-still"} />
          ))}
        </span>
        <p className="pe-offer-words">
          <b>{what}</b> <span>{how}</span>
        </p>
        <span className="pe-offer-does">
          <Button variant="primary" onClick={on?.show} loading={on?.opening}>
            {R.show}
          </Button>
          <Button variant="ghost" onClick={on?.later}>
            {R.later}
          </Button>
        </span>
      </Card>
    </div>
  );
}
