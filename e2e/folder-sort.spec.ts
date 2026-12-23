import { expect, test } from "@playwright/test";
import JSZip from "jszip";
import { FolderProblem, handOut, openFolder } from "../lib/folder/client";
import { join, joinAll, leaveOut, makeProject, moveTo, prepare, putOnTop, sending, tick, type CountedFile } from "../lib/folder/edit";
// The page loads this when it needs it. Loaded here first, because Playwright only finds "@/" files for what a spec imports itself.
import "../lib/folder/engine";
import { nameParts } from "../lib/folder/names";
import { fromDrop, fromInput } from "../lib/folder/pick";
import { blank, factsOf, type Facts } from "../lib/folder/read";
import { samePerson, sortFacts } from "../lib/folder/sort";
import { asideByName, studyFolders } from "../lib/folder/tidy";
import type { LeftKind, Picked, Sorted } from "../lib/folder/types";
import { pickedFolder } from "./fixtures/folder/load";

/** How a folder is sorted into projects (spec section 5 of decision 0048's build), with no browser. What is read and sent is e2e/folder-read.spec.ts. */

const DAY = 864e5;
const OWNER = "Alex McNeil";
const sortOf = (files: Picked[], owner: string | null = OWNER, on: (done: number, total: number) => void = () => {}) => openFolder().sort(files, owner, on);
const picked = (path: string, text = "", modified = Date.parse("2025-03-01")): Picked => ({ path, file: new File([text], path.split("/").pop()!, { lastModified: modified }) });
/** A file as it would be known once read, without reading one. */
const seen = (path: string, more: Partial<Facts> = {}, id = 0): Facts => ({ ...blank({ id, path, file: new File(["x"], path.split("/").pop()!) }, new Set()), opened: true, length: more.text?.length ?? 0, modified: Date.parse("2025-03-01") + path.length * DAY, ...more });
const numbered = (list: Facts[]) => [...list].sort((a, b) => (a.path < b.path ? -1 : 1)).map((f, id) => ({ ...f, id }));
const say = (words: string) => `${words} `.repeat(40);

const names = (s: Sorted) => Object.fromEntries(s.piles.map((p) => [p.name, p.stacks.map((x) => x.map((id) => s.files[id]!.name))]));
const group = (s: Sorted, name: string): LeftKind | undefined => s.left.find((g) => g.ids.some((id) => s.files[id]!.name === name))?.kind;
const where = (s: Sorted) => [...s.piles.flatMap((p) => p.stacks.flat()), ...s.left.flatMap((g) => g.ids)].sort((a, b) => a - b);
const everyId = (s: Sorted) => s.files.map((_, i) => i);
const VERSIONS = ["small-planets-final.pdf", "small-planets-final.docx", "small-planets-v3.docx", "small-planets-draft2.docx", "small-planets-draft1.docx"];

test.describe("the approved picture's folder", () => {
  test("gives its four piles, with the newest version on top and 13 files left out", async () => {
    const told: number[][] = [];
    const s = await sortOf(pickedFolder("tidy"), OWNER, (done, total) => told.push([done, total]));
    expect(s.files).toHaveLength(24);
    expect(names(s)).toEqual({
      "Small planets": [VERSIONS],
      "Power demand": [["demand-forecast.ipynb"], ["hourly_demand.csv"]],
      "Volunteer rota": [["Handover notes.docx"], ["rota-feedback.csv"], ["rota.xlsx"]],
      "Galaxy distances": [["redshift-notebook.ipynb"]],
    });
    expect(s.piles.filter((p) => p.newestOnTop).map((p) => p.name)).toEqual(["Small planets"]);
    expect(s.left.map((g) => [g.kind, g.ids.length])).toEqual([["teaching", 8], ["papers", 5]]);
    expect(s.files[s.piles.find((p) => p.name === "Small planets")!.stacks[0]![0]!]!.title).toBe("Finding small planets in noisy starlight");
    // Files are counted as they are read, and the count ends at the number the page says.
    expect(told[0]).toEqual([0, 24]);
    expect(told.at(-1)).toEqual([24, 24]);
    // Where a file was is inside the folder, without the folder's own name, and an id is its place in the list.
    expect(s.files.every((f, i) => f.id === i && !f.path.startsWith("tidy"))).toBe(true);
  });

  test("the same files in another order give the same sort", async () => {
    const files = pickedFolder("tidy");
    const first = await sortOf(files);
    expect(await sortOf([...files].reverse())).toEqual(first);
    expect(await sortOf([...files.filter((_, i) => i % 3), ...files.filter((_, i) => i % 3 === 0)])).toEqual(first);
  });

  test("the reading stops when it is told to", async () => {
    const work = openFolder();
    const sort = work.sort(pickedFolder("tidy"), OWNER, (done) => done > 0 && work.stop());
    await expect(sort).rejects.toMatchObject({ name: "AbortError" });
    // And before it has begun.
    await expect(work.sort(pickedFolder("tidy"), OWNER, () => work.stop())).rejects.toMatchObject({ name: "AbortError" });
  });
});

