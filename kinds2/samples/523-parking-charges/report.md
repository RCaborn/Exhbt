# Did parking charges reduce footfall?

The question was whether introducing on-street parking charges in April 2023 reduced footfall, and if so whether the effect lasted. I used monthly counter data for 6 streets where charges came in and 13 similar streets where parking stayed free, for twelve months either side. That is 455 usable street-months (one counter month is blank).

I estimated an event study: log footfall on street effects, month effects, and a separate coefficient for the charged streets in every month, measured against March 2023. Standard errors are clustered by street and the intervals are 95%.

Figure 1 shows the estimates. Before the charges the gap between the two groups moves around but never by more than 2.9%, and none of the earlier intervals excludes zero. In the first month footfall on the charged streets fell by 6.6% relative to the others (interval -9.8% to -3.2%). The average over the first three months is -5.8%, but over the last three it is only -2.1%. Across the whole year it is about -2.9%. In 2 of the 12 months after the change the interval sits wholly below zero.

So there does seem to be a real fall at the start which largely fades. I would not claim it has gone completely, because the later intervals are wide enough to include a few per cent either way.

The limits are fairly serious. The council chose which streets to charge, probably the busier ones, so parallel trends is an assumption and flat earlier months only make it more plausible. Six treated streets is very few for clustered errors, which are then likely to be too small. Footfall is also not spending, and some shoppers may simply have moved to the free streets, which would make the comparison overstate the loss.

If I did it again I would look for a comparison town far enough away that people could not switch to it.
