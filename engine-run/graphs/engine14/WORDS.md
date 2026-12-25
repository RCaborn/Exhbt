# The words code puts on a picture

A picture carries words from two places. The planner wrote the title, the scales' names, the names of rows and lines, the note and the line on the test, and those are held to the write-up when the plan is read, and again by Haiku's last look (`eye.ts`). Everything else is written by code, and this page lists it. Each sentence is worked out from the marks that were drawn, agrees with the write-up, or isn't printed.

`{…}` is a gap that code fills in with a name or a number of the graph. A line can be taken off a finished graph with `recipe.hushed`: `draw/figure.ts` then leaves it out over the picture, under it, in the small drawing and behind "How the data was read".

## What each kind needs before it may be printed

| Mark | What it says | Its proof |
| --- | --- | --- |
| **M** | What a mark, a line or a place on the picture stands for | True by the way the form draws. Any noun in it ("student", "leaf") has the proof that N needs |
| **N** | How many there are, and the numbers of named marks | Counted from the rows drawn. The noun needs a column that tells the things apart and has exactly that many of them among the marks, or that number beside that word in the write-up. Without either it is "readings" ("records" where an answer in words is counted, "pairs" where two readings of one thing are set side by side, "lines" where each is a line). `proven.ts` |
| **S** | How a scale runs, and where it starts | Read from the scale that was drawn |
| **W** | How a line, a level or an average was worked out | Code's own sum over the rows drawn. A fitted line is called the student's own only where the write-up gives the same number |
| **O** | Which rows aren't on the picture, and why | Rows that code left out, counted. It never speaks of a blank inside a row or a line |
| **T** | "as the write-up says" | The sentence was found in the write-up |
| **C** | How sure a number is, and chance | The file's or the write-up's own range, standard error or p-value |

## Sentences with a guard of their own

- **"A gap this size could be chance"**, "p = {…}: a gap this size could be chance", "The gap could be anything from {…} to {…}, so it may be chance", "Nobody tested it, and a gap this size could be chance", and ", maybe by chance" at the end of a title. Printed only where the write-up says so itself: in words, by a p-value over 0.05 about this gap, or by a range with nothing at all inside it. Error bars that overlap, a missing test, a "lucky" reading and code's own sum of the scatter don't count. Where only the planner said it, that clause goes and the rest of its line stays. `chance.ts`, `proven.ts`
- **"One {…} can have several"**, "and one can have several". Printed only where the rows add up to more than all there are, which can't happen unless a record has several. `forms/ranked.ts`
- **"{…} students, one dot each"**, "Each dot is one student". See N. `proven.ts`
- **"{…} lower for every one more {…}"**. A slope with no unit along the bottom says "for every one more of" and the column's name. `forms/curve/fitted.ts`
- **A unit** on a scale or a number. The numbers' own, their heading's or the write-up's. A heading that holds an amount ("T30 extrapolated to 60 dB") gives none. `held.ts`
- **"A mark in the file is read as yes and an empty cell as no."** Only in a table of ticks, where every cell is a mark or empty. `table.ts`
- **"The resonances were put on each speaker's own scale"**. Only where the write-up says it did that. `forms/vowels.ts`

## Taken out, and not to come back

- Everything about a blank: "No figures at {…}", "{…} is missing for one", "No figures where a line is dashed", "Some figures are missing", "An open ring is a year with no number in the file", "An empty cell in the file is read as none", "{…} empty cells are drawn as nothing", "Days with no price were left as gaps". A blank is a break in the line, or no dot.
- "Every group is as wide as its whole."
- "the project's own fit" of a line that code fitted.
- "Between the dashed lines is chance", now "the usual variation".
- "The odds are for each test by itself, and don't allow for how many were run." The file doesn't say so.
- "Those that stand together over the line may share one cause, since neighbouring {…} are inherited together." True in a textbook, and nowhere in the student's work.

## Words from the reader of tables

These stand behind "How the data was read".

- **T** Read from {…}. / Read from {…}, sheet {…}. / Read from the write-up.
- **O** The "{…}" row is left out. (A row of totals, or one the write-up set aside.)
- **O** {…} is left out, as the {…} says. / The {…} reading is left out, as the {…} says. / {…} rows left out, as the {…} says.
- **O** {…} readings marked as not used are left out.
- **O** The file's own row of totals isn't drawn.
- **M** {…} values are written like "{…}" in "{…}" and read as the number.
- **M** {…} values in "{…}" are read as {…} and shown in {…}.
- **M** The table is turned round: one row for each {…} and {…}.
- **M** One row for each {…}: its average {…} and its average {…}.
- **M** Each reading stands at the middle of its stretch. / Each reading stands at the start of its stretch.
- **W** Each level line is {…} in that part. / Each tall tick is {…} in that group.
- **N** Not marked: {…}. / Not shown: {…}, as the write-up gives no number for it.
- **M** Kinds are read from how each source is written, so check them.

## Every sentence in draw/ and forms/

The titles that a form can give its own graph, the names a number is called by, and the questions put to the student are not on this list: the first two aren't printed on a planned graph, and the third isn't on the picture. The form that draws a plan as asked (`forms/asked.ts`) is on another branch and lists its own.

### draw/apart.ts

- **W** Each line joins the middle reading of every {…}

### draw/core.ts

- **N** {…} {…} past {…} {…} drawn at the edge
- **N** {…} {…}, one line each.
- **N** {…}, all of them counted.
- **N** {…}{…} and their {…}.
- **N** {…}, one line each.

### draw/counted.ts

- **M** One {…} per {…}{…}.

