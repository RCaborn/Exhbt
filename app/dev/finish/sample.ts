import { demoExhbts, demoOwner } from "@/lib/exhbt";

/** The dev page's person and exhbt: the demo portfolio's owner and her first exhbt (lib/exhbt.ts). Fictional. */
export const SAMPLE = { owner: demoOwner, exhbt: demoExhbts[0]! };

/** Not found in production unless the build has EXHBT_LAB=1 (never set on the live Worker), as /dev/astryx is. */
export const devEnabled = () => process.env.NODE_ENV !== "production" || process.env.EXHBT_LAB === "1";

/** A name of 30 characters, the longest an address takes, to show the display line breaking. */
export const LONG_NAME = "amara-chidinma-okafor-williams";
