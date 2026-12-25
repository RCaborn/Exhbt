import all from "./lines2";
import type { Case } from "./kit";
const u1 = (all as Case[]).find((c) => c.id === "U1")!;
export default [
  {
    ...u1,
    id: "U1b",
    why: "the second look puts the unit right",
    look: { measure: { answer: "false", wrong: "The numbers are in °C", better: "Tea temperature, °C" } },
  },
  { ...u1, id: "U1c", why: "the second look can't tell", look: { measure: { answer: "unsure", wrong: "", better: "" } } },
  { ...u1, id: "U1d", why: "no second look", look: "off" },
] satisfies Case[];