test.describe("versions of one file", () => {
  const TEXT = say("the old mill turned slowly by a river bank while grain went in at one end and flour came out");
  /** Names and dates (in days) of versions of one essay, and the order they are stacked in. */
  const stack = async (files: [name: string, day: number][]) => {
    const s = await sortFacts(numbered(files.map(([n, day]) => seen(`Mill essay/${n}`, { text: TEXT, title: "How a mill works", modified: Date.parse("2025-01-01") + day * DAY }))), { owner: OWNER });
    expect(s.piles).toHaveLength(1);
    return { order: s.piles[0]!.stacks[0]!.map((id) => s.files[id]!.name), newest: s.piles[0]!.newestOnTop, stacks: s.piles[0]!.stacks.length };
  };

  test("a marker's copy is last, then the words, the dates, the PDF and the path", async () => {
    expect((await stack([["mill essay final feedback.docx", 9], ["mill essay draft.docx", 1]])).order).toEqual(["mill essay draft.docx", "mill essay final feedback.docx"]);
    expect((await stack([["mill essay old.docx", 9], ["mill essay draft 2.docx", 8], ["mill essay.docx", 7], ["mill essay v2.docx", 6], ["mill essay final.docx", 5], ["mill essay submitted.docx", 4]])).order).toEqual(
      ["submitted", "final", "v2", "", "draft 2", "old"].map((w) => `mill essay${w ? ` ${w}` : ""}.docx`),
    );
    expect((await stack([["mill essay v2.docx", 1], ["mill essay v10.docx", 0]])).order[0]).toBe("mill essay v10.docx");
    expect((await stack([["mill essay.docx", 1], ["mill_essay.docx", 5]])).order[0]).toBe("mill_essay.docx");
    expect((await stack([["mill essay final.docx", 3], ["mill essay final.pdf", 3]])).order[0]).toBe("mill essay final.pdf");
    expect((await stack([["mill_essay.docx", 3], ["mill essay.docx", 3]])).order[0]).toBe("mill essay.docx");
  });

  test("\"newest on top\" is said only when it is", async () => {
    expect((await stack([["mill essay final.docx", 5], ["mill essay draft.docx", 1]])).newest).toBe(true);
    // The word put an older file on top.
    expect(await stack([["mill essay final.docx", 1], ["mill essay draft.docx", 5]])).toMatchObject({ order: ["mill essay final.docx", "mill essay draft.docx"], newest: false });
    // Unzipped together: nobody can say.
    expect((await stack([["mill essay final.docx", 5], ["mill essay draft.docx", 5]])).newest).toBe(false);
  });

  test("the right one is on top whatever the dates", async () => {
    // As they were saved, all the same as after unzipping, and downloaded in an order that says nothing.
    for (const date of [null, () => 1.76e12, (i: number) => 1.76e12 + ((i * 7) % 5) * DAY]) {
      const files = pickedFolder("tidy").map((p, i) => (date ? { ...p, file: new File([p.file], p.file.name, { lastModified: date(i) }) } : p));
      const s = await sortOf(files);
      expect(names(s)["Small planets"]![0]![0]).toBe(VERSIONS[0]);
      expect(names(s)["Small planets"]![0]).toHaveLength(5);
    }
  });
});

