import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import * as storeMod from "../lib/store";
import type { Store } from "../lib/store";
export const { supabaseAdmin, memorySnapshot, setAdminForDevelopment, setStoredCopiesForDevelopment } = storeMod;

const realError = console.error;
export const quiet: string[] = [];
console.error = (...a: unknown[]) => { quiet.push(a.map(String).join(" ").slice(0, 300)); };
void realError;

export const say = (...a: unknown[]) => console.log("DB|", ...a.map((x) => (typeof x === "string" ? x : JSON.stringify(x))));
export const sql = (q: string) => execFileSync("psql", [process.env.DB_URL!, "-v", "ON_ERROR_STOP=1", "-Atqc", q], { encoding: "utf8", maxBuffer: 1 << 28 }).trim();

export type Side = { n: "mem" | "db"; s: Store; x: Record<string, any>; u: (k: string) => string; e: (k: string) => string };
export const labels = { mem: new Map<string, string>(), db: new Map<string, string>() };
export const called: Record<string, { mem: number; db: number }> = {};

const real = storeMod.getStore();
const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
delete process.env.NEXT_PUBLIC_SUPABASE_URL;
const fake = storeMod.getStore();
process.env.NEXT_PUBLIC_SUPABASE_URL = url;
const watch = (n: "mem" | "db", s: Store) => new Proxy(s, { get: (t, k: string) => { const f = (t as any)[k]; return typeof f === "function" ? (...a: unknown[]) => { ((called[k] ??= { mem: 0, db: 0 })[n])++; return f.apply(t, a); } : f; } });
const run = Date.now().toString(36);
const uids: Record<string, string> = {};
export const email = (k: string) => `${k.toLowerCase()}-${run}@example.com`;
export async function people(...ks: string[]) {
  for (const k of ks) {
    const r = await supabaseAdmin().auth.admin.createUser({ email: email(k), password: "Passw0rd-" + run, email_confirm: true });
    if (r.error) throw r.error;
    uids[k] = r.data.user.id;
    labels.db.set(r.data.user.id, `<${k}>`);
    labels.mem.set(`dev-${email(k)}`, `<${k}>`);
  }
}
export const password = "Passw0rd-" + run;
export const uid = (k: string) => uids[k]!;
export const M: Side = { n: "mem", s: watch("mem", fake), x: {}, u: (k) => `dev-${email(k)}`, e: email };
export const D: Side = { n: "db", s: watch("db", real), x: {}, u: (k) => uids[k]!, e: email };
export const mem = () => memorySnapshot()!;

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
const ISO = /^\d{4}-\d\d-\d\d[T ]\d\d:\d\d:\d\d/;
export function norm(v: unknown, side: Side): unknown {
  if (v === undefined) return "<undefined>";
  if (v === null || typeof v === "number" || typeof v === "boolean") return v;
  if (typeof v === "string") {
    if (ISO.test(v)) return "<time>";
    let s = v;
    for (const [id, l] of labels[side.n]) if (s.includes(id)) s = s.split(id).join(l);
    return s.replace(UUID, "<uuid>");
  }
  if (v instanceof Set) return { set: [...v].map((x) => norm(x, side)).sort() };
  if (Array.isArray(v)) return v.map((x) => norm(x, side));
  const o: Record<string, unknown> = {};
  for (const k of Object.keys(v as object).sort()) if ((v as any)[k] !== undefined) o[norm(k, side) as string] = norm((v as any)[k], side);
  return o;
}
export const name = (side: Side, id: string, label: string) => { labels[side.n].set(id, `<${label}>`); return id; };
export type Ans = { v?: unknown; err?: string };
export async function ask(side: Side, f: (S: Side) => Promise<unknown>): Promise<Ans> {
  try { return { v: norm(await f(side), side) }; } catch (e) { return { err: String((e as Error)?.message ?? e).slice(0, 200) }; }
}
export let same = 0, bothThrow = 0; export const diffs: string[] = [];
const show = (a: Ans) => (a.err ? `THROWS ${a.err}` : JSON.stringify(a.v)).slice(0, 700);
const short = (a: Ans, b: Ans): [string, string] => {
  const [x, y] = [show(a), show(b)];
  let i = 0; while (i < x.length && x[i] === y[i]) i++;
  const from = Math.max(0, i - 40);
  return [x.slice(from, from + 130), y.slice(from, from + 130)];
};
/** The same call on both halves, compared. */
export async function step(method: string, label: string, f: (S: Side) => Promise<unknown>) {
  const a = await ask(M, f), b = await ask(D, f);
  if (a.err && b.err) { bothThrow++; return; }
  if (JSON.stringify(a) === JSON.stringify(b)) { same++; return; }
  const [x, y] = short(a, b);
  diffs.push(`${method} | ${label}`);
  say(`DIFF ${method} | ${label} | mem ${x} | db ${y}`);
  console.log("FULL", method, "|", label, "\n  mem", show(a), "\n  db ", show(b));
}
export const EMOJI = "Prize 🏆 née 👩🏽‍💻 ‘quote’ \\ \" \t tab\nline";
export const NUL = "a\u0000b", LONE = "a\ud83d", CUT = (n: number) => "x".repeat(n - 1) + "🏆";
export const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
export const methods = () => {
  const src = readFileSync(new URL("../lib/store.ts", import.meta.url), "utf8");
  const body = src.slice(src.indexOf("export interface Store {"), src.indexOf("export const isSupabaseConfigured"));
  return [...body.matchAll(/^  (\w+)(?:<[^>]*>)?\(/gm)].map((m) => m[1]!);
};
