/** Where a dock floats: near the window's foot while its picture is there. Also under Home's dock of new themes, whose glass is its own. */
export const FLOATS =
  "pointer-events-none z-10 min-w-0 max-w-full self-end justify-self-center px-2 [@media(height>=30rem)]:sticky [@media(height>=30rem)]:bottom-[max(0.75rem,env(safe-area-inset-bottom))] lg:[@media(height>=30rem)]:bottom-5 print:hidden";

/**
 * A picture's own control: a pill of glass that floats over the picture it changes (decision 0043). Home's looks and
 * "Point to a part" are in one.
 *
 * Put it in a grid with its picture, both in the one cell (`DOCKED` on the grid), before the picture, so it is read and
 * reached first. It stays near the foot of the window while the picture is there, so the picture passes behind it. At
 * the picture's end it comes to rest half over its bottom edge, where it covers nothing: `OVERHANG`, on the picture,
 * leaves the room for its other half. One row, which scrolls sideways where it doesn't fit. It is for the screen, so it
 * isn't printed. `name` is for a dock whose picture melts: the browser then draws the dock over the melt (data-melt, globals.css).
 * A window under 30rem tall has no room to give away, so there it stays at the picture's foot. `overDark`: the picture is
 * dark just now (Home's Night), and white glass over it would turn grey, so it goes nearly solid (globals.css).
 */
export function Dock({ label, labelClassName = "", name, overDark = false, className = "", children }: { label: React.ReactNode; labelClassName?: string; name?: string; overDark?: boolean; className?: string; children: React.ReactNode }) {
  return (
    <div
      data-over-dark={overDark || undefined}
      className={`${FLOATS} ${className}`}
    >
      <div data-melt={name} className="glass-bar glass-behind glass-pill pointer-events-auto rounded-full">
        <div className="flex items-center gap-1 overflow-x-auto rounded-full p-1.5 [scrollbar-width:none]">
          <span className={`mr-2 ml-3.5 shrink-0 text-[0.875rem] font-semibold whitespace-nowrap ${labelClassName}`}>{label}</span>
          {children}
        </div>
      </div>
    </div>
  );
}

/** On the grid that holds a dock and its picture. */
export const DOCKED = "grid grid-cols-[minmax(0,1fr)] *:[grid-area:1/1]";
/** On the picture: room for the half of the dock that hangs below it. */
export const OVERHANG = "mb-7 print:mb-0";