test.describe("files never opened", () => {
  const OPENED = ["Patient safety essay.docx", "Patient safety.docx", "Reflection on patient-centred care.docx", "Private equity coursework.docx", "Private law.docx", "Prescription errors audit report.docx", "Prescription errors.docx", "Year 2/Finance/CW1 valuation.docx", "Year 2/Finance/valuation.xlsx", "Uni/Music/Composition 1.docx", "Finance2/FIN2001 essay.docx", "Year 3/Medical/Case study.docx", "invoice-ocr/ocr.ipynb", "invoice_ocr.ipynb", "receipt-reader/app.py", "passport_photo.py", "Student finance policy essay.docx", "Council tax reform dissertation.docx", "Council tax reform.docx", "Tenancy rights essay.docx", "Tenancy rights.docx", "Contract of employment essay.docx", "Visa application process case study.pptx", "Clinical case notes reflection.docx", "Personal finance app/budget.py", "Password security essay.docx", "Signed graphs project.pdf", "Invoice fraud report.docx", "Secret Cinema marketing report.pptx", "COMP2321/Games/level design.docx", "Finance/FIN2001 essay.docx", "Finance/workings.xlsx"];
  const PRIVATE: Record<string, string[]> = {
    personal: ["CV 2025.docx", "Cover letter Deloitte.docx", "payslip march.pdf", "tenancy agreement.pdf", "bank statement jan.pdf", "Jobs/Acme/answers.docx", "passport scan.pdf", "Student finance letter.pdf", "invoice 0032.pdf", "Invoice_Acme_March.pdf", "signed contract.pdf", "Private.docx", "Council tax bill.pdf", "passwords.txt", "My logins.docx", "secrets.py", "credentials.js", "recovery codes.pdf", "Offer letter.pdf", "Family/tree.docx", "Travel insurance certificate.pdf", "prescription.pdf", "Finance/payslip march.pdf", "Finance/budget 2024.xlsx", "Medical/GP letter.pdf", "Travel/itinerary.docx", "Music/playlist.txt"],
    people: ["Interview transcript 3.docx", "Dissertation interview transcripts.docx", "consent form signed.pdf", "participants list.xlsx", "patients.xlsx", "Patient records ward 4.docx", "patient experience survey.xlsx", "Interview 2.docx", "case notes.docx"],
    confidential: ["NDA Northgate.pdf", "CONFIDENTIAL pricing.pptx", "do not share.docx"],
  };
  const asideIn = (paths: string[]) => {
    const list = paths.map((path) => ({ path, name: nameParts(path).name, kind: blank({ id: 0, path, file: new File(["x"], "x") }, new Set()).kind }));
    const study = studyFolders(list);
    return list.map((f) => asideByName(f, study));
  };

  test("coursework about private things is opened, and private things aren't", () => {
    expect(OPENED).toHaveLength(32);
    expect(OPENED.filter((_, i) => asideIn(OPENED)[i])).toEqual([]);
    expect(Object.values(PRIVATE).flat()).toHaveLength(39);
    // Each on its own, so one file's name can't vouch for another's folder.
    for (const [kind, paths] of Object.entries(PRIVATE)) for (const path of paths) expect(asideIn([path]), path).toEqual([kind]);
  });

  test("they are listed, and nothing in them is read", async () => {
    const never = (path: string): Picked => {
      const file = new File(["x"], path.split("/").pop()!);
      const refuse = () => {
        throw new Error(`${path} was opened`);
      };
      return { path, file: Object.assign(file, { slice: refuse, arrayBuffer: refuse, stream: refuse, text: refuse }) };
    };
    // A numbered run of lectures and a publisher's file are settled by name too.
    const lectures = [1, 2, 3, 4].map((n) => never(`Uni/Lectures/Lecture ${n}.pdf`));
    const s = await sortOf([...Object.values(PRIVATE).flat().map(never), ...lectures, never("Uni/Reading/1-s2.0-S0000000000000000-main.pdf"), never("Uni/tide clock.ai"), never("IMG_2041.jpg")]);
    expect(s.files.filter((f) => f.state !== "ready").map((f) => f.name)).toEqual(["tide clock.ai"]);
    expect(s.left.map((g) => [g.kind, g.ids.length])).toEqual([["teaching", 4], ["papers", 1], ["personal", 27], ["people", 9], ["confidential", 3], ["pictures", 1], ["closed", 1]]);
  });

  test("a mark inside a file sets it aside, and a sentence with the word in it doesn't", async () => {
    const files = pickedFolder("marks");
    const s = await sortOf(files, "Sam Reed");
    const marked = Object.fromEntries(s.files.map((f) => [f.name, group(s, f.name) === "confidential"]));
    expect(marked).toEqual({ "body.docx": true, "footer.docx": true, "header.docx": true, "master.pptx": true, "plain.docx": false, "plain.pptx": false, "subject.docx": false });
  });

  test("junk is dropped and never counted", async () => {
    const s = await sortOf([picked("App/main.py", say("print('a small app that finds buses')\n")), picked("App/node_modules/x/index.js", "x"), picked("App/.git/config", "x"), picked("App/~$essay.docx", "x"), picked("App/Thumbs.db", "x"), picked("App/requirements.lock", "x"), picked("App/mystery.qqq", "x")]);
    expect(s.files.map((f) => f.name)).toEqual(["main.py"]);
  });
});

