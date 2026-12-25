# ABC analysis of pick locations at a trade counter warehouse

On placement I noticed pickers walking to the back of the building many times a shift. My aim was to find out which lines are picked most and whether they are stored in sensible places.

I exported twelve months of pick lines from the stock system, one row per SKU, with its current bay. I grouped bays into Near, Middle and Far by distance from the packing bench. One SKU had a blank pick count (it looks like a code that was changed mid-year), so I left it out, giving 163 SKUs and 47,877 pick lines.

I ranked the SKUs by pick lines and ran a cumulative total. Class A is the group that makes up the first 80% of picks, B the next 15% and C the rest.

| Class | SKUs | % of SKUs | % of picks |
|---|---|---|---|
| A | 49 | 30 | 80 |
| B | 63 | 39 | 15 |
| C | 51 | 31 | 5 |

So the pattern is roughly the Pareto shape the textbooks describe, though not exactly 80/20. Figure 1 shows the curve.

The more useful finding for the manager is that 15 of the 49 A lines are in the Far zone. Those alone account for 45% of all picks. The layout seems to have grown as products were added, with new lines put wherever there was a gap.

My recommendation is to swap these with slow C lines in the Near zone.

The limits are that I counted pick lines, not units, weight or cube, so a heavy or bulky item might have to stay where it is. I also have no timings, so I cannot say how much walking would be saved. Seasonal lines are hidden in a yearly total.

Next time I would time a sample of picks by zone before and after a trial move, so the saving could be shown in minutes.
