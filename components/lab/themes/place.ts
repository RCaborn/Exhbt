import { LAB_PATH } from "@/components/lab/lab";
import { demoExhbts } from "@/lib/exhbt";
import { NEW_DEFAULT_THEME, NEW_THEMES } from "@/lib/every-theme";

/** Where the page is: which theme, which of the person's pages, and whether they have added a photo. */
export type Place = { theme: string; page: string; photo: boolean };

export const BASE = `${LAB_PATH}/themes`;
export const HOME = "home";
export const JOB = "job";

/** A place from an address's query, with anything it doesn't know put back to the start. */
export function placeOf(q: URLSearchParams): Place {
  const theme = q.get("theme");
  const page = q.get("page");
  return {
    theme: NEW_THEMES.some((t) => t.id === theme) ? theme! : NEW_DEFAULT_THEME.id,
    page: page === JOB || demoExhbts.some((e) => e.slug === page) ? page! : HOME,
    photo: q.get("photo") === "1",
  };
}
export const addressOf = (p: Place) => `${BASE}?theme=${p.theme}${p.page === HOME ? "" : `&page=${p.page}`}${p.photo ? "&photo=1" : ""}`;
