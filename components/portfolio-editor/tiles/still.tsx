import type { HomeEdit } from "@/components/portfolio/home-ctx";

/** A wall's tiles as the page's own items, with nothing over them: the loading page, and a section lifted to be moved (decision 0050). */
export const STILL_WALL: NonNullable<HomeEdit["wall"]> = {
  tile: (s, children) => (
    <li key={s.id} className={s.className} style={s.style}>
      {children}
    </li>
  ),
};
