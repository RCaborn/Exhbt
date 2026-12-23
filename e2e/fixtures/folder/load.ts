import { cpSync, readdirSync, readFileSync, statSync, utimesSync } from "node:fs";
import path from "node:path";
import type { Picked } from "../../../lib/folder/types";

/** The made-up folders kept here, as a browser would hand them over. Git keeps no file dates, so theirs are in the key beside the folder. */

const HERE = path.join(process.cwd(), "e2e/fixtures/folder");

function eachFile(dir: string, inside = ""): string[] {
  return readdirSync(path.join(dir, inside), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? eachFile(dir, path.join(inside, e.name)) : [path.join(inside, e.name)]));
}
function dates(name: string): Record<string, string | undefined> {
  try {
    const key = JSON.parse(readFileSync(path.join(HERE, `${name}.key.json`), "utf8")) as { files: Record<string, { modified?: string }> };
    return Object.fromEntries(Object.entries(key.files).map(([k, v]) => [k, v.modified]));
  } catch {
    return {};
  }
}

/** `tidy` is the approved picture's folder; `marks` has the confidentiality marks. Paths start with the folder's own name, as a picked folder's do. */
export function pickedFolder(name: "tidy" | "marks"): Picked[] {
  const dir = path.join(HERE, name);
  const at = dates(name);
  return eachFile(dir).map((inside) => {
    const file = new File([readFileSync(path.join(dir, inside))], path.basename(inside), { lastModified: at[inside] ? Date.parse(at[inside]) : statSync(path.join(dir, inside)).mtimeMs });
    return { file, path: `${name}/${inside}` };
  });
}

/** The same folder copied to `to` with its files' dates put back, for `setInputFiles`. Gives the copy's path. */
export function datedFolder(name: "tidy" | "marks", to: string): string {
  const dir = path.join(to, name);
  cpSync(path.join(HERE, name), dir, { recursive: true });
  for (const [inside, at] of Object.entries(dates(name))) if (at) utimesSync(path.join(dir, inside), new Date(at), new Date(at));
  return dir;
}
