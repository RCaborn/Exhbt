import type { ReactNode } from "react";
import { FeedHand } from "./FeedHand";
import "./feed.css";

/** A file, as the picture that goes in under the glass. `heads` is a workbook's top row, which stays under the glass. */
export type File = { name: string; html: string; heads?: string };

/**
 * One file and the page made from it. The page lies over the file, whole. What moves is a window on the page, from the top
 * down to the middle of the glass, with the page held still inside it, so nothing is painted again as the glass goes by.
 */
export function Cut({ file, label, children }: { file: File; label?: string; children: ReactNode }) {
  return (
    <section className="front-cut" data-cut="" aria-label={label}>
      <div className="front-file" data-kind={file.heads ? "sheet" : "essay"} aria-hidden>
        <div dangerouslySetInnerHTML={{ __html: file.html }} />
        {file.heads && (
          <div className="front-file-heads">
            <div dangerouslySetInnerHTML={{ __html: file.heads }} />
          </div>
        )}
      </div>
      <div className="front-face">
        <div>{children}</div>
      </div>
    </section>
  );
}

const SheetIcon = () => (
  <svg viewBox="0 0 18 20" aria-hidden focusable="false">
    <path d="M2.5 1.5h9l4 4v13h-13z" />
    <path d="M5.5 9h7M5.5 12h7M5.5 15h7M9 9v6" />
  </svg>
);

/**
 * Files on their way through a strip of glass: a page above it, the file it was made from below.
 *
 *   by      "scroll": the glass stays where it is in the window and scrolling feeds the files through it. One a page
 *           (decision 0051), and only scripts/check-motion.mjs's list of files may write it. "hand": the glass stays where
 *           it is on the page. Either way a hand can move it: the short bar under a finger, all of it under a mouse, the
 *           arrow keys, or a press on the file.
 *   turns   what a screen reader says the slider does.
 *   names   the files' names, in order. Two at most.
 *   children   <Cut>s, one for each file.
 *   action  a button to stand on the glass.
 */
export function Feed({ by, turns, names, children, action }: { by: "scroll" | "hand"; turns: string; names: readonly string[]; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="front-feed" data-feed={by} data-nosnippet="">
      {children}
      <div className="front-feed-track">
        <div className="front-pane glass-bar glass-behind glass-pill" data-pane="">
          <FeedHand turns={turns} />
          <span className="front-pane-name" aria-hidden>
            {action && <SheetIcon />}
            <span>
              {names.map((n) => (
                <b key={n}>{n}</b>
              ))}
            </span>
          </span>
          {action}
        </div>
      </div>
    </div>
  );
}
