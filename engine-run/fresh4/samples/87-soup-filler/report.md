Work-Based Project 2
Fill weight on Line 2: checking the four heads
Degree Apprenticeship, Manufacturing Engineering (Level 5, Year 2)
Submitted 28/03/25

Summary

Line 2 fills 600 g pots of soup through four heads. The checkweigher screen shows one average for the
whole line, and on the early shift on 12 March that average looked fine at 603.7 g. I pulled the log
and split it by head. Heads 1, 2 and 4 held steady all shift. Head 3 didn't: it averaged 605.3 g in the
first hour and 587.2 g in the last, and all 9 pots that came out under the T1 limit were from it. The
batch still passed, because the other heads were overfilling by enough to cover for it. I recommend
changing the seal on head 3 and showing the heads separately on the screen.

1 Background

The declared weight on the pot is 600 g. Under the average weight rules a packer has three things to
meet: the batch average can't be below 600 g, no more than 1 pot in 40 (2.5%) can be under 585 g, which
is called T1, and nothing under 570 g (T2) can be sold at all.

Each head is a piston filler with it's own seal and fill screw, so they can go wrong one at a time. We
set them all to 605 g at the start of a shift. My line manager asked me to look at Line 2 because
product giveaway had gone up on the monthly figures, so I expected to find that we were just putting
too much in.

2 Method

The checkweigher records the net weight of one pot from each head every four minutes. I exported the
log for the early shift (06:00 to 14:00) on Wednesday 12 March, which was lentil soup all day. There is
a gap from 10:00 to 10:20 when the line stopped for its wash-down.

That gave 460 readings. Seven of them had no weight (six "NO POT" and one error) and I left those out,
which leaves 453 pots. In Excel I worked out the mean and standard deviation for each head, first for
the whole shift and then hour by hour. I also worked out Cpk against T1. There is no upper legal

                                                    2

limit so it is one sided:

Cpk = (mean - 585) / (3 x SD)

The site target for Cpk is 1.33.

3 Results

Table 1: Net weight by head, whole shift
Head     Pots     Mean (g)     SD (g)     Under 585 g     Cpk
1        114      605.8        3.8        0               1.81
2        114      604.0        3.7        0               1.73
3        113      597.9        8.1        9               0.53
4        112      607.1        4.5        0               1.63
All      453      603.7        6.4        9               0.98

Head 3 has the lowest mean and about twice the spread of the others, and it is the only one that misses
the Cpk target. From this table I thought it was just erratic, which would have meant something loose.
Splitting it by hour gave a different picture.

Table 2: Mean net weight (g) in each hour
Hour from     Head 1     Head 2     Head 3     Head 4
06:00         605.1      603.1      605.3      607.1
07:00         606.2      605.0      604.3      608.1
08:00         606.9      605.1      603.2      607.0
09:00         605.3      603.3      601.7      606.1
10:00         606.3      605.2      597.5      607.3
11:00         605.6      603.4      594.9      607.1
12:00         606.2      604.3      589.2      607.9
13:00         605.2      603.2      587.2      606.7

Figure 1: Hourly mean weight for each head, 12 March, with the 600 g and 585 g lines

Heads 1, 2 and 4 move about by a couple of grams from hour to hour and there is no pattern to it.
Between them they never went below 603.1 g or above 608.1 g for an hour. Head 3 fell every single hour.
It dropped below the 600 g on the label in the hour from 10:00 and by the end of the shift it had lost
18.1 g. The first pot under 585 g was at 11:44, and seven of the nine came after 13:00, when half the
pots from that head were under T1.

So is the batch legal? Yes. The mean is over 600 g, 9 pots out of 453 is 2.0% and the lightest was
580.4 g, so nothing got near T2. If head 3 was a batch on its own it would fail twice, because its mean
was 597.9 g and 8.0% of its pots were under T1.

4 Discussion

A slow, steady drop looks more like wear than like somebody knocking a setting. Head 3 is the only head
that didn't get a new seal in the January shutdown, so my best guess is that soup is slipping back past
a worn seal and that it gets worse as the seal warms up. I haven't proved that. I have not had the head
apart, and this is one shift with one product. The soup in the hopper does cool a bit through the
morning, but all four heads fill from the same hopper so I'd expect them all to drop if that was

                                                    3

the cause.

As for the giveaway, heads 1 and 4 are putting in about 6 and 7 grams more than the label says. We
can't bring that down while head 3 is drifting, since the overfill is what is keeping the batch average
up.

5 Recommendations

Change the seal on head 3 at the next planned stop, then run this same export for the shift after and
see if the drop has gone. That is the only real test of my guess.

Put four averages on the checkweigher screen and not one. Everything I needed was already in the log
and nobody had looked at it by head.

Stop and check any head that averages under 600 g for a full hour. On 12 March that would have caught
head 3 at 11:00, before a single pot had gone under T1.
