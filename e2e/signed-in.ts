import type { BuilderState } from "../app/(app)/portfolio/steps";
import type { Plan } from "../lib/entitlements";
import { emptyDoc, type ExhbtDoc } from "../lib/exhbt/blocks";
import { savingChanges } from "../lib/portfolio-changes";
import type { PortfolioProfile } from "../lib/store";
import { on, tables, type Which } from "./graphs-stores";

/**
 * A signed-in person with no page open and no server running, for the pure specs: their page is read and saved by the
 * server's own code (load.ts, actions.ts, the start's save), on either store. What that code asks Next for (the cookies,
 * the headers, a page to draw again) and who is asking are answered here, from `answerNext()` until `putNextBack()`.
 */
type Answers = Record<string, unknown>;
/* Loaded here and not imported, because an import would run before graphs-stores.ts has answered for `server-only`. */
/* eslint-disable @typescript-eslint/no-require-imports */
const request = require("next/headers") as Answers;
const caches = require("next/cache") as Answers;
const auth = require("../lib/auth") as Answers;
const { loadPortfolioData } = require("../app/(app)/portfolio/load") as typeof import("../app/(app)/portfolio/load");
const { saveBuilderAction, savePortfolioAction } = require("../app/(app)/portfolio/actions") as typeof import("../app/(app)/portfolio/actions");
const { memorySnapshot, setPlanForDevelopment } = require("../lib/store") as typeof import("../lib/store");
/* eslint-enable @typescript-eslint/no-require-imports */

/** The browser's cookies, by name. */
export const jar = new Map<string, string>();
let asking: { id: string; email: string } | null = null;

/** Nobody is logged in from here on, until the next person signs in or a page is opened. */
export const logOut = () => void (asking = null);

