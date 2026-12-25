type Edit = [file: string, from: string, to: string];
type Break = { name: string; test: string; edits: Edit[]; project?: string; spec?: string; passes?: boolean };
const R = "components/portfolio-editor/refresh/";
const C = `${R}Compare.tsx`, L = `${R}offer-lazy.tsx`, E = `${R}editor.tsx`, A = `${R}answers.tsx`, V = `${R}OfferView.tsx`, CSS = "components/portfolio-editor/css/refresh.css";
const phone = { project: "touch", spec: "e2e/refresh-phone.spec.ts" };
const iphone = { project: "iphone", spec: "e2e/refresh-phone.spec.ts" };
const rules = { spec: "e2e/refresh-rules.spec.ts" };
const LINE = "the line goes where", FINGER = "a finger moves the line", WIDTHS = "at 390, at 320 and on its side", ARRIVES = "the card the server sent stays", UNDOS = "Undo on the message and Undo in the bar do the same", STYLES = "brings no stylesheet the editor";
const CAPTURE: Edit = [C, "      if (!moved) handle.setPointerCapture(pointerId);\n", "      void handle;\n"];
export const BREAKS: Break[] = [
  { name: "nothing broken: the phone's sizes", test: WIDTHS, edits: [], passes: true, ...phone },
  { name: "nothing broken: the arrival", test: ARRIVES, edits: [], passes: true },
  { name: "nothing broken: both Undos", test: UNDOS, edits: [], passes: true },
  { name: "nothing broken: the line in Safari's engine", test: LINE, edits: [], passes: true, project: "safari" },
  { name: "nothing broken: a finger as an iPhone", test: FINGER, edits: [], passes: true, ...iphone },
  { name: "the pill doesn't hold the pointer", test: LINE, edits: [CAPTURE] },
  { name: "the pill doesn't hold the pointer, in Safari's engine", test: LINE, project: "safari", edits: [CAPTURE] },
  { name: "on its side the dock has its three rows", test: WIDTHS, ...phone, edits: [[CSS, "@media (width >= 48rem), (width >= 34rem) and (height < 30rem) {", "@media (width >= 48rem) {"]] },
  { name: "on its side the pictures are as large as ever", test: WIDTHS, ...phone, edits: [[CSS, "      width: 2.5rem;\n      height: 3.0625rem;\n", ""]] },
  { name: "the dock's reach leaves out its distance from the edge", test: WIDTHS, ...phone, edits: [[C, "`${all.clientHeight - el.offsetTop}px`", "`${el.offsetHeight}px`"]] },
  { name: "the server sends no card", test: ARRIVES, edits: [[L, "    <div {...ROOM}>\n      <Drawn {...props} />\n    </div>", "    <div {...ROOM} />"]] },
  { name: "no picture while its code comes", test: ARRIVES, edits: [[E, "loading: () => <Waiting /> }", "loading: () => null }"]] },
  { name: "the editor waits for the card's code", test: ARRIVES, edits: [[E, "const OfferPart = dynamic(() => fetchParts().then((m) => m.Offer, none), { ssr: false, loading: () => <Waiting /> });", "void Waiting;\nconst OfferPart = lazy(() => fetchParts().then((m) => ({ default: m.Offer })));"], [E, "import { useEffect, type ReactNode }", "import { lazy, useEffect, type ReactNode }"]] },
  { name: "its styles are in a file of their own", test: STYLES, ...rules, edits: [[V, 'import "../css/bar.css";', 'import "../css/refresh.css";']] },
  { name: "Use isn't an answer for the visit", test: UNDOS, edits: [[A, "    hereOf(rt).set((h) => ({ ...h, answered: true }));\n", ""]] },
  { name: "Use leaves no cookie", test: UNDOS, edits: [[A, "    writeRefreshTold(offer.id, data.owner);\n", ""]] },
];