### draw/curves.ts

- **M** Each set shows
- **M** Sets show up to
- **S** The scale is logarithmic
- **M** Each tall line has 95% of its {…} to the left
- **M** The upright lines are {…}
- **M** The tall lines are {…}

### draw/feel.ts

- **N** {…} Arrow keys read the graph point by point.

### draw/figure.ts

- **O** The file's own rows of totals aren't drawn.
- **O** The file's own row of totals isn't drawn.
- **S** The scale in full: {…}.
- **M** Ticks in the small graph{…} are {…}.

### draw/levels.ts

- **M** Thick lines are the {…}s
- **M** Thick lines are {…}s
- **M** The thick line is the {…}

### draw/lines.ts

- **S** Each grid line is 10 times the one {…}
- **S** Along the bottom, each step{…} doubles
- **S** Along the bottom, each step{…} is {…} times the last
- **M** The line is "{…}"
- **S** The scale stops below zero
- **M** Small {…} are {…}{…}, large ones their {…}
- **N** {…} are {…}{…}, bars their {…}

### draw/parts.ts

- **S** The scale ends at {…}
- **S** The upright scale starts at {…}%, not zero

### draw/plane.ts

- **S** Both scales are logarithmic
- **S** The {…} scale is logarithmic
- **M** The other line joins
- **W** The straight line is fitted to {…}
- **W** The line is fitted to the other {…}
- **W** The line is fitted to {…} of them

### draw/rows.ts

- **M** The rows without a name are, from the top, {…}
- **S** The scale stops below zero
- **S** The scale starts above zero

### draw/run.ts

- **S** The upright scale is logarithmic
- **M** Lines join the {…}
- **W** The short black lines are {…} averages

### draw/scale.ts

- **N** {…} starts at {…}, not zero
- **N** {…} starts above zero

### draw/strips.ts

- **S** The scale is logarithmic
- **M** Each tall tick has 95% of its {…} to the left
- **M** The tall tick has 95% of the {…} to its left
- **M** The {…}tick is the {…}

### draw/whisker.ts

- **M** Thin lines show {…}.
- **O** {…} is shorter than most of the {…}, so it isn't drawn
- **W** A standard deviation says how far readings usually lie from their average. A long line means they were spread out.
- **C** A standard error says how far the average itself could easily be out. It isn't how far the readings are spread.
- **C** The thin line is where the true average could be{…}. The shorter it is, the surer the average.
- **M** The project gives a ± with each number and doesn't say what it stands for.
- **M** Where no thin line shows, it is shorter than its {…}

### draw/whole.ts

- **M** Each dash is 1%{…}.
- **N** {…}{…}, one dash for every {…}.
- **N** {…} in all, one {…} each, as long as its share.
- **N** {…} in each, one {…} each.
- **N** {…} in all, one {…} each.
- **N** {…}one {…} each, as long as {…}.
- **S** Each share is rounded, so {…} make {…}.

### forms/agree.ts

- **N** {…} a reading from only one of the two, so there is no line for {…}.
- **N** {…} {…}, one line each: {…}{…}.
- **M** One line each: {…}.
- **M** One line for each {…}: {…}.
- **M** Each line is how far from normal.
- **M** Each line is {…}.
- **M** Each line is one {…}: {…}.
- **M** One line per {…}.
- **M** The bold line is {…}.
- **W** Each line stands at the average of its two readings.
- **M** Each line stands at what {…} said.
- **W** A normal spread is worked out from the average and the standard deviation of these readings, and each one is set against the place its rank would have there.
- **W** The two curves hold 19 in 20 readings at each place when the spread is normal.
- **W** The gap changes along the picture, so the lines follow it. Over all of them the average is {…}, and 19 in 20 fall between {…} and {…}.
- **W** The outer lines are 1.96 standard deviations of the gaps either side of the average, worked out from the rows.
- **N** {…} of {…} fall outside them.
- **W** {…} {…}. {…}. {…} of {…} stray outside what a normal spread would give. The average is {…} and the standard deviation {…}.
- **N** {…} of {…} are more than {…} out.
- **N** {…}The widest gap is {…}.
- **W** {…}The average {…} is {…} and 19 in 20 fall between {…} and {…}.
- **W** At {…} the average is {…}.

### forms/band.ts

- **T** The file has the estimates on a log scale. They are drawn as the percentages the write-up gives.
- **S** The scale starts at {…}, not zero.
- **M** Each line is the {…} at {…}.
- **M** Each line is {…}, low to high.
- **M** Each dot is {…}, its line the {…}.
- **M** Each dot is {…}, its line a {…} each side.
- **M** Each dot is {…} {…}, its line from {…} to {…}.
- **N** {…}: {…} {…}, somewhere from {…} to {…}, and {…} {…}, from {…} to {…}.
- **W** The average was {…} in {…} and {…} in {…}.

### forms/boxes-cross.ts

- **W** Each dot is one {…}; the upright line is the average.

### forms/boxes-each.ts

- **M** Dots are {…}; the line is the whole {…}'s {…} together.
- **M** Each dot is one {…}. The line is its whole {…}'s {…} together.
- **W** Each dot is one {…}; the upright line is the average.

### forms/boxes.ts

- **M** The file has {…} for each {…} and no single readings, so none are drawn.
- **S** Each step along the bottom is ten times the last.
- **W** {…}The middle one has as many below it as above.
- **W** The thin line runs on to the least and the most, a quarter of them on either side.
- **C** A standard deviation says how spread out they are. It doesn't say how sure the average is.
- **M** The highest is at the top.
- **W** Half are above the dot. Thick line: middle half.
- **W** Half are above the dot and half below. The thick line holds the middle half.
- **W** Dots are averages. Lines show the usual spread.
- **W** The dot is each {…}'s average, and the line one standard deviation either way.

