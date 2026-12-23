import { expect, test } from "@playwright/test";
import { addExhbtView } from "../lib/add-exhbt";
import { emptyDoc, ExhbtDocSchema, publicDoc, text, type ExhbtDoc } from "../lib/exhbt/blocks";
import { onRecord } from "../lib/claim-once";
import { keepMarks, someMarked, stepNames, withMarks } from "../lib/exhbt/marks";
import { aiNumbers, leftToCheck, thingsLeft, tickNumbers } from "../lib/exhbt/numbers";
import { folderPickable, fromDrop, fromInput } from "../lib/folder/pick";
import { folderSwitchFor, getsChecks, type FolderFacts } from "../lib/folder/switch";

/** What the folder import's parts share (decision 0048), as plain functions. The sort, and every change to it, is e2e/folder-sort.spec.ts. The server's side is e2e/folder-server.spec.ts. */

test.describe("the switch", () => {
  const live: FolderFacts = { variable: undefined, production: true, phase2: true };
  test("off unless the variable says quiet or on, and off without Phase 2", () => {
    for (const variable of [undefined, "", "off", "ON", "true", "1", " on"]) expect(folderSwitchFor({ ...live, variable }), String(variable)).toBe("off");
    expect(folderSwitchFor({ ...live, variable: "quiet" })).toBe("quiet");
    expect(folderSwitchFor({ ...live, variable: "on" })).toBe("on");
    expect(folderSwitchFor({ ...live, variable: "on", phase2: false })).toBe("off");
  });

  test("the development cookie is never read in production", () => {
    expect(folderSwitchFor({ ...live, devCookie: "on" })).toBe("off");
    expect(folderSwitchFor({ ...live, variable: "on", devCookie: "off" })).toBe("on");
    expect(folderSwitchFor({ ...live, production: false, devCookie: "on" })).toBe("on");
    expect(folderSwitchFor({ ...live, production: false, variable: "on", devCookie: "junk" })).toBe("on");
  });

  test("which new drafts have more to check", () => {
    expect([getsChecks("off"), getsChecks("off", "folder"), getsChecks("quiet"), getsChecks("quiet", "folder"), getsChecks("on"), getsChecks("on", "folder")]).toEqual([false, false, false, true, true, true]);
  });

  test("the address opens the chooser until the switch is open, and nothing else moves", () => {
    expect(addExhbtView({ start: "folder" })).toBe("choose");
    expect(addExhbtView({ start: "folder" }, true)).toBe("folder");
    expect(addExhbtView({ start: "folder", into: "x" }, true)).toBe("draft");
    for (const open of [false, true]) expect([addExhbtView({}, open), addExhbtView({ start: "draft" }, open), addExhbtView({ start: "blank" }, open), addExhbtView({ start: "what" }, open)]).toEqual(["choose", "draft", "blank", "choose"]);
  });
});

test.describe("picking a folder", () => {
  const phone = (userAgent: string, touchPoints = 5) => folderPickable({ hasFolderInput: true, touch: true, userAgent, touchPoints });
  test("a laptop: where the browser has the property", () => {
    const chrome = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/100.0.0.0 Safari/537.36";
    expect(folderPickable({ hasFolderInput: true, touch: false, userAgent: chrome, touchPoints: 0 })).toBe(true);
    expect(folderPickable({ hasFolderInput: false, touch: false, userAgent: chrome, touchPoints: 0 })).toBe(false);
  });

  test("a phone: only the versions known to pick one", () => {
    const iphone = (v: string) => `Mozilla/5.0 (iPhone; CPU iPhone OS ${v} like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.4 Mobile/15E148 Safari/604.1`;
    expect([phone(iphone("18_3")), phone(iphone("18_4")), phone(iphone("26_0"))]).toEqual([false, true, true]);
    const ipad = (v: string) => `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/${v} Safari/605.1.15`;
    expect([phone(ipad("18.3")), phone(ipad("18.4")), phone(ipad("17.6"))]).toEqual([false, true, false]);
    // A trackpad on an iPad makes the pointer fine; it is still an iPad. A Mac has no touch points.
    expect(folderPickable({ hasFolderInput: true, touch: false, userAgent: ipad("17.6"), touchPoints: 5 })).toBe(false);
    expect(folderPickable({ hasFolderInput: true, touch: false, userAgent: ipad("17.6"), touchPoints: 0 })).toBe(true);
    const android = (rest: string) => `Mozilla/5.0 (Linux; Android 14; K) AppleWebKit/537.36 (KHTML, like Gecko) ${rest} Mobile Safari/537.36`;
    expect([phone(android("Chrome/131.0.0.0")), phone(android("Chrome/132.0.0.0"))]).toEqual([false, true]);
    // Samsung's own version decides, not the Chrome it is built on.
    expect([phone(android("SamsungBrowser/28.0 Chrome/140.0.0.0")), phone(android("SamsungBrowser/29.0 Chrome/140.0.0.0"))]).toEqual([false, true]);
    const firefox = (v: number) => `Mozilla/5.0 (Android 14; Mobile; rv:${v}.0) Gecko/${v}.0 Firefox/${v}.0`;
    expect([phone(firefox(141)), phone(firefox(142))]).toEqual([false, true]);
  });

  test("a file keeps where it was, or its name", () => {
    const loose = new File(["a"], "a.txt");
    const inside = Object.defineProperty(new File(["b"], "b.txt"), "webkitRelativePath", { value: "Projects/b.txt" });
    expect(fromInput([loose, inside]).map((p) => p.path)).toEqual(["a.txt", "Projects/b.txt"]);
  });
});

