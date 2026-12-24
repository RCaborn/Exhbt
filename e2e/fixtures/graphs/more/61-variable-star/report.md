# How long does star S17 take to brighten and fade?

Extended Project, Year 13

## 1. Why this star

Our school has a 25 cm reflecting telescope with a camera on it, and most of what it has ever been used for is photographs of the Moon. I wanted to use it to measure something. My physics teacher gave me a list of stars that change in brightness and can be seen from the school field in autumn. I picked the one labelled S17 because it is high up by eight in the evening and because the list said it repeats in "days", so I had a chance of seeing it go round several times in one term.

Astronomers measure brightness in magnitudes. The scale runs backwards, so a star of magnitude 8.6 is brighter than a star of magnitude 9.4. I got this the wrong way round in my first set of notes and had to start again.

## 2. What I did

I observed from 30 September to 15 December 2024, which is eleven weeks. On each clear night I took between five and nine 60 second images through a green (V) filter, about twenty minutes apart. In each image I measured S17 against a comparison star of known magnitude in the same picture. I also measured a second star, the check star, which should not change at all. If the check star moves then the problem is the sky or the camera and not S17.

The log has 326 lines. 17 of these are just a note that it was cloudy (I forgot to write a line for some cloudy nights, so there are gaps as well). That leaves 309 images. Two were trailed because the mount slipped, and in six more the check star had dropped to about 8.9 because of thin cloud. I left out those eight. The results below come from 301 readings on 43 nights.

Figure 1. The telescope and camera set up on the field.

5

## 3. Finding the period

If you look down the log it is hard to see a pattern, because the gaps for cloud come at random and I could only watch for two or three hours a night. S17 never goes through a whole cycle in one night. The most I saw it change in a single evening was a fraction of its full range.

To get round this I wrote a short Python program that tries out a period, folds all the readings on top of each other as if they came from one cycle, and works out how scattered they are. The scatter is measured in ten slices of the cycle and compared with the scatter of all the readings together. A wrong period gives a mess, with a ratio near 1. The right one gives a tidy curve and a small ratio. I tried every period from 3 days to 9 days in steps of 0.01 days.

The smallest scatter was at a period of 5.37 days, where the ratio was 0.036. At 5.35 d it was 0.050 and at 5.39 d it was 0.051, and it climbs quickly outside that. I have taken the uncertainty as 0.02 days, so my result is 5.37 ± 0.02 days. The list my teacher gave me has 5.374 days, which is inside my range. I didn't look that number up until I had finished the program.

## 4. The shape of the cycle

Table 1 gives the average brightness in each tenth of the cycle, using 5.37 days and counting from a maximum at MJD 60586.99.

Table 1. Folded readings

Part of cycle

Readings

Mean magnitude

0.0 to 0.1

27

8.67

0.1 to 0.2

23

8.74

0.2 to 0.3

31

8.88

0.3 to 0.4

17

9.01

0.4 to 0.5

45

9.15

0.5 to 0.6

37

9.29

0.6 to 0.7

30

9.38

0.7 to 0.8

31

9.31

0.8 to 0.9

20

8.96

0.9 to 1.0

40

8.73

The star is brightest at the start of the cycle (8.67) and faintest between 0.6 and 0.7 (9.38), a range of about 0.7 magnitudes between the averages. The fade is slow and takes about two thirds of the cycle. The rise is much quicker. The single brightest reading was 8.62 and the faintest was 9.43.

## 5. How far I trust it

The check star averaged 8.74 mag with a standard deviation of 0.015, so the telescope was steady. The readings of S17 on any one night agree to within a few hundredths. My season covers about fourteen cycles, and that is why the period comes out so well even though 34 of the 77 nights gave me nothing useful.

The parts of the cycle aren't covered evenly. There are only 17 readings between 0.3 and 0.4 and 45 in the next slice. I also can't say whether the period is changing, because eleven weeks is too short for that. The lopsided shape is what my textbook shows for a pulsating star, but I only used one filter, and I would need colours or a spectrum to say what kind of star S17 is.

If I did it again I would write down every cloudy night, and I'd start in August.
