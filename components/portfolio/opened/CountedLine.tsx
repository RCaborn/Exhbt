import { toldEmployer } from "@/lib/opened/words";

/**
 * The line at the foot of a job link's public page when its owner is shown that it has been opened (decision 0059). Drawn by
 * all three of the page's drawings, only where `counted` says so; not printed, because paper isn't counted
 * (with force: the new looks give every line of their foot a display of its own).
 */
export function CountedLine({ name }: { name: string }) {
  return (
    <p data-counted className="mt-3 text-[0.8125rem] leading-normal text-[color:var(--pf-soft)] print:hidden!">
      {toldEmployer(name)}
    </p>
  );
}
