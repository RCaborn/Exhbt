import type { ReactNode } from "react";
import { toldEmployer } from "@/lib/opened/words";

/**
 * The foot of a job link's public page, with one more line when its owner is shown that it has been opened (decision 0059).
 * `name` is `counted` from the page's data. Without it this gives back exactly what it was given, so a page that isn't
 * counted is sent byte for byte as it was. The line isn't printed, because paper isn't counted (with force: the new looks give
 * every line of their foot a display of its own).
 */
export function CountedFoot({ name, children }: { name: string | undefined; children: ReactNode }) {
  if (!name) return children;
  return (
    <>
      {children}
      <p data-counted className="mt-3 break-words text-[0.8125rem] leading-normal text-[color:var(--pf-soft)] print:hidden!">
        {toldEmployer(name)}
      </p>
    </>
  );
}
