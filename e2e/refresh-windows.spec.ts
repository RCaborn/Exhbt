import { expect, test } from "@playwright/test";
import type { PortfolioData } from "../app/(app)/portfolio/load";
import type { BuilderState } from "../app/(app)/portfolio/steps";
import { wear } from "../components/portfolio-editor/tiles/first";
import { applyUndo, entryFor } from "../components/portfolio-editor/undo";
import type { Plan } from "../lib/entitlements";
import { themeFor } from "../lib/every-theme";
import { emptyDoc } from "../lib/exhbt/blocks";
import { LOOK_NOT_SAVED } from "../lib/plan-rules";
import { MOVED, putBackOn, savingChanges } from "../lib/portfolio-changes";
import { ALL_THEMES } from "../lib/portfolio-themes";
import { byName } from "../lib/refresh-back";
import { afterUndo, afterUse, dayBefore, goBack, UPDATES } from "../lib/updates";
import { STORES } from "./graphs-stores";
import { answerNext, jar, putNextBack, set, signIn, type Person, type SignedIn } from "./signed-in";

/*
 * One page open in two windows, saves whose answers were lost, and projects made, published, taken down and deleted
 * between a refresh and going back from it (decision 0055). No page is open: the server's own code reads and saves, on
 * both stores, and each window says what it has changed as the editors do (lib/portfolio-changes.ts).
 */

const ON = { EXHBT_REFRESH: "on", EXHBT_THEMES: "on", EXHBT_TILES: "on" };
test.beforeAll(answerNext);
test.afterAll(putNextBack);
test.beforeEach(() => {
  jar.clear();
  set(ON);
});

const DAY = UPDATES[0].from;
const themeOf = (id: string, data: PortfolioData) => [...data.builder.newThemes, ...ALL_THEMES].find((t) => t.id === id)!;
const pressUse = (s: BuilderState, look: string, data: PortfolioData) => afterUse(s, wear(s, themeOf(look, data), data), DAY);
/** A look picked by name in the Look menu. */
const pick = (s: BuilderState, look: string, data: PortfolioData) => byName(s, wear(s, themeOf(look, data), data));
const type = (s: BuilderState, headline: string): BuilderState => ({ ...s, profile: { ...s.profile, headline } });
const arrange = (s: BuilderState, now: Partial<BuilderState["arrangement"]>): BuilderState => ({ ...s, arrangement: { ...s.arrangement, ...now } });
const five = ["A", "B", "C", "D", "E"].map((title) => ({ title }));

/** The page as it is stored, each project by its letter. Without the refresh's note, which one that was never refreshed hasn't got. */
function drawn(p: SignedIn, letters: string) {
  const name = (id: string | null) => (id === null ? null : (letters[p.ids.indexOf(id)] ?? "+"));
  const { look, star, order, hidden, words, layout } = p.stored();
  const { refresh, hang, ...rest } = (layout ?? {}) as Record<string, unknown>;
  return { page: { look, star: name(star), order: order.map(name).join(""), hidden: hidden.map(name).sort().join(""), headline: words.headline, layout: rest }, hang, refresh };
}

