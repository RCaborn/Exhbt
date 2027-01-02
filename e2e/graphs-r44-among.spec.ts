import { test } from "@playwright/test";
import { is } from "./graphs";
import { among } from "../lib/graphs/asked-among";
import { isAll } from "../lib/graphs/asked-numbers";
import { type Checked } from "../components/graphs/draw";
import { figure } from "../components/graphs/draw/figure";
import { chosen, printed, type Candidate } from "../lib/graphs/eye";
import { type EyeAnswer } from "../lib/graphs/eye-ask";
import { mainMessage, type MainAnswer } from "../lib/graphs/main-ask";
import { ask, wrote } from "./fixtures/graphs/cases/r15-asked-kit";

/** A row for all of them together stands apart from its parts, and one row picked out among larger and smaller ones is asked about once. All made up. */
test("a row for all of them together stands apart from its parts, and one row picked out among larger and smaller ones is asked about once", async () => {
  const text = await wrote(
      "# Sorting\n\nThe small network sorted 172 of 216 test photos correctly, 80%. By kind it was 46 of 52 cans, 51 of 61 bottles, 31 of 38 packets, 31 of 44 cups and 13 of 21 jars. Of 37 staff 25 had doubts about teaching outdoors, of 36 staff 23 lacked planning time, of 35 staff 13 lacked grounds and of 37 staff 8 lacked support.\n",
    ),
    kinds: [string, ...string[]][] = [
      ["Can", "46"],
      ["Bottle", "51"],
      ["Packet", "31"],
      ["All five kinds", "172"],
      ["Cup", "31"],
      ["Jar", "13"],
    ],
    of: Record<string, string> = { Can: "52", Bottle: "61", Packet: "38", "All five kinds": "216", Cup: "44", Jar: "21" },
    shares = (rows: [string, ...string[]][], all: Record<string, string>, title: string, strong: string[]) =>
      ask(text, {
        kind: "shares",
        title,
        measure: "Photos sorted correctly, % of each kind",
        across: ["Right", "Of"],
        rows: rows.map(([n, v]) => [n, v!, all[n]!]),
        oneIs: "photo",
        strong,
      }),
    /** The rows as they stand on the page, from the top, and how far each is under the one before. */
    down = (g: Checked, names: string[]) =>
      [...figure(g, [720], { id: "a" }).drawings[0]!.svg.matchAll(/<text[^>]* y="([\d.]+)"[^>]*>([^<]*)</g)]
        .filter((t) => names.includes(t[2]!))
        .map((t) => ({ name: t[2]!, y: Number(t[1]) }))
        .sort((a, b) => a.y - b.y),
    order = (g: Checked, names: string[]) => down(g, names).map((r) => r.name);

  const all = shares(kinds, of, "Small network sorted 172 of 216 photos correctly", ["All five kinds"]),
    names = kinds.map(([n]) => n);
  is(
    "the row for all of them stands at the head where the title is about it",
    !!all.g && order(all.g, names)[0] === "All five kinds",
    all.cant || order(all.g!, names).join(),
  );
  const pale = shares(kinds, of, "Cans were sorted best, 46 of 52", ["Can"]);
  is("and at the foot where it isn't", !!pale.g && order(pale.g, names).at(-1) === "All five kinds", pale.cant || order(pale.g!, names).join());
  const gaps = all.g ? down(all.g, names).map((r, i, l) => (i ? r.y - l[i - 1]!.y : 0)) : [];
  is(
    "with a gap between it and its parts",
    gaps.length === 6 && gaps[1]! > gaps[2]! + 10 && Math.max(...gaps.slice(2)) - Math.min(...gaps.slice(2)) < 1,
    gaps.join(),
  );
  is("five of five are everything", isAll("All five kinds", 5) && isAll("All 12 wards", 12) && isAll("Overall", 3));
  is("three of eight are a group like the others", !isAll("All three stresses", 7) && !isAll("All five kinds"));
  is("a picture of everything first isn't asked about", !!all.g && among(all.g) === null, String(all.g && among(all.g)));

  const staff: [string, ...string[]][] = [
      ["Sure of teaching outdoors", "25"],
      ["Has planning time", "23"],
      ["Has the grounds", "13"],
      ["Has support", "8"],
    ],
    asked: Record<string, string> = { "Sure of teaching outdoors": "37", "Has planning time": "36", "Has the grounds": "35", "Has support": "37" },
    middle = shares(staff, asked, "23 of 36 staff had no planning time", ["Has planning time"]),
    why = middle.g ? among(middle.g) : null;
  is(
    "a row under a larger one that nobody speaks of is asked about, with both numbers",
    !!why &&
      why.startsWith(
        'The picture picks out "Has planning time" (64%), and "Sure of teaching outdoors" (68%) stands above it with no word in the title.',
      ),
    middle.cant || String(why),
  );
  const first = shares(staff, asked, "25 of 37 staff weren't sure of teaching outdoors", ["Sure of teaching outdoors"]);
  is("the largest row isn't", !!first.g && among(first.g) === null, first.cant || String(first.g && among(first.g)));
  const last = shares(staff, asked, "Only 8 of 37 staff lacked support", ["Has support"]);
  is("nor the smallest", !!last.g && among(last.g) === null, last.cant || String(last.g && among(last.g)));
  const both = shares(staff, asked, "Planning time came second, with 23 of 36 staff", ["Has planning time"]);
  is("nor one whose title says where it stands", !!both.g && among(both.g) === null, both.cant || String(both.g && among(both.g)));

  /* Sent back once. The last word may open it. */
  const g = middle.g!,
    list: Candidate[] = [{ letter: "A", from: "asked", g }],
    look: EyeAnswer = { pictures: [{ letter: "A", told: "Two in three had no time.", shows: "yes", untrue: [] }], best: "A", why: "" },
    main: MainAnswer = {
      asked: "What stops them?",
      result: "It is time.",
      needs: ["time"],
      pictures: [{ letter: "A", holds: ["time"], lacks: [], shows: "main" }],
      better: "",
    },
    once = chosen(list, look, main),
    after = chosen(list, look, main, true);
  is("a true picture on the point goes back once for its row", "cant" in once && once.cant === why, JSON.stringify(once).slice(0, 200));
  is("and opens when no better plan is to come", "g" in after);

  /* What the first picture lacked goes with the second one's question. */
  const piece = chosen(list, look, {
    ...main,
    pictures: [{ letter: "A", holds: ["time"], lacks: ["the gap between the groups", " "], shows: "piece" }],
  });
  is("what a picture lacked is kept", "cant" in piece && piece.lacks?.join() === "the gap between the groups", JSON.stringify(piece).slice(0, 200));
  const question = { text: "Time ran short.", pictures: [{ letter: "A", words: printed(g) }] },
    plain = mainMessage(question),
    held = mainMessage({ ...question, lacked: ["the gap between the groups"] }),
    part = (held[1] as { text: string }).text;
  is(
    "the first question is word for word what it was",
    JSON.stringify(plain) === JSON.stringify(mainMessage({ ...question, lacked: [] })) && plain.length === held.length - 1,
  );
  is("the next one names it after the write-up", part.startsWith("<sent_back>") && part.endsWith("- the gap between the groups\n</sent_back>"), part);
});
