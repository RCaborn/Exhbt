import { namesIn } from "./engine5r8/forms/kit";
const T: [string[], string, string][] = [
  [["Food sales", "Drinks sales", "Food and drink bought in", "Wages", "Gas and electricity"], "Food sales and wages, not energy, caused most of the shortfall", "Food sales,Wages"],
  [["Not enough time with supervisor", "Staffing on the ward", "Placement not ready"], "Not enough supervisor time was the most common placement comment theme", "Not enough time with supervisor"],
  [["Runner 1", "Runner 2", "Lifter 1"], "Runners got the least protein", ""],
  [["Boys", "Boys' school"], "The boys' school did best", "Boys' school"],
  [["Cost of the bus", "Weather", "Time"], "Cost kept most people off the bus", "Cost of the bus"],
  [["Inner London", "Outer London"], "Inner boroughs had more fountains", "Inner London"],
  [["Cache off", "Cache on"], "Pages loaded faster with the cache on", "Cache on"],
  [["Red clover", "White clover", "Oxeye daisy"], "Bees chose white clover over oxeye daisy", "White clover,Oxeye daisy"]];
let bad = 0; for (const [n, t, want] of T) { const got = namesIn(n, t).join(","); if (got !== want) { bad++; console.log("NO", t, "->", got, "| wanted", want); } } console.log(T.length - bad, "as wanted of", T.length);
