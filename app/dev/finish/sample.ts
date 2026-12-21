import { fictionalExhbts, fictionalOwner } from "@/lib/exhbt/fictional";

/** The dev page's person and exhbt: the made-up owner and the first made-up exhbt of lib/exhbt/fictional.ts. */
export const SAMPLE = { owner: fictionalOwner, exhbt: fictionalExhbts[0]! };

/** Not found in production unless the build has EXHBT_LAB=1 (never set on the live Worker), as /dev/astryx is. */
export const devEnabled = () => process.env.NODE_ENV !== "production" || process.env.EXHBT_LAB === "1";

/** A name of 30 characters, the longest an address takes, to show the display line breaking. */
export const LONG_NAME = "amara-chidinma-okafor-williams";
