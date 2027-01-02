import type { Store } from "../lib/store";

/**
 * Both stores, for the pure specs: the in-memory one as it is, and the Supabase one over a small stand-in for the
 * database and its file storage. The stand-in does the two things that have caught this code out before: it hands
 * jsonb back with its keys in Postgres's order, and it refuses text Postgres can't hold. `lib/store.ts` is
 * server-only, so that marker is answered here, before the modules are loaded.
 */
type Row = Record<string, unknown>;
export const tables = new Map<string, Row[]>();
export const objects = new Map<string, Uint8Array>();
/** Every statement run, as "table verb", for counting what a save costs. */
export const calls: string[] = [];
/** What each statement found its rows by, "column=value": all of it goes in the request's address. */
export const askedBy: string[] = [];
export const failing = { upload: false };
/** Columns this database hasn't got yet, as "table.column": naming one answers as Postgres and PostgREST do. */
export const lacking = new Set<string>();
/** Tables this database hasn't got yet: asked for alone, or along with a profile, each answers as PostgREST does. */
export const missing = new Set<string>();
/** What a refusal carries besides its words. */
class Refused extends Error {
  constructor(message: string, readonly code: string) {
    super(message);
  }
}
const UNIQUE: Record<string, string[]> = { referrals: ["referred_id"], profiles: ["affiliate_name"], plan_trials: ["user_id"] };

/** jsonb: keys shortest first, then by their bytes, at every depth. */
function jsonb(v: unknown): unknown {
  if (typeof v === "string") {
    if (v.includes("\0") || !v.isWellFormed()) throw new Error("unsupported Unicode escape sequence");
    return v;
  }
  if (Array.isArray(v)) return v.map(jsonb);
  if (!v || typeof v !== "object") return v;
  const keys = Object.keys(v).filter((k) => (v as Row)[k] !== undefined).sort((a, b) => a.length - b.length || (a < b ? -1 : 1));
  return Object.fromEntries(keys.map((k) => [k, jsonb((v as Row)[k])]));
}

