/**
 * Why a graph stays the student's own picture, in one plain sentence each.
 *
 * The reader's own reasons are written for whoever mends it. Each of them has its sentence here, the most telling first: a graph often
 * fails in several ways at once, and the student is told the one that stands highest.
 */
const WHY: [RegExp, string][] = [
  [/^the graph lies on its side/, "This graph lies on its side on the page, so we can't tell which way up to read it."],
  [/^two [xy] axes with different scales/, "This graph has two different scales, and nothing on it says which line goes with which."],
  [/is a picture, so its points|colour blend/, "Part of this graph is a picture inside the file, so there are no marks to measure."],
  [/^a grid of coloured tiles/, "The values here are shown by colour alone, and a colour can't be read back as a number."],
  [/^sloping parallel lines|^bars drawn with a lid/, "This graph is drawn in 3-D, so its heights can't be measured."],
  [/^other marks are drawn over the boxes/, "There are dots or lines drawn over the boxes, so we can't tell which marks belong to the boxes."],
  [/^boxes don't line up|^two boxes of one colour/, "We can't tell which name each box belongs to."],
  [/^a box or its line runs off/, "A box runs off the edge of the graph, so we can't see where it ends."],
  [/run off the edge of the axes$|runs off the edge of the axes$/, "A bar runs off the edge of the graph, so we can't see where it ends."],
  [
    /^stacked pieces that don't start at nought/,
    "The pieces stacked on one another don't start at nought, so the size of the lowest one can't be measured.",
  ],
  [/^stacked bars on a log axis/, "The bars are stacked on a scale that goes up in tens, so the size of each piece can't be measured."],
  [/^bars are drawn on top of one another/, "Some bars are drawn on top of others, so we can't see where each one ends."],
  [
    /^some boxes float|don't share a starting line|^boxes run right across|neither nought nor the edge/,
    "The boxes in this graph don't start from one line, so we can't measure them as bars.",
  ],
  [/^bars don't line up|^there are more bars than names|^a set has two bars under one name/, "We can't tell which name each bar belongs to."],
  [/^the boxes could be upright or sideways|^too few boxes/, "There are too few bars here for us to be sure how they are meant to be read."],
  [
    /^there's a key, but two of its lines look the same|^the key ".*" matches/,
    "Two things in the key look the same on the graph, so we can't tell them apart.",
  ],
  [/^the key ".*" has no marks/, "The key names something we couldn't find on the graph."],
  [/^a mark beside the words/, "There's a mark next to some words on the graph, and we can't tell if it's a reading or part of a label."],
  [/letters or symbols in the graph may be data/, "Some readings look like letters on this graph, and we can't tell them from the words."],
  [/changes its values in a way|look like powers|labels can be read two ways/, "The numbers along an axis can be read in more than one way."],
  [/don't fit an even or a log scale/, "The numbers along an axis aren't evenly spaced, so the axis may have a break in it."],
  [/^the y axis has names, not numbers/, "The side of this graph has names and no numbers, so there's no scale to measure against."],
  [/^no labels we can read/, "We couldn't find the numbers or names along one of the axes."],
  [/stand between its long marks$/, "The numbers along an axis stand between its marks, so we can't tell where each one starts."],
  [
    /run on past the box we found$|^the axes we found run off the page|^the only numbers along x are above/,
    "We couldn't tell which numbers belong to this graph's axes.",
  ],
  [/^points don't line up with the names/, "Some points stand between the names along the bottom, so we can't tell which name each belongs to."],
  [/^a line has readings with no marker/, "Some places where a line bends have no marker, so a reading may be hidden there."],
  [/^a line ends on the edge of the axes|is drawn outside the axes$/, "A line reaches the edge of the graph and may be cut off there."],
  [/^a curve bends too much/, "A line on this graph is a smooth curve, and the file doesn't hold enough of it to follow."],
  [
    /up and down too finely|meet in the graph, so they may be steps/,
    "The lines here go up and down in steps, and we can't tell the steps from the readings.",
  ],
  [/^a closed outline|^a closed line drawn/, "A shape is drawn over this graph, and we can't tell if it's part of a line."],
  [/^a few marks have lines through them|^a set of marks sits on the ends/, "We can't tell which of the short lines on this graph are error bars."],
  [/^a line that starts at some words|^a mark on its own/, "A line or a mark here could be a pointer or a reading, and we can't tell which."],
  [/^what we read joins points|^part of a line drawn/, "When we drew this graph again, a line didn't match yours, so we left it alone."],
  [/marks? in the graph we can't name$/, "There are marks on this graph that we don't recognise."],
  [/^a step line/, "This line goes up in steps, which we can read but can't draw again yet."],
  [/^too many points/, "There are more than 5,000 points on this graph, too many for us to draw again."],
  [/^no marks we can read|^too few marks/, "There's too little on this graph for us to read."],
];
/** A graph with no reason of its own was read, but not surely enough. */
export const UNSURE = "We read this graph, but not surely enough to put numbers on it.";

/** The one sentence for a graph's reasons. */
export function whyNot(blockers: string[]): string {
  return WHY.find(([re]) => blockers.some((b) => re.test(b)))?.[1] ?? UNSURE;
}
/** Whether a reason has a sentence, for the tests. */
export const hasSentence = (blocker: string) => WHY.some(([re]) => re.test(blocker));

/** The reasons for a graph that was read and can't be a table. */
export const STEPS = "a step line",
  CROWDED = "too many points";
/** More points than a page can draw again; most are a shape or a trace out of an instrument. */
export const MOST = 5000;