/** A project with three steps, one of its numbers in its title. */
const doc = (more: Partial<ExhbtDoc> = {}): ExhbtDoc => ({
  ...emptyDoc(),
  title: "Cut the wait by 14%",
  gap: text("Why did 212 people wait?"),
  flow: [{ step: "Asked" }, { step: "Timed" }, { step: "Shorter" }],
  sections: [{ id: "flow", kind: "flow" }, { id: "findings", kind: "findings", items: [text("The wait fell"), text("It stayed down")] }],
  ...more,
});

test.describe("group work", () => {
  test("some marked is some and not all", () => {
    const flow = (...mine: number[]) => withMarks(doc(), mine).flow;
    expect([someMarked(flow()), someMarked(flow(1)), someMarked(flow(0, 1, 2)), someMarked([])]).toEqual([false, true, false, false]);
    expect(flow(1)).toEqual([{ step: "Asked" }, { step: "Timed", mine: true }, { step: "Shorter" }]);
    // Unmarked again, the step is what it was: no key is left behind.
    expect(withMarks(withMarks(doc(), [1]), [])).toEqual(doc());
  });

  test("the words need a look once some steps are theirs, and only on a draft with checks", () => {
    expect(withMarks(doc(), [1]).checks).toBeUndefined();
    const some = withMarks(doc({ checks: { read: true } }), [1]);
    expect(some.checks).toEqual({ read: true, we: true });
    // Answered, then another step marked: not asked again. All marked is nobody else's work.
    const answered = { ...some, checks: { read: true as const } };
    expect(withMarks(answered, [1, 2]).checks).toEqual({ read: true });
    expect(withMarks(some, [0, 1, 2]).checks).toEqual({ read: true });
    expect(withMarks(some, []).checks).toEqual({ read: true });
  });

  test("the steps by name, and none when the flowchart is off the page", () => {
    expect(stepNames(doc())).toEqual(["Asked", "Timed", "Shorter"]);
    expect(stepNames(doc({ flowOff: true, sections: [] }))).toEqual([]);
  });
});

test.describe("what is left to check", () => {
  test("without checks, the list as it stands", () => {
    expect(thingsLeft(doc())).toEqual({ numbers: 0, read: false, we: false });
    expect(leftToCheck(doc({ unverified: ["14%", "99"] }))).toEqual(["14%", "99"]);
  });

  test("with checks, a number typed over leaves the list, and an entry that isn't a number stays", () => {
    const d = doc({ unverified: ["14%", "99", "a graph"], checks: { we: true } });
    expect(leftToCheck(d)).toEqual(["14%", "a graph"]);
    expect(thingsLeft(d)).toEqual({ numbers: 2, read: false, we: true });
    expect(thingsLeft(doc({ checks: { read: true } }))).toEqual({ numbers: 0, read: true, we: false });
  });

  test("ticked by value", () => {
    expect(tickNumbers(doc({ unverified: ["14,200", "212"] }), ["14200"]).unverified).toEqual(["212"]);
  });

  test("a new draft's list: the numbers that aren't in the files, and a quote that isn't there, once each", () => {
    const quote = [{ value: "212", sourceQuote: "nobody wrote this" }];
    expect(aiNumbers(doc(), quote, "We asked 212 people.")).toEqual({ toCheck: ["14%", "212"], notFound: ["14%", "212"], sources: [] });
    // With checks the found ones wait too, each with its line (numbers-to-check-rules.spec.ts has the rest).
    expect(aiNumbers(doc({ checks: {} }), quote, "We asked 212 people, and 14 waited.")).toEqual({ toCheck: ["212", "14%"], notFound: ["212"], sources: [{ value: "14%", quote: "We asked 212 people, and 14 waited." }] });
  });
});

