# Attenuation of Cs-137 gamma rays in lead

**Aim.** Find the linear attenuation coefficient of lead for the 662 keV gamma ray and compare it with the accepted value.

**Method.** A sealed Cs-137 source was fixed facing a Geiger-Muller tube and lead sheets were added between them. Thickness was measured with a micrometer. Each count lasted 200 s. Background was counted for 600 s with the source back in its store and gave 361 counts (0.60 per second). I subtracted this from every rate. I did a weighted straight line fit to ln(rate) against thickness, using Poisson errors.

**Results**

| Lead thickness (mm) | Counts in 200 s | Corrected rate (s^-1) |
|---|---|---|
| 0.0 | 7751 | 38.15 |
| 2.0 | 6157 | 30.18 |
| 3.9 | 4976 | 24.28 |
| 6.1 | 3845 | 18.62 |
| 8.0 | 3259 | 15.69 |
| 10.1 | 2611 | 12.45 |
| 13.0 | 1861 | 8.70 |
| 16.1 | 1356 | 6.18 |
| 19.9 | 908 | 3.94 |
| 25.2 | 586 | 2.33 |

The corrected count rate falls exponentially with thickness. The fit gives mu = 0.112 +/- 0.001 mm^-1, which is a half value thickness of 6.2 mm. The reduced chi squared was 0.8. Figure 1 shows the data on a log scale with the fitted line.

The tabulated value I found in the lab script is about 0.12 mm^-1, so my result is a little lower.

**Discussion.** A lower value would be expected if some scattered photons still reach the tube (build-up), because the geometry was not well collimated. The GM tube also cannot separate the 662 keV photons from lower energy scattered ones. At the thickest points the background is a bigger fraction of what is counted, so those points have the largest error bars and count for less in the fit.

**Improvement.** I would add a lead collimator in front of the source and use a scintillation detector, so that only the full energy peak is counted.
