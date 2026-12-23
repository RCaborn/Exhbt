import type { FileKind } from "@/lib/folder/types";

/** The most sheets that show behind the top one. */
const BEHIND = 3;

/**
 * A pile of paper, as in the picture this page follows: the main file's own title on the top sheet, and a sheet behind it
 * for each other file, three at most. A document has lines; a notebook or code has cells with a bar down the side. It is a
 * picture, hidden from screen readers, and what is on it is also said under it. The press that opens the pile's files is
 * for a pointer; the button under it is for everyone.
 */
export function PileArt({ title, kind, behind, onPress }: { title: string; kind: FileKind; behind: number; onPress?: () => void }) {
  return (
    <div className="pile-art" aria-hidden="true" onClick={onPress}>
      <Behind n={behind} />
      <span className="pile-sheet pile-top">
        <span className="pile-title">{title}</span>
        <Page kind={kind} />
      </span>
    </div>
  );
}

/** The sheets behind the top one. */
export const Behind = ({ n }: { n: number }) => Array.from({ length: Math.min(BEHIND, n) }, (_, i) => <span key={i} className="pile-sheet pile-back" />);

function Page({ kind }: { kind: FileKind }) {
  const cells = kind === "notebook" || kind === "code";
  return cells ? (
    <>
      <span className="pile-cell" />
      <span className="pile-cell" />
      <span className="pile-cell pile-cell-tall" />
    </>
  ) : (
    <>
      <span className="pile-lines pile-lines-short" />
      <span className="pile-lines" />
    </>
  );
}