test.describe("the two new keys on a project", () => {
  test("a project without them reads as it did, and a wrong value is no value", () => {
    const plain = JSON.parse(JSON.stringify(doc()));
    expect(JSON.stringify(ExhbtDocSchema.parse(plain))).toBe(JSON.stringify(doc()));
    const odd = ExhbtDocSchema.parse({ ...plain, checks: "yes", flow: [{ step: "Asked", mine: "me" }] });
    expect(JSON.parse(JSON.stringify(odd))).toEqual({ ...plain, flow: [{ step: "Asked" }] });
    const both = { ...plain, checks: { read: true, we: true }, flow: [{ step: "Asked", mine: true }] };
    expect(ExhbtDocSchema.parse(both)).toEqual(both);
  });

  test("what is left to check never goes in the live copy, and the marks do", () => {
    const live = publicDoc(withMarks(doc({ checks: { read: true } }), [1]));
    expect(live).not.toHaveProperty("checks");
    expect(live.flow.map((s) => s.mine ?? false)).toEqual([false, true, false]);
  });
});

test("an editor opened before the steps were marked can't wipe the marks, and one opened after can", () => {
  const before: ExhbtDoc = { ...emptyDoc(), flow: [{ step: "Asked people" }, { step: "Built it" }, { step: "Timed it" }], checks: {} };
  const stored: ExhbtDoc = { ...withMarks(before, [1]), checks: { we: true, marked: 5 } };
  const mine = (d: ExhbtDoc) => d.flow.flatMap((s) => (s.mine ? [s.step] : []));
  // It saves something else, and has renamed one step and put another in front.
  const typed = { ...before, title: "Waits", flow: [{ step: "Planned it" }, ...before.flow] };
  const saved = keepMarks(typed, stored);
  expect([saved.title, mine(saved), saved.checks]).toEqual(["Waits", ["Built it"], { we: true, marked: 5 }]);
  expect(mine(keepMarks({ ...before, flow: [{ step: "Asked people" }, { step: "Rebuilt it" }] }, stored))).toEqual([]);
  // "Done" on the words was pressed on the drafting page's copy: it isn't asked again.
  expect(keepMarks(before, { ...stored, checks: { marked: 5 } }).checks).toEqual({ marked: 5 });
  // Opened since, or marked in it as well: what it sends is what is stored.
  for (const sent of [{ ...before, checks: { marked: 5 } }, withMarks(before, [0]), { ...before, checks: undefined }]) expect(keepMarks(sent, stored)).toBe(sent);
  expect(keepMarks(typed, before)).toBe(typed);
});

test("a record that wasn't written is written once more, and never twice", async () => {
  const run = async (lands: number, read?: () => Promise<boolean>) => {
    let [tries, rows] = [0, 0];
    const got = await onRecord(async () => void (++tries >= lands && rows++), read ?? (async () => rows > 0));
    return [got, tries, rows];
  };
  expect(await run(1)).toEqual([true, 1, 1]);
  expect(await run(2)).toEqual([true, 2, 1]);
  expect(await run(9)).toEqual([false, 2, 0]);
  expect(await run(1, () => Promise.reject(new Error("away")))).toEqual([false, 1, 1]);
});

test("a dropped file the browser names and then won't open is taken as it was given", async () => {
  const file = new File(["x"], "Report.docx");
  const item = (entry: object | null) => ({ kind: "file", getAsFile: () => file, webkitGetAsEntry: () => entry });
  const drop = (...items: object[]) => fromDrop(items as unknown as DataTransferItemList).then((l) => l.map((p) => p.path));
  const shut = { isFile: true, name: "Report.docx", file: (_: unknown, no: (e: Error) => void) => no(new Error("no")) };
  const open = { isFile: true, name: "Report.docx", file: (done: (f: File) => void) => done(file) };
  const bare = { isDirectory: true, name: "Maths", createReader: () => ({ readEntries: (done: (l: []) => void) => done([]) }) };
  expect(await drop(item(null), item(shut), item(open), item(bare))).toEqual(["Report.docx", "Report.docx", "Report.docx"]);
});
