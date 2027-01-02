import { priceEach } from "@/lib/entitlements";

/**
 * Near "Build your exhbt" on a landing page (decision 0069): what is free, and what puts it online. Somebody sent straight here
 * hasn't seen Pricing, so it says more than Home's FreeNote. `open`: a plan can be bought.
 */
export function PlanNote({ open, className = "front-go-note" }: { open: boolean; className?: string }) {
  return (
    <p className={className}>
      Free to build, and only you can see it. {open ? `${priceEach("premium")} puts it online.` : "Putting it online needs a paid plan, and you can’t buy one yet."}
    </p>
  );
}