### forms/build-cross.ts

- **W** Both lines are worked out from the file: {…} fixed, {…} for each and {…} charged for each.
- **N** {…} {…} at the {…} {…} expected.
- **M** The thin lines are the loss or gain.
- **M** Each thin line is the loss or gain at that many {…}.
- **M** The thin lines are the gap between the two{…}.
- **N** {…}. At {…} {…}, {…} is {…} and {…} {…}.

### forms/build-read.ts

- **W** The file gives no total, so both are added up from its {…} lines.
- **T** The two totals are the write-up's own numbers.

### forms/build-sway.ts

- **N** {…} more moved it by less.
- **M** Each stroke is {…}.
- **M** How far each assumption alone could move the {…}. Each stroke is {…}.

### forms/build-way.ts

- **M** The steps stand in order of size, not in the file's own order.
- **S** The scale starts at {…}, not zero, so the totals look short.
- **M** Each stroke is {…}{…}.
- **M** Each stroke is {…}, pointing the way {…} went.

### forms/cases.ts

- **M** Each column is one {…}. Large dots {…}.
- **M** Each column is one {…}{…}; the large dots {…}.
- **M** One dot is one {…}.
- **N** {…}, one dot each, in the same place for both.
- **S** {…}, one dot each. All the rows are drawn the same length, so a longer one is a larger share.

### forms/classes.ts

- **O** Left out, with no place on the scale: {…}.
- **N** {…} no edge in the file, so {…} drawn as wide as the step beside it.
- **O** The steps aren’t all as wide, so a wider one spreads its dots along more of the scale.
- **N** {…} {…}, one dot each.
- **M** Each dot is {…} {…}{…}.
- **M** Nothing was counted.
- **N** {…} of {…} {…}, {…}. The fullest step is {…}, with {…}.

### forms/clock-net.ts

- **M** Each dot is where the line would leave the ball.
- **M** Each dot is where a line at right angles to the plane would leave the ball (its pole).
- **W** The curve runs through the dots, and the fold's axis stands at right angles to it.
- **M** Each plane was taken to dip to the right of its strike, since the table doesn't say which side.
- **O** {…} with a gap {…} left out.

### forms/clock-wheel.ts

- **M** A radar joins these up into a shape, and the shape changes with the order the spokes are put in. Here every measure has a row of its own.
- **M** The rows run from where {…} is furthest ahead to where it is furthest behind, and a number at the end with no name to it is for {…}.
- **N** {…}, a row for each {…}.
- **M** A row for each {…}, a dot for each {…}.
- **M** Each row is {…} {…}, with a dot for each {…}.
- **N** {…} is highest on {…} of {…} {…}{…}{…}.

### forms/clock.ts

- **N** {…}{…}, one at each end of its line.
- **W** The average is worked out as a direction, so 350° and 10° average to 0°. The arrow would reach the ring if {…}; it goes {…}% of the way (mean resultant length {…}).
- **W** The average is worked out round the clock.
- **N** {…} here means within {…}° of it.
- **M** Each dot stands for {…} {…}.
- **O** Only the {…} {…} are drawn, of {…}.
- **O** {…} {…} had no {…} and {…} left out.

### forms/control.ts

- **W** The limits are the average, three standard deviations either side.
- **W** The limits are the average, 2.66 times the usual step from one reading to the next either side.
- **W** The limits come from how far apart the readings in each sample are, as an averages and range chart works them out.
- **W** The limits are three standard errors either side of the overall share, and wider where fewer were looked at.
- **W** The limits are three standard errors either side of the overall rate, and wider where less was looked at.
- **W** The limits are the average count, three times its square root either side.
- **T** The limits are the ones the write-up gives.
- **W** They were worked out from the first {…} {…}.
- **N** {…} more outside {…} named when pressed.
- **W** Each pale dot is one reading; the limits are for the averages.
- **W** Each large dot averages {…} small ones. Dashed lines mark the usual range.
- **M** One dot a {…}, in order. Dashed lines mark its usual range.
- **N** {…} {…} in order, {…}. Between the dashed lines is the usual variation.
- **M** None is outside.
- **W** {…} in a row are {…} the middle, from {…}.

### forms/course.ts

- **O** {…} {…} left out, with no {…} in the file.
- **S** Each line across doubles.
- **S** Each line up doubles.
- **M** The bracket marks the {…}.
- **M** Each stem is {…}, the {…} bracketed.
- **M** Each stem is {…}, the {…} bracketed{…}.
- **M** Each dot is {…}, each line {…}.
- **N** {…} {…}, a dot each. The line over each {…} is its {…}.
- **S** {…}: {…} in the {…}, {…} of {…}, where {…} would fall if spread evenly.
- **N** {…}: {…} in the {…} and {…} elsewhere.
- **M** The {…} {…} in each {…}: {…}.

### forms/cross.ts

- **N** {…} {…} {…} no answer {…}, so {…} counted.
- **O** {…} {…} {…} no time in the file, so {…} counted.

### forms/curve/fit.ts

- **W** Read off the line, then multiplied back up.
- **W** Dots are known amounts. Each {…} is read off their line, then multiplied back up.
- **M** Dots are known amounts. Each {…} is read off their line.
- **N** {…} read off it: {…}.
- **N** {…} more {…} for each {…}.

### forms/curve/fitted.ts

