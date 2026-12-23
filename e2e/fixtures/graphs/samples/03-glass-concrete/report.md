# Recycled glass as a sand replacement in concrete

CIV3 individual project, results and discussion chapters (shortened)

## Aim

Crushed bottle glass is cheap and most of it round here goes to landfill. I wanted to find how much of the sand in a normal mix can be swapped for crushed glass before the concrete stops being strong enough. The design strength I worked to was a 28 day cube strength of 40 N/mm² (40 MPa, same thing).

## Mixes and testing

Five mixes, with 0, 10, 20, 30 and 40% of the sand replaced by glass by mass. Cement was 380 kg/m³ and water 190 kg/m³ in all of them, so the water/cement ratio was 0.5 throughout. The glass was washed, crushed and sieved below 4 mm.

I cast 45 cubes, all 100 mm. For each mix three were crushed at 7 days and six at 28 days. Cubes were cured in the tank at 20 °C. Strength is the maximum load divided by the face area, so for a 100 mm cube a load of 400 kN is 40 N/mm².

Slump dropped as the glass went up, from 75 mm with no glass to 65 mm at 20% and 35 mm at 40%. The 40% mix was hard to work and needed a lot more tamping.

Fig 4.1 Crushed glass before and after sieving

## Results

Table 4.2 Mean cube strength (N/mm²)
Glass
7 day
28 day
Lowest 28 day cube
0%
34.8
48.8
46.8
10%
33.1
48.3
45.6
20%
30.9
45.2
43.3
30%
26.6
41.2
39.2
40%
22.3
34.3
31.6

17

The first 10% makes hardly any difference at 28 days (48.3 against 48.8 N/mm²), and with six cubes each I wouldn't claim those two are different at all. After that the strength falls faster. At 20% glass the mean was 45.2 N/mm², which is 7% lower than the control but still 5.2 N/mm² over the design strength, and all six cubes were above 40. At 40% the mean was 34.3 MPa, 30% below the control, and none of the six reached 40. The best 40% cube only got to 36.4 MPa.

The 30% mix is the awkward one. Its mean is 41.2 N/mm², so on paper it passes. But one of the six cubes failed at 392 kN, which is 39.2 N/mm², and another only just made it at 401 kN. I would not use 30% on the strength of this. A lab average that is 1.2 over the line isn't much of a margin when site concrete is more variable than mine.

Fig 4.3 Cube strength at 28 days against glass content, every cube shown, with the design strength as a dashed line.

At 7 days the pattern is the same but steeper. The control had reached 71% of its 28 day strength by day 7 and the 40% mix had reached 65%. So glass mixes are slower at the start, which matters if you want to strike formwork early.

## Failure modes

Nearly all the cubes failed normally, with the hourglass shape. G40-28D had a chipped corner before the test. It gave 32.6 N/mm². I kept it in because it isn't even the lowest one in its group and leaving it out only moves the 40% mean from 34.3 to 34.6.

## Discussion

I think the drop is from the smooth faces of the glass, which don't bond to the cement paste as well as sand does. I didn't look at any broken faces under a microscope, so that's from reading and not from my own evidence. The 40% cubes also may have had more trapped air because the mix was so stiff. The cubes did get lighter as glass went up, but glass is also a bit less dense than sand, so I can't separate the two.

There are things strength tests can't show. The big one is alkali-silica reaction, where the glass reacts with the cement and swells over months or years. My oldest cube was 28 days old. So I can say the 20% mix is strong enough, and I can't say it is durable enough. That would need expansion bars and at least a year.

I also compared my cubes with 40 N/mm² directly. A proper conformity check on a site has extra margins on top of that which I haven't applied.

## Conclusion

Up to 20% of the sand can be replaced with crushed glass and the concrete still clears the 40 N/mm² design strength at 28 days, by 5.2 N/mm² on average with every cube passing. 30% is borderline and 40% fails. I'd recommend 20% as the limit for this mix, once someone has checked the long term expansion.

(Raw loads are in cube_results.csv. One strength cell is blank, G10-28A, because I forgot to work it out at the time, it's 49.4.)