for (const which of STORES) {
  test.describe(`in the ${which} store`, () => {
    /** Somebody with five projects, the third starred, and their page open in two windows. */
    const twoWindows = async (person: Person = {}) => {
      const p = await signIn(which, { look: "classic", projects: five, star: 2, ...person });
      const a = await p.open();
      const b = await p.open();
      return { p, a, b, was: a.builder.initial, first: p.windowOn(a.builder.initial), second: p.windowOn(b.builder.initial) };
    };

    /* ---------- Two windows ---------- */

    test("Use in one window, and a word in the other whichever comes first: the look, the star, the order and the tiles stay as Use left them", async () => {
      for (const wordFirst of [false, true]) {
        const { p, a, was, first, second } = await twoWindows();
        const used = pressUse(was, "plate", a);
        const steps = [() => first.save(used), () => second.save(type(was, "A word"))];
        for (const step of wordFirst ? steps.reverse() : steps) expect(await step()).toMatchObject({ ok: true });
        const now = drawn(p, "ABCDE");
        expect(now.page).toMatchObject({ look: "plate", star: null, order: "CABDE" });
        expect(now.refresh).toMatchObject({ said: "used", from: "classic", to: "plate" });
        expect(now.hang).toBeTruthy();
        // The words are the newest save's, as they always were.
        expect(now.page.headline).toBe(wordFirst ? null : "A word");
        // The first goes on: it still knows its way back.
        await first.save(goBack(used));
        expect(drawn(p, "ABCDE")).toMatchObject({ page: { look: "classic", star: "C", order: "ABCDE" }, hang: undefined, refresh: { said: "later" } });
      }
    });

    test("Go back to it in one window, and a word in the other: the page stays gone back", async () => {
      const { p, a, was } = await twoWindows();
      await p.save(pressUse(was, "plate", a));
      const phone = await p.open(), laptop = await p.open();
      const [one, two] = [p.windowOn(phone.builder.initial), p.windowOn(laptop.builder.initial)];
      expect(laptop.builder.initial.arrangement.themeId).toBe("plate");
      await one.save(goBack(phone.builder.initial));
      const home = drawn(p, "ABCDE");
      expect(home).toMatchObject({ page: { look: "classic", star: "C", order: "ABCDE" }, hang: undefined, refresh: { said: "later" } });
      await two.save(type(laptop.builder.initial, "A word"));
      expect(drawn(p, "ABCDE")).toEqual({ ...home, page: { ...home.page, headline: "A word" } });
      // It goes back too, from the page as it still has it. There is nothing left to do, and nothing goes wrong.
      await two.save(goBack(type(laptop.builder.initial, "A word")));
      expect(drawn(p, "ABCDE")).toEqual({ ...home, page: { ...home.page, headline: "A word" } });
    });

    test("gone back in one window, another new look used in the other: the page is the one that window shows, tiles and all, and its way back leads home", async () => {
      for (const star of [2, 0, undefined]) {
        const { p, a, was } = await twoWindows({ star });
        await p.save(was);
        const before = drawn(p, "ABCDE").page;
        await p.save(pressUse(was, "plate", a));
        const phone = await p.open(), laptop = await p.open();
        const [one, two] = [p.windowOn(phone.builder.initial), p.windowOn(laptop.builder.initial)];
        await one.save(goBack(phone.builder.initial));
        const shows = pressUse(laptop.builder.initial, "field", laptop);
        // It has no new tiles, star or order to say: it had them before.
        expect(two.saving.changed(shows)).toEqual(["themeId", "refresh"]);
        await two.save(shows);
        const now = (await p.open()).builder.initial.arrangement;
        const { refresh, ...rest } = shows.arrangement;
        expect(now).toMatchObject({ ...rest, refresh: { said: "used", from: "classic", to: "field", hung: (refresh as { hung: object }).hung } });
        await two.save(goBack(shows));
        expect(drawn(p, "ABCDE")).toEqual({ page: before, hang: undefined, refresh: { on: DAY, said: "later" } });
        // Sizes pulled in the first window since are kept, as anything it changed is.
        const again = await p.open();
        await p.save(pressUse(again.builder.initial, "plate", again));
        const first = await p.open(), second = await p.open();
        const sized = { size: { ...first.builder.initial.arrangement.hang!.size, [p.ids[1]!]: 1 as const }, shows: {} };
        await p.windowOn(first.builder.initial).save(arrange(first.builder.initial, { hang: sized }));
        await p.windowOn(second.builder.initial).save(pressUse(second.builder.initial, "field", second));
        expect((await p.open()).builder.initial.arrangement).toMatchObject({ themeId: "field", hang: sized });
      }
    });

    test("gone back in one window, another look picked by name in the other: the refresh that look stands on is there again, and one stored since is left alone", async () => {
      const { p, a, was } = await twoWindows();
      await p.save(was);
      const before = drawn(p, "ABCDE").page;
      await p.save(pressUse(was, "plate", a));
      const phone = await p.open(), laptop = await p.open();
      const [one, two] = [p.windowOn(phone.builder.initial), p.windowOn(laptop.builder.initial)];
      const home = goBack(phone.builder.initial);
      await one.save(home);
      const shows = pick(laptop.builder.initial, "field", laptop);
      expect(two.saving.changed(shows)).toEqual(["themeId"]);
      await two.save(shows);
      expect((await p.open()).builder.initial.arrangement).toEqual(shows.arrangement);
      await two.save(goBack(shows));
      expect(drawn(p, "ABCDE")).toEqual({ page: before, hang: undefined, refresh: { on: DAY, said: "later" } });

      // The projects are in the order that window shows, one it has moved itself included.
      await p.save(pressUse(was, "plate", a));
      const [left, right] = [await p.open(), await p.open()];
      const moving = p.windowOn(right.builder.initial);
      const [o1, o2, ...others] = right.builder.initial.arrangement.order;
      const moved = arrange(right.builder.initial, { order: [o2!, o1!, ...others] });
      await moving.save(moved);
      await p.windowOn(left.builder.initial).save(goBack(left.builder.initial));
      const next = pick(moved, "field", right);
      await moving.save(next);
      expect((await p.open()).builder.initial.arrangement).toEqual(next.arrangement);
      await p.save(was);

      // Another star, and refreshed again, while a third window still has the first refresh.
      await p.save(pressUse(was, "plate", a));
      const third = await p.open();
      await p.save(goBack(third.builder.initial));
      const starred = arrange(home, { featured: p.ids[3]! });
      await p.save(starred);
      await p.save(pressUse(starred, "plate", phone));
      const { refresh } = p.stored().layout as { refresh: object };
      await p.windowOn(third.builder.initial).save(pick(third.builder.initial, "field", third));
      expect(p.stored()).toMatchObject({ look: "field", layout: { refresh } });
    });

    test("tiles hung in one window and undone there, a new look used in another that had them, by Use or by name: the look goes on with them", async () => {
      for (const put of [pressUse, pick]) {
        const { p, a, was, first } = await twoWindows({ star: undefined });
        const hung = pick(was, "field", a);
        await first.save(hung);
        const other = await p.open();
        await first.save(applyUndo(hung, entryFor("the look", was, hung)!));
        expect(drawn(p, "ABCDE")).toMatchObject({ page: { look: "classic" }, hang: undefined });
        await p.windowOn(other.builder.initial).save(put(other.builder.initial, "plate", other));
        expect((await p.open()).builder.initial.arrangement).toMatchObject({ themeId: "plate", hang: hung.arrangement.hang });
      }
    });

    test("a look picked by hand, a star given, tiles sized or the projects reordered in one window outlive a word in the other", async () => {
      const { p, was, first, second } = await twoWindows({ star: undefined, layout: { v: 1, slots: [], tiles: {}, header: {}, hang: { size: {}, shows: {} } } });
      const [a, b, c, d, e] = p.ids as [string, string, string, string, string];
      let mine = was, theirs = was, n = 0;
      for (const change of [{ themeId: "mono" }, { featured: d }, { order: [e, d, c, b, a] }, { hang: { size: { [a]: 4 as const }, shows: {} } }]) {
        await first.save((mine = arrange(mine, change)));
        const before = p.stored();
        await second.save((theirs = type(theirs, `Word ${++n}`)));
        expect(p.stored(), Object.keys(change)[0]).toEqual({ ...before, words: { ...before.words, headline: `Word ${n}` } });
      }
      expect(p.stored()).toMatchObject({ look: "mono", star: d, order: [e, d, c, b, a], layout: { hang: { size: { [a]: 4 } } } });
      // The switch has nothing to do with it.
      set({ EXHBT_REFRESH: undefined });
      await first.save((mine = arrange(mine, { themeId: "notebook", featured: null })));
      await second.save(type(theirs, "The last word"));
      expect(p.stored()).toMatchObject({ look: "notebook", star: null, words: { headline: "The last word" } });
    });

    test("two windows that change the same thing: the last one wins, and only of that thing", async () => {
      const { p, was, first, second } = await twoWindows();
      const [a, b, c, d, e] = p.ids as [string, string, string, string, string];
      await first.save(arrange(was, { order: [b, a, c, d, e], themeId: "mono" }));
      await second.save(arrange(was, { order: [a, b, c, e, d], featured: a }));
      expect(p.stored()).toMatchObject({ look: "mono", order: [a, b, c, e, d], star: a });
      await first.save(arrange(was, { order: [e, b, a, c, d], themeId: "mono" }));
      expect(p.stored()).toMatchObject({ look: "mono", order: [e, b, a, c, d], star: a });
    });

    test("a window that hides the project another has starred takes the star off it, and no other hiding does", async () => {
      const { p, was, first, second } = await twoWindows({ star: undefined });
      await first.save(arrange(was, { featured: p.ids[3]! }));
      await second.save(arrange(was, { hidden: [p.ids[0]!] }));
      expect(p.stored()).toMatchObject({ star: p.ids[3], hidden: [p.ids[0]] });
      await second.save(arrange(was, { hidden: [p.ids[3]!] }));
      expect(p.stored()).toMatchObject({ star: null, hidden: [p.ids[3]] });
    });

    test("a project made since goes on the end, whether the window sends an order or none", async () => {
      const { p, was, first } = await twoWindows();
      const made = await p.store.createExhbt(p.userId, { ...emptyDoc(), title: "New" });
      await p.live(made, true);
      await first.save(type(was, "A word"));
      expect(drawn(p, "ABCDE").page).toMatchObject({ order: "ABCDE+", headline: "A word" });
      await first.save(arrange(was, { order: [...p.ids].reverse() }));
      expect(drawn(p, "ABCDE").page.order).toBe("EDCBA+");
    });

    test("a plan that got smaller meanwhile: a word costs them nothing they had, and the star and the look are there when the plan is", async () => {
      for (const to of ["premium", "free"] as Plan[]) {
        const { p, first, was } = await twoWindows({ star: 4, look: "mono", plan: "max" });
        await first.save(was);
        const before = p.stored();
        p.onPlan(to);
        await first.save(type(was, "Typed in the window from before"));
        expect(p.stored()).toMatchObject({ look: "mono", star: p.ids[4], order: before.order });
        const later = await p.open();
        await p.save(type(later.builder.initial, "Typed in a new one"));
        expect(p.stored()).toEqual({ ...before, words: { ...before.words, headline: "Typed in a new one" } });
        p.onPlan("max");
        expect((await p.open()).builder.initial.arrangement).toMatchObject({ themeId: "mono", featured: p.ids[4] });
      }
    });

    test("the older step builder says only what it has changed as well", async () => {
      const { p, a, was } = await twoWindows();
      const steps = (await p.open({ steps: true })).builder.initial;
      const old = p.windowOn(steps, { steps: true });
      await p.windowOn(was).save(pressUse(was, "plate", a));
      const used = p.stored();
      expect(await old.save(type(steps, "In the steps"))).toMatchObject({ ok: true });
      expect(p.stored()).toEqual({ ...used, words: { ...used.words, headline: "In the steps" } });
      await old.save(arrange(steps, { themeId: "mono" }));
      expect(p.stored()).toEqual({ ...used, look: "mono" });
    });

    test("a window opened before the release sends all it has with every save, and all of it is taken as it was", async () => {
      const { p, a, was } = await twoWindows();
      const all = arrange(was, {});
      delete all.arrangement.refresh;
      delete all.arrangement.hang;
      await p.save(pressUse(was, "plate", a));
      const used = p.stored();
      expect(await p.saveAll(type(all, "From before"))).toMatchObject({ ok: true });
      // Its look, its star and its order go on, as they always have. The tiles and the note are nothing it knows of.
      expect(p.stored()).toEqual({ ...used, look: "classic", star: p.ids[2], order: p.ids, words: { ...used.words, headline: "From before" } });
      expect(dayBefore((await p.open()).builder.initial.arrangement)).toBeNull();
    });

    /* ---------- Saves whose answers were lost ---------- */

    test("a save that never got there goes again whole with the next one", async () => {
      const { p, a, was, first } = await twoWindows();
      const before = p.stored();
      const used = pressUse(was, "plate", a);
      await first.neverSent(used);
      expect(first.saving.lost()).toBe(true);
      expect(p.stored()).toEqual(before);
      await first.save(type(used, "And a word"));
      expect(first.saving.lost()).toBe(false);
      expect(drawn(p, "ABCDE")).toMatchObject({ page: { look: "plate", star: null, order: "CABDE", headline: "And a word" }, refresh: { from: "classic", star: { id: p.ids[2] } } });
    });

    test("a Use whose answer was lost, then Undo: the page is as it was, whether that Use landed or not", async () => {
      for (const how of ["answerLost", "neverSent"] as const) {
        const { p, a, was, first } = await twoWindows();
        await first.save(was);
        const before = p.stored();
        const used = pressUse(was, "plate", a);
        await first[how](used);
        expect(p.stored().look, how).toBe(how === "answerLost" ? "plate" : "classic");
        // The page they see is the one the server last confirmed, and it still has to be said.
        const undone = afterUndo(used, was);
        expect(undone.arrangement).toEqual(was.arrangement);
        expect(first.saving.changed(undone).sort()).toEqual([...MOVED].sort());
        expect(await first.save(undone)).toMatchObject({ ok: true });
        expect(p.stored(), how).toEqual(before);
        // Confirmed, there is nothing left to say again.
        expect(first.saving.changed(undone)).toEqual([]);
      }
    });

    test("going back, its answer lost and sent again, is one going back, though another look has been picked meanwhile", async () => {
      for (const how of ["answerLost", "neverSent"] as const) {
        const { p, a, was } = await twoWindows();
        await p.save(pressUse(was, "plate", a));
        const again = (await p.open()).builder.initial;
        const mine = p.windowOn(again);
        const home = goBack(again);
        await mine[how](home);
        await mine.save(home);
        expect(drawn(p, "ABCDE"), how).toMatchObject({ page: { look: "classic", star: "C", order: "ABCDE" }, hang: undefined, refresh: { said: "later" } });
        await mine.neverSent(home);
        await mine.save(arrange(home, { themeId: "mono" }));
        expect(p.stored().look).toBe("mono");
      }
    });

    test("a refusal is known to have changed nothing, and a look kept as it was is known too", async () => {
      const { p, a, was, first } = await twoWindows({ plan: "free", star: 0 });
      await first.save(was);
      expect(await first.save(pressUse(was, "gallery", a))).toMatchObject({ ok: false });
      expect(first.saving.lost()).toBe(false);
      set({ EXHBT_THEMES: undefined });
      const used = pressUse(was, "exhbt2", a);
      const before = p.stored();
      expect(await first.save(used)).toMatchObject({ ok: true, note: LOOK_NOT_SAVED });
      expect(first.saving.lost()).toBe(false);
      expect(p.stored()).toEqual(before);
      // It is sent again with the next, so the look goes on as soon as it can.
      set(ON);
      await first.save(type(used, "A word"));
      expect(p.stored()).toMatchObject({ look: "exhbt2", star: null, words: { headline: "A word" } });
      // After a save whose answer was lost, a refusal leaves it as unknown as it was.
      await first.answerLost(type(used, "Another"));
      expect(await first.save(arrange(used, { themeId: "gallery" }))).toMatchObject({ ok: false });
      expect(first.saving.lost()).toBe(true);
    });

    /* ---------- Words kept in the browser ---------- */

    test("words kept in this browser go back on the page without the look, the star or the order another window has changed since", async () => {
      const { p, a, was, first, second } = await twoWindows();
      const [, b] = p.ids as [string, string];
      const kept = arrange(type(was, "Kept"), { featured: b });
      const changed = first.saving.changed(kept);
      expect(changed).toEqual(["featured"]);
      await second.save(pressUse(was, "plate", a));
      const now = (await p.open()).builder.initial;
      const back = putBackOn(now, kept, changed);
      expect(back.arrangement).toEqual({ ...now.arrangement, featured: b });
      await p.save(back);
      expect(drawn(p, "ABCDE")).toMatchObject({ page: { look: "plate", star: "B", order: "CABDE", headline: "Kept" }, refresh: { from: "classic" } });
      // A copy kept before there was a list goes back whole, as it did.
      expect(putBackOn(now, kept, undefined)).toBe(kept);
      // What the window had changed and not heard of goes back too.
      const lost = p.windowOn(was);
      const used = pressUse(was, "field", a);
      await lost.neverSent(used);
      const undone = afterUndo(used, was);
      expect(putBackOn(now, undone, lost.saving.changed(undone)).arrangement).toMatchObject({ themeId: "classic", featured: p.ids[2], order: p.ids, refresh: null });
    });

    /* ---------- Going back ---------- */

    test("the look they came from, picked by name, brings the star, the order and the tiles back with it", async () => {
      const { p, a, was } = await twoWindows();
      const before = drawn(p, "ABCDE").page;
      await p.save(pressUse(was, "plate", a));
      const later = await p.open();
      const picked = pick(later.builder.initial, "classic", later);
      expect(picked).toEqual(goBack(later.builder.initial));
      await p.save(picked);
      expect(drawn(p, "ABCDE")).toMatchObject({ page: { look: before.look, star: "C", order: "ABCDE" }, hang: undefined, refresh: { said: "later" } });
      // Any other look is only that, and so is this one once they are back.
      const data = await p.open();
      await p.save(pressUse(data.builder.initial, "plate", data));
      const used = await p.open();
      for (const look of ["mono", "field"]) expect(pick(used.builder.initial, look, used).arrangement).toEqual({ ...used.builder.initial.arrangement, themeId: look });
      // From a look tried on top by hand as well.
      const byHand = pick(used.builder.initial, "mono", used);
      expect(pick(byHand, "classic", used).arrangement).toMatchObject({ themeId: "classic", featured: p.ids[2], hang: null, order: p.ids });
    });

    test("going back and then picking another look before it is saved stores the one the window shows", async () => {
      // A look only a paid plan has, which Free draws as the plain Exhbt.
      const paid = ALL_THEMES.find((t) => themeFor({ themeId: t.id }, "free").id !== t.id)!.id;
      const asFree = themeFor({ themeId: paid }, "free").id;
      const { p, a, was } = await twoWindows({ look: paid });
      for (const look of [asFree, "classic", "mono", "field"]) {
        await p.save(arrange(was, { themeId: paid }));
        await p.save(pressUse(was, "plate", a));
        const now = (await p.open()).builder.initial;
        await p.save(arrange(goBack(now), { themeId: look }));
        expect(p.stored().look, look).toBe(look);
        expect((await p.open()).builder.initial.arrangement.themeId, look).toBe(look);
        await p.save(was);
      }
      // Taken back again before it is saved, the refresh is as it was.
      await p.save(pressUse(was, "plate", a));
      const there = await p.open();
      const now = there.builder.initial;
      const stored = p.stored();
      const home = goBack(now);
      await p.save(applyUndo(home, entryFor("went back", now, home)!));
      expect(p.stored()).toEqual(stored);
    });

    /* ---------- Histories ---------- */

    type Op = "hide" | "show" | "type" | "add" | "delete" | "publish" | "unpublish" | "field" | "resize";
    /**
     * Runs one history twice, with a refresh before it that is gone back from after it, and without, and gives both pages.
     * They differ in one thing by design. Hiding the project with the star takes the star off, and a refreshed page has no
     * star to take off: once that project is shown again, going back gives it the star it had before the refresh.
     */
    const both = async (person: Person, ops: readonly (readonly [Op, number])[], undo = false) => {
      const letters = "ABCDEFGH".slice(0, person.projects!.length);
      let hidStar = false;
      const run = async (refresh: boolean) => {
        const p = await signIn(which, person);
        const start = await p.open();
        const was = start.builder.initial;
        await p.save(was);
        if (refresh) await p.save(pressUse(was, "plate", start));
        const gone = new Set<string>();
        for (const [op, i] of ops) {
          const id = p.ids[i]!;
          if (op === "add") await p.live(await p.store.createExhbt(p.userId, { ...emptyDoc(), title: "New" }), true);
          if (gone.has(id)) continue;
          if (op === "delete") {
            gone.add(id);
            await p.store.deleteExhbt(id, p.userId);
          }
          if (op === "publish" || op === "unpublish") await p.live(id, op === "publish");
          const data = await p.open();
          const now = data.builder.initial;
          const { order, hidden, featured, hang, themeId } = now.arrangement;
          if (op === "type") await p.save(type(now, `Word ${i}`));
          if (!order.includes(id)) continue;
          if (op === "hide" && featured === id) hidStar = true;
          if (op === "hide") await p.save(arrange(now, { hidden: [...new Set([...hidden, id])], featured: featured === id ? null : featured }));
          if (op === "show") await p.save(arrange(now, { hidden: hidden.filter((h) => h !== id) }));
          if (refresh && op === "field" && themeId !== "field") await p.save(pressUse(now, "field", data));
          if (refresh && op === "resize" && hang) await p.save(arrange(now, { hang: { ...hang, size: { ...hang.size, [id]: 1 } } }));
        }
        const last = (await p.open()).builder.initial;
        expect(await p.save(!refresh ? last : undo ? afterUndo(last, was) : goBack(last))).toMatchObject({ ok: true });
        const { page, hang } = drawn(p, letters);
        const its = letters[person.star ?? -1];
        if (!refresh && hidStar && its && page.order.includes(its) && !page.hidden.includes(its)) page.star = its;
        // Sizes they pulled by hand stay on the page, which the other one never had.
        return { ...page, hang: ops.some(([op]) => op === "resize") ? undefined : hang };
      };
      return { never: await run(false), back: await run(true) };
    };

    const DRAFT = (title: string) => ({ title, draft: true });
    const NAMED: [string, Person, [Op, number][], string][] = [
      ["one before it deleted", { projects: five, star: 2 }, [["delete", 0]], "BCDE"],
      ["the one just before it deleted", { projects: five, star: 2 }, [["delete", 1]], "ACDE"],
      ["one after it deleted", { projects: five, star: 2 }, [["delete", 4]], "ABCD"],
      ["all before it deleted", { projects: five, star: 2 }, [["delete", 0], ["delete", 1]], "CDE"],
      ["the starred one deleted", { projects: five, star: 2 }, [["delete", 2]], "ABDE"],
      ["one before it taken down", { projects: five, star: 3 }, [["unpublish", 1]], "ABCDE"],
      ["one before it taken down and published again", { projects: five, star: 3 }, [["unpublish", 1], ["type", 1], ["publish", 1]], "ABCDE"],
      ["the starred one taken down", { projects: five, star: 3 }, [["unpublish", 3]], "ABCDE"],
      ["the starred one taken down and published again", { projects: five, star: 3 }, [["unpublish", 3], ["type", 3], ["publish", 3]], "ABCDE"],
      ["a draft before it published", { projects: [{ title: "A" }, DRAFT("B"), { title: "C" }, { title: "D" }, { title: "E" }], star: 3 }, [["publish", 1]], "ABCDE"],
      ["a draft at the front published", { projects: [DRAFT("A"), { title: "B" }, { title: "C" }, { title: "D" }], star: 2 }, [["publish", 0]], "ABCD"],
      ["a draft published and the one before it deleted", { projects: [{ title: "A" }, DRAFT("B"), { title: "C" }, { title: "D" }], star: 3 }, [["publish", 1], ["delete", 0]], "BCD"],
      ["one made since", { projects: five, star: 4 }, [["add", 0], ["delete", 3]], "ABCE+"],
      ["a hidden one before it shown, and another deleted", { projects: [{ title: "A" }, { title: "B", hidden: true }, { title: "C" }, { title: "D" }], star: 3 }, [["show", 1], ["delete", 0]], "BCD"],
    ];
    for (const [name, person, ops, order] of NAMED) {
      test(`${name} since the refresh: going back is the page that was never refreshed`, async () => {
        for (const undo of [false, true]) {
          const { never, back } = await both({ look: "classic", ...person }, ops, undo);
          expect(back, undo ? "Undo" : "Go back to it").toEqual(never);
          expect(back.order).toBe(order);
        }
      });
    }

    test("four hundred made-up histories each end as the page that was never refreshed", async () => {
      test.setTimeout(400_000);
      let seed = which === "memory" ? 7 : 11;
      const roll = (n: number) => {
        seed = (seed + 0x6d2b79f5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) % n;
      };
      const OPS: Op[] = ["hide", "show", "type", "add", "delete", "publish", "unpublish", "field", "resize"];
      const wrong: string[] = [];
      let ran = 0;
      while (ran < 400) {
        const projects = Array.from({ length: 2 + roll(5) }, (_, i) => ({ title: "ABCDEFGH"[i]!, draft: roll(5) === 0, hidden: roll(4) === 0 }));
        const can = projects.flatMap((q, i) => (q.draft || q.hidden ? [] : [i]));
        if (!can.length) continue;
        const person: Person = { projects, look: [null, "exhbt", "classic", "mono"][roll(4)]!, ...(roll(4) === 0 ? {} : { star: can[roll(can.length)]! }) };
        const ops = Array.from({ length: roll(5) }, () => [OPS[roll(OPS.length)]!, roll(projects.length)] as const);
        const { never, back } = await both(person, ops);
        if (JSON.stringify(never) !== JSON.stringify(back)) wrong.push(JSON.stringify({ person, ops, never, back }));
        ran++;
      }
      expect(wrong.slice(0, 5), `${wrong.length} of ${ran}`).toEqual([]);
    });
  });
}