- **N** {…} is past the last reading.
- **W** Dots are measured, the line is calculated.
- **N** {…}. The line is what the design should do.
- **W** The fit gives {…} times the {…} for every 10 °C.
- **N** {…} Each 10 °C warmer gives {…} times the {…}.
- **W** It goes from {…} to {…}. The temperatures are spaced as one over kelvin, so the fit is a straight line.

### forms/curve/line.ts

- **W** {…} curves, the finding's named.
- **W** Each curve is one {…}.
- **N** {…} is drawn again, close up.

### forms/curve/plane.ts

- **N** {…} starts. Bold arrows end with {…}.
- **N** {…} starts, and where each one goes.
- **M** An arrow for each of {…} starts, bold where it ends with {…}. {…} are followed all the way.
- **M** An arrow for each of {…} starts, and {…} runs followed all the way from their open dots.
- **N** {…} runs, each from its open dot to where it ends.
- **N** {…} against {…}, {…} runs followed from start to end. {…}.

### forms/curve/roc.ts

- **N** {…} {…}, tried at every cut-off.
- **M** One test, at every cut-off.

### forms/curve/tracks.ts

- **M** Each line is one sample{…}.
- **N** {…} samples{…}. A longer line is more of it.
- **W** Thick lines are averages.
- **W** The thick lines are averages.

### forms/evens.ts

- **W** The straight line is where the two are equal.
- **M** Each dot is the share so far.
- **M** Each dot is the share so far, adding {…} from the least.
- **M** A bigger dot has more {…}.
- **M** Each dot is one level of {…}, bigger where it has more {…}.
- **M** Each dot is one level of {…}.
- **M** If all had the same it would be {…}. The Gini index is {…}.
- **W** On average it was {…} points too {…}.

### forms/events.ts

- **O** {…}{…} {…} no date that can be placed, so {…} left out.
- **M** The space between two {…} is the time between them.
- **M** Above the line: {…}. Below: {…}.
- **N** {…}, one dot each, where {…} in time.
- **N** {…}, spaced by the time between them.

### forms/family/between.ts

- **M** Between two readings the line is taken to run straight.
- **M** Heights are drawn {…} times too steep.
- **N** {…}Each stroke is the gap between the two{…}.
- **N** {…} readings along two lines.
- **M** Bold where it {…}, faint where it {…}.
- **N** {…} readings along one line. Bold strokes show where it {…}, faint where it {…}.
- **N** {…} is lower by as much as {…}.
- **N** {…} is higher by as much as {…}.
- **M** Between the two lines {…} went and {…} came.

### forms/family/halving.ts

- **N** {…} under the smallest amount the test can measure {…} drawn.
- **W** Each {…} comes from the straight line through the bold dots.
- **S** {…}, one dot each. Each grid line is half the one above.
- **S** {…}, a line each. Each grid line is half the one above.
- **S** {…} from {…}, a line each. Each grid line is half the one above.
- **S** {…} on a scale of doublings.
- **S** {…} on a scale of doublings. The {…} is {…}.
- **S** {…}, one line each, on a scale of doublings. The {…} is {…} on average, from {…} to {…}.

### forms/family/parts.ts

- **W** Each share is the amount divided by everything in that {…}.
- **O** {…} {…} left out, because not every {…} was counted then.
- **M** One stroke a {…}, cut into {…}.
- **N** {…} went from {…} of the whole in {…} to {…} in {…}.
- **N** {…} as shares of a whole over {…}. {…}In {…}: {…}.

### forms/family/pattern.ts

- **W** The reading in the dark, {…}, is taken off every one.
- **T** The curve is fitted again here from the readings, and gives the write-up's own numbers.
- **W** {…} and the fitted curve.
- **W** {…}, a dot each, and {…}. What the curve missed is under it.

### forms/family/powers.ts

- **W** Each slope is fitted to the bold dots. The faint ones weren't used for it.
- **O** The faint dots aren’t in the slopes.
- **M** One dot a reading.
- **N** {…}, one dot each.
- **S** {…} Both scales go up in {…}.
- **M** Ten times the {…} gives about {…}.
- **N** {…} Ten times the {…} gives about {…}.
- **W** {…} has a slope of {…}{…}, so ten times the {…} gives about {…} times {…} {…}.

### forms/family/standings.ts

- **W** Each place is worked out from the {…}{…}.
- **N** {…}’s line stops after {…}.
- **N** {…}, a line each. First is at the top.
- **N** {…}, a line each, by where they finished in each of {…}. First is at the top.
- **N** {…} finished {…} in {…} and {…} in {…}.

### forms/family/starts.ts

- **N** {…}, one for each level of {…}. On the left, where each {…}.
- **W** {…}, one for each level of {…}, a dot for every reading. On the left, where each curve {…}.
- **W** R squared for a straight line through them is {…}.

### forms/field.ts

- **S** One reading in every {…} is drawn, evenly spaced, out of {…}.
- **M** Each dot is the highest of the {…} readings that stand side by side there, {…} in all.
- **M** The bold line is one path, followed from the open ring a short step at a time the way the arrows round it point.
- **M** The line runs between {…} on either side of {…}, nearer the one that is closer to it.
- **S** The picture is to scale.
- **N** {…} places, an arrow each.
- **N** {…} places. Each arrow points the way both {…}.
- **N** {…} arrows. Longer ones are faster.
- **N** {…} {…}, an arrow each. It points the way things move, and longer is faster.
- **N** {…} dots, larger for higher readings.
- **M** Each dot is the highest of {…} readings side by side. Larger is higher.
- **N** {…} {…}, a dot each. Larger is {…}.
- **N** {…} {…}, one dot each. The larger the dot, the {…} the {…}.
- **M** One path is drawn: it starts at {…} and ends near {…}.
- **N** {…} {…}.{…}{…} The highest is {…}, {…}; the lowest is {…}, {…}.
- **N** {…} of {…} {…} at {…} or more and {…} under it.
- **W** {…}, the average {…} it.

