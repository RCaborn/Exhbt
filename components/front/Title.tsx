/** A page's opening line, broken where the drawing breaks it. A line in two halves breaks between them on a phone. `size` is Home's or Pricing's own. */
export function Title({ lines, size }: { lines: readonly (string | readonly [string, string])[]; size?: "home" | "price" }) {
  return (
    <h1 className="front-h1" data-size={size}>
      {lines.map((l, i) => (
        // The spaces are for a reader that takes the lines as one sentence.
        <span key={String(l)}>
          {typeof l === "string" ? (
            l
          ) : (
            <>
              <span>{l[0]}</span> <span>{l[1]}</span>
            </>
          )}
          {i < lines.length - 1 && " "}
        </span>
      ))}
    </h1>
  );
}
