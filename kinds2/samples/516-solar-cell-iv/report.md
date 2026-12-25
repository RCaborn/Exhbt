# Solar cell I-V curves under five lamp settings

I wanted to see how the output of our small 6-cell solar module changes with the light on it. My prediction was that the current would follow the light level but the voltage would barely move.

I put the module under a halogen lamp and moved the lamp until a reference cell read 100, 300, 500, 700 and 900 W/m2. At each setting I turned the dial on the load box from short circuit to open circuit and wrote down the voltage and current from the meters. I did this once per setting, so there are no repeats. The log is in the CSV.

From each sweep I took the short-circuit current (the reading at zero volts), the open-circuit voltage (where the current crosses zero, by straight-line interpolation between the two nearest readings) and the maximum power (the biggest voltage times current).

| Light (W/m2) | Isc (mA) | Voc (V) | Pmax (mW) | Fill factor |
|---|---|---|---|---|
| 100 | 13 | 2.75 | 16 | 0.46 |
| 300 | 37 | 3.12 | 71 | 0.62 |
| 500 | 61 | 3.27 | 128 | 0.64 |
| 700 | 85 | 3.36 | 193 | 0.67 |
| 900 | 112 | 3.44 | 254 | 0.66 |

Figure 3 shows the sweeps. The short-circuit current rises in a straight line with the light: the best-fit slope is 0.123 mA per W/m2 with R2 = 0.9994. Open-circuit voltage only goes from 2.75 V to 3.44 V while the light goes up nine times. Maximum power rises about 16 times between the lowest and highest setting. The fill factor is clearly lower at the dimmest setting (0.46) than at the brightest (0.66).

One reading at 700 W/m2 sits well below its neighbours. I think I misread the current meter, but I left it in because I could not repeat it. It is in the middle of the curve, not at the ends or the top, so the Isc, Voc and Pmax for 700 are not affected.

Limits: the lamp heats the module, and I did not record its temperature, so some of the drop in fill factor at high light could be heating. The reference cell is a different material to the module. The lamp is also not like sunlight, so I can only compare the settings with each other.

Next time I would take every sweep twice and measure the module temperature each time, and use more points near the knee of the curve where the power peaks.
