// A reviewer's own, thrown away after the run: breaks the runner's copy of the code in one place at a time and runs the tests
// that should notice. It changes files, so it does nothing anywhere but on GitHub's machine.
import { spawn } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

type Edit = [file: string, from: string, to: string];
type Break = { name: string; edits: Edit[]; run: string[] };
const NOTE = "lib/refresh-note.ts", UP = "lib/updates.ts", ACT = "app/(app)/portfolio/actions.ts", LOAD = "app/(app)/portfolio/load.ts", ED = "components/portfolio-editor/PortfolioEditor.tsx";
const N = "components/portfolio-editor/Notices.tsx", GATE = "components/portfolio-editor/PortfolioGate.tsx", FIRST = "components/portfolio-editor/bar/FirstRun.tsx", PAGE = "app/(app)/portfolio/page.tsx", ROUTE = "app/api/portfolio/put-away/route.ts";
const RULES = ["e2e/refresh-rules.spec.ts"];
const APP = ["e2e/refresh.spec.ts", "e2e/refresh-server.spec.ts", "e2e/refresh-rules.spec.ts", "e2e/new-names.spec.ts"];
export const BREAKS: Break[] = [
  { name: "the look they had is stored as it is drawn", run: RULES, edits: [[NOTE, "return { ...note, from: look ?? \"\" };", "return note;"]] },
  { name: "a second look forgets what was stored", run: RULES, edits: [[NOTE, "  if (stored?.said === \"used\" && drawn(stored.from) === note.from) return { ...note, from: stored.from };\n", ""]] },
  { name: "a look that was refused still leaves its note", run: RULES, edits: [[NOTE, "return next === note.from ? stored : note;", "return note;"]] },
  { name: "a star that isn't theirs is kept in the note", run: RULES, edits: [[NOTE, "star && own.has(star.id)", "star"]] },
  { name: "sizes of projects that aren't theirs are kept in the note", run: RULES, edits: [[NOTE, "{ hang: hangFor(hang, own) }", "{ hang }"]] },
  { name: "the first project's hang drops the note", run: RULES, edits: [["lib/tiles/first-hang.ts", "withRefresh(withHang(withAim(profile.layout, profile.aim), { size: { [exhbtId]: 4 }, shows: {} }), profile.refresh)", "withHang(withAim(profile.layout, profile.aim), { size: { [exhbtId]: 4 }, shows: {} })"]] },
  { name: "the start's save drops the note", run: RULES, edits: [["app/(start)/build/server.ts", "layout: withRefresh(layout, profile.refresh),", "layout,"]] },
  { name: "a new account is offered it", run: RULES, edits: [[UP, "!isNewAccount(p.made, u.from) && ", ""]] },
  { name: "an account from before the looks were on for everyone isn't", run: RULES, edits: [[LOAD, "made: lookSets.includes(\"earlier\") ? null : profile.createdAt,", "made: profile.createdAt,"]] },
  { name: "the step builder's data has it", run: RULES, edits: [[LOAD, "const refreshing = editor && lookSets", "const refreshing = lookSets"]] },
  { name: "Use of the look they came from keeps the first way back", run: RULES, edits: [[UP, " && a.refresh.from !== to ?", " ?"]] },
  { name: "a new star is overruled on the way back", run: RULES, edits: [[UP, "if (a.featured || !shownIn(a)", "if (!shownIn(a)"]] },
  { name: "what a tile shows is lost on the way back", run: RULES, edits: [[UP, " && Object.keys(a.hang.shows).length === 0;", ";"]] },
  { name: "an answer in a time zone still behind the day doesn't count", run: RULES, edits: [[UP, "return day < UPDATES[0].from ? UPDATES[0].from : day;", "return day;"]] },
  { name: "Not now throws the way back away", run: RULES, edits: [[UP, "(dayBefore(s.arrangement) ? s : arranged(s, { refresh: { on, said: \"later\" } }))", "arranged(s, { refresh: { on, said: \"later\" } })"]] },
  { name: "going back works whatever look they sent", run: RULES, edits: [[ACT, " && input.themeId === drawn(used.from)) {", ") {"]] },
  { name: "the route keeps an answer with the switch off", run: RULES, edits: [[ROUTE, "!update || !(await refreshHere())", "!update"]] },
  { name: "the cookie says nothing of which update", run: RULES, edits: [[ROUTE, "value = refreshTold(update.id, user.id);", "void refreshTold;"]] },
  // The editor's own.
  { name: "the note about the new names and the offer are there together", run: APP, edits: [[FIRST, "if (note) return <NamesView size={size} close={closeNote} />;", "if (note)\n    return (\n      <>\n        <NamesView size={size} close={closeNote} />\n        <Offer />\n      </>\n    );"]] },
  { name: "a tab that never had a note takes away one given elsewhere", run: APP, edits: [[ED, "      if (refresh === null && !noted) delete arrangement.refresh;\n", "      void noted;\n"]] },
  { name: "Undo of Use never takes the note away", run: APP, edits: [[ED, "      if (refresh) noted = true;\n", ""]] },
  { name: "an answer alone is offered back as a change that wasn't saved", run: [...APP, "e2e/portfolio-leaving.spec.ts"], edits: [[N, "arrangement: { ...arrangement.data, refresh: undefined }", "arrangement: arrangement.data"]] },
  { name: "Back can bring the answered offer again", run: APP, edits: [[GATE, ", ...(away.refresh ? { refresh: null } : {}) }", " }"]] },
  { name: "the server doesn't read the cookie", run: APP, edits: [[PAGE, "...(answered ? { refresh: null } : {}), ", ""]] },
  { name: "Ctrl and Z undoes the page behind the view", run: APP, edits: [[ED, " || rt.ui.get().sheet === \"refresh\") return;", ") return;"]] },
  { name: "nothing broken", run: APP, edits: [] },
];

