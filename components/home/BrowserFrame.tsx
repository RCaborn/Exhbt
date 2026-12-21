/** How the frame stands on the page: the pack shadow, or the work shadow (the theme's --exhbt-shadow-work). */
const SHADOWS = {
  pack: "shadow-pack",
  work: "shadow-[var(--exhbt-shadow-work)]",
} as const;

/**
 * Browser window frame, adapted from garden-skills web-design-engineer
 * (advanced-patterns.md#browser-window-frame) to Exhbt tokens. Used to show
 * what an employer actually opens, rather than a floating card.
 *
 * `shadow`: the pack shadow unless asked for the work shadow, which is the work in its frame on a
 * marketing page only (decision 0035; `Preview` asks for it there). The app's screens that show the
 * frame (choosing how to add an exhbt, billing) keep the pack shadow.
 *
 * `nosnippet`: Google's data-nosnippet on the frame, so Google leaves its address and the page in it out of search
 * snippets (decision 0038). `Preview` asks for it, because every Preview is a picture of an example. It is off unless
 * asked for: billing draws the frame round the person's own address.
 */
export function BrowserFrame({
  url,
  shadow = "pack",
  nosnippet = false,
  children,
}: {
  url: string;
  shadow?: keyof typeof SHADOWS;
  nosnippet?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div data-nosnippet={nosnippet ? "" : undefined} className={`overflow-hidden rounded-[var(--radius)] border border-line bg-surface ${SHADOWS[shadow]}`}>
      <div className="flex items-center gap-3 border-b border-line bg-mist px-3.5 py-2.5">
        <div className="flex gap-1.5" aria-hidden>
          <span className="size-2.5 rounded-full bg-field" />
          <span className="size-2.5 rounded-full bg-field" />
          <span className="size-2.5 rounded-full bg-field" />
        </div>
        {/* w-0 + flex-1: the URL fills the bar but adds nothing to its minimum width, so a long
            address truncates instead of widening the page on phones. */}
        <p className="w-0 min-w-0 flex-1 truncate rounded-[var(--radius-sm)] bg-surface px-3 py-1 font-mono text-xs text-graphite">
          {url}
        </p>
      </div>
      {children}
    </div>
  );
}
