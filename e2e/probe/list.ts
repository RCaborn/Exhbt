type Edit = [file: string, from: string, to: string];
type Break = { name: string; test: string; edits: Edit[]; project?: string; spec?: string; passes?: boolean };
const R = "components/portfolio-editor/refresh/";
const C = `${R}Compare.tsx`, L = `${R}offer-lazy.tsx`, A = `${R}answers.tsx`, O = `${R}open.tsx`, CSS = "components/portfolio-editor/css/refresh.css";
const phone = { project: "touch", spec: "e2e/refresh-phone.spec.ts" };
const safari = { project: "safari" };
const LINE = "the line goes where", WIDTHS = "at 390, at 320 and on its side", ARRIVES = "the card the server sent stays", UNDOS = "Undo on the message and Undo in the bar do the same", SLOW = "while the save is slow", KEYS = "with the keyboard alone", WAYS = "Escape, the cross, Keep mine", ONWAY = "a save on its way as the view closes", NOFETCH = "can't be fetched it says so".replace("'", ".");
const SAID: Edit = [A, "          rt.retry();\n          await Promise.race([settledSaves(), new Promise((done) => setTimeout(done, STORED_MS))]);\n", "          void settledSaves;\n          void STORED_MS;\n"];
const LIVE: Edit = [A, "R.used({ live: reach.live && !hasPending() })", "R.used({ live: reach.live || hasPending() })"];
const MARK: Edit = [C, "  useLayoutEffect(() => slider.current?.setAttribute(\"autofocus\", \"\"), []);\n", ""];
export const BREAKS: Break[] = [
  { name: "nothing broken: the phone's sizes", test: WIDTHS, edits: [], passes: true, ...phone },
  { name: "nothing broken: the arrival", test: ARRIVES, edits: [], passes: true },
  { name: "nothing broken: a slow save", test: SLOW, edits: [], passes: true },
  { name: "nothing broken: a slow save in Safari's engine", test: SLOW, edits: [], passes: true, ...safari },
  { name: "nothing broken: the line", test: LINE, edits: [], passes: true },
  { name: "nothing broken: the line in Safari's engine", test: LINE, edits: [], passes: true, ...safari },
  { name: "nothing broken: the keyboard alone", test: KEYS, edits: [], passes: true },
  { name: "nothing broken: the keyboard alone in Safari's engine", test: KEYS, edits: [], passes: true, ...safari },
  { name: "nothing broken: the ways out in Safari's engine", test: WAYS, edits: [], passes: true, ...safari },
  { name: "nothing broken: a save on its way", test: ONWAY, edits: [], passes: true },
  { name: "nothing broken: a save on its way in Safari's engine", test: ONWAY, edits: [], passes: true, ...safari },
  { name: "nothing broken: what can't be fetched", test: NOFETCH, edits: [], passes: true },
  { name: "on its side the pictures are as large as ever", test: WIDTHS, ...phone, edits: [[CSS, "      width: 2.5rem;\n      height: 3.0625rem;\n", ""]] },
  { name: "the server sends no card", test: ARRIVES, edits: [[L, "    <div {...ROOM}>\n      <Drawn {...props} />\n    </div>", "    <div {...ROOM} />"]] },
  { name: "live is said before the server has it", test: UNDOS, edits: [SAID, LIVE] },
  { name: "live is said though the save is slow", test: SLOW, edits: [LIVE] },
  { name: "a message comes over the view opened again", test: SLOW, edits: [[A, " || rt.ui.get().sheet === \"refresh\") return;", ") return;"]] },
  { name: "a ring round the pill after a press, in Safari's engine", test: LINE, ...safari, edits: [[CSS, ".pe-try-pill:not([data-ringless]):has(", ".pe-try-pill:has("]] },
  { name: "no ring when a key moves it", test: LINE, edits: [[C, "                  onKeyDown={() => setRingless(false)}\n", ""]] },
  { name: "no ring when Tab comes back to it", test: LINE, edits: [[C, "                  onBlur={() => setRingless(false)}\n", ""]] },
  { name: "no ring for somebody who came by the keyboard", test: KEYS, edits: [[C, "useState(() => !document.querySelector(\":focus-visible\"))", "useState(true)"]] },
  { name: "the slider isn't marked, and the cross has the focus first: by the keyboard", test: KEYS, edits: [MARK] },
  { name: "the slider isn't marked: Escape in Safari's engine", test: WAYS, ...safari, edits: [MARK] },
  { name: "the slider isn't marked: a tooltip in Safari's engine", test: LINE, ...safari, edits: [MARK] },
  { name: "the tried page waits for a save on its way", test: ONWAY, edits: [
    [C, "  const [drawnLook, setDrawnLook] = useState<PortfolioTheme>();\n  useEffect(() => {\n    let timer = 0;\n    const frame = requestAnimationFrame(() => (timer = window.setTimeout(() => setDrawnLook(look))));\n    return () => (cancelAnimationFrame(frame), clearTimeout(timer));\n  }, [look]);\n", "  const drawnLook = useDeferredValue(look, null);\n"],
    [C, "import { memo, useCallback, useEffect,", "import { memo, useCallback, useDeferredValue, useEffect,"],
  ] },
  { name: "the new looks' own code isn't waited for", test: NOFETCH, edits: [[O, "await Promise.all([view, loadThemed()])", "[await view, void loadThemed]"]] },
];
