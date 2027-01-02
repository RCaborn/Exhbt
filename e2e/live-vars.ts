import { readFileSync } from "node:fs";
import ts from "typescript";

/** What every deploy from main gives the live Worker: wrangler.jsonc. */
export const liveConfig = () => ts.parseConfigFileTextToJson("wrangler.jsonc", readFileSync("wrangler.jsonc", "utf8")).config;

/** The settings among it. */
export const liveVars = (): Record<string, string> => liveConfig().vars;

/** The parts that can be off, on, or on for an admin alone (decision 0054), by the runtime variable each goes by. */
export const PARTS = ["EXHBT_START", "EXHBT_THEMES", "EXHBT_FOLDER", "EXHBT_STORY", "EXHBT_TILES", "EXHBT_HOME", "EXHBT_GRAPHS", "EXHBT_REFRESH", "EXHBT_OPENED", "EXHBT_AFFILIATES", "EXHBT_LINES", "EXHBT_PLANETS", "EXHBT_TRIAL"] as const;

/** Those of them the live Worker is given, as it is given them. */
export const liveParts = (): Record<string, string> => Object.fromEntries(PARTS.flatMap((k) => (k in liveVars() ? [[k, liveVars()[k]!]] : [])));
