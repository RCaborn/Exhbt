import { BrowserFrame } from "./BrowserFrame";

/**
 * A real product page shown as a picture on a marketing page: the component itself (ProjectView,
 * PortfolioHome) with the example portfolio's data, in a browser frame at its address. It is a picture, so it is
 * inert and hidden from screen readers; `label` says what it shows, and the page it pictures is a
 * link away (the demo).
 *
 * `className` sizes it: a CSS `zoom` draws a wide page smaller in a narrow column while it still
 * lays out at the wider width (its container queries read the unzoomed size). Without one it
 * renders at its real size, laid out for the room it has, as a phone visitor would see it. `crop`
 * gives it a fixed height, like a browser window showing the first screen.
 *
 * On a marketing page the work in its frame takes the work shadow (decision 0035), which the page
 * asks for through `shadow`. Its default is the pack shadow, which a screen in the app keeps
 * (scripts/check-raised.mjs fails an app file that asks for the work shadow).
 */
export function Preview({
  url,
  label,
  children,
  crop = "",
  className = "",
  shadow = "pack",
  windowRef,
  windowStyle,
}: {
  url: string;
  /** What the picture shows, for screen readers. */
  label: string;
  children: React.ReactNode;
  /** The visible window: a height crops it, like a browser showing the first screen. */
  crop?: string;
  /** On the page inside the window: its zoom and padding. */
  className?: string;
  /** How the frame stands on the page: the pack shadow, or the work shadow a marketing page asks for. */
  shadow?: "pack" | "work";
  /** The window the page is drawn in, for a picture that changes (Home's looks melt in it). */
  windowRef?: React.Ref<HTMLDivElement>;
  /**
   * The window's own style: Home's looks hold its height and paint the look's ground in it. On paper the window
   * takes the page's own height (`print:h-auto!` beats the held one): the print layout is narrower and its type
   * smaller, so a height held on screen would print a band of the look's ground under the page.
   */
  windowStyle?: React.CSSProperties;
}) {
  return (
    <figure className="m-0 min-w-0">
      {/* The label and the frame are kept out of search snippets (decision 0038): Google honours data-nosnippet on a
          span or a div, not on a figure. */}
      <figcaption className="sr-only">
        <span data-nosnippet="">{label}</span>
      </figcaption>
      <BrowserFrame url={url} shadow={shadow} nosnippet>
        <div ref={windowRef} inert aria-hidden className={`overflow-hidden ${crop} print:h-auto!`} style={windowStyle}>
          <div className={className}>{children}</div>
        </div>
      </BrowserFrame>
    </figure>
  );
}