test.describe("whose file it is", () => {
  test("a file nobody can place is asked about, and a README beside the person's code goes with it", async () => {
    const s = await sortOf([
      picked("Bus times/app.py", `${say("print('next bus at the stop')\n")}`),
      picked("Bus times/README.md", `# Bus times\n${say("Shows when the next bus comes to a stop.")}`),
      picked("Bus times/thoughts.txt", say("a few loose lines about buses and stops and nothing else")),
    ]);
    expect(Object.values(names(s))).toEqual([[["README.md"], ["app.py"]]]);
    expect(group(s, "thoughts.txt")).toBe("unsure");
  });

  /** Someone changing career. A colleague who ran a training day must not turn every report they saved into lecture slides. */
  test("a colleague's files are saved under another name, never lectures", async () => {
    const by = (author: string, text: string): Partial<Facts> => ({ author, editor: author, text });
    const mine = `Depot layout report by Sam Reed. ${say("loading bays forklift routes picking times fell")}`;
    const folder = [
      seen("Work/Depot layout report.docx", by("Sam Reed", mine)),
      seen("Work/Depot layout report v2.docx", by("Sam Reed", `${mine}and errors`)),
      seen("Work/Route planning.xlsx", by("Sam Reed", "van stop miles")),
      seen("Work/Induction workshop.pptx", by("Jo Patel", `Welcome. ${say("fire exits lockers rota")}`)),
      seen("Work/Safety tutorial.pptx", by("Jo Patel", `Lifting. ${say("bend knees lift straight")}`)),
      seen("Work/Stock count September.docx", by("Jo Patel", say("pallets counted aisle shortage"))),
      seen("Work/Supplier review.docx", by("Jo Patel", say("supplier late deliveries penalties"))),
      seen("Work/Pricing 2025.docx", by("Lee Marsh", `Pricing 2025\nCommercial in confidence\n${say("margin per case")}`)),
    ];
    const s = await sortFacts(numbered(folder), { owner: "Sam Reed" });
    expect(names(s)).toEqual({ "Depot layout": [["Depot layout report v2.docx", "Depot layout report.docx"]] });
    expect(["Stock count September.docx", "Supplier review.docx", "Pricing 2025.docx", "Route planning.xlsx", "Induction workshop.pptx"].map((n) => group(s, n))).toEqual(["unsure", "unsure", "confidential", "unsure", "teaching"]);
    // More training files than documents: still only another name.
    const more = await sortFacts(numbered([...folder, seen("Work/Forklift handout.pdf", by("Jo Patel", say("forks mast load")))]), { owner: "Sam Reed" });
    expect(["Stock count September.docx", "Supplier review.docx", "Forklift handout.pdf"].map((n) => group(more, n))).toEqual(["others", "others", "teaching"]);
  });

  test("one person's name, however it was typed", () => {
    expect([samePerson("Shah, Mina", "Mina Shah"), samePerson("M Shah", "Mina Shah"), samePerson("Mina", "Mina Shah"), samePerson("", ""), samePerson("Jo Shah", "Mina Shah")]).toEqual([true, true, false, false, false]);
  });
});

