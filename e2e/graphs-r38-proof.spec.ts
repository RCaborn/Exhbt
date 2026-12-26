import { test } from "@playwright/test";
import { backed, quoted } from "../lib/graphs/backed";
import { written } from "../lib/graphs/written";
import { is } from "./graphs";
import { ask, withFile, wrote } from "./fixtures/graphs/cases/r15-asked-kit";

/**
 * Round 38, the proof of a number: a title's "10 seconds" has to stand in the write-up as seconds, and the sentence the student is shown is the one that says what the title says.
 * Every project here is made up.
 */
test("round 38, the proof of a number", async () => {
  /** The sentence that bears out the first number of `title` typed as `typed`, or "none". */
  const proof = (title: string, typed: string, text: string): string => {
    const at = title.indexOf(typed),
      w = written(title).find((q) => q.at >= at && q.at < at + typed.length);
    if (at < 0 || !w) return `no ${typed} in the title`;
    const q = backed(w, title, text);
    return q ? quoted(text, q.at, q.end) : "none";
  };

  /* A number word that counts something else. */
  {
    const tea = "Ten people were quicker after tea and four after water. On average they pressed the button 9.9 seconds sooner after tea.",
      T = "Tea made people about 10 seconds quicker";
    is("the seconds are shown, and not the ten people", /9\.9 seconds/.test(proof(T, "10", tea)), proof(T, "10", tea));
    const only = "Ten people were quicker after tea and four after water. We did not write down by how much.";
    is("ten people don't bear out 10 seconds", proof(T, "10", only) === "none", proof(T, "10", only));
    is(
      "but ten people bear out 10 people",
      /Ten people/.test(proof("10 people were quicker after tea", "10", only)),
      proof("10 people were quicker after tea", "10", only),
    );
    is(
      "ten seconds in words do too",
      /ten seconds/.test(proof(T, "10", "Tea made them ten seconds quicker.")),
      proof(T, "10", "Tea made them ten seconds quicker."),
    );
  }

  /* The same digits in another unit. */
  {
    const dye = "I logged the colour every 20 s for ten minutes. The rate went up from 20.1 to 40.1 C.",
      T = "The dye faded faster at 40 °C than at 20 °C";
    is("20 °C is not every 20 s", /20\.1 to 40\.1 C/.test(proof(T, "20", dye)), proof(T, "20", dye));
    is("and has no proof where only the seconds are there", proof(T, "20", "I logged the colour every 20 s.") === "none");
    is(
      "a figure's number is no kilohertz",
      /at 1 kHz/.test(proof("The output falls near 1 kHz", "1", "Figure 1 shows the gain. The phase was -88 degrees at 1 kHz.")),
    );
    is("two rooms are no 2%", proof("The rear room falls below 2%", "2", "The two rooms face north.") === "none");
  }

  /* Areas in words. */
  {
    const field = "The plots were 20 square metres each, 6 m wide and 2,000 cubic centimetres of soil came from each.";
    is(
      "20 m² is 20 square metres",
      /20 square metres/.test(proof("Four plots of 20 m² each", "20", field)),
      proof("Four plots of 20 m² each", "20", field),
    );
    is("and no 20 metres", proof("Plots 20 m long", "20", field) === "none", proof("Plots 20 m long", "20", field));
  }

  /* A unit said once for a whole list, and for a sentence. */
  {
    const mix = "We replaced the cement with slag at 0, 20, 35, 50 and 70% by mass.";
    is(
      "35 of a list that ends in per cent",
      /35, 50 and 70%/.test(proof("Slag at 35% cost little strength", "35", mix)),
      proof("Slag at 35% cost little strength", "35", mix),
    );
    is("a range", /between 5 and 7 cm/.test(proof("The gap closed to 5 cm", "5", "It was between 5 and 7 cm wide.")));
    const air = "The peak was 1,887 ppm and after three it never went past 907, with as many people in.";
    is(
      "another number of the sentence has the unit",
      /907/.test(proof("The air stayed under 907 ppm", "907", air)),
      proof("The air stayed under 907 ppm", "907", air),
    );
    is(
      "but how many were asked isn't in it",
      proof("The air stayed under 907 ppm", "907", "We asked people (n = 907) and the peak was 1,887 ppm.") === "none",
    );
    is("nor is a count of things", proof("The mat was 9 mm softer", "9", "I tried 9 on a stretcher and one gave 5 mm.") === "none");
  }

  /* A cell of a table: its head or its caption says the unit. */
  {
    const T = "The shop's margin fell to 6.2%",
      head = "| Shop | Margin (%) | Staff |\n|---|---|---|\n| North | 6.2 | 14 |\n| South | 3.4 | 9 |",
      bare = head.replace(" (%)", "");
    is("the head says per cent", /North \| 6\.2/.test(proof(T, "6.2", head)), proof(T, "6.2", head));
    is("a head that says nothing doesn't", proof(T, "6.2", bare) === "none", proof(T, "6.2", bare));
    is("the caption may say it", /North \| 6\.2/.test(proof(T, "6.2", `Table 2. Margins, per cent\n\n${bare}`)));
    is(
      "the head of another table says nothing of this one",
      proof(T, "6.2", `| Wards | Share (%) |\n|---|---|\n| A | 50 |\n\nThe shops come next.\n\n${bare}`) === "none",
    );
  }

  /* Of two true places, the one that says what the title says. */
  {
    const light = "It stayed at or above 2% out to 2.5 m by the front window. The rear room is worse and only reaches 2% out to 1.5 m.";
    is(
      "the rear room's own sentence",
      /^The rear room/.test(proof("The rear room falls below 2%", "2", light)),
      proof("The rear room falls below 2%", "2", light),
    );
    is("the front window's", /^It stayed/.test(proof("The front window keeps 2%", "2", light)), proof("The front window keeps 2%", "2", light));
  }

  /* Ages, and a share said in hundredths. */
  {
    is("over-55s are people of 55", /55 or over/.test(proof("Over-55s used the tills least", "55", "We asked 30 people aged 55 or over.")));
    is("84% is an index of 0.84", /0\.84/.test(proof("The site did 84% of the planned work", "84", "The schedule index was 0.84 in June.")));
    is(
      "a p-value of 0.84 is no share",
      proof("The site did 84% of the planned work", "84", "The difference was not significant (p = 0.84).") === "none",
    );
  }

  /* Through a whole graph: the title is refused, or carries the right sentence. */
  {
    const rows = [
        ["person", "drink", "seconds"],
        ...[41, 44, 39, 47, 42, 45].map((v, i) => [`${i + 1}`, "tea", `${v}`]),
        ...[52, 53, 49, 57, 51, 55].map((v, i) => [`${i + 1}`, "water", `${v}`]),
      ],
      P = {
        kind: "dots" as const,
        title: "Tea made people about 10 seconds quicker",
        finding: "People were quicker after tea.",
        measure: "Average time to finish, seconds",
        file: { table: "times.csv", y: ["seconds"], x: "drink", how: "average" as const, rowIs: "person" },
        strong: ["tea"],
        oneIs: "person",
      },
      good = ask(
        await withFile("times.csv", rows, "# Tea\n\nTen people signed up and six came. They finished 9.8 seconds sooner after tea than after water."),
        P,
      ),
      S = good.g?.recipe.stated ?? [];
    is("drawn", !!good.g, good.cant);
    is(
      "no number of the title rests on the ten who signed up",
      S.every((q) => !/Ten people/.test(q.quote) || /9\.8 seconds/.test(q.quote)),
      JSON.stringify(S),
    );
  }
  {
    // 7 of 613 is 1.1%: the picture's own number, although the write-up speaks of one parish.
    const r = ask(
      await wrote(
        "# March weddings\n\nThis is about one parish. Before 1670 there were 7 March weddings of 613, and after it 99 of 1,579, all six vicars counted.",
      ),
      {
        kind: "shares",
        title: "March weddings rose from 1% to 6%",
        finding: "March weddings rose from 7 of 613 to 99 of 1,579.",
        measure: "Share of all weddings held in March, %",
        rows: [
          ["Before 1670", "7", "613"],
          ["From 1670", "99", "1,579"],
        ],
        across: ["March weddings", "All weddings"],
        strong: ["From 1670"],
        oneIs: "wedding",
      },
    );
    is(
      "both shares are the picture's own",
      !!r.g && r.g.recipe.stated.length === 0 && r.g.recipe.facts.length === 2,
      `${r.cant} ${JSON.stringify(r.g?.recipe.stated)} ${r.g?.recipe.title}`,
    );
  }
});
