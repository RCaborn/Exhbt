// An answer in the form each call asks for (lib/ai/), made only of what the student gave.
const words = (s, n) => s.split(/\s+/).slice(0, n).join(" ");
const inside = (t, tag) => t.match(new RegExp(`<${tag}>\\n?([\\s\\S]*?)\\n?</${tag}>`))?.[1] ?? "";
const line = (t, label) => t.match(new RegExp(`^${label}: (.*)$`, "m"))?.[1]?.trim() ?? "";
const nums = (s) => s.match(/\d[\d,.]*\d%?|\d%?/g) ?? [];
export function answer(req) {
  const schema = req.output_config?.format?.schema; const c = req.messages[0].content;
  const t = typeof c === "string" ? c : c.filter((b) => b.type === "text").map((b) => b.text).join("\n");
  if (!schema) return { kind: "transcribe", value: "Final-year project on GP appointment reminders.\nTwo practices in Leeds took part over six weeks in spring 2026.\nMissed appointments fell from 7.9% to 6.5% across all patients." };
  const has = (k) => k in schema.properties;
  if (has("found")) {
    const m = t.match(/Image 1: .*?\. (\d+) by (\d+) pixels/); const [w, h] = m ? [Number(m[1]), Number(m[2])] : [1000, 1400];
    return { kind: "pick", value: { found: true, image: 1, kind: "graph", box: { left: Math.round(w * 0.06), top: Math.round(h * 0.05), right: Math.round(w * 0.94), bottom: Math.round(h * 0.53) }, alt: "A bar chart of missed appointments by reminder time, in per cent.", caption: "Missed appointments by reminder time" } };
  }
  if (has("intros")) {
    const found = line(t.replace(/^\s+/gm, ""), "What it found"); const title = line(t.replace(/^\s*-?\s*/gm, ""), "Title"); const edu = line(t, "Education");
    return { kind: "intro", value: { intros: [found && `I found that ${found.charAt(0).toLowerCase()}${found.slice(1)}`, title && `I wrote up “${words(title, 12)}”`, edu && `I study ${words(edu, 10)}`].filter(Boolean) } };
  }
  if (has("picks")) {
    const refs = [...t.matchAll(/<project ref="(E\d+)">\nTitle: (.*)/g)];
    const pick = schema.properties.picks.items.properties; const advert = t.match(/(clean and check data|SQL and Python|write clearly)/)?.[1] ?? "";
    const stepsOf = (ref) => (t.split(`<project ref="${ref}">`)[1] ?? "").split("</project>")[0].match(/Steps:\n- (.*)/)?.[1] ?? "";
    return { kind: "match", value: { picks: refs.slice(0, 3).map(([, ref, title], i) => ({ ref, reason: `This project looked at ${words(title.replace(/\?$/, ""), 9)}.`, ...(pick.phrase ? { phrase: i === 0 ? advert : "", step: i === 0 ? stepsOf(ref) : "" } : {}) })), intro: "I wrote up what I measured and how.", ...(has("missing") ? { missing: "" } : {}) } };
  }
  const gaps = (line(t, "Gaps found") || line(t, "Skills to close \\(0-4 scale\\)")).replace(/ \(needed.*?\)/g, "").split("; ").filter(Boolean);
  const idea = (n, g) => ({ title: `A small ${g} project, number ${n}`, brief: `Use ${g} on open data for one local service. Write up what you find.`, closesGaps: [g], deliverable: "A short report", weeks: 3 });
  if (has("project")) return { kind: "swap", value: { project: idea(9, gaps[0] ?? "SQL") } };
  if (has("projects")) return { kind: "ideas", value: { projects: [0, 1, 2].map((i) => idea(i + 1, gaps[i] ?? gaps[0] ?? "SQL")) } };
  if (has("skillMap")) {
    const job = line(t, "The job they want"); const listed = t.match(/Required skills: (.*)\.$/m)?.[1].split("; ") ?? ["SQL", "Python", "Statistics", "Presenting"];
    const own = `${line(t, "Education")} ${line(t, "Skills they list")} ${inside(t, "cv")}`.toLowerCase();
    const map = listed.slice(0, 5).map((skill, i) => { const got = own.includes(skill.toLowerCase()); return { skill, needed: [4, 3, 3, 2, 2][i], current: got ? 2 : 0, evidence: got ? `You list ${skill}.` : "" }; });
    return { kind: "roadmap", value: { targetRole: job.slice(0, 80), summary: `You want to be a ${words(job, 6)}. Start with ${map[0].skill}.`, strengths: map.filter((m) => m.current).map((m) => ({ skill: m.skill, evidence: m.evidence })), gaps: map.filter((m) => m.current < m.needed).map((m) => ({ skill: m.skill, whyItMatters: `The job uses ${m.skill} each week.`, currentEvidence: m.current ? "some" : "none" })), skillMap: map } };
  }
  const src = inside(t, "material").replace(/^File: .*$/gm, "").replace(/\b(Results|Method)\b\s+(?=[A-Z])/g, "").replace(/([a-z%)])\s*\n+(?=[A-Z])/g, "$1. ").replace(/\s+/g, " ").trim() + " " + inside(t, "notes");
  const said = src.match(/[^.!?]+(?:\.\d[^.!?]*)*[.!?]/g)?.map((s) => s.trim()).filter((s) => s.split(" ").length > 4) ?? []; const sentences = said.length ? said : [words(src, 20)];
  const falls = [...src.replace(/Under 30, 3h /g, "").matchAll(/((?:For )?[A-Za-z ]+?(?: \d+)?(?: they)?) (?:fell|rose) from ([\d.]+)(%?) to ([\d.]+)%?/g)];
  const figured = sentences.filter((s) => /\d/.test(s) && s.split(" ").length < 24);
  const findings = (falls.length ? sentences.filter((s) => /(fell|rose) from/.test(s)).map((s) => s.replace(/^.*(?=Missed)/, "")) : figured).slice(0, 2).map((s) => words(s, 22));
  while (findings.length < 2) findings.push(words(sentences[findings.length] ?? "The report describes the work.", 20));
  const steps = [["cleaned", "Cleaned the records"], ["random", "Assigned at random"], ["fitted", "Fitted the model"], ["checked", "Checked it with the practice"]].filter(([w]) => src.includes(w)).map(([, s]) => ({ step: s, detail: "" }));
  const numbers = findings.flatMap((f) => nums(f).map((value) => ({ value, sourceQuote: f })));
  if (has("numbers") && !has("format")) {
    const all = { title: "What did sending reminders later change?", summary: findings[0], context: "Final-year project", whereWhen: "", gap: sentences[0], gapHighlight: "", flow: steps.length > 1 ? steps : [{ step: "Read the material", detail: null }, { step: "Wrote it up", detail: null }], findings, skills: ["Python"], numbers };
    return { kind: "rewrite", value: Object.fromEntries(Object.keys(schema.properties).map((k) => [k, all[k]])) };
  }
  const value = {
    format: "case-study", formatReason: "question-findings", title: /reminder 3 hours before/.test(src) ? "Do reminders 3 hours before cut missed appointments?" : `What did we learn: ${words(sentences[0].replace(/[.?!]$/, ""), 8)}?`.slice(0, 80), summary: findings[0], context: /Final-year project/.test(src) ? "Final-year project" : "", whereWhen: /Leeds/.test(src) ? "Leeds, spring 2026" : "",
    skills: ["Python", "pandas"].filter((s) => src.includes(s)), gap: words(sentences[0], 30), gapHighlight: "", flow: steps.length > 1 ? steps : [{ step: "Read the material", detail: "" }, { step: "Wrote it up", detail: "" }], findings,
    charts: falls.length ? [{ kind: "beforeAfter", title: "Before and after", xTitle: "", yTitle: "", unit: falls[0][3], lowerIsBetter: true, series: ["Before", "After"], rows: falls.slice(0, 2).map((f) => ({ label: words(f[1].trim().replace(/^(across|For) /, "").replace(/ they$/, ""), 4), values: [Number(f[2]), Number(f[4])] })), cells: [] }] : [],
    quote: { text: "", name: "", role: "" }, next: sentences.find((s) => /^Next time/.test(s)) ?? "", aim: "", aimIsHypothesis: false, conclusion: "", references: [], pullquote: "", myRole: "", numbers,
  };
  if (!has("pullquote")) { delete value.pullquote; delete value.myRole; }
  const flowOf = schema.properties.flow?.items?.properties ?? {};
  if (flowOf.said) value.flow = value.flow.map((f) => ({ ...f, said: words(sentences.find((x) => x.toLowerCase().includes(f.step.split(" ")[0].toLowerCase())) ?? "", 30) }));
  if (has("turn")) { value.turn = ""; value.turnSaid = ""; }
  if (has("result")) { value.result = (findings[0].match(/[A-Za-z ]+ (?:fell|rose) from [\d.]+%? to [\d.]+%?/)?.[0] ?? "").trim(); value.line = ""; }
  return { kind: "draft", value };
}
