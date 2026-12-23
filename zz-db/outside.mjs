// Loaded before the site: what it asks of the outside is answered here. Resend's emails are written down, Anthropic's
// answers are made from the student's own words, the database is let through (a refusal by it is noted), and the rest is refused.
import { appendFileSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { answer } from "./ai.mjs";
const Z = process.env.ZZ ?? "/tmp/zz"; const real = globalThis.fetch;
const wait = (ms, signal) => new Promise((ok, no) => { const t = setTimeout(ok, ms); signal?.addEventListener("abort", () => { clearTimeout(t); no(signal.reason ?? new DOMException("Aborted", "AbortError")); }); });
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json", "request-id": "req_stand_in" } });
/** The next thing the stand-in was told to do for this kind of call: control.json is { kind: [mode, ...] }. */
const told = (kind) => { const f = Z + "/control.json"; if (!existsSync(f)) return "ok"; const c = JSON.parse(readFileSync(f, "utf8")); const m = c[kind]?.shift(); writeFileSync(f, JSON.stringify(c)); return m ?? "ok"; };
globalThis.fetch = async function (input, init) {
  const url = new URL(typeof input === "string" ? input : (input.url ?? String(input)));
  const signal = init?.signal ?? input.signal;
  if (url.hostname === "127.0.0.1" || url.hostname === "localhost") {
    const res = await real(input, init);
    if (res.status >= 400) { const method = init?.method ?? input.method ?? "GET"; const said = method === "HEAD" ? "" : (await res.clone().text()).slice(0, 300); console.log(`SUPABASE ${res.status} ${method} ${url.pathname}${url.search.slice(0, 160)} ${said}`); }
    return res;
  }
  const body = init?.body ? String(init.body) : input.text ? await input.text() : "";
  if (url.hostname === "api.resend.com") {
    const m = told("mail"); if (m !== "ok") return json({ message: "stand-in: refused" }, 500);
    appendFileSync(Z + "/mail.jsonl", JSON.stringify({ at: Date.now(), ...JSON.parse(body) }) + "\n"); return json({ id: "stand-in" });
  }
  if (url.hostname === "api.anthropic.com") {
    const req = JSON.parse(body); const { kind, value } = answer(req); const mode = told(kind); const [m, n] = mode.split(":");
    console.log(`AI ${kind} ${mode} ${body.length} bytes, max ${req.max_tokens}, ${req.model}`);
    appendFileSync(Z + "/ai.jsonl", JSON.stringify({ at: Date.now(), kind, mode, said: req.messages[0].content.length }) + "\n");
    await wait(m === "slow" ? Number(n) : { draft: 2500, roadmap: 1500, ideas: 1500 }[kind] ?? 700, signal);
    if (m === "500" || m === "529") return json({ type: "error", error: { type: m === "529" ? "overloaded_error" : "api_error", message: "stand-in" } }, Number(m));
    if (m === "credit") return json({ type: "error", error: { type: "invalid_request_error", message: "Your credit balance is too low" } }, 400);
    const text = m === "notjson" ? "Here is the write-up you asked for." : m === "invent" ? JSON.stringify({ ...value, findings: ["Missed appointments fell by 63% in 97 clinics.", ...(value.findings ?? []).slice(0, 1)] }) : typeof value === "string" ? value : JSON.stringify(value);
    return json({ id: "msg_stand_in", type: "message", role: "assistant", model: req.model, content: [{ type: "text", text: m === "cutoff" ? text.slice(0, 80) : text }], stop_reason: m === "cutoff" ? "max_tokens" : m === "refuse" ? "refusal" : "end_turn", stop_sequence: null, usage: { input_tokens: Math.round(body.length / 4), output_tokens: Math.round(text.length / 4), cache_creation_input_tokens: 0, cache_read_input_tokens: 0 } });
  }
  console.log(`OUTSIDE refused ${init?.method ?? "GET"} ${url.origin}${url.pathname}`);
  throw new TypeError("fetch failed (outside is refused in this run)");
};
