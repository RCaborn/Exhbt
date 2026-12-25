# Tensile testing of 3D-printed PLA bars in three print directions

ME2 Materials and Manufacture, individual lab report

## 1. Where this came from

I am designing a small bracket for a camera arm and planned to print it standing up, because it fits the bed better that way and needs less support material. My calculation gives a highest working stress in the bracket of 25 MPa. The filament maker's sheet says PLA has a tensile strength of 50 MPa so I thought there was a safety factor of 2 and didn't worry about it. My lab partner said that prints are weaker between the layers. I guessed the loss would be 10 to 15 %, so I tested it.

## 2. Bars and printing

Fifteen flat bars, all from the same reel of PLA and the same printer, five in each direction:

- Flat (F1 to F5): the wide face on the bed, layers run along the bar
- On edge (E1 to E5): the narrow side on the bed, layers still run along the bar
- Upright (U1 to U5): the bar stands on its end, so the layers are stacked along its length and the pull tries to open them up

Settings were 0.2 mm layers, 100% infill, 210 °C nozzle. The nominal section was 10 mm × 4 mm but I measured every bar with a micrometer and used the measured area.

## 3. Testing

Bars were pulled at 5 mm/min in the bench machine, with 80 mm between the grips, until they broke. The machine saves time, crosshead movement and load, and works out stress and strain. The export has all 15 bars one under another. A few readings carry on after the break, where the load falls to nearly nothing, and these should be ignored. Strength (UTS) is the highest load divided by the measured area.

Strain here comes from the crosshead and not from a gauge on the bar. It includes the grips settling in, which you can see as the soft bit at the start of each curve, so I have not worked out a stiffness.

Figure 3.1 Stress-strain curves for all 15 bars (F = flat, E = on edge, U = upright)

- 3 -

## 4. Results and what they mean

Table 4.1. Strength and strain at break. Mean of 5 bars, ± one standard deviation

| Direction | UTS (MPa) | Lowest | Highest | Strain at break (%) |
|---|---|---|---|---|
| Flat | 48.8 ± 1.0 | 47.2 | 49.8 | 4.6 |
| On edge | 43.7 ± 2.0 | 41.0 | 46.5 | 4.0 |
| Upright | 17.0 ± 2.8 | 12.6 | 19.5 | 1.3 |

The flat bars came close to the 50 MPa on the maker's sheet. Turning the bar on its edge cost about 10% of the strength, which is the sort of number I had guessed. The upright bars are a different story. They had a mean strength of 17.0 MPa, which is 35% of the flat value, so they lost 65%. The strongest upright bar (U5, 19.5 N/mm²) was less than half as strong as the weakest flat one (F4, 47.2 N/mm²). There is no overlap at all between upright and either of the others.

They also broke sooner. Flat bars stretched to 4.6% on average and went white in the middle before they snapped. Upright bars went at 1.3% with no warning, and the broken faces were smooth and showed the lines of a single layer. All five failed between layers. In an upright bar the load is carried only by the weld between one layer and the next, and each layer has partly cooled by the time the next is put on top of it.

For the bracket this matters a lot. At 25 MPa every one of the upright bars would already have broken. The safety factor I thought was 2 is really 0.7 if I print it standing up. Printed flat it is 1.95 on the mean strength, or 1.9 using the weakest flat bar.

The upright bars were also the least consistent. Their standard deviation is 2.8 MPa on a mean of 17.0, which is 17%, against 2% for the flat ones. U2 was the worst at 12.6 MPa and I could see a slightly dull band on it before the test, but I have kept it in because nothing went wrong with the test itself.

## 5. Things I am not sure about

Two bars (E2 and U4) broke near a grip and not in the middle. The grips squeeze the bar there so the real strength could be a bit higher than measured. Their results sit inside the range of their groups and I left them in.

Upright bars take much longer to print, and there was a window open for part of that print, so they may have cooled more between layers than they needed to. A hotter nozzle or a closed printer might give better welds. I can't say from this how much of the 65% could be won back. The results are for one reel of one material on one printer, and for a steady pull, not for shaking or for loads held for a long time.

I am going to print the bracket flat and put up with the extra support material. Before using it I would test two or three finished brackets, since a corner in a real part will raise the stress in a way that a straight bar doesn't show.
