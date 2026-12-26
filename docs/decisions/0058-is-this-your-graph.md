Status: built for a graph drawn in a PDF, behind the graphs' own switch (`EXHBT_GRAPHS`). The founders can turn it on for themselves at `/admin/try`. A picture that isn't a page of a stored PDF, and the data file, are not built yet.
Date: 26 December 2026
Adds to: 0046 (a graph drawn from the person's own rows) and 0025 (a figure picked from the report).

# Is this your graph?

A student's report often holds a graph they drew themselves, and Exhbt puts it on their page as a picture. That picture can be read again and drawn in Exhbt's style, so that it wears the page's look, prints its values and answers a press. The student sees both side by side and says whether ours is their graph. Until they say yes, nothing changes.

## The shape is kept, or there is no redraw

A redrawn graph keeps the shape of the one the student drew. The engine's `redrawn` draws their graph again from the readings and holds the drawing against the original point by point. A drawing that would change the shape never comes back from it, and then the picture stays a picture. The site calls nothing else to draw one, so no other route to a redraw exists.

## Where it starts

A picture on the page that Exhbt cut out of the report, and that was marked as a graph when it was picked, has a chip on its bottom edge: "Draw it in our style". The chip is drawn over the picture, so it takes no room. It is there only for a person who gets the new graphs (`graphsHere`), and only where the layout has room for a graph once the picture is gone. With the switch off nothing is on the page, and a picture picked before today, which was never marked, has no chip.

Today the chip stands only on a picture that is a page of a stored PDF. See "What isn't built".

## A graph drawn in a PDF is read from the file

The press opens a sheet at once with their own picture in it. A worker then reads the stored report with the engine's `readFile` and takes the graph that stands where the picture was cut from. A PDF that holds the graph as lines and points gives every reading exactly, so nothing is asked of any AI and nothing is sent anywhere: the report is fetched from the student's own storage into their browser and read there. The readers are fetched on the press and never with the editor or a visitor's page.

Where the reader can't read it (a scan, a photo, a kind of graph it doesn't know), the sheet says "We can't read this one", gives the reader's reason in a sentence or two, and offers "Keep my picture". Nothing half-read is shown.

## What the sheet shows

Theirs on the left, cut from the report at the reader's own frame, with a ring round every reading. Ours on the right, on the same axes. One sentence over them: "We read the 63 ringed points off Figure 5. Press any of them to check it." The figure is named by the report's caption, or "your graph" where it has none.

The readings then cross from theirs to ours, each dot taking our colour on the way, and our own marks come up under them as they land. They cross only where ours has a mark of its own for every reading. Where it doesn't, as with bars, nothing flies and both graphs are simply there. Under reduced motion nothing moves at all.

Each name stands beside its colour, once, as it was read. Pressing a reading, on either graph, rings it on both and says its name, place and value in the foot. From the keyboard the readings are one control that the arrow keys step through, and a screen reader hears "63 readings from Figure 5" and then each reading as it is reached. Escape lets go of a reading first and shuts the sheet next.

The title of ours is the student's own caption under the picture, where every number in it stands on the graph. Otherwise the engine names it from the report's caption or the axes, and the sheet says so before the yes: "We couldn't use your caption as its title, so ours is called …". No AI writes or looks at it. No graph is ever headed "Your graph": where nothing else can be its title, the picture stays and the sheet asks for a short caption.

Under the first sentence stands what to do when a ring is wrong: press "No, keep mine", and after a yes the picture can still come back. Where ours would take the page past its word limit, the sheet says how many words the page would have.

## Yes and no

"Yes, that's my graph" sends the graph to the server, which checks it as it checks every graph from a person's own rows (0046). Then the picture's section gives its place to ours: the graph stands where the picture stood, under the same id, marked as said to be right, and the picture is kept beside it in the section as `mine`. That is one change, and Undo takes it back whole.

"No, keep mine", the close button, Escape, a reload and a failed call each leave the page and the stored project exactly as they were. That holds while a yes is on its way too: the call is stopped when the sheet is shut, "No, keep mine" stays pressable, and an answer that comes after the sheet has shut changes nothing and shuts no other sheet. The foot says so before anything is pressed: "Nothing changes on your page until you say yes."

A graph that took a picture's place has "Use my picture again" on its bottom edge. It puts the picture back as it was, in one change that Undo can take back too.

## The kept picture is the owner's alone

`mine` is read only by the editor. `publicDoc` and `liveDoc` take it out, so it reaches no published copy, visitor's page, link picture or list, and the file behind it is never linked from one. The working copy keeps the file: the rule that deletes unused files counts it as in use, so "Use my picture again" still works after a save, a reload or a week.

The published page keeps showing their picture until the student publishes again. After that an employer sees our graph, and under "How the data was read" a line saying it was read from a figure in the report.

## What a visitor reads

What is kept is what an employer may read, so it is put into those words before the yes (`forVisitors`, `lib/graph-redraw.ts`):

- The graph says it was read from "the report", with the page or the figure. The file's own name is not kept: people name a report after themselves, or put a candidate number in it.
- The engine tells the student what ours leaves out in "your" and "ours" ("Your bars start at 12. Ours start at 0…"). The sheet shows those sentences as they are. The kept graph says the same of "the original" and "this one".
- A graph whose own words would still speak to the student stays the student's picture. Today that is a single line with no marks, under which the engine writes "The line runs as yours does". Only the engine can change that sentence, and the redraw comes back by itself when it does.

## One picture, one graph

A picture that holds more than one graph, "(a)" beside "(b)" or a whole page of them, is not redrawn: ours would be one of them, and a yes would take the others off the page without a word. The sheet says "This picture holds more than one graph. We can redraw one at a time, so it stays as your own picture."

## The figure's own tick

A figure picked from an upload can't be published until the student ticks "I may share this" (0017). Ours shows what that figure showed, so it is held to the same tick. Where the picture isn't ticked yet, the sheet asks for the tick before the yes, and the picture is kept ticked. A graph whose kept picture is unticked, which only an older copy or another tab could leave behind, can't be published, and the message says to use the picture again and tick it. The founders have not been asked about this rule: it is the cautious reading of 0017.

## What isn't built

- **A picture that isn't a page of a stored PDF**: a picture out of a Word file, a scan, a screenshot, or a picture added by hand. The engine can read these with one question to Haiku about the picture and a measuring step in the browser. That road needs a call of its own with its own limits, and it isn't built, so these pictures have no chip. Nothing is sent to any AI by this feature today.
- **"Got the data file?"** The mock-up offers a way to add the data behind the graph, so that ours can show what the picture leaves out. The engine's `firstView` takes a graph made from a file as the first view only where it was made in the form a plan asks for, and that is the road a new draft takes. It isn't joined to this sheet, so the sheet doesn't offer it.
- **"It is a graph" for a picture added by hand.** It comes with the picture road.