let events = 0;
const DEFAULTS: Record<string, () => Row> = {
  events: () => ({ id: ++events }),
  exhbts: () => ({ id: crypto.randomUUID(), status: "draft", public_slug: null, published_blocks: null, confirmed_at: null, published_at: null, updated_at: new Date().toISOString(), team_of: null, hidden_on_portfolio: false }),
  referrals: () => ({ id: crypto.randomUUID(), status: "pending", earned_at: null, credited_at: null, credit_ref: null, voided_at: null, taken_off: null }),
  curated_links: () => ({ id: crypto.randomUUID(), status: "live", view_count: 0 }),
};
class Query {
  private verb: "select" | "insert" | "update" | "delete" = "select";
  private values: Row = {};
  private tests: ((r: Row) => boolean)[] = [];
  private by: { col: string; up: boolean } | null = null;
  private most = Infinity;
  private skip = 0;
  private one: "" | "maybe" | "must" = "";
  constructor(private readonly table: string) {}
  /** Every column named, but for what is written. */
  private named: string[] = [];
  /** What hangs off a profile, asked for with it: "subscriptions(status)". The institution is the one they belong to, a trial is one or none, and the rest are lists. */
  private along: string[] = [];
  select(cols = "") { if (this.table === "profiles") this.along = [...cols.matchAll(/(\w+)\(/g)].map((m) => m[1]!); this.named.push(...cols.split(",").map((c) => c.trim())); return this; }
  insert(v: Row) { this.verb = "insert"; this.values = v; return this; }
  upsert(v: Row) { return this.insert(v); }
  update(v: Row) { this.verb = "update"; this.values = v; return this; }
  delete() { this.verb = "delete"; return this; }
  eq(c: string, v: unknown) {
    // `props->>key` is one of a jsonb column's own fields, as text.
    const [col = "", key] = c.split("->>");
    askedBy.push(`${c}=${String(v)}`);
    this.named.push(col);
    this.tests.push((r) => (key === undefined ? r[c] === v : String((r[col] as Row | null)?.[key]) === v));
    return this;
  }
  neq(c: string, v: unknown) { this.tests.push((r) => r[c] !== v); return this; }
  /** "a.is.null,b.lte."x"", the one shape the stores ask in. */
  or(either: string) {
    const parts = either.split(",").map((p) => /^(\w+)\.(is|lte)\.(.+)$/.exec(p)!);
    this.tests.push((r) => parts.some(([, c, how, v]) => (how === "is" ? (r[c!] ?? null) === null : r[c!] != null && (r[c!] as string) <= (JSON.parse(v!) as string))));
    return this;
  }
  is(c: string, v: unknown) {
    const [col = "", key] = c.split("->>");
    askedBy.push(`${c}=${String(v)}`);
    this.named.push(col);
    this.tests.push((r) => ((key === undefined ? r[c] : (r[col] as Row | null)?.[key]) ?? null) === v);
    return this;
  }
  gte(c: string, v: number | string) { this.tests.push((r) => (r[c] as number | string) >= v); return this; }
  lt(c: string, v: number | string) { this.tests.push((r) => (r[c] as number | string) < v); return this; }
  gt(c: string, v: number | string) { this.tests.push((r) => (r[c] as number | string) > v); return this; }
  in(c: string, vs: unknown[]) { this.tests.push((r) => vs.includes(r[c])); return this; }
  /** The two forms the store uses: `not("id", "in", "(a,b)")` and `not("id", "is", null)`. */
  not(c: string, _is: "in" | "is", list: string | null) { this.tests.push((r) => (list === null ? (r[c] ?? null) !== null : !list.slice(1, -1).split(",").includes(r[c] as string))); return this; }
  order(col: string, o?: { ascending?: boolean }) { this.by ??= { col, up: o?.ascending !== false }; return this; }
  limit(n: number) { this.most = n; return this; }
  range(from: number, to: number) { this.skip = from; this.most = to + 1 - from; return this; }
  maybeSingle() { this.one = "maybe"; return this; }
  single() { this.one = "must"; return this; }
  private run() {
    calls.push(`${this.table} ${this.verb}`);
    if (missing.has(this.table)) throw new Refused(`Could not find the table 'public.${this.table}' in the schema cache`, "PGRST205");
    for (const t of this.along) if (missing.has(t)) throw new Refused(`Could not find a relationship between '${this.table}' and '${t}' in the schema cache`, "PGRST200");
    for (const c of this.named) if (lacking.has(`${this.table}.${c}`)) throw new Refused(`column ${this.table}.${c} does not exist`, "42703");
    for (const c of Object.keys(this.values)) if (lacking.has(`${this.table}.${c}`)) throw new Refused(`Could not find the '${c}' column of '${this.table}' in the schema cache`, "PGRST204");
    const all = tables.get(this.table) ?? tables.set(this.table, []).get(this.table)!;
    const alone = (but?: Row) => {
      for (const c of UNIQUE[this.table] ?? []) if (this.values[c] != null && all.some((r) => r !== but && r[c] === this.values[c])) throw new Refused("duplicate key value violates unique constraint", "23505");
    };
    if (this.verb === "insert") {
      if (this.table === "subscriptions" && !tables.get("profiles")?.some((p) => p.id === this.values.user_id)) throw new Refused('insert or update on table "subscriptions" violates foreign key constraint "subscriptions_user_id_fkey"', "23503");
      alone();
      const row = { created_at: new Date().toISOString(), ...DEFAULTS[this.table]?.(), ...(jsonb(this.values) as Row) };
      all.push(row);
      return [row];
    }
    let hit = all.filter((r) => this.tests.every((t) => t(r)));
    if (this.verb === "update") hit.forEach((r) => (alone(r), Object.assign(r, jsonb(this.values))));
    if (this.verb === "delete") {
      tables.set(this.table, all.filter((r) => !hit.includes(r)));
      // As the migrations say: a project's files go with it, so does the star that was on it, and everything goes with the account.
      if (this.table === "exhbts") for (const r of hit) {
        tables.set("exhbt_files", (tables.get("exhbt_files") ?? []).filter((f) => f.exhbt_id !== r.id));
        for (const p of tables.get("profiles") ?? []) if (p.featured_exhbt_id === r.id) p.featured_exhbt_id = null;
      }
    }
    const { by } = this;
    if (by) hit = [...hit].sort((a, b) => (by.up ? 1 : -1) * (a[by.col]! < b[by.col]! ? -1 : a[by.col]! > b[by.col]! ? 1 : 0));
    const rows = hit.slice(this.skip, this.skip + this.most);
    if (!this.along.length) return rows;
    const its = (t: string, r: Row) => (t === "institutions" ? (r.institutions ?? tables.get(t)?.find((x) => x.id === r.institution_id) ?? null) : t === "plan_trials" ? (tables.get(t)?.find((x) => x.user_id === r.id) ?? null) : (tables.get(t) ?? []).filter((x) => x.user_id === r.id));
    return rows.map((r) => ({ ...r, ...Object.fromEntries(this.along.map((t) => [t, its(t, r)])) }));
  }
  then(done: (r: { data: unknown; error: { message: string; code?: string } | null; count: number }) => unknown, fail?: (e: unknown) => unknown) {
    return Promise.resolve()
      .then(() => {
        try {
          const rows = structuredClone(this.run());
          if (this.one === "must" && rows.length !== 1) return { data: null, error: { message: "not one row" }, count: 0 };
          return { data: this.one ? (rows[0] ?? null) : rows, error: null, count: rows.length };
        } catch (e) {
          return { data: null, error: { message: (e as Error).message, code: (e as Refused).code }, count: 0 };
        }
      })
      .then(done, fail);
  }
}
const storage = {
  from: (bucket: string) => ({
    async upload(path: string, bytes: Uint8Array) {
      if (failing.upload) return { data: null, error: { message: "storage is down" } };
      objects.set(`${bucket}/${path}`, bytes.slice());
      return { data: {}, error: null };
    },
    async download(path: string) {
      const b = objects.get(`${bucket}/${path}`);
      return b ? { data: new Blob([b as Uint8Array<ArrayBuffer>]), error: null } : { data: null, error: { message: "not found" } };
    },
    async remove(paths: string[]) {
      for (const p of paths) objects.delete(`${bucket}/${p}`);
      return { data: [], error: null };
    },
    async copy(from: string, to: string) {
      objects.set(`${bucket}/${to}`, objects.get(`${bucket}/${from}`)!);
      return { data: {}, error: null };
    },
    async createSignedUrl(path: string) {
      return { data: { signedUrl: `https://files.test/${bucket}/${path}?token=t` }, error: null };
    },
  }),
};

/** Answers a package with something else for the modules loaded from here on, in this process only. Gives back a way to put the real one back. */
function stand(name: string, exports: unknown) {
  const id = require.resolve(name), was = require.cache[id];
  require.cache[id] = { id, filename: id, loaded: true, exports } as unknown as NodeModule;
  return () => {
    if (was) require.cache[id] = was;
    else delete require.cache[id];
  };
}

stand("server-only", {});
/** The database's own functions, by name, for the spec that needs one. Each throws what the real one raises. */
export const functions = new Map<string, (args: Row) => void>();
const rpc = async (name: string, args: Row) => {
  const run = functions.get(name);
  if (!run) return { data: null, error: { message: `Could not find the function public.${name} in the schema cache`, code: "PGRST202" } };
  try {
    return { data: run(args), error: null };
  } catch (e) {
    return { data: null, error: { message: (e as Error).message } };
  }
};
/** The account goes, and what the tables here say of it is cleared (20261226000000_affiliates.sql). */
const deleteUser = async (id: string) => {
  tables.set("profiles", (tables.get("profiles") ?? []).filter((r) => r.id !== id));
  tables.set("subscriptions", (tables.get("subscriptions") ?? []).filter((r) => r.user_id !== id));
  tables.set("plan_trials", (tables.get("plan_trials") ?? []).filter((r) => r.user_id !== id));
  for (const r of tables.get("referrals") ?? []) for (const c of ["referrer_id", "referred_id", "paid_by"]) if (r[c] === id) r[c] = null;
  for (const r of tables.get("events") ?? []) if (r.user_id === id) r.user_id = null;
  return { error: null };
};
const putBack = stand("@supabase/supabase-js", { createClient: () => ({ from: (t: string) => new Query(t), storage, rpc, auth: { admin: { deleteUser } } }) });
/* Loaded here and not imported, because an import would run before the two stand-ins above. */
/* eslint-disable @typescript-eslint/no-require-imports */
const storeModule = require("../lib/store") as typeof import("../lib/store");
const graphs = require("../lib/graph-store") as typeof import("../lib/graph-store");
const uploads = require("../lib/uploads") as typeof import("../lib/uploads");
const files = require("../lib/files") as typeof import("../lib/files");
const team = require("../lib/team") as typeof import("../lib/team");
const tools = require("../lib/draft-tools") as typeof import("../lib/draft-tools");
/* eslint-enable @typescript-eslint/no-require-imports */
// A spec that runs after this one in the same process gets the real client: password-login.spec.ts needs its AuthClient.
putBack();

export const STORES = ["memory", "supabase"] as const;
export type Which = (typeof STORES)[number];
/** The server's modules, on the store asked for. */
export function on(which: Which) {
  if (which === "supabase") Object.assign(process.env, { NEXT_PUBLIC_SUPABASE_URL: "https://db.test", SUPABASE_SERVICE_ROLE_KEY: "test" });
  else {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  }
  const store: Store = storeModule.getStore();
  /** Whether a file's bytes are still kept, in either store. */
  const kept = (id: string) => (which === "supabase" ? [...objects.keys()].some((k) => k.includes(id)) : files.devBlobs().has(id));
  /** The two copies exactly as stored, for looking for anything that shouldn't be there. */
  const raw = (id: string) => {
    const r = which === "supabase" ? tables.get("exhbts")?.find((q) => q.id === id) : undefined, e = which === "memory" ? storeModule.memorySnapshot()?.exhbts.get(id) : undefined;
    return { working: r ? r.blocks : e?.doc, published: r ? r.published_blocks : e?.published };
  };
  return { ...graphs, ...uploads, ...files, ...team, ...tools, isGraphRowsFile: storeModule.isGraphRowsFile, putCopies: storeModule.setStoredCopiesForDevelopment, store, kept, raw };
}
export type Server = ReturnType<typeof on>;

/** What Postgres would hand back for this. */
export const asStored = <T>(v: T): T => (v === undefined ? v : (jsonb(JSON.parse(JSON.stringify(v))) as T));
