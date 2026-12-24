type Edit = [file: string, from: string, to: string];
type Break = { name: string; test: string; edits: Edit[]; project?: string; spec?: string; passes?: boolean };
const R = "components/portfolio-editor/refresh/";
const C = `${R}Compare.tsx`, L = `${R}offer-lazy.tsx`, CSS = "components/portfolio-editor/css/refresh.css";
const phone = { project: "touch", spec: "e2e/refresh-phone.spec.ts" };
const iphone = { project: "iphone", spec: "e2e/refresh-phone.spec.ts" };
const LINE = "the line goes where", FINGER = "a finger moves the line", WIDTHS = "at 390, at 320 and on its side", ARRIVES = "the card the server sent stays";
export const BREAKS: Break[] = [
  { name: "nothing broken: the phone's sizes", test: WIDTHS, edits: [], passes: true, ...phone },
  { name: "nothing broken: the arrival", test: ARRIVES, edits: [], passes: true },
  { name: "nothing broken: the line in Safari's engine", test: LINE, edits: [], passes: true, project: "safari" },
  { name: "the end of a drag is a press on the name, in Safari's engine", test: LINE, project: "safari", edits: [[C, "      dragged.current = moved;", "      dragged.current = false;"]] },
  { name: "the end of a drag is a press on the name, as an iPhone", test: FINGER, ...iphone, edits: [[C, "      dragged.current = moved;", "      dragged.current = false;"]] },
  { name: "the looks don't go along", test: WIDTHS, ...phone, edits: [[C, "if (el && on) el.scrollTo(", "if (!el && on) row.current!.scrollTo("]] },
  { name: "the pill goes behind the dock", test: WIDTHS, ...phone, edits: [[CSS, "top: min(var(--rest), 100% - var(--dock, 0px) - 2.25rem);", "top: var(--rest);"]] },
  { name: "on its side the dock has its three rows", test: WIDTHS, ...phone, edits: [[CSS, "@media (width >= 48rem), (width >= 34rem) and (height < 30rem) {", "@media (width >= 48rem) {"]] },
  { name: "the pill can't be dragged", test: FINGER, ...phone, edits: [[C, `glass-pill" onPointerDown={hold}>`, `glass-pill">`]] },
  { name: "the line can't be dragged", test: FINGER, ...phone, edits: [[C, `<span className="pe-try-line" onPointerDown={hold} />`, `<span className="pe-try-line" />`]] },
  { name: "the server sends no card", test: ARRIVES, edits: [[L, "    <div {...ROOM}>\n      <Drawn {...props} />\n    </div>", "    <div {...ROOM} />"]] },
];