### forms/forks-read.ts

- **C** An average is each amount multiplied by its chance, added up.

### forms/forks.ts

- **M** No branch has a number.
- **M** A thread is {…} in 100 chances.
- **M** One thread is {…} {…} {…}{…}.
- **M** Threads that run past the end of a branch are those that {…}.
- **M** Each choice, its chances and what they're worth.
- **C** A thread is one chance in a hundred.
- **M** A thread is {…} chances in a hundred.
- **M** One thread is {…}{…}.
- **M** Threads past the line {…}.
- **N** {…} records in all. Threads that run past the line are those that {…}.
- **N** {…} records, parted by each question.
- **N** {…} {…}. Threads past the line {…}.
- **N** {…} {…}. Threads that run past the line are those that {…}.
- **N** {…}{…} in all{…}. {…}. One thread is {…}.

### forms/funnel.ts

- **W** An average counts each {…} for as much as it is exact{…}.
- **O** {…} of the {…} {…} no standard error, so {…} drawn.
- **W** The standard error of {…} is an estimate: the file has none for {…}.
- **C** Chance alone would put 95 in 100 {…} between the dashed lines, if they all measured one thing. {…} the average of all {…}, {…}.
- **N** {…} {…}, a dot each. The higher, the more exact.
- **N** {…} {…}, one dot each: further right for a larger effect, higher up for a more exact {…}.
- **C** The {…} smaller {…} average {…} and the {…} larger {…}. All {…} together average {…}, from {…} to {…}, 95% sure. {…} of them {…} outside where chance alone would put 95 in 100.

### forms/grid.ts

- **M** Rows and columns are in one order that puts those most often mixed up side by side.
- **M** The {…} are in an order that puts like by like.
- **M** The {…} with the most come first.
- **M** The other {…} hours had {…} of the {…}.
- **M** Bigger means more often together.
- **M** The bigger the dot, the more often the two came together.
- **M** Bigger means a closer link; an open ring means opposite ways.
- **M** The bigger the dot, the closer the link. A ring means one goes up as the other goes down.
- **M** Bigger means further from zero; a ring is below it.
- **M** The bigger the dot, the further the {…} is from zero. A ring is below it.
- **M** Bigger means more.
- **M** The bigger the dot, the higher the {…}.
- **M** A dot for each {…}.
- **N** {…} {…}. A dot for each {…} that had it.
- **N** {…} {…}. The diagonal is right.
- **N** {…} {…}, {…}. Those on the diagonal are right.
- **M** A dot for each time it came up.

### forms/ground.ts

- **N** {…} open {…} no figure.
- **M** Larger dots are more {…}.
- **M** Each dot is a square {…} across. A larger dot is more {…}.
- **M** Each dot is {…}.
- **N** {…} Larger dots are higher figures.
- **N** {…} A larger dot is {…}.
- **M** The highest {…} was {…}{…}, and the lowest {…}{…}.
- **W** {…} of {…} lie within {…} of one another's middle.

### forms/joins.ts

- **T** Joined by {…} linkage, as the write-up says.

### forms/levels.ts

- **M** The climb is from the lowest stage before the peak.
- **M** Each level is a stage, at its energy.
- **M** Each level is a stage, at its energy. Arrows show what there is to climb.
- **N** {…}{…}. It climbs {…}, from {…} to {…}.

### forms/linked.ts

- **O** {…} {…} left out, with only one name in {…}.
- **N** {…} {…} a name to itself and {…} drawn.
- **O** {…} {…} no link in the file.
- **O** {…} {…} in the list {…} left out.

### forms/links-read.ts

- **W** The way through is the numbers on its two arrows multiplied.
- **O** {…} {…} with no amount {…} left out.
- **M** The numbers are in {…}.

### forms/net.ts

- **O** {…} with the fewest links aren't drawn.
- **M** One line for {…}{…}.
- **N** {…} dot for each {…}. {…} {…} another.
- **M** A dot for each {…}, a line for each {…}.
- **M** One dot for each {…}. A thicker line is more {…}.
- **M** One dot for each {…}, and one line for each {…}.
- **N** {…} is on {…} of those, and {…} are without {…}.
- **N** {…} {…} and {…} {…}. {…} is linked to {…}{…}.
- **M** Dotted: the {…} {…} that {…}.
- **M** The {…} dotted {…} are between {…} without {…}.

### forms/orbit-draw.ts

- **M** Press any reading for where it stands and when.

### forms/orbit.ts