if (process.env.GITHUB_ACTIONS === "true") {
  const run = (args: string[]) =>
    new Promise<{ code: number | null; out: string }>((done) => {
      const p = spawn("npx", ["playwright", "test", "-c", "zz-probe.config.ts", "--retries=0", "--reporter=line", "--project=desktop", ...args], { env: { ...process.env, NODE_OPTIONS: "" } });
      let out = "";
      p.stdout.on("data", (d) => (out += d));
      p.stderr.on("data", (d) => (out += d));
      p.on("close", (code) => done({ code, out }));
    });
  test.describe.configure({ mode: "parallel" });
  // The long ones are spread over the machines.
  const long = BREAKS.filter((b) => b.run.length > 1), short = BREAKS.filter((b) => b.run.length === 1);
  const all = short.flatMap((b, i) => (i % 2 === 0 && long[i / 2] ? [b, long[i / 2]!] : [b]));
  for (const [i, b] of all.entries())
    test(`${String(i).padStart(2, "0")} ${b.name}`, async () => {
      test.setTimeout(1_500_000);
      writeFileSync("zz-probe.config.ts", 'import base from "./playwright.config";\nexport default { ...base, webServer: undefined, outputDir: "test-results/probe" };\n');
      const was = new Map<string, string>();
      try {
        for (const [file, from, to] of b.edits) {
          const now = readFileSync(file, "utf8");
          expect(now.split(from).length - 1, `${file} has once: ${from}`).toBe(1);
          if (!was.has(file)) was.set(file, now);
          writeFileSync(file, now.replace(from, () => to));
        }
        await new Promise((r) => setTimeout(r, 1500));
        const { code, out } = await run(b.run);
        const plain = out.replace(/\x1b\[[0-9;]*[A-Za-z]/g, "");
        const lines = plain.split("\n");
        const said = [...lines.filter((l) => /^\s+\d+\) \[/.test(l)), ...lines.filter((l) => /^\s+(Error|TimeoutError|Test timeout)/.test(l)).slice(0, 4), ...lines.filter((l) => /^\s+\d+ (passed|failed|skipped|did not run|interrupted)/.test(l))].filter((l) => l.trim()).map((l) => `      ${l.trim().slice(0, 220)}`).join("\n");
        console.log(`\n### ${String(i).padStart(2, "0")} ${b.name}: ${code === 0 ? "NOT NOTICED" : "noticed"}\n${said}`);
      } finally {
        for (const [file, text] of was) writeFileSync(file, text);
        await new Promise((r) => setTimeout(r, 1500));
      }
    });
}