/* ---------- What a save says ---------- */

test("a window says of the five things only the ones it has changed, and one never heard of is never taken away", async () => {
  const p = await signIn("memory", { look: "classic", projects: five, star: 2 });
  const data = await p.open();
  const was = data.builder.initial;
  const sent: Record<string, unknown>[] = [];
  const mine = savingChanges(was, async (s) => (sent.push(s.arrangement), { ok: true as const }));
  const said = async (s: BuilderState) => {
    await mine.save(s);
    const now = sent.at(-1)!;
    return Object.keys(now).filter((k) => (MOVED as readonly string[]).includes(k) || k === "back").sort();
  };
  expect(await said(type(was, "A word"))).toEqual([]);
  // The rest of the page goes with every save, as it did.
  expect(Object.keys(sent[0]!).sort()).toEqual(["aim", "header", "hidden", "sections", "tiles"]);
  const used = pressUse(was, "plate", data);
  expect(await said(used)).toEqual(["featured", "hang", "order", "refresh", "themeId"]);
  expect(await said(type(used, "A word"))).toEqual([]);
  expect(await said(goBack(used))).toEqual(["back", "featured", "hang", "order", "refresh", "themeId"]);
  expect(await said(arrange(goBack(used), { themeId: "mono" }))).toEqual(["themeId"]);
  // The same sizes in another order are no change.
  const size = used.arrangement.hang!.size;
  await said(used);
  expect(await said(arrange(used, { hang: { shows: {}, size: Object.fromEntries(Object.entries(size).reverse()) } }))).toEqual([]);
  // "None" from a window that never knew of any is nothing said.
  const unaware = arrange(was, {});
  delete unaware.arrangement.refresh;
  delete unaware.arrangement.hang;
  const other = savingChanges(unaware, async (s) => (sent.push(s.arrangement), { ok: true as const }));
  await other.save(arrange(unaware, { refresh: null, hang: null }));
  expect(Object.keys(sent.at(-1)!)).not.toContain("refresh");
  expect(Object.keys(sent.at(-1)!)).not.toContain("hang");
});

test("a save that can't have reached anything, because the site was updated, leaves nothing unknown", async () => {
  const p = await signIn("memory", { look: "classic" });
  const was = (await p.open()).builder.initial;
  const gone = new Error("no such action");
  const mine = savingChanges(was, async () => Promise.reject<{ ok: true }>(gone), (e) => e === gone);
  await expect(mine.save(arrange(was, { themeId: "mono" }))).rejects.toBe(gone);
  expect(mine.lost()).toBe(false);
  expect(mine.changed(was)).toEqual([]);
});
