import { CONTACT_EMAIL, contactMailto } from "@/lib/business";
import { BILLING_ADDRESS } from "@/lib/plan-facts";

const PLACES: Record<string, string> = { [CONTACT_EMAIL]: contactMailto(), [BILLING_ADDRESS]: "/account/billing" };
const FIND = new RegExp(`(${Object.keys(PLACES).map((p) => p.replaceAll(".", "\\.")).join("|")})`);

/** A sentence about a plan (lib/plan-facts.ts), with our address and Billing's as links where it says them. */
export function Said({ children }: { children: string }) {
  return children.split(FIND).map((part, i) =>
    PLACES[part] ? (
      <a key={i} href={PLACES[part]} className="link break-words">
        {part}
      </a>
    ) : (
      part
    ),
  );
}