- **N** {…} {…}, each starting at its open dot.
- **N** {…} runs, each from its open dot to where it rests.
- **M** One run, from its open dot to where it rests.
- **M** Each arrow shows where that mix heads next.
- **N** {…} runs, each from its open dot to a full one. The arrows show which way things move from anywhere else, shaded by where they end.
- **M** A dot for each start, shaded by where it ends.
- **M** Each small dot is a start, shaded by where it ends. {…} are followed from an open dot to a full one.
- **N** {…} runs, open dot to full. Bold ones end {…}.
- **M** The lined space is the {…}.
- **N** {…} The lined space between is the {…}.
- **M** Each dot is one {…}. The bold loop is the first time round.
- **M** Each dot is one {…}, further right for more {…} and higher for more {…}. The bold loop is the first time round.
- **M** A dot every {…} years, from the open one to the full one.
- **M** Each dot is one {…}.
- **M** Each dot is one {…}, further right for more {…} and higher for more {…}.
- **M** Seen from the side, from the open dot to the full one.
- **M** Each path runs from an open dot to a full one.
- **S** Each path runs from an open dot to a full one, seen from above and true to scale.
- **M** Seen from above, from the open dot to the full one.
- **S** The track from above, true to scale, from the open dot to the full one{…}.
- **N** {…}, {…} {…} followed. None comes to rest. {…} runs from {…} to {…}, and {…} from {…} to {…}.
- **M** The runs part at {…} and {…}{…}.
- **N** {…}, round {…} {…}{…}. {…} {…} first and {…} {…}.
- **N** {…} goes from {…} and {…} to {…} and {…}.
- **M** A track seen from the side. It starts at {…}, reaches {…} at the top and covers {…} along the ground.
- **M** A track seen from above. {…}.

### forms/panels.ts

- **N** {…}{…} picture for each of {…} {…}{…}.

### forms/path.ts

- **O** The numbers on the arrows are each in units of their own, so only the way through and the direct one can be compared.
- **M** The more threads an arrow has, the {…}. One thread is {…}{…}.
- **M** A minus means that as one goes up, the other goes down.
- **C** A broken arrow is one that could be nothing.
- **M** No arrow has a number.
- **M** One thread is {…}.
- **M** One thread is {…}. The bold ones end in {…}.
- **M** One thread is {…}, on its way from one box to the next.
- **M** Bold threads run all the way through.
- **N** {…}Bold threads run all the way from {…} to {…}. The more there are, the stronger that way is.
- **N** {…}Each arrow has its own number, in its own units.
- **N** {…}The more threads, the stronger the link. The bold ones run all the way through.
- **M** More threads, stronger link.
- **N** {…}The more threads an arrow has, the stronger the link.

### forms/people.ts

- **M** Each point is one {…}’s own {…}, and the {…} is the {…} of those.
- **N** {…} of the {…} went {…}{…}{…}{…}.
- **N** {…} {…} and their {…}{…}{…}.
- **N** {…} {…}, one dot each{…}. The line across a column is {…} {…}{…}.
- **N** {…} {…}, one thin line each{…}. {…}.

### forms/piles.ts

- **N** {…}, the shared ones strongest.
- **N** {…}. The strongest dots are where both groups have as many.
- **M** At {…} there are {…} against {…}.
- **N** {…}% of the two groups lies in the same place.

### forms/placed.ts

- **O** {…} no place on the two scales, so there is no dot for {…}.
- **M** Each line joins one {…}, {…} to {…}.
- **M** Each line joins one {…}.
- **N** {…} {…}, a dot for each{…}.
- **M** One dot for each {…}.
- **N** {…} {…}, a dot for each. The closer two are, the more alike{…}.
- **M** One dot for each {…}. The closer two are, the more alike.
- **M** The closer two {…} are, the more alike.
- **S** Nearest the middle of their own {…}: {…}. A middle is the average place of a group's {…}.
- **O** Only the distances on this kind of map mean anything, so there are no numbers along its edges.
- **M** The two together hold {…}% of the variation. The rest is not on the picture.
- **S** {…} of {…} stand nearest the middle of their own {…}.
- **N** {…} moves furthest between {…} and {…}.
- **N** {…} and {…} stand closest.
- **M** The two together hold {…}%.

### forms/places.ts

- **O** {…} {…} no coordinates and {…} on the map.
- **N** {…} {…} on the same spot as another.
- **S** The map covers too much of the globe to have one scale.
- **S** The scale is true across the middle of the map.
- **W** A typical distance is the middle one of the group's, straight to the line.
- **M** The coast is from Natural Earth, a free map of the world.
- **M** The lines in the map file are nowhere near these places.
- **O** {…} {…} no square on this map.
- **M** Each number is {…} over {…}, for every {…}.
- **S** The squares are one size, so a large place doesn't look like more.

### forms/prices.ts

- **M** The file has {…} prices, and this is {…}'s.
- **M** The tick on the left is the opening price and the one on the right the close.
- **M** The change is from one closing price to the other.
- **M** Each line is a {…}'s lowest to highest price.
- **M** Each line is a {…}'s lowest to highest price, with ticks for open and close.
- **M** Each line is one {…}, from its lowest price to its highest.
- **M** From {…} to {…} it went {…} {…}, from {…} to {…}. Highest {…} on {…}, lowest {…} on {…}.

### forms/pyramid-read.ts

- **M** The file has one side as numbers below nothing, which is how a spreadsheet draws it leftwards. They are read as plain counts.
- **W** The file has {…} ages, a year each. They are added up in fives here.
- **N** {…} recorded as “{…}” {…} drawn.
- **M** A spreadsheet had turned {…} into a date ({…}). {…} read as {…}.
- **M** The file has {…} dates. The first and the last are drawn.
- **O** {…} with no age or no sex in the file {…} left out.
- **M** Their ages are put together in {…}.

### forms/pyramid.ts

- **M** Only {…} is drawn. The file has {…} too.
- **M** The steps cover different lengths, so each row is as tall as what it covers{…}.
- **S** Counts are rounded to the nearest whole dot, and a side with anybody in it has one at least.
- **M** Bold ones are what one side has over the other.
- **M** Bold ones are the extra {…}.
- **M** Bold ones are how many more {…} than {…}.
- **M** The line is {…}. Bold dots are the {…} since.
- **M** Taller rows cover more {…}.
- **N** {…}: {…} {…} and {…} {…}{…}. {…}The largest is {…}, with {…} {…} and {…} {…}.
- **M** In all, {…} {…} and {…} {…} over {…} {…}.

