import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { portfolioAddress } from "@/lib/exhbt/publish-words";
import { portfolioHost } from "@/lib/hosts";

/*
 * What the publish step says about the portfolio, in both editors. Rory and Alex, 25 Nov 2026, found it unclear what
 * publishing does: "Am I publishing this one exhbt, or my portfolio?" Publishing puts one exhbt on the person's
 * portfolio, at a link of its own; these say so before and after. Both editors show them only where the plan has a
 * public portfolio (canGoLive), so "your portfolio" is always one the person has. An exhbt they have hidden from the
 * portfolio's home page (decision 0014) is still live at its own link, and the words say that instead. The words
 * after publishing are liveLine in lib/exhbt/publish-words.ts. A first publish in the new editor ends on the finish
 * (components/finish) instead, which links to the portfolio under the address and uses the same `liveBase`.
 */

/**
 * Before publishing: where the exhbt goes, at the portfolio's address (`liveBase`); with no username yet, where exhbts go
 * once there is one. `started` is false on "Add a project", where there is none yet for "this" to mean.
 */
export function WhereItGoes({ liveBase, hidden, started = true, className }: { liveBase: string | null; hidden: boolean; started?: boolean; className?: string }) {
  if (!liveBase) {
    return (
      <p className={className}>
        You need a username to publish, because your projects go on your own exhbt at {portfolioHost("name")}.{" "}
        <Link href="/account/portfolio" className="link font-semibold text-ink">
          Choose one
        </Link>
      </p>
    );
  }
  const at = (
    <a href={liveBase} className="link font-semibold">
      {portfolioAddress(liveBase)}
    </a>
  );
  return hidden ? (
    <p className={className} data-testid="where-it-goes">
      Publishing puts this project live at its own link on {at}, to send with applications. You&apos;ve hidden it from your exhbt, so it isn&apos;t listed there. Anyone with the link can read it.
    </p>
  ) : (
    <p className={className} data-testid="where-it-goes">
      Publishing puts {started ? "this" : "a"} project on your exhbt at {at}, with its own link to send with applications. Anyone can read it there, and search
      engines can list it unless you hide your exhbt from them.
    </p>
  );
}

/** After publishing, in the classic editor and on a republish in the new one: the button to the portfolio's home page. A first publish in the new editor has the finish's link instead. */
export function SeeYourPortfolio({ liveBase }: { liveBase: string }) {
  return (
    <Button href={liveBase} label="See your exhbt">
      See your exhbt
    </Button>
  );
}
