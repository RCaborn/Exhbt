import { test } from "@playwright/test";
import { besideNames, figure } from "../components/graphs/draw/figure";
import { fill } from "../components/graphs/draw/text";
import { formOf, read } from "../lib/graphs/forms/all";
import { drawn, keeps, material } from "./fixtures/graphs/cases/forms-kit";
import { is } from "./graphs";

/** The energy at each stage of a reaction: short levels at their heights, and the climb each path has. */
test("the energy at each stage of a reaction", async () => {
  type Row = (string | number)[];
  const CASES: {
    name: string;
    rows: Row[];
    text: string;
    title: string;
    lie: string;
    climbs: number[];
    edit: { part: string; row: number; to: number };
  }[] = [
    {
      name: "enzyme",
      rows: [
        ["Route", "Stage", "Free energy (kcal/mol)"],
        ["In water", "Reactants", 0],
        ["In water", "Transition state", 24.6],
        ["In water", "Products", -3.1],
        ["In the enzyme", "Reactants", 0],
        ["In the enzyme", "Bound complex", -4.2],
        ["In the enzyme", "Transition state", 9.8],
        ["In the enzyme", "Products", -3.1],
      ],
      text: "# How an enzyme speeds up one step\n\nI computed the free energy of each stage. In water the activation barrier was 24.6 kcal/mol. In the enzyme it was 14.0 from the bound complex.",
      title: "The enzyme cut the barrier from 24.6 to 14.0 kcal/mol",
      lie: "The enzyme raised the barrier to the reaction",
      climbs: [24.6, 14],
      edit: { part: "y", row: 5, to: 2.2 },
    },
    {
      name: "folding",
      rows: [
        ["State", "Wild type energy (kJ/mol)", "Mutant energy (kJ/mol)"],
        ["Unfolded", 0, 0],
        ["Intermediate", -6, 4],
        ["Transition state", 31, 52],
        ["Folded", -40, -22],
      ],
      text: "# A protein that folds more slowly\n\nBoth proteins pass one transition state on the way to the folded state. The mutant's barrier was higher, 52 against 37 kJ/mol for the wild type.",
      title: "The mutant has a higher barrier to folding",
      lie: "The mutant has a lower barrier to folding",
      climbs: [37, 52],
      edit: { part: "y", row: 5, to: 9 },
    },
    {
      name: "surface",
      rows: [
        ["Step", "Energy (eV)"],
        ["Molecule far away", 0],
        ["Held on the surface", -0.62],
        ["Transition state", 0.35],
        ["Split in two", -1.1],
        ["Second transition state", -0.4],
        ["Atoms apart", -1.3],
      ],
      text: "# Splitting hydrogen on nickel\n\nThe energy profile has two transition states. The steepest climb, 0.97 eV, is out of the well where the molecule is held.",
      title: "The hardest step is a climb of 0.97 eV out of the first well",
      lie: "The hardest step is a climb of 1.97 eV out of the first well",
      climbs: [0.97],
      edit: { part: "y", row: 2, to: 0.55 },
    },
    {
      name: "ring",
      rows: [
        ["Species", "Enthalpy (kJ/mol)"],
        ["Path A", ""],
        ["Open chain", 0],
        ["TS-A", 88.4],
        ["Five-ring product", -51.2],
        ["Path B", ""],
        ["Open chain", 0],
        ["TS-B", 61.9],
        ["Six-ring product", -72.5],
      ],
      text: "# Which ring forms\n\nThe reaction can close two ways. Path B has the lower activation enthalpy, 61.9 against 88.4 kJ/mol, and the more stable product.",
      title: "Path B has the lower barrier",
      lie: "Path B has the higher barrier",
      climbs: [88.4, 61.9],
      edit: { part: "y", row: 4, to: 70.1 },
    },
  ];
  for (const c of CASES) {
    const m = await material(`${c.name}.csv`, c.rows, c.text),
      offers = m.tables.flatMap((t) => formOf("levels")!.offers(t, m));
    is(`${c.name}: is offered`, offers.length === 1, JSON.stringify(offers));
    const g = drawn("levels", m, { title: c.title, strong: [] });
    // The names of the stages stay however many there are, as a list's rows do: the forty words are counted without them, just below.
    keeps(c.name, g, /\d/.test(c.title) ? { edit: c.edit, spare: ["words"] } : { spare: ["words", "edit"] });
    if (g)
      for (const w of [720, 340]) {
        const n = besideNames(
          figure(g, [w], { id: "v" })
            .html.replace(/<ul>[\s\S]*?<\/ul>/g, " ")
            .replace(/<div class="gx-sr">[\s\S]*$/, " ")
            .replace(/ aria-label="[^"]*"/g, ""),
        );
        is(`${c.name}: beside the stages' names there are 40 words at most at ${w}`, n <= 40, String(n));
      }
    is(`${c.name}: the student's title stands`, !!g && g.recipe.origin !== "code", g?.recipe.misses?.join("; "));
    if (g) {
      const had = formOf("levels")!
        .facts(read(g))
        .filter((f) => f.key.startsWith("climb:"))
        .map((f) => Math.round(f.value * 100) / 100);
      is(
        `${c.name}: each climb is from the lowest stage before the peak`,
        c.climbs.every((v) => had.includes(v)) && had.length === c.climbs.length,
        had.join(", "),
      );
    }
    const lie = drawn("levels", m, { title: c.lie, strong: [] });
    is(`${c.name}: a title that says the opposite gives way`, lie?.recipe.origin === "code", lie ? fill(lie.recipe.title, lie.recipe) : "");
  }
  const NOT: [string, Row[], string][] = [
    [
      "energy used by appliances",
      [
        ["Appliance", "Energy (kJ)"],
        ["Kettle", 420],
        ["Oven", 3900],
        ["Lamp", 60],
        ["Fridge", 1500],
      ],
      "# Energy at home\n\nI measured the energy each appliance used in a day. The oven used most.",
    ],
    [
      "stages of a build with their cost",
      [
        ["Stage", "Cost (£)"],
        ["Design", 200],
        ["Prototype", 900],
        ["Test", 400],
        ["Launch", 700],
      ],
      "# What each stage cost\n\nThe prototype was the most expensive stage, with a barrier to entry of £900.",
    ],
    [
      "bond energies",
      [
        ["Bond", "Energy (kJ/mol)"],
        ["C-H", 413],
        ["C-C", 348],
        ["C=C", 614],
        ["O-H", 463],
      ],
      "# Bond energies\n\nBreaking bonds needs energy, so the reactants with C=C bonds are the hardest to split.",
    ],
    [
      "a path that only falls",
      [
        ["Stage", "Energy (kJ/mol)"],
        ["Reactants", 0],
        ["Intermediate", -20],
        ["Second intermediate", -45],
        ["Products", -60],
      ],
      "# Downhill all the way\n\nEach intermediate of the reaction is more stable than the last.",
    ],
    [
      "catalysts and their activation energies",
      [
        ["Catalyst", "Activation energy (kJ/mol)"],
        ["None", 75],
        ["Platinum", 49],
        ["Silver", 58],
        ["Enzyme", 23],
      ],
      "# Which catalyst works best\n\nThe enzyme had the lowest activation energy of the reaction.",
    ],
  ];
  for (const [name, rows, text] of NOT) {
    const m = await material("notes.csv", rows, text);
    is(`${name}: no such offer`, !m.tables.some((t) => formOf("levels")!.offers(t, m).length));
  }
});