test.describe("a file that won't open loses only itself", () => {
  const essay = picked("Work/Tide essay.docx");
  const zip = async (parts: Record<string, string>) => new JSZip().file("[Content_Types].xml", "<Types/>") && Object.entries(parts).reduce((z, [n, x]) => z.file(n, x), new JSZip()).generateAsync({ type: "arraybuffer", compression: "DEFLATE" });
  const word = (words: string) => zip({ "word/document.xml": `<w:document><w:body><w:p><w:r><w:t>${words}</w:t></w:r></w:p></w:body></w:document>` });
  const real = async (path: string, words = say("the tide comes in twice a day and the harbour fills")): Promise<Picked> => ({ path, file: new File([await word(words)], path.split("/").pop()!, { lastModified: essay.file.lastModified }) });

  test("each says why, and the rest are sorted", async () => {
    const away = new File(["x"], "in the cloud.docx");
    Object.assign(away, { slice: () => ({ arrayBuffer: () => Promise.reject(new DOMException("gone", "NotReadableError")) }) });
    const huge = Object.defineProperty(new File(["x"], "film notes.docx"), "size", { value: 101 * 1024 * 1024 });
    const s = await sortOf([
      await real("Work/Tide essay.docx"),
      picked("Work/empty.docx"),
      { path: "Work/locked.docx", file: new File([new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, ...new Array(600).fill(0)])], "locked.docx") },
      picked("Work/broken.docx", "this was never a Word file"),
      picked("Work/broken.pdf", "%PDF-1.7 and then nothing"),
      picked("Work/broken.ipynb", "{ not json"),
      { path: "Work/in the cloud.docx", file: away },
      { path: "Work/film notes.docx", file: huge },
      picked("Work/bundle.js", `/* @generated */ ${"a".repeat(3000)}`),
      picked("Work/old plan.ppt", "x"),
      picked("Work/plan.pages", "x"),
    ]);
    expect(Object.values(names(s))).toEqual([[["Tide essay.docx"]]]);
    expect(Object.fromEntries(s.files.map((f) => [f.name, f.state]))).toEqual({ "Tide essay.docx": "ready", "empty.docx": "empty", "locked.docx": "locked", "broken.docx": "closed", "broken.pdf": "closed", "broken.ipynb": "closed", "in the cloud.docx": "away", "film notes.docx": "too-big", "bundle.js": "made", "old plan.ppt": "closed", "plan.pages": "closed" });
    expect(s.left).toEqual([{ kind: "closed", ids: s.files.filter((f) => f.state !== "ready").map((f) => f.id) }]);
  });

  test("a PDF with no words is a scan, and one with a password is locked", async () => {
    const pdf = (body: string, trailer = "") => `%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 99 99]/Contents 4 0 R>>endobj\n4 0 obj<</Length ${body.length}>>stream\n${body}\nendstream endobj\ntrailer<</Root 1 0 R${trailer}>>\n%%EOF`;
    const at = (path: string, text: string) => factsOf({ id: 0, ...picked(path, text) }, new Set(), new Set());
    expect((await at("letter.pdf", pdf("0 0 9 9 re f"))).state).toBe("scan");
    const lock = `/Encrypt<</Filter/Standard/V 1/R 2/P -44/O<${"ab".repeat(32)}>/U<${"cd".repeat(32)}>>>/ID[<00><00>]`;
    expect((await at("report.pdf", pdf("0 0 9 9 re f", lock))).state).toBe("locked");
  });

  test("a Word file that swells past the cap is read quickly and no further", async () => {
    const bomb = await real("Bomb/Swelling essay.docx", "swell ".repeat(10_000_000));
    expect(bomb.file.size).toBeLessThan(400_000);
    const from = Date.now();
    const f = await factsOf({ id: 0, ...bomb }, new Set(), new Set());
    expect(Date.now() - from).toBeLessThan(1500);
    expect(f.length).toBeLessThan(400_000);
  });
});

