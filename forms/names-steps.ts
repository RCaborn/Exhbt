/** What the numbers of three forms are called in an editor: readings in the order they came, things counted by which sets they are in, and energy steps. The rules of a line are in names.ts. */
export const NAMES_STEPS: Record<string, Record<string, string>> = {
  course: {
    share: "{0}, share of its total in the marked stretch",
    got: "{0}, how much of it falls in the marked stretch",
    of: "{0}, total",
    in: "{0}, in the marked stretch",
    out: "{0}, everywhere else",
    even: "{0}, share the marked stretch would have if all were even",
    mid: "{0}, middle value",
    max: "{0}, highest value",
    n: "{0}, how many {rows}",
    parts: "Stretches in all",
  },
  sets: {
    only: "{0}",
    share: "{0}, share of all that are in any",
    in: "{0}, all that are in it",
    any: "In at least one of them",
    one: "In one of them alone",
    many: "In more than one of them",
    all: "Rows in the file",
  },
  levels: {
    at: "{0}",
    climb: "{0}, the steepest climb",
    top: "{0}, its highest point",
    end: "{0}, where it ends",
    gap: "How much lower the climb is",
    peak: "How far apart the highest points are",
    times: "How many times the climb the other one is",
    steps: "{0}, how many stages",
  },
};
