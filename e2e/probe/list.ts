type Edit = [file: string, from: string, to: string];
type Break = { name: string; test: string; edits: Edit[]; project?: string; spec?: string; passes?: boolean };
const R = "components/portfolio-editor/refresh/";
const C = `${R}Compare.tsx`, A = `${R}answers.tsx`, O = `${R}open.tsx`;
const phone = { project: "touch", spec: "e2e/refresh-phone.spec.ts" };
const iphone = { project: "iphone", spec: "e2e/refresh-phone.spec.ts" };
const safari = { project: "safari" };
const LINE = "the line goes where", WIDTHS = "at 390, at 320 and on its side", UNDOS = "Undo on the message and Undo in the bar do the same", SLOW = "while the save is slow", KEYS = "with the keyboard alone", WAYS = "Escape, the cross, Keep mine", NOFETCH = "be fetched it says so", TAPS = "by taps: the two ends";
const SAID: Edit = [A, "          rt.retry();\n          await Promise.race([settledSaves(), new Promise((done) => setTimeout(done, STORED_MS))]);\n", "          void settledSaves;\n          void STORED_MS;\n"];
const LIVE: Edit = [A, "let live = reach.live && !hasPending();", "let live = reach.live || hasPending();"];
export const BREAKS: Break[] = [
  { name: "nothing broken: the phone's sizes", test: WIDTHS, edits: [], passes: true, ...phone },
  { name: "nothing broken: the phone's sizes in the iPhone project", test: WIDTHS, edits: [], passes: true, ...iphone },
  { name: "nothing broken: by taps in the iPhone project", test: TAPS, edits: [], passes: true, ...iphone },
  { name: "nothing broken: a slow save", test: SLOW, edits: [], passes: true },
  { name: "nothing broken: a slow save in Safari's engine", test: SLOW, edits: [], passes: true, ...safari },
  { name: "nothing broken: the line", test: LINE, edits: [], passes: true },
  { name: "nothing broken: the line in Safari's engine", test: LINE, edits: [], passes: true, ...safari },
  { name: "nothing broken: the keyboard alone in Safari's engine", test: KEYS, edits: [], passes: true, ...safari },
  { name: "nothing broken: the ways out", test: WAYS, edits: [], passes: true },
  { name: "nothing broken: the ways out in Safari's engine", test: WAYS, edits: [], passes: true, ...safari },
  { name: "nothing broken: what can't be fetched", test: NOFETCH, edits: [], passes: true },
  { name: "nothing broken: what can't be fetched, in Safari's engine", test: NOFETCH, edits: [], passes: true, ...safari },
  { name: "live is said before the server has it", test: UNDOS, edits: [SAID, LIVE] },
  { name: "live is said though the save is slow", test: SLOW, edits: [LIVE] },
  { name: "a slow save's words never change", test: SLOW, edits: [[A, "            live = true;\n            dismiss = tell();\n", "            live = true;\n"]] },
  { name: "the new words come in a card of their own", test: SLOW, edits: [[A, "uniqueID: \"pe-refresh\", ", ""]] },
  { name: "a message comes over the view opened again", test: SLOW, edits: [[A, " || rt.ui.get().sheet === \"refresh\") return;", ") return;"]] },
  { name: "no ring when Tab comes back to it", test: LINE, edits: [[C, "                  onBlur={() => setRingless(false)}\n", ""]] },
  { name: "no ring when Tab comes back to it, in Safari's engine", test: LINE, ...safari, edits: [[C, "                  onBlur={() => setRingless(false)}\n", ""]] },
  { name: "the row glides while the page is being drawn", test: WIDTHS, ...iphone, edits: [[C, "else if (drawn && middle.current !== chosen) return onceShown(() => centre(true));", "else if (middle.current !== chosen) centre(true);"]] },
  { name: "the row stays where it is after a pick", test: WIDTHS, ...phone, edits: [[C, "    else if (drawn && middle.current !== chosen) return onceShown(() => centre(true));\n", ""]] },
  { name: "the view is asked for once only", test: NOFETCH, edits: [[O, "await again(() => Promise.all(", "await ((go: () => Promise<[typeof import(\"./Compare\"), typeof import(\"@/components/portfolio/tiles/tile-graph\") | null]>) => go())(() => Promise.all("], [O, "import { again } from \"@/components/exhbt-editor/again\";\n", ""]] },
  { name: "what couldn't be fetched stays on over the view", test: NOFETCH, edits: [[A, "failed: () => say(R.notLoaded, { type: \"error\" }),", "failed: () => void show(R.notLoaded, { type: \"error\" }),"]] },
  { name: "nothing looks after the focus", test: WAYS, edits: [[A, "    if (!a || a === document.body || !a.isConnected) document.getElementById(HEADING_ID)?.focus({ preventScroll: true });", "    void a, HEADING_ID;"]] },
];
