import { test } from "@playwright/test";
import { is } from "./graphs";
import { ask, wrote } from "./fixtures/graphs/cases/r15-asked-kit";

/** How far a title reaches: "most … on all three" where one of the three has under half, and "across 6 metres" of a line that begins at the first metre. All made up. */
test("how far a title reaches", async () => {
  const doc = await wrote(
      "# Nests\n\nOf the nests we found, 41 of 60 at the weir faced east, 33 of 50 at the mill and 22 of 48 at the lock. A year before it was 27 of 48 at the lock. In the pond the weed lay 62 cm thick at 1 m from the bank and 9 cm at 6 m. By eye it was 60 to 65 cm by the bank, 40 to 50 cm at 2 m.\n\n| Metres from the bank | Weed, cm |\n|---|---|\n| 1 | 62 |\n| 2 | 40 |\n| 4 | 21 |\n| 6 | 9 |\n",
    ),
    nests = (
      title: string,
      rows: [string, ...string[]][] = [
        ["Weir", "41", "60"],
        ["Mill", "33", "50"],
        ["Lock", "22", "48"],
      ],
    ) => ask(doc, { kind: "shares", title, measure: "Nests that faced east, %", across: ["faced east", "all nests"], rows, oneIs: "nest" });
  const no = nests("Most nests faced east at all three sites");
  is("most at all three is untrue where one has under half", !no.g && /Lock/.test(no.cant) && /46%/.test(no.cant), no.cant || no.words.slice(0, 160));
  for (const t of ["Most nests faced east on every site", "At each of the three sites most nests faced east", "The majority faced east at all sites"])
    is(`so is "${t}"`, !nests(t).g, nests(t).words.slice(0, 120));
  for (const t of [
    "Most nests faced east at two of three sites",
    "Most nests faced east at the weir and the mill",
    "Most of the nests at the weir faced east",
    "Not all three sites had most nests facing east",
  ])
    is(`"${t}" stays`, !!nests(t).g, nests(t).cant);
  is(
    "and where all three are over half it holds",
    !!nests("Most nests faced east at all three sites", [
      ["Weir", "41", "60"],
      ["Mill", "33", "50"],
      ["Lock", "27", "48"],
    ]).g,
  );

  const weed = (title: string, acrossName = "Distance from the bank, m", across = ["1", "2", "4", "6"]) =>
    ask(doc, { kind: "lines", title, measure: "Weed thickness, cm", across, acrossName, rows: [["Weed", "62", "40", "21", "9"]], oneIs: "pond" });
  const far = weed("Weed thinned from 62 cm to 9 cm across 6 metres");
  is(
    "a line from 1 m to 6 m doesn't run across 6 metres",
    !far.g && /1 m/.test(far.cant) && /6 m/.test(far.cant),
    far.cant || far.words.slice(0, 160),
  );
  for (const t of ["Weed thinned from 62 cm to 9 cm over 6 m", "Weed thinned from 62 cm to 9 cm in 6 m"])
    is(`nor "${t}"`, !weed(t).g, weed(t).words.slice(0, 120));
  for (const t of [
    "Weed thinned from 62 cm to 9 cm across 5 metres",
    "Weed thinned from 62 cm to 9 cm by 6 m",
    "Weed thinned from 62 cm to 9 cm at 6 m from the bank",
    "Weed thinned to 9 cm over 6 m from the bank",
  ])
    is(`"${t}" stays`, !!weed(t).g, weed(t).cant);
  // "Peaked 1 to 2 m out" is where, and "peaked at 60 to 65 cm" is a height with both its ends.
  for (const t of [
    "Weed peaked 1 to 2 m out, at 62 cm",
    "Weed was thickest, 62 cm, 1 to 2 m out",
    "Weed peaked 1 to 2 metres from the bank",
    "Weed peaked at 60 to 65 cm by the bank",
    "Weed fell from a peak of 62 to 9 cm",
  ])
    is(`"${t}" stays too`, !!weed(t).g, weed(t).cant);
  is("but a peak of 40 to 50 cm it isn't", !weed("Weed peaked at 40 to 50 cm by the bank").g);
  is("nor one of 40 cm that fell to 9", !weed("Weed fell from a peak of 40 to 9 cm").g);
  const salt = await wrote(
      "# Salt\n\nSalt in the verge was highest 15 to 20 cm down, at 1.8 mS/cm.\n\n| Depth, cm | 1 m from the kerb | 4 m from the kerb |\n|---|---|---|\n| 0-5 | 0.9 | 0.4 |\n| 5-10 | 1.2 | 0.5 |\n| 15-20 | 1.8 | 0.7 |\n| 20-25 | 1.4 | 0.9 |\n",
    ),
    verge = (title: string) =>
      ask(salt, {
        kind: "lines",
        title,
        measure: "Conductivity, mS/cm",
        across: ["0-5", "5-10", "15-20", "20-25"],
        acrossName: "Depth, cm",
        rows: [
          ["1 m from the kerb", "0.9", "1.2", "1.8", "1.4"],
          ["4 m from the kerb", "0.4", "0.5", "0.7", "0.9"],
        ],
        oneIs: "distance",
      });
  for (const t of [
    "Verge salt peaked 15 to 20 cm down, 1 m from the kerb",
    "Verge salt was highest 15 to 20 cm down",
    "Verge salt peaked 15\u201320 cm down",
  ])
    is(`"${t}" says where`, !!verge(t).g, verge(t).cant);
  is("salt that peaked at 1.4 mS/cm is still denied", !verge("Verge salt peaked at 1.4 mS/cm").g);
  is("twelve weekly readings are taken over twelve weeks", !!weed("Weed thinned from 62 cm to 9 cm over 6 weeks", "Week", ["1", "2", "4", "6"]).g);
});
