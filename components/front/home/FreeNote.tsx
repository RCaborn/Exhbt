import { priceEach } from "@/lib/entitlements";

/** The line under a typed name, on Home and on the ads page: what is free, and what puts it online. `open`: a plan can be bought. */
export function FreeNote({ open }: { open: boolean }) {
  return <p className="front-own-note">{open ? `Free to build. ${priceEach("premium")} puts it online.` : "Free to build."}</p>;
}