test.describe("a folder that can't be sorted says which way", () => {
  const code = (files: Picked[]) => sortOf(files).then(() => "sorted", (e: FolderProblem) => [e.code, e.file]);
  test("too many files, only a zip, and nothing we read", async () => {
    const from = Date.now();
    expect(await code(Array.from({ length: 3001 }, (_, i) => picked(`Uni/a${i}.txt`)))).toEqual(["too-many", undefined]);
    expect(Date.now() - from).toBeLessThan(1500);
    // 3,000 of theirs and any amount of junk is not too many.
    expect(handOut([...Array.from({ length: 3000 }, (_, i) => picked(`Uni/a${i}.txt`)), ...Array.from({ length: 900 }, (_, i) => picked(`Uni/node_modules/a${i}.js`))]).files).toHaveLength(3000);
    expect(await code([picked("Uni/Projects.zip", "x"), picked("Uni/.DS_Store")])).toEqual(["zip", "Projects.zip"]);
    expect(await code([picked("Uni/film.mp4", "x"), picked("Uni/Projects.zip", "x")])).toEqual(["nothing", undefined]);
    expect(await code([picked("Uni/desktop.ini", "x")])).toEqual(["nothing", undefined]);
    expect(await code([])).toEqual(["nothing", undefined]);
  });

  test("files with nothing to draft from give no projects, and are all listed", async () => {
    const s = await sortOf([picked("IMG_1.jpg", "x"), picked("sums.csv", "a,b\n1,2"), picked("line.md", "# Only a line")]);
    expect(s.piles).toEqual([]);
    expect(where(s)).toEqual(everyId(s));
  });
});

test.describe("taking files from a drop", () => {
  const file = (name: string, broken = false) => ({ isFile: true, isDirectory: false, name, file: (ok: (f: File) => void, no: (e: Error) => void) => (broken ? no(new Error("gone")) : ok(new File(["x"], name))) });
  const folder = (name: string, kids: object[]) => ({ isFile: false, isDirectory: true, name, createReader: () => ({ at: 0, readEntries(ok: (e: object[]) => void) { ok(kids.slice(this.at, (this.at += 100))); } }) });
  const drop = (...entries: object[]) => fromDrop(entries.map((e) => ({ kind: "file", webkitGetAsEntry: () => e, getAsFile: () => null })) as unknown as DataTransferItemList);

  test("a folder that hands its entries over 100 at a time is read to its end", async () => {
    const many = await drop(folder("Uni", [...Array.from({ length: 250 }, (_, i) => file(`${i}.txt`)), folder("Deep", [file("last.txt")])]));
    expect(many).toHaveLength(251);
    expect(many.at(-1)!.path).toBe("Uni/Deep/last.txt");
  });

  test("it goes past node_modules, a file that won't come, and stops when there are too many", async () => {
    const got = await drop(folder("App", [folder("node_modules", [file("a.js")]), file("lost.docx", true), file("main.py")]), file("loose.txt"));
    expect(got.map((p) => p.path)).toEqual(["App/main.py", "loose.txt"]);
    expect((await drop(folder("Uni", Array.from({ length: 9000 }, (_, i) => file(`${i}.txt`))))).length).toBeLessThan(3200);
  });

  test("chosen with the box, a file keeps where it was", () => {
    const inside = Object.defineProperty(new File(["b"], "b.txt"), "webkitRelativePath", { value: "Projects/b.txt" });
    expect(handOut(fromInput([inside])).files[0]!.path).toBe("b.txt");
    // Files with no folder over them keep their names.
    expect(handOut(fromInput([new File(["a"], "a.txt")])).files[0]!.path).toBe("a.txt");
  });
});

