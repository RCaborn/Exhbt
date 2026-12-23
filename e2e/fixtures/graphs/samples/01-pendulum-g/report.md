# Measuring g with a phone and a pendulum

First year physics lab, Experiment 4

## Summary

I measured the acceleration due to gravity by timing a pendulum at five different lengths with the stopwatch on my phone. From the second day's runs I got g = 9.79 ± 0.04 m/s², which agrees with the accepted 9.81. The first day's runs gave 9.31 ± 0.10, which is far too low. I worked out why: I was letting go of the bob from much too big an angle.

## Theory

For small swings the period is T = 2π√(L/g), so T² = (4π²/g)L. If I plot T² against L the gradient is 4π²/g and the line should go through zero. The catch is the words "small swings". For a bigger release angle θ (in radians) the period gets longer by a factor of about 1 + θ²/16. I had this in my notes from the lecture but didn't think it would matter.

## Method

The bob was a 50 g brass mass on thin fishing line, held between two bits of wood in a clamp. I measured the length from the bottom of the wood to the middle of the bob with a metre rule. The lengths were 0.30, 0.50, 0.70, 0.90 and 1.10 m. For each run I timed 10 full swings and divided by 10. The phone was propped on books filming side on, so I could read the release angle off a still from the video afterwards with an on-screen protractor. I'd say the angles are good to a couple of degrees.

I did four runs at each length on day 1 and four more at each length on day 2, so 40 runs that count. There are 42 rows in the file because two went wrong. In run 11 the string caught on the clamp and I got no time, and in run 37 I'm fairly sure I stopped after 9 swings, so I left it out. I decided that before I worked out any values of g.

Figure 1: Set-up. The phone is about 1.5 m away from the clamp stand.

## Results

Table 1 Mean time for 10 swings
L (cm)
Day 1 (s)
Day 2 (s)
30
11.26
10.99
50
14.55
14.17
70
17.25
16.84
90
19.63
19.05
110
21.55
21.04

The day 1 times are longer at every single length, by 0.28 s at 30 cm and 0.50 s at 110 cm. My reaction time can't do that. It would make some runs longer and some shorter, and it wouldn't care how long the string was.

3

Fitting a straight line to T² against L for all 40 runs gives a gradient of 4.14 s²/m and g = 9.54 ± 0.12 m/s². That's the number I nearly handed in. When I coloured the points by day they made two separate lines. The day 2 points alone have a gradient of 4.033 ± 0.017 s²/m, which gives g = 9.79 ± 0.04 m/s². The intercept is −0.002 ± 0.013 s², so the line goes through zero like it should.

Figure 2: T² against L with the two days in different colours and a best fit line for each.

## The release angle

On day 1 I was pulling the bob back by eye. The stills show the angles were between 31° and 46°, average 37°. On day 2 I taped a card behind the string and kept every release between 6° and 11°, average 9°.

At 37° the formula says the period should be about 2.6% too long. Because g depends on 1/T², g would come out about 5% too low. My day 1 value is 4.9% lower than day 2, so the size of the shift is right as well as the direction.

As a check I went back and divided each day 1 period by (1 + θ²/16) using the angle for that run. The corrected day 1 runs give g = 9.81 ± 0.05 m/s², which agrees with day 2. I still quote the day 2 number as my result, since it doesn't rely on angles read off a video.

Figure 3 g worked out from each run on its own, against release angle. The curve is the prediction for 9.81.

## Uncertainty

The ± values are one standard error from the scatter about the line. They don't include the metre rule. If every length was wrong by 2 mm the same way, the gradient wouldn't move much but the intercept would. Pressing the button is the biggest random error. Timing 10 swings instead of one cuts it by ten.

Air resistance would also slow the pendulum a bit but I didn't measure that, so I can't say how much.

## Conclusion

g = 9.79 ± 0.04 m/s² from 20 runs with small swings, which is within one standard error of 9.81. The release angle mattered far more than my reaction time. If I did it again I'd tape the card up first, and I'd try some angles between 11° and 31° because I've got nothing in that gap.
