/** A page's opening line, broken where the drawing breaks it. `size` is Home's or Pricing's own. */
export function Title({ lines, size }: { lines: readonly string[]; size?: "home" | "price" }) {
  return (
    <h1 className="front-h1" data-size={size}>
      {lines.map((l, i) => (
        // The space is for a reader that takes the lines as one sentence.
        <span key={l}>{i < lines.length - 1 ? `${l} ` : l}</span>
      ))}
    </h1>
  );
}