test.describe("changing the sort", () => {
  let whole: Sorted;
  test.beforeAll(async () => {
    whole = await sortOf(pickedFolder("tidy"));
  });
  const pile = (s: Sorted, name: string) => s.piles.find((p) => p.name === name)!;
  const id = (s: Sorted, name: string) => s.files.find((f) => f.name === name)!.id;

  test("ticked when there is room for them all, and none when there isn't", () => {
    expect(prepare(whole, [], 4).piles.every((p) => p.ticked)).toBe(true);
    expect(prepare(whole, [], 3).piles.some((p) => p.ticked)).toBe(false);
    // More than twelve piles: the page doesn't choose, however much room there is.
    const many: Sorted = { ...whole, piles: Array.from({ length: 13 }, (_, i) => ({ ...whole.piles[0]!, id: `p${i}` })) };
    expect(prepare(many, [], 50).piles.some((p) => p.ticked)).toBe(false);
  });

  test("a project already on their exhbt is known by its main file's name and size, and isn't ticked", () => {
    const bytes = whole.files[id(whole, "Handover notes.docx")]!.size;
    const kept = prepare(whole, [{ name: "Handover-notes.docx", bytes }], 3);
    expect(kept.piles.map((p) => [p.name, p.already, p.ticked])).toEqual(whole.piles.map((p) => [p.name, p.name === "Volunteer rota", p.name !== "Volunteer rota"]));
    expect(tick(kept, pile(kept, "Volunteer rota").id, true).piles.every((p) => p.ticked)).toBe(true);
    expect(prepare(whole, [{ name: "Handover-notes.docx", bytes: bytes + 1 }], 4).piles.some((p) => p.already)).toBe(false);
    // An accent, and a name longer than storage keeps.
    const named = (name: string): Sorted => ({ files: [{ id: 0, path: name, name, size: 9, modified: 0, kind: "doc", state: "ready", title: null }], piles: [{ id: "a", name: "a", stacks: [[0]], ticked: false, newestOnTop: false, thin: false, already: false }], left: [] });
    const long = `${"a long & odd name ".repeat(12)}.docx`;
    const stored = (name: string) => name.normalize("NFKD").replace(/[^\w.-]+/g, "-").replace(/^[-.]+|-+$/g, "").slice(-80);
    for (const name of ["Étude (finale).docx", "My essay & notes.docx"]) expect(prepare(named(name), [{ name: stored(name), bytes: 9 }], 1).piles[0]!.already, name).toBe(true);
    expect(prepare(named(long), [{ name: stored(long), bytes: 9 }], 1).piles[0]!.already).toBe(true);
  });

  test("what a pile sends: the version on top, write-ups first, headings of data, ten code files", () => {
    const pdf = id(whole, "small-planets-final.pdf");
    expect(sending(whole, pile(whole, "Small planets").id)).toEqual({ words: [pdf], headings: [], copies: [pdf], figure: pdf });
    const rota = sending(whole, pile(whole, "Volunteer rota").id);
    expect([rota.words, rota.headings, rota.copies].map((x) => x.length)).toEqual([1, 2, 1]);
    const all = joinAll(whole, pile(whole, "Galaxy distances").id);
    expect(sending(all, all.piles[0]!.id).words.map((x) => whole.files[x]!.kind)).toEqual(["pdf", "doc", "notebook", "notebook"]);
    const files: CountedFile[] = [...Array.from({ length: 14 }, (_, i) => `c${i}.py`), "slides.odp", "old.doc", "scan.pdf", "fig.png"].map((name, i) => ({ id: i, path: name, name, size: 1, modified: i, kind: name.endsWith("py") ? "code" : name.endsWith("odp") ? "slides" : name.endsWith("png") ? "image" : name.endsWith("pdf") ? "pdf" : "doc", state: name === "scan.pdf" ? "scan" : "ready", title: null }));
    const code: Sorted = { files, piles: [{ id: "a", name: "a", stacks: files.map((f) => [f.id]), ticked: true, newestOnTop: false, thin: false, already: false }], left: [] };
    // Storage doesn't take .odp, neither has pages to look for a figure in, and the scan and the picture aren't sent.
    expect(sending(code, "a")).toEqual({ words: [14, 15, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9], headings: [], copies: [15], figure: null });
  });

  test("every change keeps every file, each in one place, and leaves the old sort as it was", () => {
    const s = prepare(whole, [], 4);
    const before = JSON.stringify(s);
    const [planets, power] = [pile(s, "Small planets"), pile(s, "Power demand")];
    const top = planets.stacks[0]![0]!;
    const older = planets.stacks[0]![2]!;
    const lectures = s.left.find((g) => g.kind === "teaching")!.ids.slice(0, 2);

    const up = putOnTop(s, older);
    expect(pile(up, "Small planets").stacks[0]!.slice(0, 2)).toEqual([older, top]);
    expect(pile(up, "Small planets").newestOnTop).toBe(false);
    // Moving the top file takes its older versions with it, and the empty pile goes. Moving an older one moves that one.
    const all = moveTo(s, [top], power.id);
    expect(all.piles.map((p) => p.name)).not.toContain("Small planets");
    expect(pile(all, "Power demand").stacks.at(-1)).toEqual(planets.stacks[0]);
    const one = moveTo(s, [older], power.id);
    expect([pile(one, "Small planets").stacks[0]!.length, pile(one, "Power demand").stacks.at(-1)]).toEqual([4, [older]]);
    // Lectures the person did write. Nobody opened them, so they count as enough to draft from.
    const mine = makeProject(s, lectures);
    expect(mine.piles.at(-1)).toMatchObject({ stacks: lectures.map((x) => [x]), ticked: true, thin: false });
    expect(new Set(makeProject(mine, [s.left[1]!.ids[0]!]).piles.map((p) => p.id)).size).toBe(mine.piles.length + 1);
    // A sheet and a report made one project: the report leads it and names it.
    const both = makeProject(s, [id(s, "hourly_demand.csv"), id(s, "Handover notes.docx")]);
    expect(both.piles.at(-1)).toMatchObject({ name: "Handover notes", stacks: [[id(s, "Handover notes.docx")], [id(s, "hourly_demand.csv")]] });
    const out = leaveOut(s, top);
    expect(out.left.at(-1)).toEqual({ kind: "yours", ids: planets.stacks[0] });
    // With its writing moved out, the pile keeps its name and can't be ticked. With it back, the writing leads again.
    const bare = moveTo(s, [id(s, "demand-forecast.ipynb")], planets.id);
    expect(pile(bare, "Power demand")).toMatchObject({ thin: true, ticked: false });
    expect(tick(bare, power.id, true)).toEqual(bare);
    const back = moveTo(bare, [id(s, "demand-forecast.ipynb")], power.id);
    expect(pile(back, "Power demand")).toMatchObject({ thin: false, stacks: power.stacks });
    const joined = join(s, planets.id, power.id);
    expect(joined.piles).toHaveLength(3);
    for (const next of [up, all, one, mine, both, out, bare, back, joined, joinAll(s, power.id), tick(s, power.id, false)]) expect(where(next)).toEqual(everyId(s));
    // Nothing to do gives the same sort back.
    for (const same of [moveTo(s, [top], planets.id), moveTo(s, [top], "none"), join(s, power.id, power.id), leaveOut(s, lectures[0]!)]) expect(same).toEqual(s);
    expect(JSON.stringify(s)).toBe(before);
  });

  test("a project made of one small file has too little writing", async () => {
    const s = await sortOf([picked("Uni/Mill/mill.py", say("print('grain')\n")), picked("Uni/todo.txt", "buy flour"), picked("Uni/Mill/mill notes.docx")]);
    const made = makeProject(s, [id(s, "todo.txt")]);
    expect(made.piles.at(-1)).toMatchObject({ thin: true, ticked: false });
  });
});
