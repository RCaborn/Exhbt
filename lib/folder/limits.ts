import { MB } from "@/lib/draft-limits";
import { MAX_MATERIAL_CHARS } from "@/lib/material";

/** The folder import's own limits. Plan figures are in lib/entitlements.ts and none is repeated here. */

/** Files looked at, once the junk (node_modules, Thumbs.db and the like) is out. */
export const MAX_FOLDER_FILES = 3_000;
/** The largest file opened to sort. A bigger one is listed as too big to open. */
export const MAX_OPENED_BYTES = 100 * MB;
/** Write-ups kept with one project, the newest first. The draft route takes no more. */
export const MAX_KEPT_FILES = 20;
/** Code sent for one project: this many files, each cut to this many lines. */
export const MAX_CODE_FILES = 10;
export const MAX_CODE_LINES = 400;
/** The words sent for one project: a draft's own budget (lib/material.ts). */
export const MAX_SENT_CHARS = MAX_MATERIAL_CHARS;
