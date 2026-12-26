import "../css/bar.css";
import type { MouseEvent, ReactNode, RefCallback } from "react";
import { Card } from "@astryxdesign/core/Card";
import type { PortfolioData } from "@/app/(app)/portfolio/load";
import { ThemeSwatch } from "@/components/portfolio/ThemeSwatch";
import { Button } from "@/components/ui/Button";
import type { CustomiseState } from "@/lib/portfolio-customise";
import type { PortfolioTheme } from "@/lib/portfolio-themes";
import { frontFirst, looksFor, offerNow, type Around } from "@/lib/updates";
import { lookOf } from "../home-props";
import { R } from "./words";

/*
 * The offer of a refresh as it is drawn (decision 0055), with no hooks and no state, so the loading view and the editor
 * draw the same card (./offer-lazy.tsx) and nothing moves when the editor arrives. It lies on the page's own ground.
 */

/** What its two buttons are for. */
export type Does = "show" | "later";

export type OfferProps = {
  data: PortfolioData;
  /** The page as it stands. */
  page: CustomiseState;
  /** What else is going on in the editor, which the offer gives way to. The loading view has none of it. */
  around?: Around;
  /** What its buttons do. None: the loading view's copy, with nothing to press. */
  on?: { show(e: MouseEvent): void; later(): void; opening: boolean };
  /** Given what holds the buttons, as it is drawn and as it goes. */
  here?: RefCallback<HTMLElement>;
};

/** A button in a picture of the card, and the same one waiting, which is seen once it has been pressed (`data-heard`, ./offer-lazy.tsx). */
function Pictured({ does, variant, children }: { does: Does; variant: "primary" | "ghost"; children: ReactNode }) {
  return (
    <span className="pe-offer-pictured" data-does={does}>
      <Button variant={variant}>{children}</Button>
      <Button variant={variant} loading>
        {children}
      </Button>
    </span>
  );
}

/** Its three pictures, of the looks their plan has. The front one is drawn last. */
const fanOf = (looks: readonly PortfolioTheme[]) => frontFirst(looks).slice(0, 3).reverse();

export function OfferView({ data, page, around, on, here }: OfferProps) {
  if (!offerNow(data.refresh, page, around)) return null;
  const { newThemes, locks } = data.builder;
  const looks = looksFor(newThemes, locks);
  const [what, how] = R.offer(looks.length);
  return (
    <div className="pe-offer-row" style={{ backgroundColor: lookOf(newThemes, page.themeId, null).palette.ground }}>
      <Card padding={0} className="pe-offer" role="region" aria-label={R.offerName}>
        <span className="pe-offer-fan">
          {fanOf(looks).map((t) => (
            <ThemeSwatch key={t.id} theme={t} id={on ? "offer-live" : "offer-still"} />
          ))}
        </span>
        <p className="pe-offer-words">
          <b>{what}</b> <span>{how}</span>
        </p>
        <span ref={here} className="pe-offer-does">
          {on ? (
            <>
              <Button variant="primary" onClick={on.show} loading={on.opening}>
                {R.show}
              </Button>
              <Button variant="ghost" onClick={on.later}>
                {R.later}
              </Button>
            </>
          ) : (
            <>
              <Pictured does="show" variant="primary">
                {R.show}
              </Pictured>
              <Pictured does="later" variant="ghost">
                {R.later}
              </Pictured>
            </>
          )}
        </span>
      </Card>
    </div>
  );
}