const swaps: [Answers, string, unknown][] = [
  [request, "cookies", async () => ({ get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)! } : undefined) })],
  [request, "headers", async () => new Headers({ host: "localhost:3000" })],
  [caches, "revalidatePath", () => {}],
  [auth, "getCurrentUser", async () => asking],
];
const real = swaps.map(([from, name]) => from[name]);
const env = { ...process.env };
export const answerNext = () => swaps.forEach(([from, name, answer]) => (from[name] = answer));
export function putNextBack(): void {
  swaps.forEach(([from, name], i) => (from[name] = real[i]));
  for (const k of new Set([...Object.keys(process.env), ...Object.keys(env)])) {
    if (env[k] === undefined) delete process.env[k];
    else process.env[k] = env[k];
  }
}
/** Sets the server's own variables, or takes one away, until `putNextBack`. */
export function set(vars: Record<string, string | undefined>): void {
  for (const [k, v] of Object.entries(vars)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
}

export type Person = {
  plan?: Plan;
  /** The look as it is stored: null when they have never chosen one. */
  look?: string | null;
  /** The layout as it is stored, whatever is in it. */
  layout?: unknown;
  /** Their projects, in order: published ones, unless it says `draft`. */
  projects?: { title: string; draft?: boolean; hidden?: boolean; doc?: Partial<ExhbtDoc> }[];
  /** The place of the project with the star. */
  star?: number;
  /** The day the account was made. */
  made?: string;
  profile?: Partial<PortfolioProfile>;
  username?: string | null;
};

const THREE: Person["projects"] = ["Missed appointments", "Library footfall", "Open banking"].map((title) => ({ title }));
let people = 0;

/** A new person with this page, in this store, signed in. */
export async function signIn(which: Which, p: Person = {}) {
  const { store } = on(which);
  const email = `person${++people}-${which}@example.com`, userId = `dev-${email}`;
  const me = { id: userId, email };
  const { plan = "max", look = null, layout = null, projects = THREE!, star, made = "2026-10-01T09:00:00.000Z", username = `person${people}-${which}` } = p;
  asking = me;
  const inTables = which === "supabase";
  if (inTables) {
    tables.set("profiles", [...(tables.get("profiles") ?? []), { id: userId, email, username, created_at: made }]);
    if (plan !== "free") tables.set("subscriptions", [...(tables.get("subscriptions") ?? []), { user_id: userId, plan, status: "active", created_at: made }]);
  } else {
    if (username) await store.claimUsername(userId, username);
    setPlanForDevelopment(userId, plan);
  }
  await store.updatePortfolioProfile(userId, { name: "Maya Clarke", ...p.profile, themeId: look });
  const ids: string[] = [];
  for (const [i, { title, draft, hidden, doc }] of projects.entries()) {
    const full: ExhbtDoc = { ...emptyDoc(), title, ...doc };
    const id = await store.createExhbt(userId, full);
    ids.push(id);
    const live = { status: "published" as const, position: i };
    if (inTables) Object.assign(tables.get("exhbts")!.find((r) => r.id === id)!, { position: i, hidden_on_portfolio: hidden ?? false }, draft ? {} : { ...live, published_blocks: full, public_slug: `project-${i}`, published_at: made });
    else Object.assign(memorySnapshot()!.exhbts.get(id)!, { position: i, hiddenOnPortfolio: hidden ?? false }, draft ? {} : { ...live, published: full, slug: `project-${i}`, publishedAt: made });
  }
  const starred = star === undefined ? null : ids[star]!;
  const row = (): Record<string, unknown> => (inTables ? tables.get("profiles")!.find((r) => r.id === userId)! : (memorySnapshot()!.profiles.get(userId) as unknown as Record<string, unknown>));
  if (inTables) Object.assign(row(), { portfolio_layout: layout, featured_exhbt_id: starred });
  else {
    const { normaliseLayout } = await import("../lib/portfolio-layout");
    Object.assign(row(), { layout: normaliseLayout(layout), featuredExhbtId: starred, createdAt: made });
  }
  const again = () => {
    on(which);
    asking = me;
  };
  /** The save as the server gets it, over the wire as it is sent: a key set to undefined is not in it. */
  const send = (steps: boolean) => async (state: unknown) => {
    again();
    return (steps ? saveBuilderAction : savePortfolioAction)(JSON.parse(JSON.stringify(state)));
  };
  /** A window with this page open in it, by itself: it saves as the editors do, saying what it has changed (lib/portfolio-changes.ts). */
  const windowOn = (loaded: BuilderState, { steps = false } = {}) => {
    /** What becomes of a save: it lands and is answered, it lands and its answer is lost, or it never gets there. */
    let how: "answered" | "landed" | "lost" = "answered";
    const saving = savingChanges(loaded, async (state) => {
      if (how === "lost") throw new TypeError("Failed to fetch");
      const answer = await send(steps)(state);
      if (how === "landed") throw new TypeError("Failed to fetch");
      return answer;
    });
    const without = (what: "landed" | "lost") => async (state: BuilderState) => {
      how = what;
      await saving.save(state).then(() => Promise.reject(new Error("it was answered")), () => {});
      how = "answered";
    };
    return { saving, save: saving.save, answerLost: without("landed"), neverSent: without("lost") };
  };
  let last: ReturnType<typeof windowOn> | null = null;
  return {
    userId,
    username,
    ids,
    store,
    windowOn,
    /** One of their projects is published, or taken down. */
    async live(id: string, on: boolean) {
      if (on) await store.publishExhbt(id, userId, `project-${id.slice(0, 8)}`, { unchecked: true });
      else await store.unpublishExhbt(id, userId);
    },
    /** They change plan. */
    onPlan(to: Plan): void {
      if (!inTables) return setPlanForDevelopment(userId, to);
      Object.assign(tables.get("subscriptions")!.find((r) => r.user_id === userId)!, { plan: to, status: to === "free" ? "canceled" : "active" });
    },
    /** They are made an admin (the in-memory store). */
    makeAdmin(): void {
      const m = memorySnapshot()!;
      (m.admins ??= new Set()).add(userId);
    },
    /** What the server hands their browser when the page is opened. `steps`: the older step builder. */
    async open({ steps = false } = {}) {
      again();
      const data = await loadPortfolioData(userId, "localhost:3000", false, { editor: !steps });
      last = windowOn(data.builder.initial, { steps });
      return data;
    },
    /** The window opened last saves its page as it is now. */
    save: (state: BuilderState) => last!.save(state),
    /** A save that sends all of the page, as a window opened before saves said only what they changed. */
    saveAll: send(false),
    /** The mark on what is stored of the arrangement (lib/store.ts, `marked`), which only the database has. */
    mark: () => (row().portfolio_layout as { mark?: string } | null)?.mark,
    /** What is stored of the page now, as the database holds it but for that mark: the look, the layout, the star, the order and what is hidden. */
    stored() {
      const r = structuredClone(row());
      if (inTables && r.portfolio_layout) delete (r.portfolio_layout as { mark?: string }).mark;
      const list = inTables
        ? tables.get("exhbts")!.filter((e) => e.user_id === userId).map((e) => ({ id: e.id as string, position: e.position as number, hidden: e.hidden_on_portfolio as boolean }))
        : [...memorySnapshot()!.exhbts.values()].filter((e) => e.userId === userId).map((e) => ({ id: e.id, position: e.position, hidden: e.hiddenOnPortfolio }));
      list.sort((a, b) => a.position - b.position);
      return structuredClone({
        look: (inTables ? r.portfolio_theme : r.themeId) as string | null,
        layout: (inTables ? r.portfolio_layout : r.layout) as Record<string, unknown> | null,
        star: (inTables ? r.featured_exhbt_id : r.featuredExhbtId) as string | null,
        order: list.map((e) => e.id),
        hidden: list.filter((e) => e.hidden).map((e) => e.id),
        words: { name: r.name, headline: r.headline, bio: r.bio },
      });
    },
  };
}
export type SignedIn = Awaited<ReturnType<typeof signIn>>;
