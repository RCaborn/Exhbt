import { test } from "@playwright/test";
import { isQuestion, ladder } from "../lib/graphs/forms/answers";
import { drawn, material, seen, type Rows } from "./fixtures/graphs/cases/r14-h-kit";
import { is } from "./graphs";
import { offersOf } from "../lib/graphs/offers";

test("r14-h-answers", async () => {
  /* The answers of a scale stand in its order, whatever number gave each. */
  for (const [mixed, want] of [
    [["Quite easy", "Very hard", "Neither", "Very easy", "Quite hard"], "Very hard, Quite hard, Neither, Quite easy, Very easy"],
    [["Often", "Never", "Sometimes", "Always", "Rarely"], "Never, Rarely, Sometimes, Often, Always"],
    [["Likely", "Very unlikely", "Unlikely", "Very likely", "Not sure"], "Very unlikely, Unlikely, Likely, Very likely, Not sure"],
    [["Well", "Badly", "Very well", "Very badly"], "Very badly, Badly, Well, Very well"],
    [["Satisfied", "Neutral", "Strongly dissatisfied", "Dissatisfied"], "Strongly dissatisfied, Dissatisfied, Neutral, Satisfied"],
  ] as const)
    is(`${want}`, ladder(mixed)?.join(", ") === want, String(ladder(mixed)));
  /* Near misses: no scale among them. */
  for (const names of [
    ["Bus", "Bike", "Walk", "Car"],
    ["Safe", "Unsafe"],
    ["Very sweet", "Fairly salty", "Neither", "Bitter"],
    ["Good Street", "Poor Lane", "Fair Hill"],
    ["Very safe", "Safe", "Safe", "Unsafe"],
    ["Often", "Weekly", "Never"],
  ])
    is(`${names.join(", ")} make no scale`, ladder(names) === null, String(ladder(names)));

  for (const q of ["How safe do you feel at night?", "Would you use it again?", "How often do you cook at home", "Which bus do you take?"])
    is(`${q} asks`, isQuestion(q));
  for (const n of ["Town", "How often", "Whatever the weather", "Year group", "Answer", "Which side"]) is(`${n} is a name`, !isQuestion(n));

  const survey = (q: string, place: string, places: string[], answers: string[], who: string): { rows: Rows; said: string } => {
    const rows: Rows = [["id", place, q]];
    for (let i = 0; i < 90; i++)
      rows.push([
        `k${(i * 37) % 97}`,
        places[i % places.length]!,
        i % 30 === 7 ? "" : answers[(i * i + 3 * i + (i % places.length)) % answers.length]!,
      ]);
    return {
      rows,
      said: `# Survey\n\nI asked 90 ${who} in ${places.length} ${place.toLowerCase()}s.\n\n${who[0]!.toUpperCase()}${who.slice(1)} in ${places[0]} mostly said ${answers[0]!.toLowerCase()} or ${answers[1]!.toLowerCase()}, and in ${places[1]} ${answers.at(-1)!.toLowerCase()}.`,
    };
  };
  for (const [q, place, places, answers, who, plain] of [
    ["How warm is your room at night?", "Hall", ["Ash", "Elm", "Oak"], ["Very cold", "Cold", "Neither", "Hot", "Very hot"], "tenants", false],
    [
      "Would you visit the museum again?",
      "Town",
      ["Leek", "Stone", "Stafford"],
      ["Very unlikely", "Unlikely", "Likely", "Very likely"],
      "visitors",
      false,
    ],
    ["How often do you floss your teeth?", "School", ["North", "South", "East"], ["Never", "Rarely", "Sometimes", "Often"], "pupils", false],
    ["How easy was the form to fill in?", "Clinic", ["Hill", "Mill", "Park"], ["Very hard", "Hard", "Easy", "Very easy"], "patients", false],
    ["Route", "Village", ["Hill", "Mill", "Park"], ["River", "Ridge", "Road", "Wood"], "walkers", true],
    ["Breed", "Farm", ["Hill", "Mill", "Park"], ["Jersey", "Angus", "Devon", "Ayrshire"], "cows", true],
  ] as const) {
    const { rows, said } = survey(q, place, [...places], [...answers], who),
      m = await material("s.csv", rows, said),
      o = offersOf(m).find((x) => x.form === "grid");
    is(
      `${q}: a grid is offered`,
      !!o,
      offersOf(m)
        .map((x) => x.form)
        .join(),
    );
    if (!o) continue;
    const g = drawn("grid", m, { title: `${cap(who)} answered differently by ${place.toLowerCase()}` });
    is(`${q}: it is drawn`, !!g);
    if (!g) continue;
    const w = seen(g),
      all = `${w} ${(g.recipe.notes ?? []).join(" ")}`;
    is(`${q}: no question is given an s`, !/\?s\b|\?\u201d?s\b/.test(all), all.slice(0, 300));
    if (!plain) {
      const at = answers.map((a) => w.search(new RegExp(`\\b${a}\\b`)));
      is(
        `${q}: the answers stand in order`,
        answers.every((_, i) => at[i]! >= 0),
        at.join(),
      );
      is(
        `${q}: those with no answer are ${who}`,
        new RegExp(`\\d ${who} have no answer to \u201c`).test(all) || !/no answer/.test(all),
        all.slice(-300),
      );
    } else
      is(
        `${q}: a plain heading keeps its word`,
        new RegExp(`The ${q.toLowerCase()}s with the most come first|like by like`).test(all),
        all.slice(-300),
      );
  }
  function cap(s: string) {
    return s[0]!.toUpperCase() + s.slice(1);
  }
});