### forms/quarters.ts

- **O** {…} {…} no score and {…} left out.
- **W** Each {…}'s place is the average of its answers, about {…} to each.
- **M** Press one for its scores afterwards.
- **M** The file calls those of {…} and over high.
- **W** Lines mark the averages.
- **M** Half stand each side of a line.
- **M** Bold ones score {…} or more.
- **N** {…}, each in the square of its two scores.
- **N** {…}, each placed by its two {…}.
- **N** {…}, placed by two {…}.
- **N** {…} more {…} named when pressed.
- **W** The lines stand at the averages: {…} across and {…} up.
- **S** The lines stand at the middle {…} on each scale.
- **T** The lines stand where the write-up puts them.
- **S** {…} on the scale across and {…} on the upright one count as high.
- **S** The lines stand at the middle of each scale.
- **N** {…} of {…} {…} {…}{…}{…}. {…} runs across and {…} runs up.

### forms/ranges-read.ts

- **W** The file gives each number's standard error. The range is {…} of them either side{…}.

### forms/ranges.ts

- **O** {…} {…} what the others are set against, so {…} no range.
- **O** {…}{…} {…} no range in the file, so {…} left out.
- **O** The file has a row called {…}. It is the starting point the others are added to, and tells you nothing by itself, so it isn't drawn.
- **C** Each number is times the odds, with the range it could be{…}.
- **C** Times the odds, with the range each could be{…}.
- **M** Times the odds, and the range{…}.
- **C** The line is the range it could be{…}.
- **C** Lines show where each could be{…}.
- **S** Each step along the bottom is so many times the one before, because these numbers multiply.
- **C** An open dot is a row whose range takes in no difference.
- **M** The highest is at the top.
- **M** The larger the dot, the {…}.
- **M** An arrow is a range that runs on past the edge. Press it for the whole of it.
- **C** {…}The dot is how many times the odds, the best estimate; the line is the range it could be{…}.
- **C** {…}The dot is the best estimate; the line is the range it could be{…}.
- **M** How many times the odds.

### forms/ranked.ts

- **O** {…} {…} had none of these.
- **S** Each row is rounded to the nearest {…}, and one with fewer still has its dot.
- **M** Each of the {…} more is a block of its own, the largest first.
- **M** One {…} can have several, so the rows add up to more than {…}.
- **N** {…} can have several.
- **M** Every row is the same {…} {…}{…}. Coloured dots have it{…}.
- **M** One can have several.
- **M** The first {…} of {…} make up {…}%.
- **M** Out of {…} {…}, and one can have several.

### forms/round.ts

- **M** Each line starts from its own reading at 0°, so 0 dB is as loud as from the front.
- **N** {…} readings, a dot each. Further out is {…}.
- **W** {…} readings, one dot each, at the angle it was taken. Further from the middle is {…}.
- **N** {…} right round a circle. {…}.

### forms/scale.ts

- **N** {…}, one dash each, taller for a stronger answer.
- **N** {…} The taller the dash, the stronger the answer.

### forms/sets.ts

- **O** {…} {…} had no result for one of the {…}, and {…} counted as not in it.
- **N** {…} more {…} in none of them, and {…}’t drawn.
- **M** One dot is {…} {…}.
- **M** Each dot is one {…}.
- **N** {…} {…}, a dot each. Filled circles show which {…}.
- **M** Nothing is left in any of them.

### forms/sift.ts

- **M** One line for {…}.
- **M** One line for {…}. It turns down where {…} dropped out.

### forms/skyline.ts

- **M** How unlikely did a result have to be before you counted it? Give the p value you used as your line.
- **O** {…} of the lowest {…} aren't drawn, because they would lie over the others. They are counted.
- **O** {…} {…} {…} no result in the file.
- **T** The line is where the write-up drew it: {…}.
- **N** {…} of {…} passed the line.
- **N** {…} of {…} {…} passed the line.
- **C** The strongest stands at {…} {…}{…}, a chance of {…}.

### forms/spans.ts

- **N** {…} {…} in the file, so {…} drawn.
- **O** {…} {…} no start or no end in the file, so {…} drawn.
- **O** {…} {…} no end in the file, so {…} to {…}, {…}.
- **M** The rows are in the order they {…}.
- **N** {…} of the {…} rows have no name beside them, to keep the picture clear. Press a row to read its name.
- **S** The dates are in {…}.
- **M** Dashes are bolder once past the planned finish.
- **M** Thin lines were the plan, dashes what happened.
- **M** The thin line is the plan and the dashes what happened, bolder once past the planned finish.
- **N** {…} line{…} {…}, the dashes {…}.
- **M** A gap is time between.
- **M** Which of the two is right for {…}? It ends before it starts.

### forms/spots.ts

- **M** In the {…} it was {…} of {…}, and everywhere else {…} of {…}.
- **S** The pitch is drawn to scale, 68 m wide. The penalty area is the laws' own, 16.5 m deep and 40.3 m wide.
- **S** Drawn to scale: a step is as long up as it is across.
- **O** {…} {…} {…} no place in the file, so {…} drawn.
- **M** The light dots: {…}.
- **M** The bold ones went in.
- **M** The bold ones {…}.
- **N** {…} of {…} {…} from inside the penalty area {…}, and {…} of {…} from outside it. {…} in all.

