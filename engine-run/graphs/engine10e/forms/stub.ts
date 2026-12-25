import type { MoreForm } from "../recipe";
import type { Form } from "./types";

/** A form that offers nothing yet. Its module takes this away when it has a form of its own. */
export const stub = (id: MoreForm): Form => ({
  id,
  offers: () => [],
  fromFile: () => ({ miss: `${id} isn't built` }),
  facts: () => [],
  draw: (s) => {
    s.h = 1;
  },
  tile: (s) => {
    s.h = 1;
  },
  count: () => "",
  speak: () => "",
  table: () => ({ heads: [], rows: [] }),
  press: () => ({ title: "", rows: [] }),
  own: () => "",
  means: () => [{ rule: "M7", what: `${id} isn't built` }],
});