### forms/squares.ts

- **M** Without {…} {…}, named in the table.
- **M** Squares are {…}{…}.
- **M** Each square is {…} {…}{…}.
- **N** {…} Larger dots are higher figures.
- **N** {…} A larger dot is {…}.
- **M** One line is the lowest fifth, five the highest.
- **N** {…} One line is the lowest fifth for {…}, five the highest.

### forms/stars.ts

- **S** A magnitude is a smaller number the brighter the star, so the scale runs downwards.
- **C** A star counts as the cluster's own at a chance of {…} or more.
- **O** {…} no colour or no brightness in the file, so {…} drawn.
- **S** Showing 5,000 of {…} stars, chosen evenly.
- **M** One dot a star. The brightest are at the top.
- **N** {…} stars, one dot each, the brightest at the top and the hottest at the left.
- **M** One dot a star: {…} belong to the cluster and grey ones don't.
- **N** {…} stars, one dot each, the brightest at the top. {…} belong to the cluster; the grey ones don't.
- **M** It turns off at {…} in brightness and {…} in colour.

### forms/stay.ts

- **N** {…} {…} {…} no {…}, so {…} drawn.
- **M** Those with no {…} count as still there on {…}, {…}.
- **M** The {…} pale lines are the other {…}.
- **M** The line with no name is {…}.
- **M** The lines with no name are {…}, from the top.
- **M** A broken line has fewer than {…} {…} still being followed.
- **S** The scale starts at {…}%, not zero.
- **M** Each dot is the share {…}.
- **M** Each dot is the share {…} {…}, out of all {…} started.
- **N** {…}Each line is {…}, as long as {…}{…}.
- **M** The line falls as {…} go.
- **N** {…}The line falls each time one {…}.
- **S** Each step down is one {…} {…}{…}.
- **S** {…}Each step down is one {…} {…}{…}.

### forms/steps.ts

- **M** Some people gave no answer to some of these. Each share is out of those who did, from {…} to {…} of {…}.
- **N** {…} is read as {…} and {…} as {…}{…}.
- **M** Some people left a line blank. Each share is out of those who answered it.

### forms/thirds.ts

- **O** {…} {…} 100%, so {…} left out.
- **M** Each part is drawn as its share of the three together.
- **M** The lines inside are the texture classes of {…}.
- **W** Rings are averages.
- **N** {…} The nearer a corner, the more of it there is.
- **N** {…} Nearer a corner means more of it.
- **M** Each dot is a {…}, nearer its larger parts.
- **N** {…}{…} {…} drawn because {…} three parts don't add up to 100%.
- **S** Each side is a scale from 0 to 100%. {…}, to where each part is read.
- **W** A ring is the average of a group.
- **M** Dots that touch in a row have the same three numbers.
- **N** {…} {…} on a border and {…} counted {…}.
- **M** Each part is out of 100%.
- **M** What are the three parts of each one? They should add up to 100%.

### forms/tracks-say.ts

- **N** {…} was as high {…}.

### forms/tracks-strips.ts

- **M** The line across {…} is {…}, {…}.

### forms/tracks.ts

- **T** The {…} reading of {…} is left out, as the write-up says.
- **T** {…} stayed out of the sum, as the write-up says.
- **S** {…}, to scale. Wider means coarser.
- **N** {…}, each at its true thickness. Further right means coarser grains.
- **N** {…}. Wider means more of it.
- **S** Counts have a scale of their own.
- **N** {…}. Longer means a larger share.
- **N** {…}, a stroke at each. Longer means a larger share of all that was counted there.
- **N** {…}, one dot each in every strip.
- **W** {…}, a dot each. The lines are calculated.
- **W** {…}, one dot each in both strips. The thin lines are the calculated curves.
- **W** The bold ones are past the limit.
- **W** The measured cut-off is {…} and the calculated one {…}.

### forms/tree.ts

- **M** Lines join each {…} to what it's under.
- **M** A line runs from each {…} back to what it {…}.
- **M** Forks show {…}{…}.
- **M** Forks further right differ more.
- **M** Each fork joins the two groups most alike. The further right it is, the more they differ.
- **N** {…} {…} in all. {…} has {…} under it: {…}.
- **N** {…} {…} {…} {…} at {…}. The most alike are {…}, at {…}. {…} {…} in all.
- **N** {…} {…}, one line each.

### forms/volcano.ts

- **O** {…} of the {…} that didn't pass aren't drawn, so that the page stays quick. They are counted.
- **M** The odds allow for how many tests were run at once.
- **N** {…} too unlikely for the file to give a number {…} at the top.
- **C** The dashed lines: {…}a chance of 1 in {…}. The bold ones are past {…}.
- **M** One dot a {…}. {…} of {…} passed {…}.

### forms/vowels.ts

- **N** {…} in the file.
- **S** The resonances were put on each speaker's own scale, so they have no unit and a distance is in steps of it.
- **S** Both charts have the same scales, so a distance in one can be set against the other.
- **W** The distance is between the average places of the two vowels, along both resonances at once.
- **O** {…} {…} {…} no place on the two scales, so there is no dot for {…}.
- **N** {…} past the left edge, up to {…}, and {…} drawn on it.
- **N** {…} {…}, one dot each, placed by its first two resonances. Bold is {…}, faint {…}.

### forms/within.ts

- **N** {…} answered {…}, and {…}’t counted.
- **O** {…} of {…} left one of the two questions unanswered, and aren’t counted.
- **M** Under {…} {…} are too few for a share.
- **M** Each dot is one {…}.
